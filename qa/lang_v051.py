#!/usr/bin/env python3
"""v0.5.1 — the new surfaces in all four languages (KO · EN · JA · ZH).

For each language: the BYOK panel, the invite card with its real URL, the
import bar (received results / panel), the response-package card, and the
invite PIN gate opened from a link in a fresh context. Fails when EN/JA/ZH show
Korean UI chrome on those surfaces, or when anything overflows at 390px.

usage: python3 qa/lang_v051.py [--shots]
"""
import json
import os
import sys

os.environ.setdefault("LD_LIBRARY_PATH", "/workspace/.chromelibs/root/usr/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

ROOT = "/workspace/work/voxconsult"
LIVE_URL = "https://beanalogue.github.io/voxconsult/?v=0.5.1"
if "--live" in sys.argv:
    os.environ["VOX_URL"] = LIVE_URL
URL = os.environ.get("VOX_URL", "http://127.0.0.1:8899/index.html")
SEP = "?" if "?" not in URL else "&"
TAG = os.environ.get("VOX_TAG", "local")
SHOTS = "--shots" in sys.argv
LANGS = ["ko", "en", "ja", "zh"]
OUT = f"{ROOT}/qa/lang_report_v051_{TAG}.json"
report = {"url": URL, "runs": [], "failures": []}

SURFACES = """() => {
  const pick = ['#byok-modal .sec-head h2', '#byok-modal .sec-sub', '#byok-provider', '#byok-model',
    '#byok-note', '#byok-status', '#byok-remember + span, .byok-remember span',
    '[data-close-byok]', '#btn-byok-test', '#btn-byok-clear', '#btn-byok-save',
    '#send-invite h3', '#send-invite .invite-copy p:not(.eyebrow)', '.invite-hint', '.invite-foot',
    '#btn-copy-invite', '#btn-new-pin', '.import-title', '.import-sub', '#btn-import-file, [data-import-pick]',
    '.import-code', '[data-import-load]', '.import-status',
    '#pkg-card .aside-title', '#pkg-card .aside-small', '#btn-pkg-download', '#btn-pkg-copy'];
  const out = [];
  pick.forEach(sel => {
    document.querySelectorAll(sel).forEach(el => {
      const t = (el.value || el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim();
      if (t) out.push({ sel: sel, text: t.slice(0, 90), hidden: !(el.offsetWidth || el.offsetHeight) });
    });
  });
  return out;
}"""

HANGUL = """(rows) => rows.filter(r => /[가-힣]/.test(r.text) && !r.hidden)"""

OVERFLOW = """() => {
  const w = document.documentElement.clientWidth;
  const skip = ['.drawer', '.modal', '.assemble', '.issue-table'];
  const bad = Array.from(document.querySelectorAll('body *'))
    .filter(el => !skip.some(s => el.closest(s)))
    .filter(el => getComputedStyle(el).position !== 'fixed')
    .filter(el => { const r = el.getBoundingClientRect(); return r.right > w + 1 && r.width > 0; })
    .slice(0, 5)
    .map(el => el.tagName + '.' + (el.className || '').toString().split(' ')[0]);
  return { scroll: document.documentElement.scrollWidth - w, bad };
}"""

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--no-sandbox"])
    for lang in LANGS:
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        page.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
        page.goto(f"{URL}{SEP}lang={lang}#/send")
        page.wait_for_timeout(900)
        page.click("#btn-byok")
        page.wait_for_timeout(350)
        if SHOTS:
            page.screenshot(path=f"{ROOT}/qa/v051-{TAG}-lang-{lang}-byok.png")
        byok = page.evaluate(SURFACES)
        page.keyboard.press("Escape")
        page.wait_for_timeout(200)

        page.click(".preset[data-preset='policy']")
        page.wait_for_timeout(2900)
        page.click("#btn-issue")
        page.wait_for_timeout(900)
        link = page.get_attribute("#invite-link", "href")
        pin = page.inner_text("#invite-pin")
        page.evaluate("() => document.querySelector('#send-invite').scrollIntoView({block:'center'})")
        page.wait_for_timeout(300)
        if SHOTS:
            page.screenshot(path=f"{ROOT}/qa/v051-{TAG}-lang-{lang}-invite.png")
        invite = page.evaluate(SURFACES)
        inv_overflow = page.evaluate(OVERFLOW)

        page.goto(f"{URL}{SEP}lang={lang}#/inbox")
        page.wait_for_timeout(800)
        if SHOTS:
            page.screenshot(path=f"{ROOT}/qa/v051-{TAG}-lang-{lang}-inbox.png")
        inbox = page.evaluate(SURFACES)
        in_overflow = page.evaluate(OVERFLOW)

        page.goto(f"{URL}{SEP}lang={lang}#/output")
        page.wait_for_timeout(900)
        if SHOTS:
            page.screenshot(path=f"{ROOT}/qa/v051-{TAG}-lang-{lang}-output.png")
        output = page.evaluate(SURFACES)

        # the gate in a fresh context, in this language
        fresh = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        fp = fresh.new_page()
        fp.on("pageerror", lambda e: errs.append("fresh pageerror: " + str(e)))
        fp.goto(link)
        fp.wait_for_timeout(1400)
        gate = fp.evaluate("""() => {
          const rows = [];
          ['#gate-title', '#gate-org', '.pin-label', '#pin-hint', '#gate-name', '#gate-affil', '.gate-note',
           '#btn-pin', '.entry-foot', '.gate-who label span'].forEach(sel => {
            document.querySelectorAll(sel).forEach(el => {
              const t = (el.value || el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim();
              if (t) rows.push({ sel: sel, text: t.slice(0, 90), hidden: !(el.offsetWidth || el.offsetHeight) });
            });
          });
          return rows;
        }""")
        g_overflow = fp.evaluate(OVERFLOW)
        if SHOTS:
            fp.screenshot(path=f"{ROOT}/qa/v051-{TAG}-lang-{lang}-gate.png")
        fresh.close()

        run = {
            "lang": lang, "pin": pin, "link_len": len(link or ""),
            "surfaces": {"byok": byok, "invite": invite, "inbox": inbox, "output": output, "gate": gate},
            "hangul": {},
            "overflow": {"invite": inv_overflow, "inbox": in_overflow, "gate": g_overflow},
            "errors": errs,
        }
        if lang != "ko":
            for name, rows in (("byok", byok), ("invite", invite), ("inbox", inbox), ("output", output), ("gate", gate)):
                leaked = [r for r in rows if r["sel"] not in ("#gate-title", "#gate-org") and not r["hidden"] and __import__("re").search(r"[가-힣]", r["text"])]
                run["hangul"][name] = leaked
                if leaked:
                    report["failures"].append({"check": f"hangul-{lang}-{name}", "detail": leaked[:4]})
        for name, ov in run["overflow"].items():
            if ov["scroll"] > 1 or ov["bad"]:
                report["failures"].append({"check": f"overflow-{lang}-{name}", "detail": ov})
        if errs:
            report["failures"].append({"check": f"console-{lang}", "detail": errs[:3]})
        if not (pin.isdigit() and len(pin) == 6):
            report["failures"].append({"check": f"pin-{lang}", "detail": pin})
        report["runs"].append(run)
        ctx.close()
    browser.close()

report["ok"] = not report["failures"]
print(json.dumps({"ok": report["ok"], "failures": report["failures"][:8]}, ensure_ascii=False, indent=1))
json.dump(report, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("report:", OUT)
sys.exit(0 if report["ok"] else 1)
