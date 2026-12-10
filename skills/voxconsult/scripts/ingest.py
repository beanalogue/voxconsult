#!/usr/bin/env python3
"""voxconsult · ingest.py

Read .hwp / .hwpx / .docx / .pdf / plain-text consultation requests and emit one
normalized `01_parsed.json` (see assets/consultation_schema.json).

Design rules
------------
* Never invent a value. Anything not found goes to `confirm_required`.
* Degrade honestly: a format whose reader is missing is `unparsed` with a hint,
  not silently empty.
* Keep `source_locator` where the format can provide one (hwpx/docx tables).

Usage
-----
    python3 ingest.py --input 00_input/* --out 01_parsed.json --slug my-consultation
"""

from __future__ import annotations

import argparse
import datetime as _dt
import hashlib
import json
import os
import re
import subprocess
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

W_NS = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
HP = "*"  # OWPML namespaces vary; match by local name instead.


def local(tag: str) -> str:
    return tag.rsplit("}", 1)[-1]


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


# ---------------------------------------------------------------- readers


def read_text(path: Path) -> dict:
    text = path.read_text(encoding="utf-8", errors="replace")
    return {"type": "text", "status": "parsed", "text": text, "tables": [], "pages": None}


def read_docx(path: Path) -> dict:
    try:
        import docx  # python-docx
    except ImportError:
        return {
            "type": "docx",
            "status": "unparsed",
            "reason": "python-docx is not installed (pip install python-docx)",
            "text": "",
            "tables": [],
        }
    d = docx.Document(str(path))
    paras = [p.text for p in d.paragraphs if p.text.strip()]
    tables = []
    for ti, table in enumerate(d.tables, start=1):
        rows = []
        for ri, row in enumerate(table.rows, start=1):
            rows.append(
                [
                    {"text": c.text.strip(), "row": ri, "cell": ci}
                    for ci, c in enumerate(row.cells, start=1)
                ]
            )
        tables.append({"index": ti, "rows": rows})
    empty_cells = sum(
        1 for t in tables for row in t["rows"] for c in row if not c["text"]
    )
    return {
        "type": "docx",
        "status": "parsed",
        "text": "\n".join(paras),
        "tables": tables,
        "pages": None,
        "empty_cells": empty_cells,
    }


def read_hwpx(path: Path) -> dict:
    try:
        zf = zipfile.ZipFile(path)
    except zipfile.BadZipFile:
        return {
            "type": "hwpx",
            "status": "unparsed",
            "reason": "not a valid HWPX zip container",
            "text": "",
            "tables": [],
        }

    parts = sorted(n for n in zf.namelist() if re.match(r"Contents/section\d+\.xml$", n))
    if not parts:
        return {
            "type": "hwpx",
            "status": "unparsed",
            "reason": "no Contents/section*.xml inside the package",
            "text": "",
            "tables": [],
        }

    paragraphs: list[str] = []
    tables: list[dict] = []
    for part in parts:
        root = ET.fromstring(zf.read(part))
        for el in root.iter():
            name = local(el.tag)
            if name == "p":
                txt = "".join(t.text or "" for t in el.iter() if local(t.tag) == "t")
                if txt.strip():
                    paragraphs.append(txt.strip())
            elif name == "tbl":
                rows = []
                for ri, tr in enumerate(
                    [c for c in el if local(c.tag) == "tr"], start=1
                ):
                    cells = []
                    for ci, tc in enumerate(
                        [c for c in tr if local(c.tag) == "tc"], start=1
                    ):
                        cells.append(
                            {
                                "text": "".join(
                                    t.text or ""
                                    for t in tc.iter()
                                    if local(t.tag) == "t"
                                ).strip(),
                                "row": ri,
                                "cell": ci,
                            }
                        )
                    rows.append(cells)
                if rows:
                    tables.append(
                        {"index": len(tables) + 1, "part": part, "rows": rows}
                    )
    empty_cells = sum(
        1 for t in tables for row in t["rows"] for c in row if not c["text"]
    )
    return {
        "type": "hwpx",
        "status": "parsed",
        "text": "\n".join(paragraphs),
        "tables": tables,
        "pages": None,
        "empty_cells": empty_cells,
    }


