"""다국어 인터뷰(KO·EN·JA) 언어 전환 검수.

usage:
  python3 qa/lang_check.py                 # 로컬 file://
  python3 qa/lang_check.py --live          # 라이브 GitHub Pages

측정 항목 (언어별):
  · STEP 0 브리핑(인사말·배경·어젠다) 문장이 해당 언어인지
  · 인터뷰어 이름/역할/소개와 “ ” 말풍선 대사
  · Q.01 질문 본문·AI 가설
  · speechSynthesis.lang (en-US / ja-JP / ko-KR) · SpeechRecognition.lang
  · 가로 스크롤 0 · 콘솔 에러 0
  · 회신서 화면의 언어 배지 + 원문 대조 미리보기
"""
import asyncio, json, os, re, sys
from playwright.async_api import async_playwright

ROOT = "/workspace/work/voxconsult"
OUT = os.path.join(ROOT, "qa")
LIVE = "https://beanalogue.github.io/voxconsult/"
URL = (LIVE if "--live" in sys.argv else "file://" + ROOT + "/web/index.html")
TAG = "live-lang-" if "--live" in sys.argv else "lang-"

STUBS = """
(() => {
  window.__spoken = [];
  const FakeUtter = class { constructor(t) { this.text = t; } };
  Object.defineProperty(window, "SpeechSynthesisUtterance", { value: FakeUtter, configurable: true });
  const synth = {
    speaking: false, pending: false, paused: false,
    speak(u) { window.__spoken.push({ lang: u.lang, text: String(u.text || "").slice(0, 80) });
               setTimeout(() => { try { u.onend && u.onend({}); } catch (e) {} }, 15); },
    cancel() {}, pause() {}, resume() {},
    getVoices() { return []; },
    addEventListener() {}, removeEventListener() {}
  };
  Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
  window.__recLang = null;
  const FakeSR = class {
    constructor() { this.lang = ""; this.interimResults = false; this.maxAlternatives = 1; }
    start() { window.__recLang = this.lang; setTimeout(() => { try { this.onend && this.onend(); } catch (e) {} }, 15); }
    stop() {}
  };
  Object.defineProperty(window, "SpeechRecognition", { value: FakeSR, configurable: true });
})();
"""

HANGUL = re.compile(r"[\uac00-\ud7a3]")
KANA = re.compile(r"[\u3040-\u30ff]")


async def overflow(page):
    return await page.evaluate("""() => {
        const skip = ['.drawer', '.xl-body[hidden]'];
        const bad = Array.from(document.querySelectorAll('body *'))
          .filter(el => !skip.some(s => el.closest(s)) && getComputedStyle(el).position !== 'fixed')
          .filter(el => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
          .slice(0, 5)
          .map(el => el.tagName + '.' + (el.className || '').toString().split(' ')[0]);
        return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, offenders: bad };
    }""")


async def shot(page, name, full=True):
    await page.screenshot(path=os.path.join(OUT, TAG + name), full_page=full)


async def read(page, sel):
    try:
        return (await page.inner_text(sel)).strip()
    except Exception:
        return ""


def script_of(text):
    if KANA.search(text):
        return "ja"
    if HANGUL.search(text):
        return "ko"
    return "en"


