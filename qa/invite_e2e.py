#!/usr/bin/env python3
"""v0.5.1 — real two-device flow: BYOK builders, invite link + PIN, response package.

1. requester (desktop, ko) puts a request in, issues #invite=… + 6-digit PIN
2. a *fresh* browser context (no storage at all) opens that link, wrong PIN is
   refused, the right PIN opens the same session, the interview is answered
3. the responder finishes, the .docx and the .voxconsult.json are downloaded
4. the requester imports the package in 수신 결과 and 패널 취합
5. mobile 390px screenshots of every new surface

usage:  python3 qa/invite_e2e.py [--shots]
"""
import json
import os
import sys
import zipfile
from urllib.parse import urlparse

os.environ.setdefault("LD_LIBRARY_PATH", "/workspace/.chromelibs/root/usr/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

ROOT = "/workspace/work/voxconsult"
LIVE_URL = "https://beanalogue.github.io/voxconsult/?v=0.5.1"
if "--live" in sys.argv:
    os.environ["VOX_URL"] = LIVE_URL
URL = os.environ.get("VOX_URL", "http://127.0.0.1:8899/index.html")
SEP = "?" if "?" not in URL else "&"
SHOTS = "--shots" in sys.argv
TAG = os.environ.get("VOX_TAG", "local")
OUT = f"{ROOT}/qa/invite_report_{TAG}.json"
report = {"url": URL, "steps": {}, "failures": []}


def fail(name, detail):
    report["failures"].append({"check": name, "detail": detail})
    print("FAIL", name, json.dumps(detail, ensure_ascii=False)[:400])


def shot(page, name):
    if SHOTS:
        page.screenshot(path=f"{ROOT}/qa/v051-{TAG}-{name}.png", full_page=False)


def answer_all(page, count):
    """one answer per question, using the same submit button twice (store → next)"""
    for i in range(count):
        page.wait_for_selector("#answer-input", state="visible")
        page.fill("#answer-input", f"{i + 1}번 문항에 대한 자문위원의 답변입니다. 근거와 예외 상황을 함께 적습니다.")
        page.click("#btn-submit")
        page.wait_for_timeout(350)
        # the probe (if any) is optional; submit again moves to the next question
        page.click("#btn-submit")
        page.wait_for_timeout(450)


with sync_playwright() as p:
    browser = p.chromium.launch(args=["--no-sandbox"])

    # ── 1 · requester issues the link ────────────────────────────────
    req = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
    rp = req.new_page()
    errs = []
    rp.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
    rp.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
    rp.goto(f"{URL}{SEP}lang=ko#/send")
    rp.wait_for_timeout(1200)
    rp.click(".preset[data-preset='policy']")
    rp.wait_for_selector("#send-step3", state="attached")
    rp.wait_for_timeout(2600)
    report["steps"]["step2_open"] = not rp.evaluate("() => document.querySelector('#send-step2').classList.contains('is-collapsed')")
    report["steps"]["review_questions"] = rp.eval_on_selector_all(".rq-input", "els => els.length")
    rp.click("#btn-issue")
    rp.wait_for_timeout(900)
    link = rp.get_attribute("#invite-link", "href")
    pin = rp.inner_text("#invite-pin")
    report["steps"]["first_link_len"] = len(link or "")
    # "새 코드": a new PIN must produce a new link that still opens
    rp.click("#btn-new-pin")
    rp.wait_for_timeout(900)
    link2 = rp.get_attribute("#invite-link", "href")
    pin2 = rp.inner_text("#invite-pin")
    report["steps"]["new_pin_changed"] = (pin2 != pin) and (link2 != link)
    report["steps"]["new_pin"] = pin2
    if not report["steps"]["new_pin_changed"]:
        fail("new-pin", {"pin": [pin, pin2], "same_link": link == link2})
    rp.click("#btn-copy-invite")
    rp.wait_for_timeout(400)
    report["steps"]["copy_toast"] = rp.inner_text("#toast")
    if not report["steps"]["copy_toast"]:
        fail("copy-invite-toast", "")
    link, pin = link2, pin2
    report["steps"]["invite_link"] = link
    report["steps"]["pin"] = pin
    report["steps"]["link_len"] = len(link or "")
    parsed = urlparse(link or "")
    report["steps"]["link_has_hash"] = (parsed.fragment or "").startswith("invite=")
    if not report["steps"]["link_has_hash"]:
        fail("invite-link", link)
    if not (pin.isdigit() and len(pin) == 6):
        fail("invite-pin", pin)
    shot(rp, "1-requester-invite")

    # ── 2 · a fresh browser: no storage, no cookies ──────────────────
    fresh = browser.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True)
    fp = fresh.new_page()
    ferr = []
    fp.on("pageerror", lambda e: ferr.append("pageerror: " + str(e)))
    fp.on("console", lambda m: ferr.append("console: " + m.text) if m.type == "error" else None)
    fp.goto(link)
    fp.wait_for_timeout(1400)
    report["steps"]["fresh_storage_empty"] = fp.evaluate("() => ({ls: localStorage.length, ss: sessionStorage.length})")
    report["steps"]["gate_title"] = fp.inner_text("#gate-title")
    report["steps"]["gate_org"] = fp.inner_text("#gate-org")
    report["steps"]["gate_fields"] = fp.evaluate("() => !document.querySelector('#gate-who').hidden")
    report["steps"]["active_view"] = fp.evaluate("() => (document.querySelector('.view.is-active') || {}).id")
    if report["steps"]["active_view"] != "view-reply":
        fail("fresh-gate-view", report["steps"]["active_view"])
    if "해당" not in report["steps"]["gate_title"] and "개정안" not in report["steps"]["gate_title"]:
        fail("gate-title-is-the-request", report["steps"]["gate_title"])
    shot(fp, "2-gate")

    # wrong PIN first
    wrong = "000000" if pin != "000000" else "111111"
    for i, d in enumerate(wrong):
        fp.fill(f"#pin-inputs input >> nth={i}", d)
    fp.click("#btn-pin")
    fp.wait_for_timeout(400)
    report["steps"]["wrong_pin_error"] = fp.inner_text("#pin-error") if fp.is_visible("#pin-error") else ""
    report["steps"]["still_gate"] = fp.evaluate("() => (document.querySelector('.view.is-active') || {}).id")
    if not report["steps"]["wrong_pin_error"]:
        fail("wrong-pin-rejected", report["steps"]["wrong_pin_error"])
    shot(fp, "3-gate-wrong")

    # right PIN
    for i, d in enumerate(pin):
        fp.fill(f"#pin-inputs input >> nth={i}", d)
    fp.fill("#gate-name", "박자문")
    fp.fill("#gate-affil", "한국대학교 보건대학원")
    fp.click("#btn-pin")
    fp.wait_for_timeout(1600)
    report["parsep" if False else "steps"]["after_pin_view"] = fp.evaluate("() => (document.querySelector('.view.is-active') || {}).id")
    report["steps"]["session_title"] = fp.inner_text("#s-title")
    report["steps"]["questions"] = fp.inner_text("#opening-count")
    report["steps"]["hypo_visible"] = fp.evaluate("() => !document.querySelector('#opening-hypo-block').hidden")
    shot(fp, "4-studio-opening")
    if "studio" not in report["steps"]["after_pin_view"]:
        fail("pin-unlock", {"view": report["steps"]["after_pin_view"], "err": ferr})

    # ── 3 · interview → letter → package ────────────────────────────
    fp.click("#btn-begin")
    fp.wait_for_timeout(900)
    n = fp.eval_on_selector_all("#rail-list li", "els => els.length")
    report["steps"]["rail"] = n
    answer_all(fp, n)
    fp.wait_for_timeout(3200)
    report["steps"]["output_view"] = fp.evaluate("() => (document.querySelector('.view.is-active') || {}).id")
    report["steps"]["paper_title"] = fp.inner_text(".paper-title")
    report["steps"]["paper_sections"] = fp.eval_on_selector_all(".paper-section", "els => els.length")
    report["steps"]["paper_lead"] = fp.inner_text(".paper-lead")
    report["steps"]["pkg_card"] = fp.evaluate("() => !document.querySelector('#pkg-card').hidden")
    shot(fp, "5-output")

    files = {}
    fp.click("#btn-download")
    fp.wait_for_timeout(200)
    with fp.expect_download() as info:
        fp.click("[data-dl='docx']")
    d = info.value
    docx_path = f"/tmp/v051-{TAG}-reply.docx"
    d.save_as(docx_path)
    files["docx"] = {"name": d.suggested_filename, "bytes": os.path.getsize(docx_path)}
    try:
        z = zipfile.ZipFile(docx_path)
        xml = z.read("word/document.xml").decode("utf-8")
        files["docx_ok"] = "word/document.xml" in z.namelist() and "<w:body>" in xml
        files["docx_has_answer"] = "자문위원의 답변" in xml
    except Exception as exc:  # noqa: BLE001
        fail("docx", str(exc))

    with fp.expect_download() as info:
        fp.click("#btn-pkg-download")
    d = info.value
    pkg_path = f"/tmp/v051-{TAG}-response.voxconsult.json"
    d.save_as(pkg_path)
    pkg = json.load(open(pkg_path, encoding="utf-8"))
    files["package"] = {"name": d.suggested_filename, "bytes": os.path.getsize(pkg_path)}
    files["package_kind"] = pkg.get("kind")
    files["package_answers"] = len(pkg.get("interview") or [])
    files["package_responder"] = (pkg.get("responder") or {}).get("name")
    files["package_sections"] = len((pkg.get("paper") or {}).get("sections") or [])
    report["files"] = files
    if pkg.get("kind") != "voxconsult.response":
        fail("package-kind", pkg.get("kind"))
    if (pkg.get("responder") or {}).get("name") != "박자문":
        fail("package-name", pkg.get("responder"))

    # response code (compressed) round trip through the same copy pipeline
    code = fp.evaluate("""async () => {
      const s = window.__vox.state;
      const pkg = s.pkg;
      return await window.VOX_CODEC.pack(pkg);
    }""")
    report["steps"]["code_prefix"] = (code or "")[:2]
    report["steps"]["code_len"] = len(code or "")
    if not (code or "").startswith(("z.", "r.")):
        fail("response-code", report["steps"]["code_prefix"])

    # ── 4 · requester imports the package ───────────────────────────
    rp.goto(f"{URL}{SEP}lang=ko#/inbox")
    rp.wait_for_timeout(1200)
    rp.set_input_files("#view-inbox [data-import-file]", pkg_path)
    rp.wait_for_timeout(1200)
    report["steps"]["import_status"] = rp.inner_text("#view-inbox [data-import-status]")
    report["steps"]["inbox_cards"] = len(rp.query_selector_all("#inbox-list .rcard"))
    report["steps"]["inbox_names"] = rp.eval_on_selector_all("#inbox-list .rcard-name", "els => els.map(e => e.innerText.replace(/\\n/g,' '))")
    report["steps"]["inbox_response"] = rp.inner_text("#inbox-response")
    report["steps"]["inbox_imported_tag"] = rp.eval_on_selector_all("#inbox-list .fresh-tag", "els => els.map(e => e.innerText)")
    shot(rp, "6-inbox-imported")

    rp.click(".doc-box summary")
    rp.wait_for_timeout(300)
    report["steps"]["inbox_paper_title"] = rp.inner_text(".mini-paper .mp-title")
    report["steps"]["inbox_answer_text"] = rp.evaluate("() => { const p = document.querySelector('.mini-paper'); return p ? p.innerText.slice(0, 300) : ''; }")

    rp.goto(f"{URL}{SEP}lang=ko#/panel")
    rp.wait_for_timeout(1000)
    report["steps"]["panel_title"] = rp.inner_text("#panel-title")
    report["steps"]["panel_response"] = rp.inner_text("#panel-response")
    report["steps"]["panel_members"] = rp.eval_on_selector_all("#panel-members .member", "els => els.map(e => e.innerText.replace(/\\n/g,' '))")
    report["steps"]["panel_issues"] = rp.eval_on_selector_all(".issue", "els => els.length")
    report["steps"]["panel_badge"] = rp.eval_on_selector_all(".issue .badge", "els => els.map(e => e.innerText)")
    report["steps"]["panel_opinion"] = rp.inner_text("#panel-opinion")
    shot(rp, "7-panel-imported")

    # paste the response code on the panel screen as well (second import path)
    rp.fill("#view-panel [data-import-code]", code[:40] + "\n" + code[40:])
    rp.click("#view-panel [data-import-load]")
    rp.wait_for_timeout(700)
    report["steps"]["panel_dup_status"] = rp.inner_text("#view-panel [data-import-status]")
    if "이미" not in report["steps"]["panel_dup_status"]:
        fail("wrapped-code-import", report["steps"]["panel_dup_status"])

    report["errors"] = {"requester": errs, "responder": ferr}
    if errs or ferr:
        fail("console", {"requester": errs[:4], "responder": ferr[:4]})

    # ── 5 · mobile 390 checks ───────────────────────────────────────
    mob = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                              accept_downloads=True)
    mp = mob.new_page()
    merr = []
    mp.on("pageerror", lambda e: merr.append(str(e)))
    overflow = """() => {
      const w = document.documentElement.clientWidth;
      const skip = ['.drawer', '.modal', '.assemble', '.issue-table'];
      const bad = Array.from(document.querySelectorAll('body *'))
        .filter(el => !skip.some(s => el.closest(s)))
        .filter(el => getComputedStyle(el).position !== 'fixed')
        .filter(el => { const r = el.getBoundingClientRect(); return r.right > w + 1 && r.width > 0; })
        .slice(0, 6)
        .map(el => el.tagName + '.' + (el.className || '').toString().split(' ')[0] + ':' + Math.round(el.getBoundingClientRect().right));
      return { scroll: document.documentElement.scrollWidth - w, bad };
    }"""
    mp.goto(f"{URL}{SEP}lang=ko#/send")
    mp.wait_for_timeout(900)
    mp.click("#btn-byok")
    mp.wait_for_timeout(400)
    report["steps"]["m_byok"] = mp.evaluate(overflow)
    shot(mp, "m-byok")
    mp.keyboard.press("Escape")
    mp.wait_for_timeout(200)
    mp.click(".preset[data-preset='policy']")
    mp.wait_for_timeout(2800)
    mp.click("#btn-issue")
    mp.wait_for_timeout(900)
    report["steps"]["m_invite"] = mp.evaluate(overflow)
    shot(mp, "m-invite")
    mlink = mp.get_attribute("#invite-link", "href")
    mpin = mp.inner_text("#invite-pin")

    fresh2 = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    f2 = fresh2.new_page()
    f2.goto(mlink)
    f2.wait_for_timeout(1300)
    report["steps"]["m_gate"] = f2.evaluate(overflow)
    shot(f2, "m-gate")
    for i, d in enumerate(mpin):
        f2.fill(f"#pin-inputs input >> nth={i}", d)
    f2.click("#btn-pin")
    f2.wait_for_timeout(1500)
    report["steps"]["m_studio"] = f2.evaluate(overflow)
    shot(f2, "m-studio")

    mp.goto(f"{URL}{SEP}lang=ko#/inbox")
    mp.wait_for_timeout(900)
    report["steps"]["m_inbox_with_import"] = mp.evaluate(overflow)
    shot(mp, "m-inbox")
    mp.goto(f"{URL}{SEP}lang=ko#/panel")
    mp.wait_for_timeout(900)
    report["steps"]["m_panel_with_import"] = mp.evaluate(overflow)
    shot(mp, "m-panel")
    if any(v["scroll"] > 1 or v["bad"] for k, v in report["steps"].items() if k.startswith("m_")):
        fail("mobile-overflow", {k: v for k, v in report["steps"].items() if k.startswith("m_")})
    if merr:
        fail("mobile-console", merr[:4])

    browser.close()

report["ok"] = not report["failures"]
print(json.dumps({k: report[k] for k in ("url", "ok", "failures", "files")}, ensure_ascii=False, indent=1))
json.dump(report, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("report:", OUT)
sys.exit(0 if report["ok"] else 1)
