#!/usr/bin/env python3
"""QA for the Stage 0 opening briefing: 1440 + 390 screenshots, console errors.

Checks that the studio opens on the background briefing instead of Q.01,
that '배경·자료 더 물어보기' answers a follow-up, and that '첫 질문 시작'
reveals Q.01 for all three sample scenarios.
"""
import functools
import http.server
import socketserver
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "web"
QA = ROOT / "qa"
QA.mkdir(exist_ok=True)
PREFIX = sys.argv[1] if len(sys.argv) > 1 else "local"


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    handler = functools.partial(Handler, directory=str(WEB))
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f"http://127.0.0.1:{httpd.server_address[1]}/"


def main():
    httpd, base = serve()
    errors, failed = [], []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
        page = ctx.new_page()
        page.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.on("requestfailed", lambda r: failed.append(f"{r.url} :: {r.failure}"))

        page.goto(base, wait_until="networkidle")
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(500)

        # enter studio via the 10-minute demo button as a visitor would
        page.locator('[data-demo="policy"]').first.click()
        page.wait_for_selector("#view-studio.is-active")
        page.wait_for_timeout(700)

        assert page.locator("#opening-card").is_visible(), "opening card not visible"
        assert not page.locator("#question-card").is_visible(), "Q.01 card leaked before briefing"
        assert not page.locator("#answer-box").is_visible(), "answer box leaked before briefing"
        print("opening title:", page.locator(".opening-title").inner_text().replace("\n", " "))
        print("why paragraphs:", page.locator("#opening-why p").count())
        print("context points:", page.locator("#opening-context li").count())
        print("agenda items:", page.locator("#opening-agenda li").count())
        print("coverage count at step 0:", page.locator("#cov-count").inner_text())
        page.screenshot(path=str(QA / f"{PREFIX}-desktop-01-opening.png"), full_page=True)

        # ask a follow-up
        page.locator("#btn-ask-toggle").click()
        page.wait_for_selector("#opening-ask:not([hidden])")
        page.locator(".ask-chip").first.click()
        page.wait_for_selector(".ask-a:not(.is-typing)", timeout=4000)
        page.wait_for_timeout(400)
        print("ask answer chars:", len(page.locator(".ask-a").last.inner_text()))
        page.screenshot(path=str(QA / f"{PREFIX}-desktop-02-opening-ask.png"), full_page=True)

        # free-text question
        page.fill("#ask-input", "회신기한이 언제까지인가요?")
        page.locator("#btn-ask-send").click()
        page.wait_for_timeout(900)
        print("thread items:", page.locator(".ask-q").count())
        print("deadline answer:", page.locator(".ask-a").last.inner_text()[:70].replace("\n", " "))

        # begin the interview
        page.locator("#btn-begin").click()
        page.wait_for_timeout(900)
        assert page.locator("#question-card").is_visible(), "Q.01 card did not appear"
        assert not page.locator("#opening-card").is_visible(), "opening card still visible"
        print("q01:", page.locator("#q-text").inner_text()[:50])
        print("stage chip:", page.locator("#s-stage").inner_text())
        print("coverage count:", page.locator("#cov-count").inner_text())
        page.screenshot(path=str(QA / f"{PREFIX}-desktop-03-q01.png"), full_page=True)

        # answer one question to check the stream still works
        page.fill("#answer-input", "권고로 두면 지자체가 하지 않아도 그만이라 편차가 남습니다. 의무로 가려면 시행령 근거를 먼저 보강해야 합니다.")
        page.locator("#btn-submit").click()
        page.wait_for_selector(".probe", timeout=3000)
        page.wait_for_timeout(400)
        print("bubble count:", page.locator(".bubble").count())
        ctx.close()

        # other presets must each carry their own briefing
        for key in ("research", "industry"):
            c = browser.new_context(viewport={"width": 1440, "height": 900})
            pg = c.new_page()
            pg.on("pageerror", lambda e: errors.append(f"{key} pageerror: {e}"))
            pg.goto(base, wait_until="networkidle")
            pg.wait_for_timeout(400)
            pg.locator(f'.preset[data-preset="{key}"]').click()
            pg.wait_for_selector("#view-studio.is-active")
            pg.wait_for_timeout(600)
            print(key, "| title:", pg.locator(".opening-title").inner_text().replace("\n", " ")[:30],
                  "| ctx:", pg.locator("#opening-context li").count(),
                  "| q01 hidden:", not pg.locator("#question-card").is_visible())
            pg.screenshot(path=str(QA / f"{PREFIX}-desktop-opening-{key}.png"), full_page=True)
            c.close()

        # mobile
        m = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1,
                                is_mobile=True, has_touch=True)
        mp = m.new_page()
        mp.on("console", lambda msg: errors.append(f"m-console {msg.type}: {msg.text}") if msg.type == "error" else None)
        mp.on("pageerror", lambda e: errors.append(f"m-pageerror: {e}"))
        mp.goto(base, wait_until="networkidle")
        mp.evaluate("document.fonts.ready")
        mp.wait_for_timeout(400)
        mp.locator('[data-demo="policy"]').first.click()
        mp.wait_for_selector("#view-studio.is-active")
        mp.wait_for_timeout(700)
        mp.screenshot(path=str(QA / f"{PREFIX}-mobile-01-opening.png"), full_page=True)
        overflow = mp.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        print("mobile overflow px:", overflow)
        mp.locator("#btn-ask-toggle").click()
        mp.wait_for_timeout(400)
        mp.screenshot(path=str(QA / f"{PREFIX}-mobile-02-opening-ask.png"), full_page=True)
        mp.locator("#btn-begin").click()
        mp.wait_for_timeout(800)
        print("mobile after begin · q01 visible:", mp.locator("#question-card").is_visible())
        mp.screenshot(path=str(QA / f"{PREFIX}-mobile-03-q01.png"), full_page=True)
        m.close()
        browser.close()
    httpd.shutdown()

    print("\nCONSOLE ERRORS:", len(errors))
    for e in errors[:10]:
        print("  -", e)
    print("FAILED REQUESTS:", len(failed))
    for f in failed[:6]:
        print("  -", f)
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