def read_hwp(path: Path) -> dict:
    """Legacy binary HWP. Requires pyhwp (hwp5txt) or an office converter."""
    try:
        out = subprocess.run(
            ["hwp5txt", str(path)], capture_output=True, text=True, timeout=120
        )
        if out.returncode == 0 and out.stdout.strip():
            return {
                "type": "hwp",
                "status": "parsed",
                "text": out.stdout,
                "tables": [],
                "pages": None,
                "reader": "hwp5txt",
            }
        reason = (out.stderr or "hwp5txt produced no text").strip()[:300]
    except FileNotFoundError:
        reason = (
            "legacy .hwp needs pyhwp (pip install pyhwp) or a Hangul/LibreOffice "
            "conversion to .hwpx or .pdf"
        )
    return {
        "type": "hwp",
        "status": "unparsed",
        "reason": reason,
        "text": "",
        "tables": [],
    }


def read_pdf(path: Path) -> dict:
    try:
        import fitz  # PyMuPDF
    except ImportError:
        return {
            "type": "pdf",
            "status": "unparsed",
            "reason": "PyMuPDF is not installed (pip install pymupdf)",
            "text": "",
            "tables": [],
        }
    doc = fitz.open(str(path))
    pages = []
    for page in doc:
        pages.append(page.get_text("text"))
    text = "\n".join(pages).strip()
    if len(text) < 40:
        return {
            "type": "pdf",
            "status": "unparsed",
            "reason": "no text layer (scanned PDF); OCR needed: ocrmypdf --language kor in.pdf out.pdf",
            "text": "",
            "tables": [],
            "pages": doc.page_count,
        }
    return {
        "type": "pdf",
        "status": "partial",  # text only; tables need coordinates
        "text": text,
        "tables": [],
        "pages": doc.page_count,
    }


READERS = {
    ".txt": read_text,
    ".md": read_text,
    ".eml": read_text,
    ".docx": read_docx,
    ".doc": read_docx,  # only works if the file is actually docx; otherwise unparsed
    ".hwpx": read_hwpx,
    ".hwp": read_hwp,
    ".pdf": read_pdf,
}


# ---------------------------------------------------------------- heuristics

DATE_RE = re.compile(r"(20\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})\s*일?")
FEE_RE = re.compile(r"(?:자문료|수당|검토료|지급액)[^\n]{0,20}?([0-9][0-9,]{2,})\s*원")
ITEM_RE = re.compile(r"^\s*(?:[0-9]{1,2}[.)]|[가-힣][.)]|[①-⑳]|[□▪◦·-])\s*(.+)$", re.M)


def find_deadline(text: str) -> str | None:
    for m in DATE_RE.finditer(text):
        y, mo, d = (int(x) for x in m.groups())
        try:
            return _dt.date(y, mo, d).isoformat()
        except ValueError:
            continue
    return None


def find_fee(text: str) -> int | None:
    m = FEE_RE.search(text)
    if not m:
        return None
    try:
        return int(m.group(1).replace(",", ""))
    except ValueError:
        return None


BOILERPLATE = (
    "기원합니다", "요청드립니다", "요청합니다", "아래와 같이", "붙임", "이상과 같이",
    "회신기한", "회신 기한", "자문료", "수당", "문의처", "감사합니다",
)


def extract_items(text: str) -> list[str]:
    items = []
    has_korean = bool(re.search(r"[가-힣]", text))
    for m in ITEM_RE.finditer(text):
        line = m.group(1).strip()
        if not (4 <= len(line) <= 180):
            continue
        if any(word in line for word in BOILERPLATE):
            continue
        if has_korean and not re.search(r"[가-힣]", line):
            continue
        if re.search(r"20\d{2}\s*[.\-/년]", line):
            continue
        items.append(line)
    # de-duplicate while keeping order
    seen, out = set(), []
    for it in items:
        if it not in seen:
            seen.add(it)
            out.append(it)
    return out[:12]


def guess_title(text: str, fallback: str) -> str:
    for line in text.splitlines():
        s = line.strip()
        if 8 <= len(s) <= 120 and any(
            k in s for k in ("자문", "검토", "의견", "질의", "요청")
        ):
            return s
    return fallback


