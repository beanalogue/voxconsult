#!/usr/bin/env python3
"""Build the PDF fixtures the pdf.js intake check drops into the page.

  request-ko.pdf   Korean request letter, real text layer (2 pages, 4 PII kinds)
  request-en.pdf   English request letter, real text layer
  scan-ko.pdf      the Korean pages as images only — no text layer (a scan)
  locked-ko.pdf    the same text PDF with a user password (pdf.js cannot open it)

usage: python3 qa/pdf_samples.py
"""
import os

import fitz  # PyMuPDF
from playwright.sync_api import sync_playwright

ROOT = "/workspace/work/voxconsult"
OUT = os.path.join(ROOT, "qa", "pdf_samples")

KO = """
<article>
  <h1>서면자문 요청서</h1>
  <p class="meta">문서번호 SAP-2026-44 · 2026년 12월 8일</p>
  <p>수신: S&amp;R 연구소 자문위원회<br>발신: (주)한빛바이오 규제전략팀</p>
  <h2>1. 요청 배경</h2>
  <p>당사는 만성 요통 환자를 대상으로 한 디지털 치료기기의 임상시험을 준비하고 있습니다.
     국내 규정과 최근 선례를 함께 검토해 주시기 바랍니다. 기존 치료와 병행할 때의
     안전성 자료도 확인이 필요합니다.</p>
  <h2>2. 자문 문항</h2>
  <p>1) 임상시험 계획 승인 시 요구되는 유효성 평가변수의 적절성<br>
     2) 대조군 설정과 표본 크기 산정의 근거<br>
     3) 이상반응 보고 체계에서 한의학적 중재를 포함할 때의 유의점</p>
  <h2>3. 담당자 연락처</h2>
  <p>담당 김서연 · 010-1234-5678 · seoyeon.kim@hanbit-bio.co.kr<br>
     담당자 주민등록번호 900101-1234567<br>
     법인카드 정산 계정 1234-5678-9012-3456</p>
  <h2>4. 회신 기한</h2>
  <p>2026년 12월 20일까지 서면 회신을 부탁드립니다. 회신서는 요청 문항 순서를 그대로
     따라 주시고, 근거가 되는 법령과 문헌을 함께 적어 주십시오. 추가 자료가 필요하면
     위 담당자에게 먼저 알려 주시기 바랍니다.</p>
</article>
"""

EN = """
<article>
  <h1>Request for Written Consultation</h1>
  <p class="meta">Ref. SAP-2026-44 · 8 December 2026</p>
  <p>To: S&amp;R Research Institute Advisory Board<br>From: Hanbit Bio Regulatory Strategy Team</p>
  <h2>1. Background</h2>
  <p>We are preparing a clinical trial of a digital therapeutic for patients with chronic low
     back pain. Please review the applicable Korean regulation together with recent precedents,
     and the safety data for use alongside existing care.</p>
  <h2>2. Questions</h2>
  <p>1) Is the primary efficacy endpoint appropriate for trial approval?<br>
     2) What supports the choice of control arm and the sample size?<br>
     3) What should be considered when Korean medicine interventions join the adverse-event reporting?</p>
  <h2>3. Contact</h2>
  <p>Seoyeon Kim · 010-1234-5678 · seoyeon.kim@hanbit-bio.co.kr<br>
     Card on file 1234-5678-9012-3456</p>
  <h2>4. Deadline</h2>
  <p>Please reply in writing by 20 December 2026, following the order of the questions above.</p>
</article>
"""

CSS = """
* { box-sizing: border-box; }
body { font-family: 'Noto Sans CJK KR', 'Noto Sans KR', sans-serif; color: #1d2330; margin: 0; }
article { padding: 28mm 22mm; font-size: 11.5pt; line-height: 1.75; }
h1 { font-size: 20pt; margin: 0 0 6pt; letter-spacing: -0.01em; }
h2 { font-size: 13pt; margin: 18pt 0 6pt; }
p { margin: 0 0 8pt; }
.meta { color: #5a6274; font-size: 9.5pt; }
"""


def render_pdf(html_text, path):
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"])
        page = browser.new_page()
        page.set_content(f"<html><head><meta charset='utf-8'><style>{CSS}</style></head><body>{html_text}</body></html>")
        page.pdf(path=path, format="A4", print_background=True,
                 margin={"top": "0", "right": "0", "bottom": "0", "left": "0"})
        browser.close()


def make_scan(src, path):
    """every page becomes a 200 dpi image on a fresh page: no text layer at all"""
    doc = fitz.open(src)
    out = fitz.open()
    for page in doc:
        pix = page.get_pixmap(dpi=170)
        target = out.new_page(width=page.rect.width, height=page.rect.height)
        target.insert_image(page.rect, stream=pix.tobytes("png"))
    out.save(path, deflate=True)
    out.close()
    doc.close()


def main():
    os.makedirs(OUT, exist_ok=True)
    ko = os.path.join(OUT, "request-ko.pdf")
    en = os.path.join(OUT, "request-en.pdf")
    render_pdf(KO, ko)
    render_pdf(EN, en)
    make_scan(ko, os.path.join(OUT, "scan-ko.pdf"))
    locked = os.path.join(OUT, "locked-ko.pdf")
    doc = fitz.open(ko)
    doc.save(locked, encryption=fitz.PDF_ENCRYPT_AES_256, owner_pw="owner", user_pw="secret")
    doc.close()
    for name in ("request-ko.pdf", "request-en.pdf", "scan-ko.pdf", "locked-ko.pdf"):
        path = os.path.join(OUT, name)
        d = fitz.open(path)
        if d.needs_pass:
            print(f"{name}: {os.path.getsize(path)//1024} KB · pages {d.page_count} · password protected")
            d.close()
            continue
        text = "".join(p.get_text() for p in d)
        print(f"{name}: {os.path.getsize(path)//1024} KB · pages {d.page_count} · text chars {len(text.strip())}")
        d.close()


if __name__ == "__main__":
    main()
