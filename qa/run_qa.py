#!/usr/bin/env python3
"""Local QA for the voxconsult prototype: 1440 + 390 screenshots, console errors."""
import functools
import http.server
import socketserver
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "web"
QA = ROOT / "qa"
QA.mkdir(exist_ok=True)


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
        page.wait_for_timeout(600)

        # guard: font families actually applied
        serif = page.evaluate("getComputedStyle(document.querySelector('.hero h1')).fontFamily")
        print("hero font:", serif)

        page.screenshot(path=str(QA / "desktop-01-start.png"), full_page=True)
        print("start:", page.title(), "| presets:", page.locator(".preset").count())

        # expert role landing
        page.locator('.role-switch button[data-role="expert"]').click()
        page.wait_for_timeout(350)
        page.screenshot(path=str(QA / "desktop-01b-expert.png"), full_page=True)
        page.locator('.role-switch button[data-role="requester"]').click()
        page.wait_for_timeout(250)

        # enter studio via preset
        page.locator('.preset[data-preset="policy"]').click()
        page.wait_for_selector("#view-studio.is-active")
        page.wait_for_timeout(900)
        page.screenshot(path=str(QA / "desktop-02-studio.png"), full_page=True)
        print("studio step 0:", page.locator(".opening-title").inner_text().replace("\n", " ")[:50])
        page.locator("#btn-begin").click()
        page.wait_for_selector("#question-card:not([hidden])")
        page.wait_for_timeout(600)
        page.screenshot(path=str(QA / "desktop-02b-question.png"), full_page=True)
        print("studio q:", page.locator("#q-text").inner_text()[:60])

        # reference drawer
        page.locator("#btn-refs").click()
        page.wait_for_selector('#drawer[aria-hidden="false"]')
        page.wait_for_timeout(500)
        page.screenshot(path=str(QA / "desktop-03-drawer.png"))
        page.locator('#drawer [data-close]').last.click()
        page.wait_for_timeout(300)

        # answer one question, show analysis
        page.fill("#answer-input", "권고로 두면 지자체가 하지 않아도 그만이라 편차가 그대로 남습니다. 의무로 가려면 시행령 근거를 먼저 보강하고, 지침은 단계적으로 강화하는 것이 현실적입니다.")
        page.locator("#btn-submit").click()
        page.wait_for_selector(".probe", timeout=3000)
        page.wait_for_timeout(600)
        # viewport shot while the probe is in view (sticky header stays at top)
        page.locator("#question-card").scroll_into_view_if_needed()
        page.wait_for_timeout(300)
        page.screenshot(path=str(QA / "desktop-04-analysis.png"))
        page.evaluate("window.scrollTo({top:0})")
        print("probe:", page.locator(".probe .probe-head").first.inner_text())

        # finish the rest quickly
        page.locator("#btn-submit").click()  # advance
        for _ in range(6):
            if page.locator("#view-output.is-active").count():
                break
            if page.locator("#assembling, .assemble.is-open").count():
                page.wait_for_selector("#view-output.is-active", timeout=10000)
                break
            page.fill("#answer-input", "현장의 편차와 행정 부담을 함께 고려하면, 의무 전환에 유예와 광역 지원을 붙이는 방식이 가장 현실적이라고 봅니다. 예산은 기존 용역 항목 조정으로 흡수할 수 있습니다.")
            page.locator("#btn-submit").click()
            page.wait_for_timeout(150)
            page.locator("#btn-submit").click()
            page.wait_for_timeout(250)
        page.wait_for_selector("#view-output.is-active", timeout=12000)
        page.wait_for_timeout(700)
        page.screenshot(path=str(QA / "desktop-05-output.png"), full_page=True)
        print("output sections:", page.locator(".paper-section").count())

        # tone + bundle
        page.locator('#tone-switch button[data-tone="brief"]').click()
        page.locator(".switch-label").click()
        page.wait_for_timeout(400)
        page.screenshot(path=str(QA / "desktop-06-output-bundle.png"), full_page=True)
        print("bundle tables:", page.locator(".bundle table").count())

        # panel
        page.goto(base + "#/panel", wait_until="networkidle")
        page.wait_for_selector("#view-panel.is-active")
        page.wait_for_timeout(500)
        page.screenshot(path=str(QA / "desktop-07-panel.png"), full_page=True)
        print("panel issues:", page.locator(".issue").count())
        ctx.close()

        # ── mobile ──
        m = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1, is_mobile=True, has_touch=True)
        mp = m.new_page()
        mp.on("console", lambda msg: errors.append(f"m-console {msg.type}: {msg.text}") if msg.type == "error" else None)
        mp.on("pageerror", lambda e: errors.append(f"m-pageerror: {e}"))
        mp.goto(base, wait_until="networkidle")
        mp.evaluate("document.fonts.ready")
        mp.wait_for_timeout(500)
        mp.screenshot(path=str(QA / "mobile-01-start.png"), full_page=True)

        mp.locator('.preset[data-preset="policy"]').click()
        mp.wait_for_selector("#view-studio.is-active")
        mp.wait_for_timeout(800)
        mp.screenshot(path=str(QA / "mobile-02-studio.png"), full_page=True)
        mp.locator("#btn-begin").click()
        mp.wait_for_selector("#question-card:not([hidden])")
        mp.wait_for_timeout(500)
        mp.screenshot(path=str(QA / "mobile-02b-question.png"), full_page=True)
        # horizontal overflow check
        overflow = mp.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        print("mobile overflow px:", overflow)

        mp.locator("#btn-refs-2").click()
        mp.wait_for_selector('#drawer[aria-hidden="false"]')
        mp.wait_for_timeout(400)
        mp.screenshot(path=str(QA / "mobile-03-drawer.png"))
        mp.locator('#drawer [data-close]').last.click()

        mp.goto(base + "#/output", wait_until="networkidle")
        mp.wait_for_selector("#view-output.is-active", timeout=12000)
        mp.wait_for_timeout(1200)
        mp.screenshot(path=str(QA / "mobile-04-output.png"), full_page=True)
        m.close()
        browser.close()
    httpd.shutdown()

    print("\nCONSOLE ERRORS:", len(errors))
    for e in errors[:12]:
        print("  -", e)
    print("FAILED REQUESTS:", len(failed))
    for f in failed[:8]:
        print("  -", f)
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
