"""첫 화면 언어 전환 **클릭** 검수 — 사용자가 하는 그대로 KO → EN → JA.

usage:
  python3 qa/landing_click_check.py            # 로컬 web/index.html
  python3 qa/landing_click_check.py --live     # 라이브 GitHub Pages

상단 `KO · EN · JA` 버튼을 실제 클릭해, 클릭 직후 헤드라인·모드 카드·HOW IT WORKS가
그 언어로 바뀌는지와 랜딩에 한국어가 남지 않는지 확인하고 스크린샷을 남긴다.
"""
import asyncio, json, os, re, sys
from playwright.async_api import async_playwright

ROOT = "/workspace/work/voxconsult"
OUT = os.path.join(ROOT, "qa")
LIVE = "https://beanalogue.github.io/voxconsult/"
SRC = LIVE if "--live" in sys.argv else "file://" + ROOT + "/web/index.html"
TAG = "landing-click-live-" if "--live" in sys.argv else "landing-click-"

HANGUL = re.compile(r"[\uac00-\ud7a3]")
EXPECT = {
    "ko": {"h1": "서면자문을,", "card": "자문 보내기 · 취합", "flow": "빈칸을 보지 않습니다", "panel": "한 기관이 5~10명에게 보낼 때"},
    "en": {"h1": "A written consultation,", "card": "Send · collect", "flow": "ever faces a blank", "panel": "When one institution asks five to ten people"},
    "ja": {"h1": "書面諮問を、", "card": "諮問を送る・集約", "flow": "空欄を見ることはありません", "panel": "一つの機関が5〜10人に送るとき"},
}


async def read(page, sel):
    try:
        return (await page.inner_text(sel)).strip()
    except Exception:
        return ""


async def main():
    report = {}
    errors = []
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=["--no-sandbox", "--lang=ko-KR"])
        ctx = await browser.new_context(viewport={"width": 1440, "height": 900})
        page = await ctx.new_page()
        page.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        await page.goto(SRC + ("&" if "?" in SRC else "?") + "lang=ko")
        await page.wait_for_timeout(900)

        for lang in ("ko", "en", "ja"):
            if lang != "ko":
                await page.click(f'.topbar [data-lang="{lang}"]')
                await page.wait_for_timeout(450)
                await page.wait_for_timeout(2600)  # 언어 변경 토스트가 사라진 뒤 촬영
            d = {
                "html_lang": await page.evaluate("() => document.documentElement.lang"),
                "h1": await read(page, "#view-start .hero h1"),
                "card1_h2": await read(page, '#view-start .mode-card[data-mode-card="requester"] h2'),
                "card1_body": await read(page, '#view-start .mode-card[data-mode-card="requester"] .mode-steps'),
                "card2_body": await read(page, '#view-start .mode-card[data-mode-card="responder"] .mode-steps'),
                "flow_h2": await read(page, "#view-start .flow-head h2"),
                "panel_h2": await read(page, "#view-start .panel-teaser .teaser-copy h2"),
                "footer": await read(page, "footer p"),
            }
            body = await page.evaluate("""() => {
                const c = document.getElementById('view-start').cloneNode(true);
                c.querySelectorAll('.avatar').forEach(el => el.remove());
                return c.innerText;
            }""")
            d["hangul_count"] = len(HANGUL.findall(body))
            d["ok"] = all(EXPECT[lang][k] in v for k, v in {
                "h1": d["h1"], "card": d["card1_h2"], "flow": d["flow_h2"], "panel": d["panel_h2"]}.items())
            d["hangul_ok"] = (lang == "ko") or d["hangul_count"] == 0
            await page.screenshot(path=os.path.join(OUT, f"{TAG}{lang}.png"), full_page=True)
            report[lang] = d
        report["_errors"] = errors
        await ctx.close()
        await browser.close()

    name = "landing_click_report_live.json" if "--live" in sys.argv else "landing_click_report.json"
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    for lang in ("ko", "en", "ja"):
        d = report[lang]
        print(f"{lang}: expect-ok={d['ok']} hangul={d['hangul_count']} lang={d['html_lang']} "
              f"h1={d['h1'].replace(chr(10), ' / ')!r} card={d['card1_h2']!r}")
    print("console errors:", errors)
    bad = [l for l in ("ko", "en", "ja") if not (report[l]["ok"] and report[l]["hangul_ok"])] or errors
    print("REPORT:", os.path.join(OUT, name), "FAIL" if bad else "PASS")
    return 1 if bad else 0


asyncio.run(main())
