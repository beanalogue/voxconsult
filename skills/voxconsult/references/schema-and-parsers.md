# Five inputs, one schema

A Korean consultation request arrives in whatever the sending institution uses: Hangul `.hwp`, `.hwpx`, Word `.docx`, a scanned `.pdf`, or the body of an email. The requester's formatting is not the model's problem; the *fields* are. Every input is reduced to one normalized object so that research, interview and assembly never branch on file type again.

```
.hwp ─┐
.hwpx ─┤
.docx ─┼─▶ ingest.py ─▶ 01_parsed.json (consultation_schema.json) ─▶ scenario ─▶ answers ─▶ form fill
.pdf  ─┤                     │
.txt  ─┘                     └─▶ 01_parsed.md (human confirmation)
```

## 1. Parsing matrix

| Input | How to read it | What to extract | Known pitfalls | Fallback |
|---|---|---|---|---|
| `.hwpx` | OWPML: a ZIP with `Contents/section*.xml`, `Contents/header*.xml`, `version.xml` | paragraphs (`hp:p`), tables (`hp:tbl` → `hp:tr`/`hp:tc`), empty cells, form controls, footnotes | namespaces differ by Hancom version; merged cells repeat `cellSpan`; text split across runs | unzip and read XML directly; `hwpx` Python package |
| `.hwp` (binary) | HWP 5.0 CFB container | text stream, tables, char shapes, section count | not a ZIP; no stdlib reader | `hwp5txt` (pyhwp), `hwp5proc xml`, or LibreOffice/Hangul `--convert-to hwpx`; otherwise ask for `.hwpx`/`.pdf` |
| `.docx` | OOXML ZIP: `word/document.xml`, headers, footnotes | paragraphs, tables, content controls (`w:sdt`), form fields, placeholders | a token can be split across runs; tracked changes; text boxes are separate XML parts | python-docx for text/tables, raw XML for placeholders |
| `.pdf` | text layer with layout | blocks in reading order, tables by coordinates, page numbers | scanned PDFs have no text; two-column layouts interleave; vertical Korean | PyMuPDF `get_text("blocks")`; OCR (`ocrmypdf`, `tesseract -l kor`) for scans; keep page images |
| text / email body | plain text | numbered items (`1.`, `가.`, `①`, `□`, `-`), quoted request, deadline, signature block | voice-to-text spacing, HTML email quoted history, signatures | structure by numbering and verbs of request ("요청드립니다", "검토하여 주시기") |

`ingest.py` reports `confidence` per source and never invents a field. A source it could not decode is returned as `{"status": "unparsed", "reason": "..."}` and listed in `confirm_required`.

## 2. Normalized object

The authoritative schema is `assets/consultation_schema.json`. Summary:

```jsonc
{
  "consultation_id": "2026-118-regional-health",
  "source": {
    "files": [{"path": "00_input/자문요청서.hwpx", "type": "hwpx", "sha256": "…"}],
    "language": "ko",
    "confidence": 0.93
  },
  "requester": {
    "org": "한국보건정책연구원",
    "dept": "지역보건연구실",
    "contact_name": "…",
    "contact_email": "…",
    "doc_no": "정책자문 2026-118",
    "received_at": "2026-12-11"
  },
  "request": {
    "title": "「지역보건의료계획 수립 지침」 개정안 검토",
    "purpose": "개정안의 쟁점과 권고 수준에 대한 의견 요청",
    "deadline": "2026-12-19",
    "fee": {"amount": 200000, "currency": "KRW", "vat": "none", "withholding": 0.033},
    "attachments": [{"name": "개정안_전문.hwp", "role": "reference"}],
    "background_summary": "…",
    "requested_items": ["참여의 법적 성격", "참여 시점", "역량 격차 보완"]
  },
  "fields": [
    {
      "field_id": "f1",
      "label": "1. 자문 배경 및 핵심 쟁점",
      "kind": "narrative",
      "required": true,
      "source_locator": {"part": "Contents/section0.xml", "table": 1, "row": 3, "cell": 1},
      "placeholder": "{{f1}}",
      "max_chars": null,
      "confidence": 0.9
    },
    {
      "field_id": "f2",
      "label": "2. 참여의 법적 성격",
      "kind": "choice+narrative",
      "options": ["권고", "의무", "단계적 전환"],
      "required": true,
      "source_locator": {"part": "Contents/section0.xml", "table": 1, "row": 4, "cell": 1},
      "placeholder": "{{f2}}",
      "confidence": 0.86
    }
  ],
  "references": [
    {"ref_id": "r1", "kind": "statute", "citation": "「지역보건법」 제4조", "url": "…", "accessed_at": "2026-12-11", "excerpt": "…", "verified": true}
  ],
  "constraints": {
    "max_pages": 2,
    "tone": "official",
    "must_include": ["법적 근거", "결론"],
    "must_not_include": []
  },
  "signer": {"name": "…", "affiliation": "…", "signature_asset": null},
  "confirm_required": [
    {"path": "request.fee.amount", "reason": "본문에 금액 표기가 없고 표에만 '별도 협의'로 되어 있음"}
  ]
}
```

