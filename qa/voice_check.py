#!/usr/bin/env python3
"""Voice-engine check for voxconsult (real Chromium, fake voice device).

Verifies:
  · the STEP 0 / question text handed to the speaker is in the chosen language,
  · authored demo lines are read from the pre-rendered native audio,
  · picking any system voice in the dropdown (even another language, e.g.
    Bahasa Indonesia) takes effect at once: u.voice = that voice and u.lang =
    that voice's tag, and the pre-rendered audio does not override it,
  · the dropdown lists the interview language first and every other language
    below it,
  · speech recognition follows the picked voice,
  · switching the page language drops a voice that no longer fits,
  · no console errors, no horizontal scroll.

Usage: python3 qa/voice_check.py [--live]
"""
import argparse
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOCAL = "file://" + os.path.join(ROOT, "web", "index.html")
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
    { name: "Google 普通话（中国大陆）", lang: "zh-CN", voiceURI: "zh-google", localService: true, default: false }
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
      window.__spoke.push({ text: String(u.text || "").slice(0, 60), lang: u.lang, voice: u.voice ? u.voice.voiceURI : "", rate: u.rate, pitch: u.pitch });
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


def run(url):
    from playwright.sync_api import sync_playwright

    out = {"url": url, "checks": [], "errors": [], "console": []}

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
        pg.wait_for_timeout(600)

        check("voice device reaches the page", pg.evaluate("() => __vox.voices().length") == 7,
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
        pg.wait_for_timeout(1500)
        st = pg.evaluate("""() => { const a=__vox.state.audioEl; return {
            engine: __vox.lastEngine, src: a && a.src, ct: a && a.currentTime,
            paused: a && a.paused, speech: __vox.lastSpeech, bubble: document.querySelector('#host-line').textContent.slice(0,30) }; }""")
        check("listen → native audio plays (KO)", st["engine"] == "native" and st["ct"] > 0, json.dumps(st, ensure_ascii=False))
        pg.click("#btn-listen")
        pg.wait_for_timeout(300)

        # 2) dropdown: interview language first, other languages below
        pg.click("#btn-voice")
        pg.wait_for_timeout(250)
        groups = pg.evaluate("""() => Array.from(document.querySelectorAll('#host-voice-select optgroup')).map(g => ({
            label: g.label, values: Array.from(g.children).map(o => o.value) }))""")
        check("dropdown groups the interview language first",
              bool(groups) and all(v.startswith("ko-") for v in groups[0]["values"]),
              json.dumps(groups, ensure_ascii=False))
        check("dropdown keeps every other language below",
              len(groups) > 1 and any("id-google" in g["values"] for g in groups[1:]),
              json.dumps(groups, ensure_ascii=False))

        # 3) pick a Bahasa-Indonesia voice → applied at once, MP3 must not override
        pg.evaluate("() => window.__spoke = []")
        pg.select_option("#host-voice-select", "id-google")
        pg.wait_for_timeout(600)
        picked = pg.evaluate("""() => ({ spoke: (window.__spoke || []).slice(-1)[0] || null,
            lastVoice: __vox.lastVoice, engine: __vox.lastEngine, note: document.querySelector('#host-voice-note').textContent })""")
        check("picked voice is applied at once (u.voice + u.lang)",
              bool(picked["spoke"]) and picked["spoke"]["voice"] == "id-google" and picked["spoke"]["lang"] == "id-ID",
              json.dumps(picked, ensure_ascii=False))
        check("pre-rendered audio does not override the picked voice", picked["engine"] == "browser", json.dumps(picked, ensure_ascii=False))

        # 4) recognition follows the picked voice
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
        check("recognition language follows the picked voice", rec == "id-ID", str(rec))

        # 5) switching the page language drops a voice that no longer fits
        pg.evaluate("() => { const b = document.querySelector('[data-lang=\"en\"]'); b.click(); }")
        pg.wait_for_timeout(600)
        reset = pg.evaluate("""() => ({ voice: __vox.state.hostVoice, lang: __vox.lang,
            opts: Array.from(document.querySelectorAll('#host-voice-select option')).map(o=>o.value),
            note: document.querySelector('#host-voice-note').textContent })""")
        check("language switch drops a voice from another language", reset["voice"] == "" and reset["lang"] == "en",
              json.dumps(reset, ensure_ascii=False))
        check("dropdown now leads with English voices",
              reset["opts"].index("en-google") < reset["opts"].index("ko-google"), json.dumps(reset["opts"]))

        # 6) EN greeting is the English sentence, with EN audio
        en_greet = pg.evaluate("() => __vox.view().briefing.greet")
        en_entry = pg.evaluate("t => __vox.audioFor(t)", en_greet)
        check("EN greeting is the English sentence and has EN audio",
              "Good" in en_greet and bool(en_entry) and "/en/" in en_entry["f"], en_greet[:48])

        # 7) auto preview in EN → native EN audio again (not Korean)
        pg.evaluate("() => window.__spoke = []")
        pg.click("#btn-host-preview")
        pg.wait_for_timeout(700)
        prev = pg.evaluate("""() => ({ engine: __vox.lastEngine, speech: __vox.lastSpeech,
            bubble: document.querySelector('#host-line').textContent.slice(0,40) })""")
        check("character preview in EN uses the English audio",
              prev["engine"] == "native" and str(prev["speech"]).startswith("audio:audio/en/"),
              json.dumps(prev, ensure_ascii=False))

        # 8) JA + ZH switch: bubble text and audio follow
        for lang, needle in (("ja", "/ja/"), ("zh", "/zh/")):
            pg.evaluate("l => document.querySelector(`[data-lang=\"${l}\"]`).click()", lang)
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
    res = run(LIVE if args.live else LOCAL)
    print(json.dumps(res, ensure_ascii=False, indent=2))
    sys.exit(0 if res["ok"] else 1)


if __name__ == "__main__":
    main()
