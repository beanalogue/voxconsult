"""첫 화면(랜딩) 다국어 완역 검수 — KO·EN·JA.

usage:
  python3 qa/landing_check.py            # 로컬 web/index.html (file://)
  python3 qa/landing_check.py --live     # 라이브 GitHub Pages

측정:
  · 히어로 헤드라인·서브 설명·모드 카드 2종·HOW IT WORKS·패널 안내가 클릭 즉시 그 언어인지
  · 랜딩에 한국어가 남아 있는지 (이름 아바타 제외)
  · 가로 스크롤 0 · 콘솔 에러 0 · 데스크톱(1440)·모바일(390) 전체 페이지 렌더
"""
import asyncio, json, os, re, sys
from playwright.async_api import async_playwright

ROOT = "/workspace/work/voxconsult"
OUT = os.path.join(ROOT, "qa")
LIVE = "https://beanalogue.github.io/voxconsult/"
BASE = LIVE if "--live" in sys.argv else "file://" + ROOT + "/web/index.html"
TAG = "landing-live-" if "--live" in sys.argv else "landing-"

HANGUL = re.compile(r"[\uac00-\ud7a3]")
KO = {
    "h1": "서면자문을,\n10분의 인터뷰로.",
    "card1": "자문 보내기 · 취합",
    "card2": "자문 답하기 · 회신",
    "flow": "묻는 사람도, 답하는 사람도\n빈칸을 보지 않습니다",
    "panel": "한 기관이 5~10명에게 보낼 때",
}


def url_with(lang):
    sep = "&" if "?" in BASE else "?"
    return f"{BASE}{sep}lang={lang}"


async def read(page, sel):
    try:
        return (await page.inner_text(sel)).strip()
    except Exception:
        return ""


async def overflow(page):
    return await page.evaluate("""() => {
        const bad = Array.from(document.querySelectorAll('#view-start *'))
          .filter(el => getComputedStyle(el).position !== 'fixed')
          .filter(el => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
          .slice(0, 6)
          .map(el => el.tagName + '.' + (el.className || '').toString().split(' ')[0]);
        return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, offenders: bad };
    }""")


async def landing_text(page):
    return await page.evaluate("""() => {
        const t = el => el ? el.innerText.replace(/\\s+/g, ' ').trim() : '';
        // 이름 아바타(이·박·정·최)는 사람 이름이므로 번역 대상에서 뺀다.
        document.querySelectorAll('#view-start .avatar').forEach(el => el.dataset.skip = '1');
        const clone = document.getElementById('view-start').cloneNode(true);
        clone.querySelectorAll('[data-skip]').forEach(el => el.remove());
        return clone.innerText;
    }""")


async def run_ctx(browser, viewport, name, report, langs):
    errors, failed = [], []
    ctx = await browser.new_context(viewport=viewport)
    page = await ctx.new_page()
    page.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("requestfailed", lambda r: failed.append(f"{r.url} :: {r.failure}"))
    report[name] = {}
    for lang in langs:
        await page.goto(url_with(lang))
        await page.wait_for_timeout(900)
        d = {}
        d["html_lang"] = await page.evaluate("() => document.documentElement.lang")
        d["active_lang_btn"] = await page.evaluate(
            "() => (document.querySelector('.topbar [data-lang].is-active') || {}).dataset?.lang")
        d["h1"] = await read(page, "#view-start .hero h1")
        d["lede"] = await read(page, "#view-start .hero .lede")
        d["cta"] = await read(page, "#view-start .hero-cta")
        d["trust"] = await read(page, "#view-start .trust")
        d["diagram"] = await read(page, "#view-start .mode-diagram")
        d["card1"] = await read(page, '#view-start .mode-card[data-mode-card="requester"]')
        d["card2"] = await read(page, '#view-start .mode-card[data-mode-card="responder"]')
        d["flow"] = await read(page, "#view-start .flow")
        d["panel"] = await read(page, "#view-start .panel-teaser")
        d["footer"] = await read(page, "footer")
        body = await landing_text(page)
        d["hangul_lines"] = [ln.strip() for ln in body.split("\n")
                             if HANGUL.search(ln)][:12]
        d["hangul_count"] = len(HANGUL.findall(body))
        d["overflow"] = await overflow(page)
        d["title"] = await page.title()
        await page.screenshot(path=os.path.join(OUT, f"{TAG}{lang}-{name}.png"), full_page=True)
        report[name][lang] = d
    report[f"_{name}_errors"] = errors
    report[f"_{name}_failed"] = [f for f in failed if "fonts.googleapis" not in f and "jsdelivr" not in f]
    await ctx.close()


async def main():
    report = {}
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=["--no-sandbox", "--font-render-hinting=none", "--lang=ko-KR"])
        await run_ctx(browser, {"width": 1440, "height": 900}, "desktop", report, ["ko", "en", "ja"])
        await run_ctx(browser, {"width": 390, "height": 844}, "mobile", report, ["ko", "en", "ja"])
        await browser.close()

    name = "landing_report_live.json" if "--live" in sys.argv else "landing_report.json"
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=1)

    # 요약
    bad = []
    for vp in ("desktop", "mobile"):
        for lang in ("ko", "en", "ja"):
            d = report[vp][lang]
            flag = ""
            if d["overflow"]["sw"] > d["overflow"]["cw"] + 1:
                flag += f" overflow={d['overflow']}"
            if lang == "ko":
                if d["h1"] != KO["h1"]:
                    flag += f" ko-h1-changed={d['h1']!r}"
            else:
                if d["hangul_count"]:
                    flag += f" hangul={d['hangul_lines']}"
                if d["html_lang"] != lang:
                    flag += f" html_lang={d['html_lang']}"
            if d["active_lang_btn"] != lang:
                flag += f" active={d['active_lang_btn']}"
            print(f"{vp:7s} {lang}: h1={d['h1'].replace(chr(10),' / ')!r}{flag}")
        print(f"  console errors={report[f'_{vp}_errors']} failed={report[f'_{vp}_failed']}")
        if report[f"_{vp}_errors"] or report[f"_{vp}_failed"]:
            bad.append(vp)
    print("REPORT:", os.path.join(OUT, name))
    return 1 if bad else 0


asyncio.run(main())