async def run_lang(page, lang, report):
    await page.click(f'.topbar [data-lang="{lang}"]')
    await page.wait_for_timeout(450)
    d = {}
    d["stage"] = await read(page, "#s-stage")
    d["greet"] = await read(page, "#opening-greet")
    d["greet_bubble"] = await read(page, "#host-line")
    d["why"] = await read(page, "#opening-why p")
    d["agenda"] = await read(page, "#opening-agenda li:first-child .ag-field")
    d["listen_label"] = await read(page, "#listen-label")
    d["host_name"] = await read(page, "#host-name")
    d["host_role"] = await read(page, "#host-role")
    d["host_desc"] = await read(page, "#host-desc")
    d["state"] = await read(page, "#host-state-label")

    # 음성 입력 언어 (배경·자료 더 물어보기 마이크)
    await page.click("#btn-ask-toggle")
    await page.wait_for_timeout(150)
    await page.click("#btn-ask-mic")
    await page.wait_for_timeout(200)
    d["recognition_lang"] = await page.evaluate("() => window.__recLang")

    # TTS — Q.01 질문 읽기
    await page.evaluate("() => { window.__spoken = []; }")
    await page.click("#btn-begin")
    await page.wait_for_timeout(700)
    d["q_num"] = await read(page, "#q-num")
    d["q_field"] = await read(page, "#q-field")
    d["q_text"] = await read(page, "#q-text")
    d["q_guess"] = await read(page, "#guess-text")
    d["q_why"] = await read(page, "#q-why summary")
    await page.click("#btn-speak")
    await page.wait_for_timeout(350)
    spoken = await page.evaluate("() => window.__spoken.map(x => x.lang)")
    d["tts_lang"] = spoken[-1] if spoken else None
    d["speech_scripts"] = {
        "greet": script_of(d["greet"]),
        "bubble": script_of(d["greet_bubble"]),
        "why": script_of(d["why"]),
        "q_field": script_of(d["q_field"]),
        "q_text": script_of(d["q_text"]),
        "guess": script_of(d["q_guess"])
    }
    ov = await overflow(page)
    d["overflow"] = ov
    await shot(page, f"{lang}-01-studio-step0.png")

    # 답변 1건 → 회신서 조립 → 언어 배지·원문 대조
    await page.fill("#answer-input", {
        "ko": "참여의 법적 성격이 가장 크게 갈릴 지점입니다. 권고로 두면 지자체별 편차가 그대로 남고, 의무로 두려면 상위법 근거를 보강해야 합니다.",
        "en": "The legal nature of participation is where views divide most. Left advisory, variation between municipalities stays; made a duty, the parent-law basis has to be strengthened first.",
        "ja": "参加の法的性格が最も分かれる点です。勧告のままでは自治体ごとのばらつきが残り、義務にするには上位法の根拠を補強する必要があります。"
    }[lang])
    await page.click("#btn-submit")
    await page.wait_for_timeout(600)
    await shot(page, f"{lang}-02-question.png")
    await page.click("#btn-finish")
    await page.wait_for_timeout(2600)
    d["output_h2"] = await read(page, "#output-title, .output-head h2")
    d["xl_visible"] = await page.is_visible("#xl-strip")
    d["xl_title"] = await read(page, "#xl-title")
    d["xl_badges"] = await read(page, "#xl-badges")
    d["xl_note"] = await read(page, "#xl-note")
    if await page.is_visible("#btn-xl-toggle"):
        await page.click("#btn-xl-toggle")
        await page.wait_for_timeout(250)
        d["xl_items"] = await page.locator("#xl-list .xl-item").count()
        d["xl_first"] = await read(page, "#xl-list .xl-item:first-child")
        d["xl_open"] = True
    ov2 = await overflow(page)
    d["overflow_output"] = ov2
    await shot(page, f"{lang}-03-output.png")

    # 수신 결과 — 언어 배지
    await page.goto(URL + "#/inbox")
    await page.wait_for_timeout(500)
    d["inbox_badge"] = await read(page, ".rcard .lang-badge")
    d["inbox_cross"] = await read(page, ".rcard-cross")
    # a hash change keeps the finished interview in memory; reload so the next
    # language starts from STEP 0 again
    await page.goto(URL + "#/studio")
    await page.reload()
    await page.wait_for_timeout(900)

    report[lang] = d


async def run_viewport(browser, viewport, name, langs):
    errors, failed = [], []
    ctx = await browser.new_context(viewport=viewport)
    await ctx.add_init_script(STUBS)
    page = await ctx.new_page()
    page.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("requestfailed", lambda r: failed.append(f"{r.url} :: {r.failure}"))
    await page.goto(URL + "#/studio")
    await page.wait_for_timeout(1200)
    report = {}
    for lang in langs:
        await run_lang(page, lang, report)
    report["_console_errors"] = errors
    report["_request_failed"] = [
        f for f in failed if "fonts.googleapis" not in f and "jsdelivr" not in f
    ]
    await ctx.close()
    return report


async def main():
    report = {}
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=["--font-render-hinting=none", "--lang=ko-KR"])
        report["desktop"] = await run_viewport(browser, {"width": 1440, "height": 900}, "desktop", ["ko", "en", "ja"])
        report["mobile"] = await run_viewport(browser, {"width": 390, "height": 844}, "mobile", ["en", "ja"])
        await browser.close()

    with open(os.path.join(OUT, "lang_report.json" if not TAG.startswith("live") else "live_lang_report.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    print(json.dumps(report, ensure_ascii=False, indent=1))


asyncio.run(main())
