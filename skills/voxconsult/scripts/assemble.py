#!/usr/bin/env python3
"""voxconsult · assemble.py

Tone conversion, form filling, bundle pages and panel comparison.

    python3 assemble.py --scenario 02_scenario.json --answers 03_answers.json \
        --tone official --out 04_output/ [--form original.hwpx] [--placeholders map.json] \
        [--bundle] [--panel a.json b.json c.json]

Outputs (04_output/):
    회신서.md            always
    회신서.docx          python-docx
    회신서.hwpx          when --form is .hwpx and every placeholder resolved
    panel_compare.md     when --panel is given
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape

# ---------------------------------------------------------------- tones

ACADEMIC = [
    ("판단됩니다", "판단된다"),
    ("권고드립니다", "권고한다"),
    ("권고합니다", "권고한다"),
    ("제안합니다", "제안한다"),
    ("하여야 합니다", "하여야 한다"),
    ("필요합니다", "필요하다"),
    ("있습니다", "있다"),
    ("없습니다", "없다"),
    ("바랍니다", "바란다"),
    ("됩니다", "된다"),
    ("합니다", "한다"),
    ("입니다", "이다"),
]

BRIEF = [
    ("판단됩니다", "판단됨"),
    ("권고드립니다", "권고함"),
    ("권고합니다", "권고함"),
    ("제안합니다", "제안함"),
    ("하여야 합니다", "하여야 함"),
    ("필요합니다", "필요함"),
    ("있습니다", "있음"),
    ("없습니다", "없음"),
    ("됩니다", "됨"),
    ("합니다", "함"),
    ("입니다", "임"),
]


def convert(text: str, tone: str) -> str:
    if tone == "official":
        return text
    if tone == "academic":
        for a, b in ACADEMIC:
            text = text.replace(a, b)
        return text
    # brief: one bullet per sentence, noun-style endings
    for a, b in BRIEF:
        text = text.replace(a, b + ".")
    text = re.sub(r"\.{2,}", ".", text)
    lines = []
    for para in text.splitlines():
        para = para.strip()
        if not para:
            continue
        for s in re.split(r"(?<=[.다])\s+", para):
            s = s.strip().rstrip(".")
            if s:
                lines.append(f"· {s}.")
    return "\n".join(lines)


# ---------------------------------------------------------------- placeholders


def field_map(scenario: dict, answers: dict) -> dict[str, str]:
    qs = scenario.get("questions", [])
    by_id = {a.get("id"): a for a in answers.get("answers", [])}
    out: dict[str, str] = {}
    for i, q in enumerate(qs, start=1):
        fid = q.get("field_id", f"f{i}")
        a = by_id.get(q.get("id"))
        text = (a or {}).get("text", "").strip()
        follow = (a or {}).get("followup", "").strip()
        if follow:
            text = f"{text} {follow}".strip()
        out[f"{{{{{fid}}}}}"] = text
    return out


def replace_tokens(text: str, mapping: dict[str, str]) -> tuple[str, list[str]]:
    used, missing = [], []
    for token, value in mapping.items():
        if token in text:
            used.append(token)
            text = text.replace(token, escape(value))
    for token in re.findall(r"\{\{[a-zA-Z0-9_]+\}\}", text):
        if token not in missing:
            missing.append(token)
    return text, missing


def fill_hwpx(form: Path, out: Path, mapping: dict[str, str]) -> list[str]:
    missing: list[str] = []
    with zipfile.ZipFile(form) as zin:
        items = {n: zin.read(n) for n in zin.namelist()}
    for name, data in list(items.items()):
        if not re.match(r"Contents/.*\.xml$", name):
            continue
        try:
            text = data.decode("utf-8")
        except UnicodeDecodeError:
            continue
        text, miss = replace_tokens(text, mapping)
        missing.extend(miss)
        items[name] = text.encode("utf-8")
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zout:
        for name, data in items.items():
            zout.writestr(name, data)
    return sorted(set(missing))


def fill_docx(form: Path, out: Path, mapping: dict[str, str]) -> list[str]:
    shutil.copyfile(form, out)
    missing: list[str] = []
    with zipfile.ZipFile(out) as zin:
        items = {n: zin.read(n) for n in zin.namelist()}
    for name, data in list(items.items()):
        if not name.endswith(".xml"):
            continue
        try:
            text = data.decode("utf-8")
        except UnicodeDecodeError:
            continue
        text, miss = replace_tokens(text, mapping)
        missing.extend(miss)
        items[name] = text.encode("utf-8")
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zout:
        for name, data in items.items():
            zout.writestr(name, data)
    return sorted(set(missing))


# ---------------------------------------------------------------- markdown


def render_md(scenario: dict, tone: str, include_bundle: bool) -> str:
    doc = scenario.get("doc", {})
    lines = [
        f"# {doc.get('title', '검토 의견')}",
        "",
        f"- 문서번호: {doc.get('no', '')}",
        f"- 일자: {doc.get('date', '')}",
        f"- 수신: {doc.get('to', '')}",
        f"- 발신: {doc.get('from', '')}",
        "",
        doc.get("lead", ""),
        "",
    ]
    for sec in doc.get("sections", []):
        lines += [f"## {sec.get('h', '')}", "", convert(sec.get("official", ""), tone), ""]
        if sec.get("tags"):
            lines += ["`" + "` `".join(sec["tags"]) + "`", ""]
    lines += [doc.get("closing", ""), "", f"**{doc.get('from', '')}** (서명)", ""]
    if include_bundle:
        bundle = scenario.get("bundle", {})
        lines += ["---", "", "## 붙임 1. 경력요약서", "", "| 항목 | 내용 |", "|---|---|"]
        for row in bundle.get("career", []):
            lines.append(f"| {row[0]} | {row[1] if len(row) > 1 else ''} |")
        fee = bundle.get("fee", {})
        lines += ["", "## 붙임 2. 수당지급명세서", "", "| 항목 | 금액 |", "|---|---|"]
        for row in fee.get("rows", []):
            lines.append(f"| {row[0]} | {row[1]} |")
        lines += ["", f"지급일: {fee.get('payDate', '')}", "", fee.get("note", "")]
    return "\n".join(lines)


# ---------------------------------------------------------------- docx


def render_docx(scenario: dict, tone: str, include_bundle: bool, out: Path) -> None:
    from docx import Document
    from docx.enum.table import WD_TABLE_ALIGNMENT
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.oxml.ns import qn
    from docx.shared import Mm, Pt

    doc_data = scenario.get("doc", {})
    d = Document()

    section = d.sections[0]
    section.page_width, section.page_height = Mm(210), Mm(297)
    section.left_margin = section.right_margin = Mm(25)
    section.top_margin = section.bottom_margin = Mm(22)

    style = d.styles["Normal"]
    style.font.name = "맑은 고딕"
    style.font.size = Pt(11)
    style._element.rPr.rFonts.set(qn("w:eastAsia"), "맑은 고딕")

    p = d.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(doc_data.get("title", "검토 의견"))
    run.bold = True
    run.font.size = Pt(18)
    p.paragraph_format.space_after = Pt(16)

    meta = [
        ("문서번호", doc_data.get("no", "")),
        ("일자", doc_data.get("date", "")),
        ("수신", doc_data.get("to", "")),
        ("발신", doc_data.get("from", "")),
    ]
    table = d.add_table(rows=0, cols=2)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    for k, v in meta:
        cells = table.add_row().cells
        cells[0].text = k
        cells[1].text = v
        cells[0].paragraphs[0].runs[0].bold = True

    d.add_paragraph(doc_data.get("lead", ""))

    for sec in doc_data.get("sections", []):
        h = d.add_paragraph()
        h.paragraph_format.space_before = Pt(14)
        hr = h.add_run(sec.get("h", ""))
        hr.bold = True
        hr.font.size = Pt(12)
        for para in convert(sec.get("official", ""), tone).split("\n\n"):
            body = d.add_paragraph(para)
            body.paragraph_format.line_spacing = 1.65
            body.paragraph_format.first_line_indent = Pt(10)

    closing = d.add_paragraph()
    closing.paragraph_format.space_before = Pt(14)
    closing.add_run(doc_data.get("closing", ""))

    sign = d.add_paragraph()
    sign.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    sign.paragraph_format.space_before = Pt(24)
    sign.add_run(f"{doc_data.get('from', '')}   (서명)").bold = True

    if include_bundle:
        bundle = scenario.get("bundle", {})
        d.add_page_break()
        d.add_heading("붙임 1. 경력요약서", level=2)
        t = d.add_table(rows=0, cols=2)
        t.style = "Table Grid"
        for row in bundle.get("career", []):
            cells = t.add_row().cells
            cells[0].text = row[0]
            cells[1].text = row[1] if len(row) > 1 else ""
            if cells[0].paragraphs[0].runs:
                cells[0].paragraphs[0].runs[0].bold = True

        d.add_heading("붙임 2. 수당지급명세서", level=2)
        fee = bundle.get("fee", {})
        t2 = d.add_table(rows=0, cols=2)
        t2.style = "Table Grid"
        for row in fee.get("rows", []):
            cells = t2.add_row().cells
            cells[0].text = row[0]
            cells[1].text = row[1]
        d.add_paragraph(f"지급일: {fee.get('payDate', '')}")
        d.add_paragraph(fee.get("note", ""))

        d.add_heading("붙임 3. 서명", level=2)
        d.add_paragraph(f"{doc_data.get('from', '')} (서명 또는 날인)")

    out.parent.mkdir(parents=True, exist_ok=True)
    d.save(str(out))


# ---------------------------------------------------------------- panel


def render_panel(paths: list[str], scenario: dict) -> str:
    qs = scenario.get("questions", [])
    label = {q.get("id"): q.get("field", q.get("short", "")) for q in qs}
    experts, answers = [], []
    for p in paths:
        data = json.loads(Path(p).read_text(encoding="utf-8"))
        name = data.get("expert", {}).get("name") or Path(p).stem
        experts.append(name)
        answers.append({a.get("id"): a for a in data.get("answers", [])})

    lines = [
        f"# 패널 취합 · {scenario.get('meta', {}).get('title', '')}",
        "",
        f"응답 {len(experts)}명 · {', '.join(experts)}",
        "",
    ]
    for q in qs:
        qid = q.get("id")
        texts = []
        for name, ans in zip(experts, answers):
            a = ans.get(qid) or {}
            if a.get("text"):
                texts.append((name, a["text"].strip(), a.get("stance")))
        if not texts:
            continue
        stances = {t[2] for t in texts if t[2]}
        status = "합의" if len(stances) == 1 and len(texts) == len(experts) else "이견"
        lines += [
            f"## {label.get(qid, qid)}",
            "",
            f"- 응답 {len(texts)}/{len(experts)} · **{status}**",
            "",
            "| 전문가 | 입장 | 발췌 |",
            "|---|---|---|",
        ]
        for name, text, stance in texts:
            quote = text.replace("\n", " ")[:160]
            lines.append(f"| {name} | {stance or '—'} | {quote} |")
        lines.append("")
    lines += [
        "## 취합 원칙",
        "",
        "- 발언은 귀속해 인용하고, 평균으로 뭉개지 않는다.",
        "- 무응답과 반대를 구분한다.",
        "- 합의가 없는 항목은 2차 라운드 대상으로 남긴다.",
    ]
    return "\n".join(lines)


# ---------------------------------------------------------------- main


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--scenario", required=True)
    ap.add_argument("--answers", default=None)
    ap.add_argument("--tone", choices=["official", "academic", "brief"], default="official")
    ap.add_argument("--out", default="04_output")
    ap.add_argument("--form", default=None)
    ap.add_argument("--placeholders", default=None)
    ap.add_argument("--bundle", action="store_true")
    ap.add_argument("--panel", nargs="+", default=None)
    args = ap.parse_args()

    scenario = json.loads(Path(args.scenario).read_text(encoding="utf-8"))
    answers = (
        json.loads(Path(args.answers).read_text(encoding="utf-8")) if args.answers else {}
    )
    outdir = Path(args.out)
    outdir.mkdir(parents=True, exist_ok=True)

    mapping = field_map(scenario, answers)
    if args.placeholders:
        mapping.update(json.loads(Path(args.placeholders).read_text(encoding="utf-8")))
    empty = [k for k, v in mapping.items() if not v]
    if empty:
        print(f"warning: unanswered fields {', '.join(sorted(empty))}")

    md = render_md(scenario, args.tone, args.bundle)
    (outdir / "회신서.md").write_text(md, encoding="utf-8")
    render_docx(scenario, args.tone, args.bundle, outdir / "회신서.docx")

    if args.form:
        form = Path(args.form)
        target = outdir / ("회신서" + form.suffix)
        if form.suffix.lower() == ".hwpx":
            missing = fill_hwpx(form, target, mapping)
        elif form.suffix.lower() == ".docx":
            missing = fill_docx(form, target, mapping)
        else:
            missing = []
            print(f"form {form.suffix} is not fillable here; wrote standalone DOCX")
        if missing:
            print(f"ERROR missing placeholders: {', '.join(missing)}")
            return 3

    if args.panel:
        (outdir / "panel_compare.md").write_text(
            render_panel(args.panel, scenario), encoding="utf-8"
        )

    print(f"wrote {outdir}/회신서.md · 회신서.docx" + (f" · {args.form}" if args.form else ""))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
