"""i18n 키 누락 검사 — 4개 국어(ko·en·ja·zh) 사전과 index.html의 인라인 키를 대조한다.

usage:
  LD_LIBRARY_PATH=... python3 qa/i18n_key_check.py            # 로컬 web/
  LD_LIBRARY_PATH=... python3 qa/i18n_key_check.py --live     # 라이브 GitHub Pages

검사 기준
  1) en·ja·zh 세 사전의 키 집합이 완전히 같을 것 (누락 0)
  2) index.html의 data-i18n·data-i18n-html·data-i18n-ph·data-i18n-aria 키가
     se 세 사전에 모두 있을 것 (누락 0)
  3) ko 사전은 JS가 직접 쓰는 문자열만 담는다(정적 문구는 index.html의 한국어 원문).
     따라서 ko에 없는 키는 index.html에 한국어 원문이 있어야 하고, 없으면 결함이다.
"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

ROOT = "/workspace/work/voxconsult"
LIVE = "https://beanalogue.github.io/voxconsult/"
for arg in sys.argv:
    if arg.startswith("--root="):
        ROOT = arg.split("=", 1)[1]
URL = (LIVE if "--live" in sys.argv else "file://" + ROOT + "/web/index.html") + "?lang=ko#/start"
NEW_KEYS = ["studio.trPrep", "studio.trPreparing", "studio.trLoading", "studio.trReady"]

# HEAD(c489957) 시점에 이미 ko 사전에도 index.html 인라인에도 없던 키들.
# 이번 변경이 새로 만든 누락이 아니므로 기준선으로 고정해 두고, 여기에 더해지는
# 키가 있으면 결함으로 본다.
PRE_EXISTING_KO_GAPS = {
    "inbox.languageTag", "output.copyBlocked", "output.copyToast", "output.downloadToast",
    "output.noDoc", "reply.dropToast", "reply.needFile", "reply.outcomeEyebrow",
    "reply.pasteToast", "start.docLetterB", "start.docLetterI", "start.docLetterMark",
    "start.docReplyB", "start.docReplyI", "start.docReplyMark", "start.docSummaryB",
    "start.docSummaryI", "start.docSummaryMark", "start.getLabel", "start.reqP",
    "start.reqS1", "start.reqS2", "start.reqS3", "start.resP", "start.resS1",
    "start.resS2", "start.resS3", "start.stepAdd", "start.stepDo", "start.stepGet",
    "studio.assembleEyebrow", "studio.cited", "studio.hostEyebrow", "studio.noSession",
    "studio.opening1", "studio.opening2", "studio.opening3", "studio.paused",
    "studio.progressNote", "studio.railSessionBody", "studio.sessionEyebrow", "studio.step0",
    "toast.inviteCopy", "xl.compare", "xl.summaryNote", "xl.summaryTitle",
}


async def main():
    report = {"url": URL}
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page()
        await page.goto(URL)
        await page.wait_for_timeout(1500)
        data = await page.evaluate("""() => {
          const ui = window.VOX_I18N.ui;
          const langs = Object.keys(ui);
          const all = new Set();
          langs.forEach(l => Object.keys(ui[l]).forEach(k => all.add(k)));
          const inline = new Set();
          document.querySelectorAll('[data-i18n],[data-i18n-html],[data-i18n-ph],[data-i18n-aria]').forEach(el => {
            ['data-i18n','data-i18n-html','data-i18n-ph','data-i18n-aria'].forEach(a => {
              if (el.hasAttribute(a)) inline.add(el.getAttribute(a));
            });
          });
          const out = { langs, counts: {}, keys: {}, inline: [...inline] };
          langs.forEach(l => { out.counts[l] = Object.keys(ui[l]).length; out.keys[l] = Object.keys(ui[l]); });
          return out;
        }""")
        await browser.close()

    langs = data["langs"]
    keys = {l: set(data["keys"][l]) for l in langs}
    inline = set(data["inline"])
    report["languages"] = langs
    report["dictionary_keys"] = data["counts"]

    # 1) en · ja · zh 키 집합 동일
    base = keys.get("en", set())
    report["en_ja_zh_missing"] = {l: sorted(base - keys[l]) + sorted(keys[l] - base) for l in ("ja", "zh")}
    report["en_ja_zh_identical"] = all(not v for v in report["en_ja_zh_missing"].values())

    # 2) index.html 인라인 키가 en·ja·zh에 모두 존재
    report["html_keys_total"] = len(inline)
    report["html_keys_missing"] = {l: sorted(inline - keys[l]) for l in ("en", "ja", "zh")}
    report["html_keys_ok"] = all(not v for v in report["html_keys_missing"].values())

    # 3) ko에 없는 키 = index.html 한국어 원문으로 대체되어야 함
    ko_missing = sorted((base | inline) - keys.get("ko", set()))
    report["ko_missing"] = ko_missing
    report["ko_missing_without_inline"] = [k for k in ko_missing if k not in inline]
    report["ko_new_gaps"] = [k for k in report["ko_missing_without_inline"] if k not in PRE_EXISTING_KO_GAPS]
    report["ko_ok"] = not report["ko_new_gaps"]

    # 4) 새로 추가한 로딩 문구 4키
    report["new_keys"] = {k: {l: (k in keys[l]) for l in langs} for k in NEW_KEYS}
    report["new_keys_ok"] = all(all(v.values()) for v in report["new_keys"].values())

    report["ok"] = report["en_ja_zh_identical"] and report["html_keys_ok"] and report["ko_ok"] and report["new_keys_ok"]

    out_path = os.path.join(ROOT, "qa", "i18n_key_report_live.json" if "--live" in sys.argv else "i18n_key_report.json")
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w", encoding="utf8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    print(json.dumps({k: v for k, v in report.items() if k not in ("ko_missing",)}, ensure_ascii=False, indent=1))
    print("ko_missing:", len(report["ko_missing"]), "-> without inline:", len(report["ko_missing_without_inline"]), "new gaps:", report["ko_new_gaps"])
    print("OK" if report["ok"] else "DEFECT")


asyncio.run(main())
