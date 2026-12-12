#!/usr/bin/env python3
"""Promo / evidence shots taken from the LIVE site (GitHub Pages).

Writes qa/promo_*.png and refreshes downloads/voxconsult_fb/01~03.
"""
import json, os, shutil
os.environ.setdefault("LD_LIBRARY_PATH", "/workspace/.chromelibs/root/usr/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

ROOT = "/workspace/work/voxconsult"
QA = os.path.join(ROOT, "qa")
FB = "/workspace/downloads/voxconsult_fb"
BASE = "https://beanalogue.github.io/voxconsult/"
OVER = """() => ({ h: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  bad: Array.from(document.querySelectorAll('body *'))
    .filter(el => getComputedStyle(el).position !== 'fixed' && !el.closest('.drawer'))
    .filter(el => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
    .slice(0,5).map(el => el.tagName + '.' + (el.className||'').toString().split(' ')[0]) })"""

report = {}
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    # 1 · requester desktop (EN, STEP 1 parsed + STEP 2 review + invite PIN)
    ctx = b.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    pg = ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.goto(BASE + "?lang=en#/send")
    pg.wait_for_timeout(2500)
    pg.click('#preset-grid .preset[data-preset="policy"]')
    pg.wait_for_timeout(3200)
    pg.click("#btn-issue")
    pg.wait_for_timeout(3000)
    pg.evaluate("() => window.scrollTo(0,0)")
    pg.wait_for_timeout(300)
    pg.screenshot(path=os.path.join(QA, "promo_requester_desktop.png"), full_page=True)
    report["requester_desktop"] = pg.evaluate(OVER)
    report["requester_desktop"]["errors"] = errs[:3]
    ctx.close()

    # 2 · responder desktop (EN, STEP 0 briefing)
    ctx = b.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    pg = ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.goto(BASE + "?lang=en#/reply")
    pg.wait_for_timeout(2000)
    for i, ch in enumerate("482913"):
        pg.fill(f"#pin-inputs input:nth-child({i+1})", ch)
    pg.click("#btn-pin")
    pg.wait_for_timeout(4500)
    pg.evaluate("() => window.scrollTo(0,0)")
    pg.wait_for_timeout(300)
    pg.screenshot(path=os.path.join(QA, "promo_responder_desktop.png"), full_page=True)
    report["responder_desktop"] = pg.evaluate(OVER)
    report["responder_desktop"]["errors"] = errs[:3]
    ctx.close()

    # 3 · mobile 390 · Japanese + the blind cross-language view
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                        is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.goto(BASE + "?lang=ja#/reply")
    pg.wait_for_timeout(2000)
    for i, ch in enumerate("482913"):
        pg.fill(f"#pin-inputs input:nth-child({i+1})", ch)
    pg.click("#btn-pin")
    pg.wait_for_timeout(6000)
    pg.evaluate("() => window.scrollTo(0,0)")
    pg.wait_for_timeout(300)
    pg.screenshot(path=os.path.join(QA, "promo_mobile_multilingual.png"), full_page=False)
    report["mobile_ja"] = pg.evaluate(OVER)
    report["mobile_ja"]["errors"] = errs[:3]
    ctx.close()
    b.close()

os.makedirs(FB, exist_ok=True)
pairs = [("promo_requester_desktop.png", "01_voxconsult_requester_desktop.png"),
         ("promo_responder_desktop.png", "02_voxconsult_responder_desktop.png"),
         ("promo_mobile_multilingual.png", "03_voxconsult_mobile_multilingual.png")]
for src, dst in pairs:
    shutil.copyfile(os.path.join(QA, src), os.path.join(FB, dst))
print(json.dumps(report, ensure_ascii=False, indent=1))
