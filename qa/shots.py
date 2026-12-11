#!/usr/bin/env python3
"""Screenshot pass for the landing/studio/output at 1440×900 and 390×844."""
import os, sys, json
os.environ.setdefault("LD_LIBRARY_PATH", "/workspace/.chromelibs/root/usr/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOCAL = "file://" + os.path.join(ROOT, "web", "index.html")
LIVE = "https://beanalogue.github.io/voxconsult/"
langs = sys.argv[1].split(",") if len(sys.argv) > 1 else ["ko"]
url = LIVE if "--live" in sys.argv else LOCAL
tag = "live-" if url == LIVE else ""
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    for lang in langs:
        for name, vp in (("desktop", {"width": 1440, "height": 900}), ("mobile", {"width": 390, "height": 844})):
            ctx = b.new_context(viewport=vp, device_scale_factor=1)
            pg = ctx.new_page()
            errs = []
            pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.goto(url + "?lang=" + lang)
            pg.wait_for_timeout(700)
            pg.screenshot(path=os.path.join(ROOT, "qa", f"{tag}ward-{lang}-{name}-start.png"), full_page=True)
            hs = pg.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
            pg.evaluate("() => document.querySelector('.mode-tabs button[data-mode=responder]').click()")
            pg.wait_for_timeout(500)
            pg.screenshot(path=os.path.join(ROOT, "qa", f"{tag}ward-{lang}-{name}-entry.png"), full_page=False)
            # PIN → studio
            for i, ch in enumerate("482913"):
                pg.fill(f"#pin-inputs input:nth-child({i+1})", ch)
            pg.click("#btn-pin")
            pg.wait_for_timeout(1200)
            pg.screenshot(path=os.path.join(ROOT, "qa", f"{tag}ward-{lang}-{name}-studio.png"), full_page=False)
            hs2 = pg.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
            pg.click("#btn-begin")
            pg.wait_for_timeout(1200)
            pg.screenshot(path=os.path.join(ROOT, "qa", f"{tag}ward-{lang}-{name}-q1.png"), full_page=False)
            hs3 = pg.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
            print(json.dumps({"lang": lang, "vp": name, "hscroll": [hs, hs2, hs3], "errors": errs[:4]}, ensure_ascii=False))
            ctx.close()
    b.close()
