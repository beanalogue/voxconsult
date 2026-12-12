#!/usr/bin/env python3
"""v1.0.0 · PDF text layer intake — local end-to-end check.

Drops real PDFs into the requester's step 01 and proves:
  A. a Korean text PDF is extracted in the browser, PII is masked, and the
     masked body (not the demo request) reaches the model; the returned plan
     becomes the review screen (fake OpenAI-compatible endpoint, no network)
  B. an English text PDF is extracted (demo mode, no key)
  C. a scan PDF (no text layer) stops intake and shows the paste guidance
  D. a password-protected PDF shows the "could not read" guidance
  E. the four dictionaries carry the new PDF strings; console errors stay 0

usage:  python3 qa/pdf_e2e.py [--live]
"""
import http.server
import json
import os
import socketserver
import sys
import threading
from urllib.parse import urlparse

os.environ.setdefault("LD_LIBRARY_PATH", "/workspace/.chromelibs/root/usr/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright  # noqa: E402

ROOT = "/workspace/work/voxconsult"
SAMPLES = os.path.join(ROOT, "qa", "pdf_samples")
LIVE = "https://beanalogue.github.io/voxconsult/"
TAG = os.environ.get("VOX_TAG", "live" if "--live" in sys.argv else "local")
REPORT = os.path.join(ROOT, "qa", f"pdf_report_{TAG}.json")
report = {"tag": TAG, "checks": {}, "failures": [], "console": [], "requests": []}


def check(name, ok, detail=None):
    report["checks"][name] = {"ok": bool(ok), "detail": detail}
    if not ok:
        report["failures"].append({"check": name, "detail": detail})
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else " :: " + json.dumps(detail, ensure_ascii=False)[:500]))


def serve():
    """serve docs/ (the published copy) on a free port, same origin as the fake API"""
    handler = lambda *a, **kw: http.server.SimpleHTTPRequestHandler(*a, directory=os.path.join(ROOT, "docs"), **kw)
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f"http://127.0.0.1:{httpd.server_address[1]}"


PLAN = {
    "title": "만성 요통 디지털 치료기기 임상 자문",
    "deadline": "2026-12-20",
    "briefing": {
        "greet": "한빛바이오 규제전략팀의 요청으로 만성 요통 디지털 치료기기의 임상 설계를 함께 살펴보겠습니다.",
        "why": [
            "요청서는 유효성 평가변수, 대조군과 표본 크기, 이상반응 보고 체계 세 가지를 묻습니다.",
            "국내 규정과 최근 선례를 함께 확인해야 하는 단계입니다."
        ],
        "agenda": [{"field": "유효성 평가변수", "hint": "1차 평가변수의 적절성"}],
        "context": [{"kind": "요청서", "title": "SAP-2026-44", "text": "만성 요통 디지털 치료기기 임상시험 준비"}]
    },
    "questions": [
        {"id": "q1", "field": "유효성 평가변수", "short": "평가변수",
         "q": "1차 유효성 평가변수를 무엇으로 두는 것이 규정상 가장 방어적입니까?",
         "brief": "승인 심사에서 문제가 되는 지점을 짚어 주세요."},
        {"id": "q2", "field": "대조군·표본", "short": "대조군",
         "q": "대조군 설정과 표본 크기 산정에서 어떤 근거를 먼저 제시해야 합니까?",
         "brief": "선례와 함께 설명해 주세요."},
        {"id": "q3", "field": "이상반응 보고", "short": "이상반응",
         "q": "한의학적 중재를 병행할 때 이상반응 보고 체계에 무엇을 더해야 합니까?",
         "brief": "보고 누락 위험을 중심으로 답해 주세요."}
    ],
    "hypotheses": ["평가변수가 통증 점수 단일 지표일 것", "대조군은 통상 치료일 것"]
}


def fake_ai(route):
    body = json.loads(route.request.post_data or "{}")
    report["requests"].append({
        "url": route.request.url,
        "system": (body.get("messages") or [{}])[0].get("content", "")[:400],
        "user": (body.get("messages") or [{}, {}])[-1].get("content", ""),
        "model": body.get("model")
    })
    payload = {"choices": [{"message": {"content": json.dumps(PLAN, ensure_ascii=False)}}],
               "usage": {"prompt_tokens": 900, "completion_tokens": 400}}
    route.fulfill(status=200, content_type="application/json", body=json.dumps(payload, ensure_ascii=False))


LIVE_RUN = "--live" in sys.argv


