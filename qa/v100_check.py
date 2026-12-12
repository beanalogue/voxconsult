#!/usr/bin/env python3
"""v1.0.0 QA — walk the real screens, assert the corrected copy, capture shots.

usage: python3 qa/v100_check.py [--live]
"""
import json
import os
import re
import sys

os.environ.setdefault("LD_LIBRARY_PATH", "/workspace/.chromelibs/root/usr/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

ROOT = "/workspace/work/voxconsult"
LIVE = "https://beanalogue.github.io/voxconsult/"
URL = LIVE if "--live" in sys.argv else "file://" + ROOT + "/web/index.html"
TAG = "v100-live-" if "--live" in sys.argv else "v100-"
OUT = os.path.join(ROOT, "qa")

# strings that must NOT appear any more (web app claims the original form is filled)
FORBIDDEN = [
    "원본 양식 그대로",
    "원본 양식의 칸과 서체",
    "표·서체·기입 칸을 그대로",
    "원본 표·서체·여백 유지",
    "스캔 PDF는 OCR로",
    "최대 20MB",
    "100% 브라우저 로컬 처리",
    "학습에 쓰지 않는 AI · 세션 종료 시 파기",
    "in the original form, tables, type and cells intact",
    "Original tables, type and margins kept",
    "Scanned PDFs are read with OCR",
]

report = {"url": URL, "forbidden_hits": [], "errors": [], "checks": {}, "shots": []}


def shot(page, name, full=True):
    path = os.path.join(OUT, TAG + name)
    page.evaluate("() => window.scrollTo(0, 0)")
    page.wait_for_timeout(250)
    page.screenshot(path=path, full_page=full)
    report["shots"].append(path)


def body_text(page):
    return page.evaluate("() => document.body.innerText")


def scan_forbidden(page, where):
    txt = body_text(page)
    for f in FORBIDDEN:
        if f in txt:
            report["forbidden_hits"].append([where, f])


def wire_errors(pg, tag):
    pg.on("console", lambda m: report["errors"].append([tag, m.text]) if m.type == "error" else None)
    pg.on("pageerror", lambda e: report["errors"].append([tag, str(e)]))


with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])

    # ── 1 · requester desktop, ko ────────────────────────────────
    ctx = b.new_context(viewport={"width": 1440, "height": 900})
    pg = ctx.new_page()
    wire_errors(pg, "requester-ko")
    pg.goto(URL + "#/start")
    pg.wait_for_timeout(700)
    shot(pg, "requester-start-ko.png")
    scan_forbidden(pg, "start-ko")

    pg.goto(URL + "#/send")
    pg.wait_for_timeout(700)
    pg.click('#preset-grid .preset[data-preset="policy"]')
    pg.wait_for_timeout(3200)
    shot(pg, "requester-step2-ko.png")
    scan_forbidden(pg, "send-ko")
    report["checks"]["invite_visible"] = pg.is_visible("#send-invite")
    pg.click("#btn-issue")
    pg.wait_for_timeout(2200)
    shot(pg, "requester-invite-ko.png")
    report["checks"]["invite_pin"] = pg.inner_text("#invite-pin").strip()
    report["checks"]["invite_url_len"] = len(pg.inner_text("#invite-link").strip())

    # security modal
    pg.locator("[data-open-security]").first.click()
    pg.wait_for_timeout(600)
    shot(pg, "requester-security-ko.png", full=False)
    scan_forbidden(pg, "security-ko")
    report["checks"]["sec_s1d"] = pg.inner_text(".sec-flow li:nth-child(1) p") if pg.query_selector(".sec-flow li:nth-child(1) p") else ""
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(400)
    ctx.close()

    # ── 2 · responder desktop ko: PIN → STEP 0 → answer all → output ──
    ctx = b.new_context(viewport={"width": 1440, "height": 900})
    pg = ctx.new_page()
    wire_errors(pg, "responder-ko")
    pg.goto(URL + "?lang=ko#/reply")
    pg.wait_for_timeout(800)
    shot(pg, "responder-entry-ko.png")
    scan_forbidden(pg, "reply-ko")
    for i, ch in enumerate("482913"):
        pg.fill(f"#pin-inputs input:nth-child({i+1})", ch)
    pg.click("#btn-pin")
    pg.wait_for_timeout(4200)
    shot(pg, "responder-step0-ko.png")
    pg.click("#btn-begin")
    pg.wait_for_timeout(2600)
    answers = [
        "참여 규정이 하위 지침에만 있으면 부문별 책임이 흐려집니다. 상위 계획에 참여 주체와 시점을 함께 적는 편이 낫습니다.",
        "조문은 노력 규정이라 집행력이 약합니다. 시행령에 최소 요건을 두고 지자체가 이행계획을 제출하도록 묶는 것이 현실적입니다.",
        "재정 부담은 초기 1년만 국비로 두고 이후 지방비로 전환하는 단계안이 협의를 통과하기 쉽습니다.",
        "모니터링은 연 1회 자체평가와 3년 주기 외부평가를 겹쳐 두는 편이 부담이 적습니다.",
        "지자체 담당 인력은 기존 인력의 겸직으로 시작하고, 교육 이수 요건을 함께 두는 것을 권합니다.",
        "결론은 참여 규정을 상위 계획의 의무 조항으로 올리고, 시행령에 최소 요건을 두는 방향으로 한 문장 정리하는 것이 좋겠습니다.",
    ]
    for a in answers[:3]:
        pg.wait_for_timeout(900)
        if pg.is_visible("#answer-input"):
            pg.fill("#answer-input", a)
            pg.click("#btn-submit")
            pg.wait_for_timeout(1500)
    pg.wait_for_timeout(800)
    report["checks"]["finish_visible"] = pg.is_visible("#btn-finish")
    if pg.is_visible("#btn-finish"):
        pg.click("#btn-finish")
    pg.wait_for_timeout(4000)
    report["checks"]["view_after_interview"] = pg.evaluate("() => location.hash")
    shot(pg, "responder-output-ko.png")
    scan_forbidden(pg, "output-ko")
    report["checks"]["output_sub"] = pg.inner_text(".output-sub") if pg.query_selector(".output-sub") else ""
    report["checks"]["output_formTitle"] = pg.inner_text(".aside-title") if pg.query_selector(".aside-title") else ""
    report["checks"]["tone_switch"] = pg.is_visible('[data-tone="academic"]')
    if pg.query_selector('[data-tone="academic"]'):
        pg.click('[data-tone="academic"]')
        pg.wait_for_timeout(900)
        shot(pg, "responder-output-academic-ko.png")

    # download menu + real .docx
    pg.click("#btn-download")
    pg.wait_for_timeout(500)
    shot(pg, "responder-download-menu-ko.png", full=False)
    with pg.expect_download() as dl:
        pg.click('[data-dl="docx"]')
    d = dl.value
    dpath = os.path.join(OUT, TAG + "reply-ko.docx")
    d.save_as(dpath)
    report["checks"]["docx"] = dpath
    ctx.close()

    # ── 3 · responder mobile 390, ja ─────────────────────────────
    ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    wire_errors(pg, "responder-ja-mobile")
    pg.goto(URL + "?lang=ja#/start")
    pg.wait_for_timeout(800)
    shot(pg, "start-mobile-ja.png", full=False)
    scan_forbidden(pg, "start-ja")
    report["checks"]["footer_ja"] = pg.inner_text(".footer-ver")
    pg.goto(URL + "?lang=ja#/send")
    pg.wait_for_timeout(700)
    pg.click('#preset-grid .preset[data-preset="policy"]')
    pg.wait_for_timeout(3200)
    shot(pg, "requester-mobile-ja.png")
    scan_forbidden(pg, "send-ja")
    report["checks"]["drop_sub_ja"] = pg.inner_text(".drop-sub")
    ctx.close()

    # ── 4 · footer / version in four languages ───────────────────
    ctx = b.new_context(viewport={"width": 1440, "height": 900})
    pg = ctx.new_page()
    for lang in ("ko", "en", "ja", "zh"):
        pg.goto(URL + f"?lang={lang}#/start")
        pg.wait_for_timeout(600)
        report["checks"]["footer_" + lang] = pg.inner_text(".footer-ver")
        report["checks"]["badge_" + lang] = pg.inner_text(".brand-badge")
        scan_forbidden(pg, "start-" + lang)
        shot(pg, f"start-{lang}.png", full=False)
    # english requester screen
    pg.goto(URL + "?lang=en#/send")
    pg.wait_for_timeout(700)
    pg.click('#preset-grid .preset[data-preset="policy"]')
    pg.wait_for_timeout(3200)
    shot(pg, "requester-step2-en.png")
    scan_forbidden(pg, "send-en")
    report["checks"]["drop_sub_en"] = pg.inner_text(".drop-sub")
    report["checks"]["track1i_en"] = pg.inner_text(".tk-body i")
    ctx.close()
    b.close()

report["ok"] = not report["forbidden_hits"] and not report["errors"]
print(json.dumps(report, ensure_ascii=False, indent=1))
with open(os.path.join(OUT, TAG + "report.json"), "w", encoding="utf-8") as f:
    json.dump(report, f, ensure_ascii=False, indent=1)