Rules for filling it:

- `field_id` is stable across re-parses. Use `f1…fn` in document order, never renumber after questions are generated.
- `source_locator` is where the answer must go back. If the form is a PDF or text, leave it `null` and set `output_mode: "standalone"`.
- `kind` decides input UI: `narrative`, `choice`, `choice+narrative`, `table`, `date`, `number`.
- `required: false` fields still get a question only if they carry meaning; otherwise mark `해당 없음` in the reply.
- Anything the document does not state goes in `confirm_required` — fee, deadline, signer, affiliation, whether a signature image is required.

## 3. Field mapping and safe form filling

Two filling strategies, chosen per output format:

**Placeholder fill (preferred).** Insert `{{f1}}` tokens into the form once, in Stage 0 or 1, and let `assemble.py` replace them. Works for `.hwpx` and `.docx`, keeps every original style because only the token's text is replaced.

```
Contents/section0.xml : <hp:t>{{f2}}</hp:t>   →   <hp:t>의무 전환을 권고합니다.</hp:t>
word/document.xml     : <w:t>{{f2}}</w:t>     →   <w:t>의무 전환을 권고합니다.</w:t>
```

**Coordinate fill (fallback).** When a token cannot survive (content controls, merged cells), write into the located cell through python-docx (`table.cell(r,c).text`) or OWPML cell node. Re-check column widths and line spacing afterwards; a filled cell that pushes a table onto a second page is a defect.

Never:

- Rebuild a submitted form from scratch. The requester compares it with the template.
- Change fonts, font sizes, cell borders, or page margins.
- Put the reply into a text box that the institution's system cannot read.
- Leave a token unreplaced. `assemble.py` fails the run and lists `missing_placeholders`.

For a PDF or email input, produce a standalone `회신서.docx` + `회신서.pdf` in the requester's likely style (A4, 명조/고딕 body 11pt, 1.6 line height), and also a plain-text version for pasting into email.

## 4. Output matrix

| Input | Reply | Bundle | Notes |
|---|---|---|---|
| `.hwpx` | filled `.hwpx` + PDF preview | career/fee as separate `.hwpx` or appended pages | best fidelity; check table pagination |
| `.hwp` | filled `.hwpx` (converted original) + PDF | same | state the conversion in the delivery note |
| `.docx` | filled `.docx` + PDF | same | python-docx preserves styles; verify split runs |
| `.pdf` | `회신서.docx` + `회신서.pdf` | same | mirror the PDF's heading structure |
| text/email | `회신서.docx` + plain-text reply | same | plain text must be paste-ready, no markdown |

## 5. Panel comparison

When several experts answer the same request, `assemble.py --panel` unions their `answers` by `field_id` and emits `panel_compare.md`:

```md
## 쟁점 1. 참여의 법적 성격  ·  합의 2 / 4 (이견)
| 전문가 | 소속 | 입장 | 근거 발췌 |
|---|---|---|---|
| 이하준 | 한국대학교 예방의학 | 의무 | "시행령 근거를 보강하면…" |
…

### 취합 의견
참여 시점과 역량 보완에는 이견이 없습니다. 법적 성격은 의무 전환을 전제로
유예를 두는 절충안이 다수입니다. 별도 예산을 주장한 1인의 의견은 이견으로 남깁니다.
```

Rules: attribute every quote; do not average positions into a fake middle; count abstentions separately; keep the raw answers in `04_output/panel_raw/` so the requester can audit.

## 6. Commands and dependencies

```bash
# parse (all formats present)
python3 scripts/ingest.py --input 00_input/* --out 01_parsed.json

# optional dependencies
pip install python-docx pymupdf          # docx, pdf
pip install pyhwp                        # legacy .hwp  (hwp5txt)
brew install tesseract poppler           # OCR / pdf tooling (macOS)
```

`ingest.py` degrades honestly: missing dependency → that file is `unparsed` with an install hint, never silently empty.