def build_payload(files: list[Path], slug: str) -> dict:
    sources, texts, tables_all, unparsed = [], [], [], []
    for path in files:
        reader = READERS.get(path.suffix.lower())
        if reader is None:
            unparsed.append(
                {"path": str(path), "reason": f"unsupported extension {path.suffix}"}
            )
            continue
        try:
            res = reader(path)
        except Exception as exc:  # noqa: BLE001 - report, do not crash the run
            res = {
                "type": path.suffix.lstrip("."),
                "status": "unparsed",
                "reason": f"{type(exc).__name__}: {exc}",
                "text": "",
                "tables": [],
            }
        texts.append(res.get("text", ""))
        tables_all.extend(res.get("tables", []))
        entry = {
            "path": str(path),
            "type": res["type"],
            "status": res["status"],
            "pages": res.get("pages"),
            "sha256": sha256(path),
        }
        if res.get("reason"):
            entry["reason"] = res["reason"]
        sources.append(entry)

    text = "\n".join(t for t in texts if t).strip()
    items = extract_items(text)

    fields = []
    for i, item in enumerate(items, start=1):
        fields.append(
            {
                "field_id": f"f{i}",
                "label": item,
                "kind": "narrative",
                "required": True,
                "placeholder": "{{f%d}}" % i,
                "source_locator": None,
                "confidence": 0.55,
            }
        )
    if not fields:
        fields = [
            {
                "field_id": "f1",
                "label": "검토 의견",
                "kind": "narrative",
                "required": True,
                "placeholder": "{{f1}}",
                "source_locator": None,
                "confidence": 0.3,
            }
        ]

    confirm = []
    deadline = find_deadline(text)
    fee = find_fee(text)
    if not deadline:
        confirm.append({"path": "request.deadline", "reason": "회신 기한을 문서에서 찾지 못함"})
    if fee is None:
        confirm.append({"path": "request.fee.amount", "reason": "자문료·수당 금액이 명시되지 않음"})
    if sources and all(s["status"] == "unparsed" for s in sources):
        confirm.append(
            {"path": "source.files", "reason": "모든 입력을 해석하지 못함; 변환본(.hwpx/.pdf) 필요"}
        )
    for loc in ("requester.org", "signer.name", "signer.affiliation"):
        confirm.append({"path": loc, "reason": "문서에서 확정하지 못한 값"} if loc != "requester.org" else {"path": loc, "reason": "요청 기관명을 확인해 주세요"})

    payload = {
        "consultation_id": slug,
        "created_at": _dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "source": {
            "files": sources,
            "language": "ko" if re.search(r"[가-힣]", text) else "en",
            "confidence": 0.9 if text and all(s["status"] == "parsed" for s in sources) else 0.55,
        },
        "requester": {"org": "", "dept": "", "contact_name": "", "contact_email": "", "doc_no": ""},
        "request": {
            "title": guess_title(text, Path(files[0]).stem if files else slug),
            "purpose": "",
            "background_summary": text[:800],
            "deadline": deadline,
            "fee": {
                "amount": fee,
                "currency": "KRW",
                "vat": "unknown",
                "withholding": 0.033,
                "note": "",
            },
            "attachments": [
                {"name": p.name, "role": "form" if i == 0 else "reference"}
                for i, p in enumerate(files)
            ],
            "requested_items": items,
        },
        "fields": fields,
        "references": [],
        "constraints": {"max_pages": None, "tone": "official", "must_include": [], "must_not_include": []},
        "signer": {"name": "", "affiliation": "", "position": "", "signature_asset": None, "signature_required": True},
        "output_mode": "fill_original" if any(s["type"] in ("hwpx", "docx") for s in sources) else "standalone",
        "confirm_required": confirm,
        "notes": [f"{len(tables_all)} table(s) detected"] if tables_all else [],
    }
    if unparsed:
        payload["notes"].extend(u["reason"] for u in unparsed)
    return payload


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--input", nargs="+", required=True, help="input files")
    ap.add_argument("--out", default="01_parsed.json")
    ap.add_argument("--slug", default="consultation")
    args = ap.parse_args()

    files = [Path(p) for p in args.input if Path(p).is_file()]
    if not files:
        print("no input files found", file=sys.stderr)
        return 2

    payload = build_payload(files, args.slug)
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    status = ", ".join(f"{s['path']}:{s['status']}" for s in payload["source"]["files"])
    print(f"wrote {out} · {len(payload['fields'])} field(s) · {status}")
    if payload["confirm_required"]:
        print(f"confirm_required: {len(payload['confirm_required'])} item(s)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
