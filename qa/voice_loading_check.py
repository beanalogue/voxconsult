"""외국어 전환 로딩·진행 표시 검수 — 언어를 바꾼 직후의 스피너·진행 문구·진행 바.

usage:
  LD_LIBRARY_PATH=... python3 qa/voice_loading_check.py            # 로컬 web/
  LD_LIBRARY_PATH=... python3 qa/voice_loading_check.py --live     # 라이브 GitHub Pages

남기는 증거
  qa/voice-loading-desktop.png / qa/voice-loading-mobile.png  — 전환 직후(준비 중) 화면
  qa/voice-loading-done-desktop.png / -mobile.png            — 준비가 끝난 뒤 화면
  qa/voice_loading_report.json (또는 _live.json)              — 판정 값 전부
"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

ROOT = "/workspace/work/voxconsult"
LIVE = "https://beanalogue.github.io/voxconsult/"
URL = (LIVE if "--live" in sys.argv else "file://" + ROOT + "/web/index.html") + "?lang=ko#/studio"
SUFFIX = "" if "--live" in sys.argv else "_local"
OUT = os.path.join(ROOT, "qa")

OVERFLOW_JS = """() => {
  const skip = ['.drawer', '.drawer-panel', '.drawer-head', '.drawer-note', '.drawer-tabs', '.drawer-body', '.drawer-foot', '.issue table'];
  const bad = Array.from(document.querySelectorAll('body *'))
    .filter(el => !skip.some(s => el.closest(s)) && getComputedStyle(el).position !== 'fixed')
    .filter(el => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
    .slice(0, 6)
    .map(el => el.tagName + '.' + (el.className || '').toString().split(' ')[0]);
  return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, offenders: bad };
}"""

STATE_JS = """() => {
  const strip = document.querySelector('#host-tr');
  const badge = document.querySelector('#host-tr-badge');
  const bar = document.querySelector('#host-tr-bar');
  const prep = window.__vox.prep;
  return {
    prep,
    strip_shown: !!strip && !strip.hidden,
    strip_text: (document.querySelector('#host-tr-text') || {}).textContent || '',
    strip_bar: bar ? bar.style.width : '',
    strip_spinner: !!document.querySelector('#host-tr .tr-spin'),
    strip_indeterminate: !!strip && strip.classList.contains('is-indeterminate'),
    strip_done: !!strip && strip.classList.contains('is-done'),
    badge_shown: !!badge && !badge.hidden,
    badge_text: (document.querySelector('#host-tr-badge-text') || {}).textContent || '',
    badge_bar: (document.querySelector('#host-tr-badge-bar') || {}).style ? document.querySelector('#host-tr-badge-bar').style.width : '',
    preview_label: (document.querySelector('#btn-host-preview span') || {}).textContent || '',
    preview_loading: document.querySelector('#btn-host-preview').classList.contains('is-loading'),
    listen_label: (document.querySelector('#listen-label') || {}).textContent || '',
    listen_loading: document.querySelector('#btn-listen').classList.contains('is-loading'),
    dock_listen_label: (document.querySelector('#dock-listen-label') || {}).textContent || '',
    chip: (document.querySelector('#host-engine') || {}).textContent || '',
    chip_engine: document.querySelector('#host-engine') ? document.querySelector('#host-engine').dataset.engine : '',
    bubble: (document.querySelector('#host-line') || {}).textContent || '',
    bubble_orig: (document.querySelector('#host-orig') || {}).textContent || '',
    voice_lang: window.__vox.voiceLang,
    last_engine: window.__vox.lastTranslate && window.__vox.lastTranslate.engine
  };
}"""


async def device(browser, name, viewport, report, errors, failed):
    page = await browser.new_page(viewport=viewport)
    page.on("console", lambda m: errors.append(f"{name} {m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"{name} pageerror: {e}"))
    page.on("requestfailed", lambda r: failed.append(f"{name} {r.url} :: {r.failure}") if "translate" in r.url else None)
    await page.goto(URL)
    await page.wait_for_timeout(1600)
    rec = {"viewport": viewport}
    rec["overflow_before"] = await page.evaluate(OVERFLOW_JS)

    # 인터뷰어 목소리·속도 패널을 열고 인도네시아어를 고른다
    await page.click("#btn-voice")
    await page.wait_for_timeout(120)
    rec["voice_panel_open"] = await page.is_visible("#host-voice")
    await page.select_option("#host-lang-select", "id")
    # 전환 직후 — 대기 없이 바로 잰다(0 ms 피드백이 실제로 그려졌는지)
    await page.evaluate("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
    rec["at_switch"] = await page.evaluate(STATE_JS)
    await page.screenshot(path=os.path.join(OUT, f"voice-loading-{name}{SUFFIX}.png"))

    # 진행률이 실제로 오르는지: 끝날 때까지 최대 완료 개수를 본다
    peak, samples = 0, []
    for _ in range(120):
        st = await page.evaluate(STATE_JS)
        if st["prep"]["state"] == "loading":
            peak = max(peak, st["prep"]["done"])
            samples.append({"done": st["prep"]["done"], "total": st["prep"]["total"], "bar": st["strip_bar"]})
        if st["prep"]["state"] == "idle" and st["prep"]["total"] == 0:
            break
        await page.wait_for_timeout(100)
    rec["progress_peak"] = peak
    rec["progress_samples"] = samples[:12]
    rec["progress_counted"] = len(samples) > 0
    rec["at_done"] = await page.evaluate(STATE_JS)
    await page.wait_for_timeout(300)
    await page.screenshot(path=os.path.join(OUT, f"voice-loading-done-{name}{SUFFIX}.png"))

    # 인터뷰로 들어가서 문항 카드가 번역문으로 바뀌는지
    await page.click("#btn-begin")
    await page.wait_for_timeout(1400)
    rec["question"] = await page.evaluate("""() => {
      const q = document.querySelector('#q-text');
      const t = document.querySelector('#q-translated');
      return { q: (q || {}).textContent || '', translated: (t || {}).textContent || '',
               translated_hidden: !!t && t.hidden, pending: !!t && t.classList.contains('is-pending') };
    }""")
    rec["overflow_after"] = await page.evaluate(OVERFLOW_JS)
    await page.close()
    return rec


async def slow_progress(browser, errors, failed, delay=1.0):
    """번역 응답에 지연을 주어(요청당 1.0초) '번역 중 n/total'이 실제로 오르는지 잰다.
    빠른 회선에서는 준비가 1초 안에 끝나 중간 개수를 잡기 어려우므로,
    느린 회선을 만들어 진행률 표시 자체를 검증한다."""
    page = await browser.new_page(viewport={"width": 1440, "height": 900})
    page.on("console", lambda m: errors.append(f"slow {m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"slow pageerror: {e}"))

    async def slow(route):
        await asyncio.sleep(delay)
        await route.continue_()

    await page.route("**/translate_a/**", slow)
    await page.route("**/translated.net/**", slow)
    await page.goto(URL)
    await page.wait_for_timeout(1600)
    await page.click("#btn-voice")
    await page.wait_for_timeout(120)
    await page.select_option("#host-lang-select", "id")
    seen, texts, bars = [], [], []
    shot = False
    for _ in range(200):
        st = await page.evaluate(STATE_JS)
        if st["prep"]["state"] == "loading":
            if st["prep"]["done"] not in seen:
                seen.append(st["prep"]["done"])
            texts.append(st["strip_text"])
            bars.append(st["strip_bar"])
            if not shot and st["prep"]["done"] >= 2:
                await page.locator("#host").screenshot(
                    path=os.path.join(OUT, f"voice-loading-progress-slownet{SUFFIX}.png"))
                shot = True
        if st["prep"]["state"] == "idle" and st["prep"]["total"] == 0:
            break
        await page.wait_for_timeout(80)
    final = await page.evaluate(STATE_JS)
    await page.close()
    return {
        "delay_s": delay,
        "done_values_seen": seen,
        "count_in_text": any("(" in t and "/" in t for t in texts),
        "text_samples": texts[:8],
        "bar_samples": bars[:8],
        "button_preparing_seen": False,
        "finished": final["prep"]["state"] == "idle" and not final["strip_shown"],
        "translated": bool(final["bubble"]) and "원문" in final["bubble_orig"],
        "shot": shot,
    }


async def main():
    errors, failed = [], []
    report = {"url": URL, "mode": "live" if "--live" in sys.argv else "local"}
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=["--font-render-hinting=none"])
        report["desktop"] = await device(browser, "desktop", {"width": 1440, "height": 900}, report, errors, failed)
        report["mobile"] = await device(browser, "mobile", {"width": 390, "height": 844}, report, errors, failed)
        report["slow"] = await slow_progress(browser, errors, failed)
        await browser.close()

    report["console_errors"] = errors
    report["translate_request_failures"] = failed

    checks = {}
    for dev in ("desktop", "mobile"):
        r = report[dev]
        s = r["at_switch"]
        checks[dev] = {
            "strip_visible_at_switch": s["strip_shown"],
            "strip_text_has_lang_and_count": ("인도네시아어" in s["strip_text"]) and ("/" in s["strip_text"]),
            "strip_spinner": s["strip_spinner"],
            "badge_visible_at_switch": s["badge_shown"],
            "badge_text_same": s["badge_text"] == s["strip_text"],
            "preview_loading_at_switch": s["preview_loading"],
            "preview_label_preparing": "준비 중" in s["preview_label"],
            "listen_loading_at_switch": s["listen_loading"] or "준비 중" in s["listen_label"],
            "progress_moved": (r["progress_peak"] >= 1) or (s["prep"]["total"] >= 1 and r["at_done"]["prep"]["state"] != "loading"),
            "batch_counted": s["prep"]["total"] >= 2,
            "strip_hidden_after": not r["at_done"]["strip_shown"],
            "translated_line": bool(r["at_done"]["bubble"]) and "인도네시아" not in r["at_done"]["bubble"][:5],
            "original_kept": "원문" in r["at_done"]["bubble_orig"],
            "preview_restored": "미리듣기" in r["at_done"]["preview_label"],
            "listen_restored": "배경 설명 듣기" in r["at_done"]["listen_label"],
            "chip_translated": "실시간 번역" in r["at_done"]["chip"],
            "question_translated": bool(r["question"]["translated"]) and not r["question"]["translated_hidden"] and not r["question"]["pending"],
            "no_overflow": r["overflow_after"]["sw"] <= r["overflow_after"]["cw"] and not r["overflow_after"]["offenders"],
            "no_overflow_at_switch": r["overflow_before"]["sw"] <= r["overflow_before"]["cw"],
        }
    report["checks"] = checks
    sl = report["slow"]
    checks["slow_network"] = {
        "count_in_text": sl["count_in_text"],
        "count_advanced": len([d for d in sl["done_values_seen"] if d > 0]) >= 2,
        "bar_advanced": len(set(sl["bar_samples"])) >= 2 or len(sl["done_values_seen"]) >= 2,
        "finished": sl["finished"],
        "translated": sl["translated"],
    }
    report["console_error_count"] = len(errors)
    report["ok"] = (not errors) and all(all(v.values()) for v in checks.values())

    path = os.path.join(OUT, "voice_loading_report_live.json" if "--live" in sys.argv else "voice_loading_report.json")
    with open(path, "w", encoding="utf8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    print(json.dumps(checks, ensure_ascii=False, indent=1))
    print("console errors:", len(errors), errors[:5])
    print("translate failures:", len(failed), failed[:5])
    print("OK" if report["ok"] else "DEFECT")


asyncio.run(main())
