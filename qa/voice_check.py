#!/usr/bin/env python3
"""Voice-engine check for voxconsult (real Chromium, fake voice device).

Verifies:
  · the picker offers only the four interview languages (ko/en/ja/zh) in the
    recommended group and the major international languages below it — a
    device voice in a minor language (Konkani, kok-IN) never appears,
  · the voice list under a language holds only that language's voices,
  · an authored line in the page language plays the pre-rendered native audio,
  · choosing another language (Bahasa Indonesia) translates the line for real:
    the bubble shows the translation, the original stays underneath, and
    u.text / u.lang / u.voice are the translated sentence, id-ID, that voice —
    the pre-rendered MP3 does not override it,
  · speech recognition follows the chosen language,
  · the question card carries the translated copy,
  · a language with no installed voice still translates (u.lang is set, the
    note says the device has no such voice),
  · switching the page language (KO·EN·JA·ZH) returns to authored text + native
    audio and drops a voice/language that no longer fits,
  · no console errors, no page errors, no horizontal scroll.

Usage: python3 qa/voice_check.py [--live]
"""
import argparse
import functools
import http.server
import json
import os
import socketserver
import sys
import threading

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8793
LIVE = "https://beanalogue.github.io/voxconsult/"

FAKE_DEVICE = r"""
(() => {
  const V = [
    { name: "Google 한국의", lang: "ko-KR", voiceURI: "ko-google", localService: true, default: true },
    { name: "Microsoft Heami", lang: "ko-KR", voiceURI: "ko-heami", localService: true, default: false },
    { name: "Google US English", lang: "en-US", voiceURI: "en-google", localService: true, default: false },
    { name: "Samantha", lang: "en-US", voiceURI: "en-samantha", localService: true, default: false },
    { name: "Google 日本語", lang: "ja-JP", voiceURI: "ja-google", localService: true, default: false },
    { name: "Google Bahasa Indonesia", lang: "id-ID", voiceURI: "id-google", localService: true, default: false },
    { name: "Google 普通话（中国大陆）", lang: "zh-CN", voiceURI: "zh-google", localService: true, default: false },
    { name: "Lekha", lang: "kok-IN", voiceURI: "kok-lekha", localService: true, default: false },
    { name: "Google español", lang: "es-ES", voiceURI: "es-google", localService: true, default: false }
  ];
  window.__spoke = [];
  function FakeUtterance(text) {
    this.text = text; this.lang = ""; this.voice = null; this.rate = 1; this.pitch = 1;
    this.onstart = null; this.onend = null; this.onerror = null;
  }
  window.SpeechSynthesisUtterance = FakeUtterance;
  const synth = {
    speaking: false, pending: false, paused: false,
    getVoices: () => V,
    speak(u) {
      window.__spoke.push({ text: String(u.text || ""), lang: u.lang, voice: u.voice ? u.voice.voiceURI : "", rate: u.rate, pitch: u.pitch });
      if (u.onstart) setTimeout(u.onstart, 5);
      if (u.onend) setTimeout(u.onend, 40);
    },
    cancel() {},
    pause() {}, resume() {},
    addEventListener() {}, removeEventListener() {}
  };
  Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
})();
"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


def start_local():
    handler = functools.partial(Quiet, directory=os.path.join(ROOT, "web"))
    httpd = Server(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{PORT}/index.html"


def run(url):
    from playwright.sync_api import sync_playwright

    out = {"url": url, "checks": [], "translation": {}, "errors": [], "console": []}

    def check(name, ok, detail=""):
        out["checks"].append({"name": name, "ok": bool(ok), "detail": detail})

    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
        ctx = b.new_context(viewport={"width": 1440, "height": 900})
        ctx.add_init_script(FAKE_DEVICE)
        pg = ctx.new_page()
        pg.on("console", lambda m: out["console"].append(m.text) if m.type == "error" else None)
        pg.on("pageerror", lambda e: out["errors"].append(str(e)))
        pg.goto(url + ("&" if "?" in url else "?") + "lang=ko")
        pg.wait_for_timeout(700)

        check("voice device reaches the page", pg.evaluate("() => __vox.voices().length") == 9,
              str(pg.evaluate("() => __vox.voices().length")))

        pg.click(".mode-tabs button[data-mode=requester]")
        pg.wait_for_timeout(300)
        pg.click("#preset-grid .preset[data-preset=policy]")
        pg.wait_for_timeout(300)
        pg.click("#btn-preview-responder")
        pg.wait_for_timeout(900)

        # 1) authored briefing → native audio, playing
        greet = pg.evaluate("() => __vox.view().briefing.greet")
        entry = pg.evaluate("t => __vox.audioFor(t)", greet)
        check("STEP 0 greeting has a pre-rendered audio entry", bool(entry), (entry or {}).get("f", ""))
        pg.evaluate("() => window.__spoke = []")
        pg.click("#btn-listen")
        pg.wait_for_timeout(1600)
        st = pg.evaluate("""() => { const a=__vox.state.audioEl; return {
            engine: __vox.lastEngine, src: a && a.src, ct: a && a.currentTime,
            paused: a && a.paused, speech: __vox.lastSpeech, lang: __vox.voiceLang,
            bubble: document.querySelector('#host-line').textContent.slice(0,30),
            origHidden: document.querySelector('#host-orig').hidden }; }""")
        check("listen → native audio plays (KO)", st["engine"] == "native" and st["ct"] > 0, json.dumps(st, ensure_ascii=False))
        check("no translation line while the page language is spoken", st["origHidden"] is True, json.dumps(st, ensure_ascii=False))
        pg.click("#btn-listen")
        pg.wait_for_timeout(300)

        # 2) picker: four interview languages on top, major languages below
        pg.click("#btn-voice")
        pg.wait_for_timeout(250)
        lang_groups = pg.evaluate("""() => Array.from(document.querySelectorAll('#host-lang-select optgroup')).map(g => ({
            label: g.label, values: Array.from(g.children).map(o => o.value) }))""")
        check("language picker leads with the four interview languages",
              bool(lang_groups) and lang_groups[0]["values"] == ["ko", "en", "ja", "zh"],
              json.dumps(lang_groups, ensure_ascii=False))
        majors = [v for g in lang_groups[1:] for v in g["values"]]
        check("major international languages offered even without a device voice",
              all(c in majors for c in ("id", "es", "fr", "de", "vi", "th", "pt", "ar")) and "hi" in majors,
              json.dumps(majors, ensure_ascii=False))
        check("minor device languages never reach the picker",
              pg.evaluate("() => Array.from(document.querySelectorAll('#host-voice-select option')).map(o => o.value).filter(v => v === 'kok-lekha').length") == 0,
              "kok-lekha")
        voice_opts = pg.evaluate("() => Array.from(document.querySelectorAll('#host-voice-select option')).map(o => o.value)")
        check("voice list holds only the chosen language's voices",
              set(v for v in voice_opts if v) <= {"ko-google", "ko-heami"}, json.dumps(voice_opts))

        # 3) Bahasa Indonesia → real translation, bubble + TTS follow
        pg.evaluate("() => window.__spoke = []")
        pg.select_option("#host-lang-select", "id")
        pg.wait_for_timeout(6000)
        picked = pg.evaluate("""() => ({ spoke: (window.__spoke || []).slice(-1)[0] || null,
            lastVoice: __vox.lastVoice, engine: __vox.lastEngine, lang: __vox.voiceLang,
            translate: __vox.lastTranslate, spoken: __vox.lastSpoken,
            bubble: document.querySelector('#host-line').textContent,
            orig: document.querySelector('#host-orig').hidden ? null : document.querySelector('#host-orig').textContent,
            note: document.querySelector('#host-voice-note').textContent,
            chip: document.querySelector('#host-engine').textContent })""")
        out["translation"] = {
            "engine": (picked["translate"] or {}).get("engine"),
            "target": (picked["translate"] or {}).get("tl"),
            "source_text": pg.evaluate("() => __vox.voices().length && document.querySelector('#host-orig').textContent"),
            "translated_text": picked["bubble"],
        }
        check("picking Bahasa Indonesia translates the line for real",
              bool(picked["translate"]) and picked["translate"].get("ok") is True and
              bool(picked["bubble"]) and picked["bubble"] != (picked["orig"] or "").replace("원문: ", ""),
              json.dumps(picked, ensure_ascii=False))
        check("the original line stays under the translation",
              bool(picked["orig"]) and picked["orig"].startswith("원문:") and "안녕하십니까" in picked["orig"],
              str(picked["orig"])[:80])
        check("TTS speaks the translated sentence with the id-ID voice",
              bool(picked["spoke"]) and picked["spoke"]["text"] == picked["bubble"] and
              picked["spoke"]["lang"] == "id-ID" and picked["spoke"]["voice"] == "id-google",
              json.dumps(picked["spoke"], ensure_ascii=False))
        check("pre-rendered audio does not override the translated reading",
              picked["engine"] == "browser", json.dumps(picked, ensure_ascii=False))
        check("engine chip says it is a live translation",
              "번역" in (picked["chip"] or "") and "인도네시아" in (picked["chip"] or ""), str(picked["chip"]))

        # 4) recognition follows the chosen language
        pg.evaluate("""
          () => { window.SpeechRecognition = window.webkitSpeechRecognition = function () {
            const self = this; this.start = () => { window.__recLang = self.lang; };
            this.stop = () => {}; }; }
        """)
        pg.click("#btn-ask-toggle")
        pg.wait_for_timeout(250)
        pg.click("#btn-ask-mic")
        pg.wait_for_timeout(250)
        rec = pg.evaluate("() => window.__recLang || __vox.lastRecLang")
        check("recognition language follows the chosen language", rec == "id-ID", str(rec))
        pg.click("#btn-ask-mic")
        pg.wait_for_timeout(150)

        # 5) question card carries the translated copy
        pg.click("#btn-begin")
        pg.wait_for_timeout(4500)
        qcard = pg.evaluate("""() => ({ q: document.querySelector('#q-text').textContent,
            tr: document.querySelector('#q-translated').hidden ? null : document.querySelector('#q-translated').textContent })""")
        check("question card shows a translated copy while hearing Indonesian",
              bool(qcard["tr"]) and qcard["tr"] != "번역 중…" and qcard["tr"] != qcard["q"],
              json.dumps(qcard, ensure_ascii=False))

        # 6) a language with no installed voice still translates
        pg.evaluate("() => window.__spoke = []")
        pg.evaluate("() => { const p = document.querySelector('#host-voice'); if (p.hidden) document.querySelector('#btn-voice').click(); }")
        pg.wait_for_timeout(250)
        pg.select_option("#host-lang-select", "ar")
        pg.wait_for_timeout(6000)
        ar = pg.evaluate("""() => ({ spoke: (window.__spoke || []).slice(-1)[0] || null,
            translate: __vox.lastTranslate, bubble: document.querySelector('#host-line').textContent,
            note: document.querySelector('#host-voice-note').textContent })""")
        check("a language with no device voice still translates",
              bool(ar["translate"]) and ar["translate"].get("ok") is True and bool(ar["bubble"]),
              json.dumps(ar, ensure_ascii=False))
        check("its utterance carries the requested tag even with no voice",
              bool(ar["spoke"]) and ar["spoke"]["lang"] == "ar-SA" and ar["spoke"]["text"] == ar["bubble"],
              json.dumps(ar["spoke"], ensure_ascii=False))
        check("the note admits the device has no such voice",
              "없" in (ar["note"] or "") or "no" in (ar["note"] or "").lower(), str(ar["note"]))

        # 7) back to the page language → authored text + native audio again
        pg.evaluate("() => window.__spoke = []")
        pg.select_option("#host-lang-select", "ko")
        pg.wait_for_timeout(1200)
        back = pg.evaluate("""() => ({ engine: __vox.lastEngine, speech: __vox.lastSpeech, lang: __vox.voiceLang,
            origHidden: document.querySelector('#host-orig').hidden })""")
        check("returning to the page language plays the native audio again",
              back["engine"] == "native" and str(back["speech"]).startswith("audio:audio/ko/"), json.dumps(back, ensure_ascii=False))
        check("the original line is hidden again",
              back["origHidden"] is True and back["lang"] == "ko", json.dumps(back, ensure_ascii=False))

        # 8) top KO·EN·JA·ZH switch → pre-translated text + native audio
        pg.evaluate("() => document.querySelector('[data-lang=en]').click()")
        pg.wait_for_timeout(700)
        reset = pg.evaluate("""() => ({ voice: __vox.state.hostVoice, lang: __vox.lang, vlang: __vox.voiceLang,
            value: document.querySelector('#host-lang-select').value, note: document.querySelector('#host-voice-note').textContent })""")
        check("language switch returns the voice picker to the page language",
              reset["lang"] == "en" and reset["vlang"] == "en" and reset["value"] == "en", json.dumps(reset, ensure_ascii=False))
        en_greet = pg.evaluate("() => __vox.view().briefing.greet")
        en_entry = pg.evaluate("t => __vox.audioFor(t)", en_greet)
        check("EN greeting is authored English with EN audio",
              "Good" in en_greet and bool(en_entry) and "/en/" in en_entry["f"], en_greet[:48])
        pg.evaluate("() => window.__spoke = []")
        pg.click("#btn-host-preview")
        pg.wait_for_timeout(800)
        prev = pg.evaluate("() => ({ engine: __vox.lastEngine, speech: __vox.lastSpeech })")
        check("character preview in EN uses the English audio",
              prev["engine"] == "native" and str(prev["speech"]).startswith("audio:audio/en/"), json.dumps(prev))

        # 9) JA + ZH switch: bubble text and audio follow
        for lang, needle in (("ja", "/ja/"), ("zh", "/zh/")):
            pg.evaluate("l => document.querySelector(`[data-lang=${l}]`).click()", lang)
            pg.wait_for_timeout(500)
            g = pg.evaluate("() => __vox.view().briefing.greet")
            e = pg.evaluate("t => __vox.audioFor(t)", g)
            check(f"{lang.upper()} greeting has {lang.upper()} audio", bool(e) and needle in e["f"], (g or "")[:40])

        hscroll = pg.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check("horizontal scroll 0", hscroll <= 0, str(hscroll))

        pg.close()
        ctx.close()
        b.close()

    out["ok"] = all(c["ok"] for c in out["checks"]) and not out["errors"] and not out["console"]
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--live", action="store_true")
    args = ap.parse_args()
    url = LIVE if args.live else start_local()
    res = run(url)
    print(json.dumps(res, ensure_ascii=False, indent=2))
    sys.exit(0 if res["ok"] else 1)


if __name__ == "__main__":
    main()
