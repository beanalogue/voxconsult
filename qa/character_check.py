"""인터뷰어 캐릭터 3종 · 음성 프리셋 · 말풍선 검수.

usage:
  python3 qa/character_check.py                 # 로컬 file://
  python3 qa/character_check.py --live          # 라이브 GitHub Pages
"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

ROOT = "/workspace/work/voxconsult"
OUT = os.path.join(ROOT, "qa")
LIVE = "https://beanalogue.github.io/voxconsult/"
URL = (LIVE if "--live" in sys.argv else "file://" + ROOT + "/web/index.html")
TAG = "live-" if "--live" in sys.argv else ""

report = {}


async def overflow(page):
    return await page.evaluate("""() => {
        const skip = ['.drawer', '.drawer-panel', '.drawer-head', '.drawer-note', '.drawer-tabs', '.drawer-body', '.drawer-foot'];
        const bad = Array.from(document.querySelectorAll('body *'))
          .filter(el => !skip.some(s => el.closest(s)) && getComputedStyle(el).position !== 'fixed')
          .filter(el => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
          .slice(0, 5)
          .map(el => el.tagName + '.' + (el.className || '').toString().split(' ')[0]);
        return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, offenders: bad };
    }""")


async def shot(page, name, full=True):
    await page.screenshot(path=os.path.join(OUT, TAG + name), full_page=full)


async def main():
    errors, failed = [], []
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=["--font-render-hinting=none"])

        # ── 데스크톱 ────────────────────────────────────────────────
        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        page.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type == "error" else None)
        page.on("requestfailed", lambda r: failed.append(f"{r.url} :: {r.failure}"))
        await page.goto(URL + "?lang=ko#/studio")
        await page.wait_for_timeout(1500)

        report["host_visible"] = await page.is_visible("#host")
        report["host_char"] = await page.get_attribute("#host", "data-char")
        report["bubble_greeting"] = await page.inner_text("#host-line")
        report["card_greet_hidden"] = await page.evaluate(
            "() => getComputedStyle(document.querySelector('#view-studio .opening-greet')).display")
        report["figures"] = await page.locator("#host-figure svg").count()
        await shot(page, "char-desktop-01-opening.png")

        # 캐릭터 3종 전환 — 이름·역할·SVG가 바뀌고 localStorage에 남는지
        switches = {}
        for cid, name in (("haeun", "하은"), ("doyun", "도윤"), ("seojin", "서진")):
            await page.click(f'.host-pick[data-host="{cid}"]')
            await page.wait_for_timeout(240)
            switches[cid] = {
                "name": await page.inner_text("#host-name"),
                "role": await page.inner_text("#host-role"),
                "pressed": await page.get_attribute(f'.host-pick[data-host="{cid}"]', "aria-pressed"),
                "state": await page.get_attribute("#host", "data-state"),
                "bubble": (await page.inner_text("#host-line"))[:24],
                "hair_d": await page.evaluate(
                    "() => document.querySelector('#host-figure .hc-hair[d]')?.getAttribute('d')?.slice(0,18) || ''"),
            }
            await page.locator("#host-figure").screenshot(path=os.path.join(OUT, TAG + f"char-desktop-figure-{cid}.png"))
        report["switches"] = switches
        report["stored"] = await page.evaluate("() => localStorage.getItem('voxconsult.host.v1')")

        # speaking 상태 — 미리듣기
        await page.click("#btn-host-preview")
        await page.wait_for_timeout(450)
        report["preview_state"] = await page.get_attribute("#host", "data-state")
        report["preview_state_label"] = await page.inner_text("#host-state-label")
        report["preview_bubble"] = (await page.inner_text("#host-line"))[:40]
        report["preview_mouth"] = await page.evaluate(
            "() => getComputedStyle(document.querySelector('#host-figure .hc-mouth-open')).opacity")
        report["preview_wave"] = await page.evaluate(
            "() => getComputedStyle(document.querySelector('#host-figure .hc-wave path')).opacity")
        await page.locator("#host").screenshot(path=os.path.join(OUT, TAG + "char-desktop-02-speaking.png"))

        # 하은으로 바꿔 캐릭터별 미리보기 확인 + 음성 패널
        await page.click('.host-pick[data-host="haeun"]')
        await page.wait_for_timeout(300)
        await page.click("#btn-voice")
        await page.wait_for_timeout(200)
        report["voice_panel_open"] = await page.is_visible("#host-voice")
        report["voice_note"] = await page.inner_text("#host-voice-note")
        report["rate_options"] = await page.locator("#host-rate-select option").count()
        await page.select_option("#host-rate-select", "1.15")
        await page.wait_for_timeout(150)
        report["rate_note"] = await page.inner_text("#host-voice-note")
        await shot(page, "char-desktop-03-voice-panel.png")
        await page.click("#btn-voice")

        # STEP 0 배경 설명 듣기 → speaking → 정지
        await page.click("#btn-listen")
        await page.wait_for_timeout(600)
        report["brief_state"] = await page.get_attribute("#host", "data-state")
        report["brief_listen_label"] = await page.inner_text("#listen-label")
        report["brief_bubble"] = (await page.inner_text("#host-line"))[:30]
        await page.locator("#host").screenshot(path=os.path.join(OUT, TAG + "char-desktop-04-brief-speaking.png"))
        await page.click("#btn-listen")
        await page.wait_for_timeout(250)
        report["brief_stopped_state"] = await page.get_attribute("#host", "data-state")
        report["brief_stopped_label"] = await page.inner_text("#listen-label")

        # Q.01 — 말풍선이 질문을 말하고, 듣기 상태 전환
        await page.click("#btn-begin")
        await page.wait_for_timeout(1900)
        report["q_state"] = await page.get_attribute("#host", "data-state")
        qtext = await page.inner_text("#q-text")
        report["q_text"] = qtext
        report["bubble_is_question"] = (await page.inner_text("#host-line"))[:len(qtext)] == qtext
        await shot(page, "char-desktop-05-question.png")

        await page.click("#btn-mic")
        await page.wait_for_timeout(400)
        report["listen_state"] = await page.get_attribute("#host", "data-state")
        report["listen_label"] = await page.inner_text("#host-state-label")
        await page.locator("#host").screenshot(path=os.path.join(OUT, TAG + "char-desktop-06-listening.png"))
        await page.click("#btn-mic")
        await page.wait_for_timeout(300)
        report["after_mic_state"] = await page.get_attribute("#host", "data-state")

        # 답변 제출 → thinking → 피드백(speaking)
        await page.fill("#answer-input", "가장 크게 갈릴 지점은 참여의 법적 성격입니다. 권고로 둘지 의무로 둘지에 따라 지자체의 집행 부담이 달라집니다.")
        await page.click("#btn-submit")
        await page.wait_for_timeout(250)
        report["submit_state"] = await page.get_attribute("#host", "data-state")
        report["submit_bubble"] = (await page.inner_text("#host-line"))[:30]
        await shot(page, "char-desktop-07-thinking.png")
        await page.wait_for_timeout(1100)
        report["feedback_state"] = await page.get_attribute("#host", "data-state")
        report["feedback_bubble"] = (await page.inner_text("#host-line"))[:40]
        await page.locator("#host").screenshot(path=os.path.join(OUT, TAG + "char-desktop-08-feedback.png"))
        await shot(page, "char-desktop-09-analysis.png")

        # 다음 문항으로 (질문 말풍선 유지)
        await page.click("#btn-submit")
        await page.wait_for_timeout(800)
        report["q2_bubble"] = (await page.inner_text("#host-line"))[:30]

        report["desktop_overflow"] = await overflow(page)
        await page.close()

        # ── 모바일 ──────────────────────────────────────────────────
        m = await browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        m.on("console", lambda msg: errors.append(f"mobile {msg.type}: {msg.text}") if msg.type == "error" else None)
        m.on("requestfailed", lambda r: failed.append(f"mobile {r.url} :: {r.failure}"))
        await m.goto(URL + "?lang=ko#/studio")
        await m.wait_for_timeout(1400)
        report["mobile_host_visible"] = await m.is_visible("#host")
        report["mobile_bubble"] = (await m.inner_text("#host-line"))[:30]
        await shot(m, "char-mobile-01-opening.png")
        await m.click('.host-pick[data-host="doyun"]')
        await m.wait_for_timeout(400)
        await m.locator("#host").screenshot(path=os.path.join(OUT, TAG + "char-mobile-02-doyun.png"))
        await m.click("#btn-begin")
        await m.wait_for_timeout(800)
        await shot(m, "char-mobile-03-question.png")
        report["mobile_overflow"] = await overflow(m)
        await m.close()

        # ── 음성 API가 없는 환경 ────────────────────────────────────
        n = await browser.new_page(viewport={"width": 1280, "height": 860})
        await n.add_init_script("try { delete window.speechSynthesis; } catch (e) {} try { delete window.SpeechSynthesisUtterance; } catch (e) {}")
        await n.goto(URL + "?lang=ko#/studio")
        await n.wait_for_timeout(1200)
        report["no_tts_api"] = await n.evaluate("() => ({ synth: typeof window.speechSynthesis, utt: typeof window.SpeechSynthesisUtterance })")
        await n.click("#btn-begin")
        await n.wait_for_timeout(500)
        report["no_tts_state"] = await n.get_attribute("#host", "data-state")
        report["no_tts_bubble"] = (await n.inner_text("#host-line"))[:40]
        await n.wait_for_timeout(5000)
        report["no_tts_state_after"] = await n.get_attribute("#host", "data-state")
        report["no_tts_bubble_after"] = (await n.inner_text("#host-line"))[:60]
        await n.locator("#host").screenshot(path=os.path.join(OUT, TAG + "char-desktop-10-no-tts.png"))
        await n.close()

        # ── 음성 프리셋 매핑 (가짜 speechSynthesis로 검증) ─────────────
        v = await browser.new_page(viewport={"width": 1280, "height": 860})
        await v.add_init_script("""(() => {
          const voices = [
            { name: "Microsoft SunHi Online (Natural)", lang: "ko-KR", voiceURI: "ko-sunhi", default: true, localService: false },
            { name: "Google 한국의", lang: "ko-KR", voiceURI: "ko-google", default: false, localService: false },
            { name: "Microsoft InJoon Online (Natural)", lang: "ko-KR", voiceURI: "ko-injoon", default: false, localService: false }
          ];
          const log = []; window.__spoken = log;
          window.SpeechSynthesisUtterance = class {
            constructor(text) { this.text = text; this.lang = ""; this.rate = 1; this.pitch = 1; this.voice = null; }
          };
          const mock = {
            getVoices: () => voices,
            speak(u) {
              log.push({ text: String(u.text || "").slice(0, 16), voice: u.voice ? u.voice.name : null, pitch: u.pitch, rate: u.rate, lang: u.lang });
              setTimeout(() => { if (u.onstart) u.onstart(); }, 20);
              setTimeout(() => { if (u.onend) u.onend(); }, 140);
            },
            cancel() {}, pause() {}, resume() {},
            addEventListener() {}, removeEventListener() {}
          };
          Object.defineProperty(window, "speechSynthesis", { value: mock, configurable: true });
        })()""")
        # the preset check exercises speechSynthesis, so the native MP3s are
        # blocked here; the character sample then falls back to the system voice
        await v.route("**/audio/**", lambda route: route.abort())
        await v.goto(URL + "?lang=ko#/studio")
        await v.wait_for_timeout(1000)
        mapped = {}
        for cid in ("seojin", "haeun", "doyun"):
            await v.evaluate("() => { window.__spoken.length = 0; }")
            await v.click(f'.host-pick[data-host="{cid}"]')
            await v.wait_for_timeout(700)
            spoken = await v.evaluate("() => window.__spoken[0] || null")
            mapped[cid] = {
                "voice": spoken and spoken["voice"], "pitch": spoken and spoken["pitch"],
                "rate": spoken and spoken["rate"], "lang": spoken and spoken["lang"],
                "state": await v.get_attribute("#host", "data-state"),
            }
        report["voice_presets"] = mapped

        # 사용자가 음성·속도를 직접 바꿔 미리듣기
        await v.click("#btn-voice")
        await v.wait_for_timeout(200)
        await v.select_option("#host-voice-select", "ko-google")
        await v.wait_for_timeout(600)
        report["manual_voice"] = await v.evaluate("() => window.__spoken[window.__spoken.length - 1]")
        await v.select_option("#host-rate-select", "1.15")
        await v.evaluate("() => { window.__spoken.length = 0; }")
        await v.click("#btn-host-preview")
        await v.wait_for_timeout(500)
        report["manual_rate"] = await v.evaluate("() => window.__spoken[0]")
        report["voice_reset_state"] = await v.get_attribute("#host", "data-state")
        await v.locator("#host").screenshot(path=os.path.join(OUT, TAG + "char-desktop-11-voice-preset.png"))
        await v.close()

        await browser.close()

    report["console_errors"] = errors
    report["failed_requests"] = failed
    report["url"] = URL
    print(json.dumps(report, ensure_ascii=False, indent=2))
    with open(os.path.join(OUT, f"{TAG}character_report.json"), "w") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)


asyncio.run(main())
