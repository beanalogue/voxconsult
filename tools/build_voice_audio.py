#!/usr/bin/env python3
"""Build the pre-rendered interviewer audio (edge-tts) and its manifest.

Why: mobile Chrome / Android often expose no en-US or ja-JP system voice, so
`speechSynthesis` reads the translated text with the Korean default voice. The
demo's authored lines are therefore rendered once to MP3 (one file per
language · voice profile · text hash) and replayed by app.js before it falls
back to the browser voice. Any text that is not in the manifest (e.g. what the
responder typed) still goes through `speechSynthesis`.

Outputs (all tracked in git):
  web/audio/<lang>-<f|m>/<hash>.mp3
  web/audio/manifest.js        -> window.VOX_VOICE

Usage:
  python3 tools/build_voice_audio.py [--langs ko,en,ja,zh] [--dry-run]
"""
import argparse
import asyncio
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, "web")
AUDIO = os.path.join(WEB, "audio")

# One narrator voice per language (the character tone is applied at playback
# with playbackRate, which keeps the asset count — and the repo — small).
VOICES = {
    "ko": "ko-KR-SunHiNeural",
    "en": "en-US-AriaNeural",
    "ja": "ja-JP-NanamiNeural",
    "zh": "zh-CN-XiaoxiaoNeural",
}

# Only the lines the interviewer actually speaks. The long Q&A bank and the
# question meta (brief / guess / intent) stay on speechSynthesis.
SPOKEN_KINDS = {
    "greet", "why", "contextLead", "ctxTitle", "ctxText", "agendaLead", "agenda",
    "timeNote", "ready", "q", "reflect", "pushback", "qa", "fallback",
    "host:", "studio.",
}

LANGS = ["ko", "en", "ja", "zh"]
BITRATE = "24k"

EXTRACT_JS = r"""
(function () {
  const DATA = window.VOX_DATA || {};
  const I18N = window.VOX_I18N || { ui: {}, hosts: {} };
  const SCEN = window.VOX_I18N_SCEN || {};
  const LANGS = ["ko", "en", "ja", "zh"]
BITRATE = "24k";

  function overlay(session, lang) {
    if (!session || lang === "ko") return session;
    const demo = (session.key && SCEN[session.key] && SCEN[session.key][lang]) || null;
    const own = (session.i18n && session.i18n[lang]) || null;
    const ov = own || demo;
    if (!ov) return session;
    const out = Object.assign({}, session);
    if (ov.sector) out.sector = ov.sector;
    if (ov.opening) out.opening = ov.opening;
    const bOv = (session.briefing && session.briefing.i18n && session.briefing.i18n[lang]) || ov.briefing || null;
    if (bOv) {
      const merged = Object.assign({}, session.briefing, bOv);
      if (session.briefing && session.briefing.greetEdited) merged.greet = session.briefing.greet;
      out.briefing = merged;
    }
    const qs = ov.questions || {};
    out.questions = (session.questions || []).map(q => {
      const o = qs[q.id] || (q.i18n && q.i18n[lang]) || null;
      if (!o) return q;
      const merged = Object.assign({}, q, o);
      if (q._edited) merged.q = q.q;
      return merged;
    });
    return out;
  }
  function tt(lang, key) {
    const d = (I18N.ui && I18N.ui[lang]) || {};
    const v = d[key];
    if (v == null) {
      const k = (I18N.ui && I18N.ui.ko) || {};
      return k[key] == null ? null : k[key];
    }
    return v;
  }

  const items = [];
  const add = function (lang, kind, text) {
    if (text == null) return;
    const t = String(text).replace(/\s+/g, " ").trim();
    if (t) items.push({ lang: lang, kind: kind, text: t });
  };

  const keys = Object.keys(DATA.presets || {});
  LANGS.forEach(function (lang) {
    keys.forEach(function (key) {
      const base = DATA.presets[key];
      if (!base) return;
      const s = overlay(base, lang);
      const b = s.briefing || {};
      add(lang, "greet", b.greet);
      (b.why || []).forEach(function (p, i) { add(lang, "why" + i, p); });
      add(lang, "contextLead", tt(lang, "studio.briefContextLead"));
      (b.context || []).forEach(function (c, i) {
        add(lang, "ctxTitle" + i, c.title);
        add(lang, "ctxText" + i, c.text);
      });
      add(lang, "agendaLead", tt(lang, "studio.briefAgendaLead"));
      (b.agenda || []).forEach(function (a, i) {
        add(lang, "agenda" + i, (a.field || "") + ". " + (a.hint || ""));
      });
      add(lang, "timeNote", b.timeNote);
      add(lang, "ready", tt(lang, "studio.briefReady"));
      add(lang, "after", b.after);
      add(lang, "opening", s.opening);
      (s.questions || []).forEach(function (q, i) {
        add(lang, "qfield" + i, q.field);
        add(lang, "qbrief" + i, q.brief);
        add(lang, "q" + i, q.q);
        add(lang, "guess" + i, q.guess);
        add(lang, "reflect" + i, q.reflect);
        add(lang, "intent" + i, q.intent);
        add(lang, "followup" + i, q.followup);
        if (q.pushback) {
          add(lang, "pushPersona" + i, q.pushback.persona);
          add(lang, "pushback" + i, q.pushback.text);
        }
      });
      ((b.qa) || []).forEach(function (qa, i) { add(lang, "qa" + i, qa.a); });
      add(lang, "fallback", b.fallback);
    });
    // fixed studio lines that the interviewer speaks
    ["studio.listeningLine", "studio.askListeningLine", "studio.thinkingLine", "studio.briefReady"].forEach(function (k) {
      add(lang, k, tt(lang, k));
    });
    // character sample lines
    const hosts = (I18N.hosts && I18N.hosts[lang]) || {};
    Object.keys(hosts).forEach(function (id) { add(lang, "host:" + id, hosts[id].sample); });
  });

  return JSON.stringify(items);
}())
"""


