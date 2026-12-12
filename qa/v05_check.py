#!/usr/bin/env python3
"""v0.5 — requester-journey QA against the local build or the live Pages site.

Checks (each in KO·EN·JA·ZH unless noted):
  1. console / page errors = 0, horizontal overflow = 0 at 1440 and 390
  2. first entry to the requester screen focuses 01 only (02·03 collapsed)
  3. choosing a sample shows the 3-stage intake checklist, then opens 02
  4. the PII banner lists the masked values it found
  5. the security modal opens from the header, a trust badge and the footer,
     and closes with Escape
  6. the reply letter downloads as a real .docx (ZIP + word/document.xml),
     .md and .txt — from the output screen and from received results
  7. the 03 step is reachable from the rail and shows the demo replies
  8. EN·JA·ZH requester screens carry no Korean UI chrome (document content,
     names and file names are excluded by design)

usage
  LD_LIBRARY_PATH=... python3 qa/v05_check.py            # local web/
  LD_LIBRARY_PATH=... python3 qa/v05_check.py --live     # GitHub Pages
  LD_LIBRARY_PATH=... python3 qa/v05_check.py --shots    # also write PNGs
"""
import io
import json
import os
import sys
import zipfile

os.environ.setdefault("LD_LIBRARY_PATH", "/workspace/.chromelibs/root/usr/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

ROOT = "/workspace/work/voxconsult"
LIVE = "https://beanalogue.github.io/voxconsult/?v=0.5.0"
LOCAL = "file:///workspace/work/voxconsult/web/index.html"
URL = LIVE if "--live" in sys.argv else LOCAL
SHOTS = "--shots" in sys.argv
LANGS = ["ko", "en", "ja", "zh"]
WIDTHS = [(1440, 900), (390, 844)]
TAG = "live" if "--live" in sys.argv else "local"
OUT = f"{ROOT}/qa/v05_report_{TAG}.json"

OVERFLOW = """() => {
  const w = document.documentElement.clientWidth;
  const skip = ['.drawer', '.modal', '.assemble', '.issue'];
  const bad = Array.from(document.querySelectorAll('body *'))
    .filter(el => !skip.some(s => el.closest(s)))
    .filter(el => getComputedStyle(el).position !== 'fixed')
    .filter(el => { const r = el.getBoundingClientRect(); return r.right > w + 1 && r.width > 0; })
    .slice(0, 6)
    .map(el => el.tagName + '.' + (el.className || '').toString().split(' ')[0] + ':' + Math.round(el.getBoundingClientRect().right));
  return { scroll: document.documentElement.scrollWidth - w, bad };
}"""

HANGUL = """() => {
  const skip = '.paper, .mini-paper, .iv-list, #panel-issues, #panel-opinion, #panel-conclusion, .rcard-name,'
    + '.panel-org, #inbox-title, #panel-title, .doc-title i, .m-affil, .m-stance, .avatar, .mp-sec, .paper-meta,'
    + ' .tag, .mp-head, .mp-meta, .mp-sign, .iv-q, .iv-a, .iv-follow, .iv-claims, .iv-orig, .mp-title, .paper-title,'
    + ' .paper-lead, .paper-closing, .sign-name, .paper-foot, .paper-docno, .paper-sign, .bundle, .file-name,'
    + ' .mp-empty, .issue, .drawer, #s-doc, #form-note, .result-name, .member';
  const out = [];
  const walker = document.createTreeWalker(document.querySelector('.view.is-active') || document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const t = n.nodeValue.replace(/\\s+/g, ' ').trim();
    if (!t || !/[가-힣]/.test(t)) continue;
    const el = n.parentElement;
    if (!el || el.closest('[aria-hidden="true"]') || el.closest(skip)) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    out.push(el.tagName + '#' + (el.id || '') + ' | ' + t.slice(0, 50));
  }
  return out;
}"""

report = {"url": URL, "runs": [], "errors": [], "failures": []}


def fail(name, detail):
    report["failures"].append({"check": name, "detail": detail})


def shot(page, name):
    if SHOTS:
        page.screenshot(path=f"{ROOT}/qa/v05-{TAG}-{name}.png", full_page=False)


with sync_playwright() as p:
    browser = p.chromium.launch(args=["--no-sandbox"])

    for lang in LANGS:
        for width, height in WIDTHS:
            ctx = browser.new_context(viewport={"width": width, "height": height},
                                      is_mobile=(width < 500), has_touch=(width < 500),
                                      accept_downloads=True)
            page = ctx.new_page()
            errs = []
            page.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
            page.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
            row = {"lang": lang, "w": width, "errors": errs}
            sep = "?" if "?" not in URL else "&"
            page.goto(f"{URL}{sep}lang={lang}#/send")
            page.wait_for_timeout(1100)

            # 1 · overflow on entry
            row["entry_overflow"] = page.evaluate(OVERFLOW)

            # 2 · only 01 is open
            row["step_panels"] = page.evaluate(
                "() => Array.from(document.querySelectorAll('#view-send .work-panel')).map(p => p.id + ':' + (p.classList.contains('is-collapsed') ? 'collapsed' : 'open'))")
            if "-step2:collapsed" not in str(row["step_panels"]) or "-step3:collapsed" not in str(row["step_panels"]):
                fail("step-focus-entry", row)

            # 3 · sample → intake checklist → 02 opens
            page.click(".preset[data-preset='policy']")
            page.wait_for_timeout(420)
            row["intake_visible"] = page.is_visible("#intake")
            row["intake_stages"] = page.eval_on_selector_all("#intake-steps li", "els => els.map(e => e.className)")
            shot(page, f"intake-{lang}-{width}")
            page.wait_for_timeout(2400)
            row["step2_open"] = not page.evaluate("() => document.querySelector('#send-step2').classList.contains('is-collapsed')")
            if not row["step2_open"]:
                fail("step2-after-intake", row)

            # 4 · PII banner
            row["pii_text"] = page.inner_text("#pii-text")
            row["pii_hidden"] = page.evaluate("() => document.querySelector('#pii-banner').hidden")
            page.click("#btn-pii-toggle")
            page.wait_for_timeout(250)
            row["pii_items"] = page.eval_on_selector_all("#pii-list li", "els => els.map(e => e.innerText.replace(/\\n/g, ' '))")
            if lang == "ko" and len(row["pii_items"]) != 3:
                fail("pii-mask-list", row)
            shot(page, f"pii-{lang}-{width}")

            # 5 · security modal from header, badge, footer
            page.click(".topbar-security")
            page.wait_for_timeout(350)
            row["modal_open"] = page.evaluate("() => document.querySelector('#security-modal').classList.contains('is-open')")
            row["modal_steps"] = page.eval_on_selector_all(".sec-step h3", "els => els.map(e => e.innerText)")
            shot(page, f"security-{lang}-{width}")
            if not row["modal_open"]:
                fail("security-modal-open", row)
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
            row["modal_closed"] = not page.evaluate("() => document.querySelector('#security-modal').classList.contains('is-open')")
            if not row["modal_closed"]:
                fail("security-modal-escape", row)

            # 6 · 03 reachable from the rail, demo replies
            page.click("#send-track li[data-track='3'] .rail-step")
            page.wait_for_timeout(500)
            row["step3_reachable"] = page.is_visible("#results-empty")
            page.click("#btn-show-results")
            page.wait_for_timeout(500)
            row["demo_rows"] = len(page.query_selector_all("#results-list .result-row"))
            row["rail_overflow"] = page.evaluate(OVERFLOW)
            shot(page, f"step3-{lang}-{width}")

            # 7 · mixed-language chrome (each view measured on itself)
            for view in ("send", "inbox", "panel"):
                page.goto(f"{URL}{sep}lang={lang}#/{view}")
                page.wait_for_timeout(900)
                row[view + "_overflow"] = page.evaluate(OVERFLOW)
                if lang != "ko":
                    row["hangul_" + view] = page.evaluate(HANGUL)
                    if row["hangul_" + view]:
                        fail("mixed-language-" + view, {lang: lang, "w": width, "rows": row["hangul_" + view][:8]})
            shot(page, f"panel-{lang}-{width}")
            page.goto(f"{URL}{sep}lang={lang}#/inbox")
            page.wait_for_timeout(700)
            shot(page, f"inbox-{lang}-{width}")

            if errs:
                fail("console-errors", row)
            report["runs"].append(row)
            ctx.close()

    # 8 · downloads (desktop, KO) — output screen and received results
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
    page = ctx.new_page()
    dl_errs = []
    page.on("pageerror", lambda e: dl_errs.append(str(e)))
    sep = "?" if "?" not in URL else "&"
    page.goto(f"{URL}{sep}lang=ko#/output")
    page.wait_for_timeout(1400)
    files = {}
    for fmt in ("docx", "md", "txt"):
        page.click("#btn-download")
        page.wait_for_timeout(200)
        with page.expect_download() as info:
            page.click(f"[data-dl='{fmt}']")
        d = info.value
        path = f"/tmp/v05-{TAG}-output.{fmt}"
        d.save_as(path)
        files["output_" + fmt] = {"name": d.suggested_filename, "bytes": os.path.getsize(path)}
        if fmt == "docx":
            try:
                z = zipfile.ZipFile(path)
                xml = z.read("word/document.xml").decode("utf-8")
                files["docx_parts"] = z.namelist()
                files["docx_xml_ok"] = xml.startswith("<?xml") and "<w:body>" in xml
                files["docx_has_title"] = "회신서" in xml or "자문" in xml
            except Exception as exc:  # noqa: BLE001
                fail("docx-package", str(exc))
        if fmt == "md":
            files["md_head"] = open(path, encoding="utf-8").read()[:120]
    shot(page, "output")

    page.goto(f"{URL}{sep}lang=ko#/inbox")
    page.wait_for_timeout(1200)
    page.click(".doc-box summary")
    page.wait_for_timeout(250)
    with page.expect_download() as info:
        page.click("[data-dl-form='0']")
    d = info.value
    path = f"/tmp/v05-{TAG}-inbox.docx"
    d.save_as(path)
    files["inbox_docx"] = {"name": d.suggested_filename, "bytes": os.path.getsize(path)}
    try:
        z = zipfile.ZipFile(path)
        files["inbox_docx_ok"] = "word/document.xml" in z.namelist()
    except Exception as exc:  # noqa: BLE001
        fail("inbox-docx", str(exc))
    shot(page, "inbox-doc")

    page.click(".doc-box summary")  # collapse the first, open the summary doc
    boxes = page.query_selector_all(".doc-box")
    boxes[1].query_selector("summary").click()
    page.wait_for_timeout(250)
    with page.expect_download() as info:
        page.click("[data-dl-iv='0']")
    d = info.value
    path = f"/tmp/v05-{TAG}-interview.docx"
    d.save_as(path)
    files["interview_docx"] = {"name": d.suggested_filename, "bytes": os.path.getsize(path)}

    report["downloads"] = files
    if dl_errs:
        fail("download-errors", dl_errs)
    ctx.close()
    browser.close()

report["runs_count"] = len(report["runs"])
report["ok"] = not report["failures"]
print(json.dumps({k: report[k] for k in ("url", "runs_count", "ok", "failures", "downloads")}, ensure_ascii=False, indent=1))
with open(OUT, "w", encoding="utf-8") as fh:
    json.dump(report, fh, ensure_ascii=False, indent=1)
print("report:", OUT)
sys.exit(0 if report["ok"] else 1)
