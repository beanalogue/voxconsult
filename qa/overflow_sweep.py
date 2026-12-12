#!/usr/bin/env python3
"""v0.4 — overflow / error sweep across every view, 4 languages, 2 widths."""
import json, os, sys
os.environ.setdefault("LD_LIBRARY_PATH", "/workspace/.chromelibs/root/usr/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

BASE = "file:///workspace/work/voxconsult/web/index.html"
VIEWS = ["start", "send", "reply", "panel", "inbox", "studio", "output"]
OVER = """() => {
  const skip = ['.drawer','.drawer-panel','.issue'];
  const bad = Array.from(document.querySelectorAll('body *'))
    .filter(el => !skip.some(s => el.closest(s)) && getComputedStyle(el).position !== 'fixed')
    .filter(el => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
    .slice(0,6).map(el => el.tagName + '.' + (el.className||'').toString().split(' ')[0] + ':' + Math.round(el.getBoundingClientRect().right));
  return { h: document.documentElement.scrollWidth - document.documentElement.clientWidth, bad };
}"""
rows, errors = [], []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    for lang in ["ko", "en", "ja", "zh"]:
        for w, hh in ((1440, 900), (1024, 800), (390, 844)):
            ctx = b.new_context(viewport={"width": w, "height": hh},
                                is_mobile=(w < 500), has_touch=(w < 500), device_scale_factor=1)
            pg = ctx.new_page()
            errs = []
            pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
            pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
            pg.goto(f"{BASE}?lang={lang}#/start")
            pg.wait_for_timeout(700)
            for v in VIEWS:
                pg.goto(f"{BASE}?lang={lang}#/{v}")
                pg.goto(f"{BASE}?lang={lang}#/start")
                pg.wait_for_timeout(200)
                pg.evaluate(f"() => {{ location.hash = '#/{v}'; }}")
                pg.wait_for_timeout(900)
                r = pg.evaluate(OVER)
                rows.append({"lang": lang, "w": w, "view": v, **r})
            if errs:
                errors.append({"lang": lang, "w": w, "errs": errs[:3]})
            ctx.close()
    b.close()

bad = [r for r in rows if r["h"] > 0 or r["bad"]]
print(json.dumps({"checked": len(rows), "overflow_or_offenders": bad, "js_errors": errors}, ensure_ascii=False, indent=1))
