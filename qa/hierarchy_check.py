#!/usr/bin/env python3
"""v0.4 hierarchy pass — local capture + overflow probe.

Run:  python3 qa/hierarchy_check.py            (local web/index.html)
      python3 qa/hierarchy_check.py --live     (GitHub Pages)
"""
import json, os, sys
os.environ.setdefault("LD_LIBRARY_PATH", "/workspace/.chromelibs/root/usr/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOCAL = "file://" + os.path.join(ROOT, "web", "index.html")
LIVE = "https://beanalogue.github.io/voxconsult/"
url = LIVE if "--live" in sys.argv else LOCAL
tag = "live-" if url == LIVE else "local-"
OUT = os.path.join(ROOT, "qa")

OVERFLOW_JS = """() => {
  const skip = ['.drawer', '.drawer-panel', '.drawer-head', '.drawer-note', '.drawer-tabs', '.drawer-body', '.drawer-foot', '.issue table', '.issue'];
  const bad = Array.from(document.querySelectorAll('body *'))
    .filter(el => !skip.some(s => el.closest(s)) && getComputedStyle(el).position !== 'fixed')
    .filter(el => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
    .slice(0, 8)
    .map(el => el.tagName + '.' + (el.className || '').toString().split(' ')[0] + ':' + Math.round(el.getBoundingClientRect().right));
  return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
           hscroll: document.documentElement.scrollWidth - document.documentElement.clientWidth, offenders: bad };
}"""

FONT_JS = """() => {
  const g = (sel) => { const el = document.querySelector(sel); if (!el) return null;
    const s = getComputedStyle(el); return { size: s.fontSize, weight: s.fontWeight, lh: s.lineHeight }; };
  return {
    reqTitle: g('#view-send .mode-head h2'),
    stepTitle: g('#view-send .work-head h3'),
    dropTitle: g('.drop-title'),
    dropIcon: (() => { const el = document.querySelector('.drop-icon'); if (!el) return null;
      const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; })(),
    pin: g('.invite-pin strong'),
    presetH4: g('.preset h4'),
    btn: g('.work-panel .btn-primary'),
    sessionTitle: g('#s-title'),
    hostLine: g('#host-line'),
    hostFigure: (() => { const el = document.querySelector('.host-figure'); if (!el) return null;
      const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; })(),
    qText: g('#q-text'),
    openingTitle: g('#opening-title'),
    hostName: g('.host-name b'),
    note: g('#opening-foot') || g('.opening-foot'),
  };
}"""

report = {"url": url}


def capture(page, name, full=True):
    page.evaluate("() => window.scrollTo(0, 0)")
    page.wait_for_timeout(220)
    page.screenshot(path=os.path.join(OUT, tag + name), full_page=full)


with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required",
                                "--font-render-hinting=none"])

    # ── 1 · requester desktop (STEP 1 filled + STEP 2 review + invite) ──
    ctx = b.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    pg = ctx.new_page()
    errs = []
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(url + "#/send")
    pg.wait_for_timeout(800)
    capture(pg, "hier-requester-desktop-empty.png")
    pg.click('#preset-grid .preset[data-preset="policy"]')
    pg.wait_for_timeout(3200)   # let the "code accepted" toast clear before the shot
    pg.click('#btn-issue')
    pg.wait_for_timeout(2600)
    capture(pg, "hier-requester-desktop.png")
    report["requester_desktop"] = pg.evaluate(OVERFLOW_JS)
    report["fonts_requester"] = pg.evaluate(FONT_JS)
    report["requester_desktop"]["errors"] = errs[:4]

    # invite block visible?
    report["invite_visible"] = pg.is_visible("#send-invite")
    ctx.close()

    # ── 2 · responder desktop: PIN → STEP 0 → Q1 ────────────────────
    ctx = b.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    pg = ctx.new_page()
    errs = []
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(url + "#/reply")
    pg.wait_for_timeout(800)
    capture(pg, "hier-responder-entry-desktop.png")
    for i, ch in enumerate("482913"):
        pg.fill(f"#pin-inputs input:nth-child({i+1})", ch)
    pg.click("#btn-pin")
    pg.wait_for_timeout(4200)   # PIN toast + host greeting settle
    capture(pg, "hier-responder-step0-desktop.png")
    report["responder_step0"] = pg.evaluate(OVERFLOW_JS)
    pg.click("#btn-begin")
    pg.wait_for_timeout(2600)
    capture(pg, "hier-responder-q1-desktop.png")
    report["responder_q1"] = pg.evaluate(OVERFLOW_JS)
    report["fonts_responder"] = pg.evaluate(FONT_JS)
    report["responder_q1"]["errors"] = errs[:4]
    ctx.close()

    # ── 3 · mobile 390 · ja ─────────────────────────────────────────
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1,
                        is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    errs = []
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(url + "?lang=ja#/reply")
    pg.wait_for_timeout(900)
    capture(pg, "hier-responder-mobile-ja-entry.png", full=False)
    for i, ch in enumerate("482913"):
        pg.fill(f"#pin-inputs input:nth-child({i+1})", ch)
    pg.click("#btn-pin")
    pg.wait_for_timeout(4200)
    capture(pg, "hier-responder-mobile-ja-step0.png", full=False)
    report["mobile_step0"] = pg.evaluate(OVERFLOW_JS)
    report["fonts_mobile"] = pg.evaluate(FONT_JS)
    capture(pg, "hier-responder-mobile-ja-step0-full.png")
    report["mobile_step0"]["errors"] = errs[:4]
    ctx.close()

    # ── 4 · mobile 390 · ko requester ──────────────────────────────
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1,
                        is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.goto(url + "#/send")
    pg.wait_for_timeout(800)
    pg.click('#preset-grid .preset[data-preset="policy"]')
    pg.wait_for_timeout(3200)
    capture(pg, "hier-requester-mobile.png")
    report["requester_mobile"] = pg.evaluate(OVERFLOW_JS)
    ctx.close()
    b.close()

print(json.dumps(report, ensure_ascii=False, indent=1))