def fnv1a32(text: str) -> str:
    """Same hash app.js computes over UTF-16 code units."""
    h = 0x811C9DC5
    for ch in text:
        cp = ord(ch)
        units = (
            [cp] if cp <= 0xFFFF
            else [0xD800 + ((cp - 0x10000) >> 10), 0xDC00 + ((cp - 0x10000) & 0x3FF)]
        )
        for u in units:
            h ^= u
            h = (h * 0x01000193) & 0xFFFFFFFF
    return format(h, "08x")


def norm(text: str) -> str:
    return re.sub(r"\s+", " ", str(text or "")).strip()


def extract_items():
    import quickjs

    ctx = quickjs.Context()
    ctx.eval("var window = {};")
    for name in ("data.js", "i18n.js", "i18n-zh.js", "i18n-scen.js", "i18n-scen-zh.js"):
        with open(os.path.join(WEB, name), encoding="utf-8") as f:
            ctx.eval(f.read())
    ctx.eval("window.VOX_DATA = window.VOX_DATA || {}; window.VOX_I18N = window.VOX_I18N || {ui:{},hosts:{}}; window.VOX_I18N_SCEN = window.VOX_I18N_SCEN || {};")
    return json.loads(ctx.eval(EXTRACT_JS))


async def synth(text: str, voice: str, rate: str = "+0%") -> bytes:
    import edge_tts

    tmp = tempfile.NamedTemporaryFile(suffix=".mp3", delete=False)
    tmp.close()
    try:
        c = edge_tts.Communicate(text, voice, rate=rate)
        await c.save(tmp.name)
        # re-encode: mono 24 kHz, 24 kbps keeps speech clear at ~40% of the size
        out = tmp.name + ".small.mp3"
        subprocess.run(
            ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", tmp.name,
             "-ac", "1", "-ar", "24000", "-b:a", BITRATE, out],
            check=True,
        )
        with open(out, "rb") as f:
            data = f.read()
        os.unlink(out)
        return data
    finally:
        os.unlink(tmp.name)


def duration_ms(path: str) -> int:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", path],
        capture_output=True, text=True, check=True,
    ).stdout.strip()
    return int(round(float(out) * 1000))


async def main_async(args):
    langs = [l for l in args.langs.split(",") if l in LANGS]
    items = extract_items()
    # keep only requested languages, collapse duplicates of the same text
    seen = {}
    def spoken(kind):
        return any(kind.startswith(p) if p.endswith((".", ":")) else kind.rstrip("0123456789") == p for p in SPOKEN_KINDS)

    for it in items:
        if it["lang"] not in langs or not spoken(it["kind"]):
            continue
        key = it["lang"] + "|" + fnv1a32(it["text"])
        seen.setdefault(key, []).append(it)

    entries = {}
    meta = {"version": 1, "generated": None, "entries": entries}
    voices_used = {}
    total_bytes = 0
    jobs = []
    for key, group in sorted(seen.items()):
        lang = group[0]["lang"]
        text = group[0]["text"]
        digest = key.split("|")[1]
        rel = "audio/%s/%s.mp3" % (lang, digest)
        entries["%s|%s" % (lang, digest)] = {"f": rel, "t": text[:120]}
        jobs.append((lang, text, os.path.join(WEB, rel), key))

    print("unique lines: %d · files: %d · langs: %s" % (len(seen), len(jobs), ",".join(langs)))
    if args.dry_run:
        return

    todo = [j for j in jobs if not os.path.exists(j[2]) or os.path.getsize(j[2]) == 0]
    print("to synthesise: %d (already on disk: %d)" % (len(todo), len(jobs) - len(todo)))
    sem = asyncio.Semaphore(6)
    errors = []

    async def one(profile, text, path, _key=""):
        async with sem:
            try:
                data = await synth(text, VOICES[profile])
            except Exception as exc:  # noqa: BLE001
                errors.append((profile, text[:40], repr(exc)))
                return
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "wb") as f:
                f.write(data)

    batch = 40
    for i in range(0, len(todo), batch):
        await asyncio.gather(*[one(*j) for j in todo[i:i + batch]])
        print("  %d / %d" % (min(i + batch, len(todo)), len(todo)))

    for profile, text, path, _key in jobs:
        if os.path.exists(path) and os.path.getsize(path) > 0:
            total_bytes += os.path.getsize(path)
            voices_used[profile] = voices_used.get(profile, 0) + 1
            k = "%s|%s" % (profile, fnv1a32(text))
            if k in entries:
                entries[k]["d"] = duration_ms(path)

    meta["generated"] = "2026-12-11"
    meta["voices"] = voices_used
    with open(os.path.join(AUDIO, "manifest.js"), "w", encoding="utf-8") as f:
        f.write("/* generated by tools/build_voice_audio.py — do not edit by hand */\n")
        f.write("window.VOX_VOICE = ")
        json.dump(meta, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")
    print("manifest: %d entries · %.2f MB of audio" % (len(entries), total_bytes / 1e6))
    if errors:
        print("errors: %d" % len(errors))
        for e in errors[:5]:
            print("  ", e)
        sys.exit(1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--langs", default=",".join(LANGS))
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    asyncio.run(main_async(args))


if __name__ == "__main__":
    main()