def new_page(browser, base, lang="ko", ai=False, port=None):
    ctx = browser.new_context(viewport={"width": 1440, "height": 950})
    if ai:
        ctx.add_init_script(
            "localStorage.setItem('voxconsult.byok.v1', JSON.stringify({provider:'custom', key:'',"
            f" model:'pdf-qa', baseUrl:'http://127.0.0.1:{port}/v1'}}));"
        )
    page = ctx.new_page()
    page.on("pageerror", lambda e: report["console"].append("pageerror: " + str(e)))
    page.on("console", lambda m: report["console"].append("console: " + m.text) if m.type == "error" else None)
    page.on("request", lambda r: report["requests"].append({"url": r.url}) if "pdfjs" in r.url or "pdf.worker" in r.url else None)
    if ai:
        page.route(f"http://127.0.0.1:{port}/v1/chat/completions", fake_ai)
    page.goto(f"{base}/index.html?lang={lang}" + ("&v=1.0.0-20261212b" if LIVE_RUN else "") + "#/send")
    page.wait_for_timeout(900)
    return ctx, page


def drop(page, name):
    page.set_input_files("#file-input", os.path.join(SAMPLES, name))


def main():
    httpd, local_base = serve()
    base = LIVE.rstrip("/") if LIVE_RUN else local_base
    port = urlparse(base).port
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"])

        # ── A · Korean text PDF, fake model, full chain ──────────────
        # (a live https page cannot call http://127.0.0.1, so the live run
        #  takes the demo plan and checks extraction + masking + review only)
        ctx, page = new_page(browser, base, "ko", ai=not LIVE_RUN, port=port)
        drop(page, "request-ko.pdf")
        page.wait_for_selector("#parse-result:not([hidden])", timeout=25000)
        page.wait_for_timeout(600)
        doc = page.evaluate("() => window.__vox.lastDoc")
        pii = page.evaluate("() => (window.__vox.state.pii || []).map(h => h.kind + ':' + h.raw)")
        check("ko.lastDoc", doc and doc["ext"] == "pdf" and doc["chars"] > 400 and not doc["demo"], doc)
        check("ko.pii", len(pii) >= 4, pii)
        check("ko.intake_hidden", page.is_hidden("#intake"))
        check("ko.file_warn_hidden", page.is_hidden("#file-warn"))

        req = next((r for r in report["requests"] if r.get("user")), None)
        body_text = (req or {}).get("user", "")
        if LIVE_RUN:
            if page.is_visible("#btn-pii-toggle"):
                page.click("#btn-pii-toggle")
                page.wait_for_timeout(300)
            pii_rows = page.inner_text("#pii-list")
            check("ko.live_masked_rows", "****" in pii_rows or "s***" in pii_rows, pii_rows[:300])
        else:
            check("ko.ai_called", bool(req), (req or {}).get("url"))
            check("ko.masked_phone", "010-****-5678" in body_text, body_text[:200])
            check("ko.masked_email", "seoyeon.kim@hanbit-bio.co.kr" not in body_text and "@hanbit-bio.co.kr" in body_text)
            check("ko.masked_rrn", "900101-1234567" not in body_text)
            check("ko.masked_card", "1234-5678-9012-3456" not in body_text)
            check("ko.text_spacing", "임상시험 계획 승인" in body_text or "유효성 평가변수" in body_text or "만성 요통" in body_text,
                  body_text[:400])
        page.screenshot(path=os.path.join(ROOT, "qa", f"pdf-{TAG}-ko-intake.png"))
        # the intake opens the draft itself; step 02 shows the plan's questions
        page.wait_for_selector("#review-grid:not([hidden])", timeout=15000)
        page.wait_for_timeout(700)
        q = page.eval_on_selector_all("#review-list .rq", "els => els.length")
        check("ko.review_from_plan", q == (6 if LIVE_RUN else 3), q)
        page.evaluate("() => { const el = document.querySelector('#send-step2'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 120); }")
        page.wait_for_timeout(500)
        page.screenshot(path=os.path.join(ROOT, "qa", f"pdf-{TAG}-ko-review.png"), full_page=False)
        ctx.close()

        # ── B · English text PDF, demo mode ──────────────────────────
        ctx, page = new_page(browser, base, "en")
        drop(page, "request-en.pdf")
        page.wait_for_selector("#parse-result:not([hidden])", timeout=25000)
        page.wait_for_timeout(500)
        doc = page.evaluate("() => window.__vox.lastDoc")
        pii = page.evaluate("() => (window.__vox.state.pii || []).map(h => h.kind)")
        check("en.lastDoc", doc and doc["ext"] == "pdf" and doc["chars"] > 600 and not doc["demo"], doc)
        check("en.pii", len(pii) >= 2, pii)
        banner = page.inner_text("#pii-banner")
        check("en.pii_banner", "×" in banner or "****" in banner or "mask" in banner.lower() or "가린" in banner, banner[:120])
        ctx.close()

        # ── C · scan PDF (no text layer) ────────────────────────────
        ctx, page = new_page(browser, base, "ko")
        drop(page, "scan-ko.pdf")
        page.wait_for_selector("#file-warn:not([hidden])", timeout=20000)
        page.wait_for_timeout(300)
        title = page.inner_text("#file-warn-title")
        body = page.inner_text("#file-warn-body")
        check("scan.intake_hidden", page.is_hidden("#intake"))
        check("scan.no_parse_result", page.is_hidden("#parse-result"))
        check("scan.lastDoc_null", page.evaluate("() => window.__vox.lastDoc") is None)
        check("scan.title", "스캔 PDF" in title and "텍스트 레이어" in title, title)
        check("scan.body", "붙여넣" in body, body)
        check("scan.toast", page.inner_text("#toast").strip() != "", page.inner_text("#toast"))
        page.evaluate("() => { const el = document.querySelector('#file-warn'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 260); }")
        page.wait_for_timeout(500)
        page.screenshot(path=os.path.join(ROOT, "qa", f"pdf-{TAG}-scan-warn.png"))
        # pasting still works after the stop
        page.fill("#paste-input", "안녕하세요. 아래 두 가지에 대한 자문을 요청드립니다.\n1. 평가변수 적절성\n2. 대조군 설정 근거")
        page.click("#btn-paste")
        page.wait_for_selector("#parse-result:not([hidden])", timeout=25000)
        check("scan.paste_after", page.evaluate("() => (window.__vox.lastDoc || {}).ext") == "text")
        ctx.close()

        # ── D · locked PDF ──────────────────────────────────────────
        ctx, page = new_page(browser, base, "ko")
        drop(page, "locked-ko.pdf")
        page.wait_for_selector("#file-warn:not([hidden])", timeout=20000)
        title = page.inner_text("#file-warn-title")
        check("locked.title", "읽지 못했습니다" in title, title)
        check("locked.intake_hidden", page.is_hidden("#intake"))
        page.evaluate("() => { const el = document.querySelector('#file-warn'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 260); }")
        page.wait_for_timeout(500)
        page.screenshot(path=os.path.join(ROOT, "qa", f"pdf-{TAG}-locked-warn.png"))
        ctx.close()

        # ── E · four dictionaries ───────────────────────────────────
        keys = ["send.scanPdfTitle", "send.scanPdfBody", "send.scanPdfToast",
                "send.pdfErrorTitle", "send.pdfErrorBody", "send.pdfErrorToast", "send.dropSub", "send.dropFoot1", "sec.s1d"]
        ctx, page = new_page(browser, base, "ko")
        missing = {}
        for lang in ("ko", "en", "ja", "zh"):
            page.evaluate(f"() => window.__vox.setLang('{lang}')")
            page.wait_for_timeout(250)
            got = page.evaluate("ks => ks.map(k => [k, window.__vox.t(k)])", keys)
            missing[lang] = [k for k, v in got if not v]
        check("i18n.all_langs", not any(missing.values()), missing)
        ctx.close()

        # ── F · the guidance in EN / JA / ZH, phone-width layout ─────
        for lang in ("en", "ja", "zh"):
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
            page = ctx.new_page()
            page.goto(f"{base}/index.html?lang={lang}" + ("&v=1.0.0-20261212b" if LIVE_RUN else "") + "#/send")
            page.wait_for_timeout(800)
            drop(page, "scan-ko.pdf")
            page.wait_for_selector("#file-warn:not([hidden])", timeout=20000)
            page.wait_for_timeout(300)
            title = page.inner_text("#file-warn-title")
            expect = {"en": "no text layer", "ja": "テキストレイヤー", "zh": "无文本层"}[lang]
            check(f"scan.{lang}_title", expect in title, title)
            drop_sub = page.inner_text(".drop-sub")
            check(f"scan.{lang}_dropSub", "PDF" in drop_sub, drop_sub)
            overflow = page.evaluate("() => { const el = document.querySelector('#file-warn'); const r = el.getBoundingClientRect(); return r.right > window.innerWidth + 1 || r.left < -1; }")
            check(f"scan.{lang}_no_overflow", not overflow)
            page.evaluate("() => { const el = document.querySelector('#file-warn'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 240); }")
            page.wait_for_timeout(500)
            page.screenshot(path=os.path.join(ROOT, "qa", f"pdf-{TAG}-scan-{lang}-390.png"))
            page.locator("#file-warn").screenshot(path=os.path.join(ROOT, "qa", f"pdf-{TAG}-warn-{lang}.png"))
            ctx.close()

        browser.close()
    httpd.shutdown()

    pdfjs_local = [r["url"] for r in report["requests"] if "pdfjs" in r["url"] or "pdf.worker" in r["url"]]
    check("pdfjs.bundled", all(u.startswith(base) for u in pdfjs_local) and any("pdf.worker" in u for u in pdfjs_local), pdfjs_local)
    check("console.clean", len(report["console"]) == 0, report["console"])

    report["ok"] = not report["failures"]
    with open(REPORT, "w", encoding="utf-8") as fh:
        json.dump(report, fh, ensure_ascii=False, indent=2)
    print(f"\n{sum(1 for c in report['checks'].values() if c['ok'])}/{len(report['checks'])} checks passed"
          f" · report {REPORT}")
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
