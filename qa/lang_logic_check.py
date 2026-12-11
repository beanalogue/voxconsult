"""로직 검수 — 브라우저 없이 언어 오버레이를 확인한다.

i18n.js · i18n-scen.js · data.js · app.js 를 최소 DOM 스텁 위에서 quickjs로 실행하고
KO/EN/JA 오버레이, 요청자 수정 보호, 번역 누락, UI 키 패리티를 검사한다.

usage: python3 qa/lang_logic_check.py
"""
import json
import re
import sys
from pathlib import Path

import quickjs

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "web"

PRELUDE = r"""
function makeEl() {
  const el = {
    textContent: "", innerHTML: "", value: "", hidden: false, open: false,
    dataset: {}, style: { setProperty() {}, width: "" }, disabled: false, checked: false,
    lastChild: null, lastElementChild: null, children: [], files: null,
    classList: { toggle() {}, add() {}, remove() {}, contains() { return false; } },
    setAttribute() {}, getAttribute() { return null; }, removeAttribute() {},
    addEventListener() {}, removeEventListener() {}, appendChild() {}, remove() {},
    focus() {}, select() {}, click() {}, scrollIntoView() {}, closest() { return null; },
    querySelector() { return makeEl(); }, querySelectorAll() { return []; },
    setSelectionRange() {}, getBoundingClientRect() { return { right: 0 }; },
    outerHTML: "", innerText: "", selectionStart: 0, selectionEnd: 0
  };
  return el;
}
var __stub = makeEl();
var window = this;
var document = {
  documentElement: { lang: "ko", clientWidth: 1440, scrollWidth: 1440 },
  title: "", readyState: "complete", body: Object.assign(makeEl(), { style: {} }),
  querySelector: function () { return __stub; },
  querySelectorAll: function () { return []; },
  addEventListener: function () {},
  createElement: function () { return makeEl(); },
  execCommand: function () { return true; },
  getElementById: function () { return __stub; }
};
var navigator = { language: "ko-KR", clipboard: null };
var localStorage = { _v: {}, getItem: function (k) { return this._v[k] || null; }, setItem: function (k, v) { this._v[k] = String(v); } };
var matchMedia = function () { return { matches: false }; };
var location = { hash: "" };
var history = { replaceState: function () {} };
var setTimeout = function () { return 0; };
var clearTimeout = function () {};
var setInterval = function () { return 0; };
var clearInterval = function () {};
var scrollTo = function () {};
var Blob = function () {};
var URL = { createObjectURL: function () { return ""; }, revokeObjectURL: function () {} };
var print = function () {};
var addEventListener = function () {};
var removeEventListener = function () {};
"""

PROBE = r"""
JSON.stringify((function () {
  var vox = window.__vox, D = window.VOX_DATA;
  var out = { loaded: !!vox, langs: Object.keys(vox.languages) };
  var policy = D.presets.policy;
  function probe(lang) {
    vox.setLang(lang, { silent: true });
    var s = vox.localizedSession(policy);
    var q1 = s.questions[0];
    return {
      lang: vox.lang,
      sector: s.sector,
      greet: s.briefing.greet.slice(0, 60),
      why1: s.briefing.why[0].slice(0, 60),
      agenda1: s.briefing.agenda[0].field,
      chips: s.briefing.chips.length,
      qa: s.briefing.qa.length,
      q1field: q1.field,
      q1q: q1.q.slice(0, 60),
      q1guess: q1.guess.slice(0, 50),
      q1claims: q1.claims.length,
      q1transcript: !!q1.transcript,
      q3probe: !!(s.questions[2].pushback || s.questions[2].followup),
      ref1: s.refs.ref1.label,
      ref4note: s.refs.ref4.note.slice(0, 40),
      parse1: s.parse[0].detail,
      uiStage: vox.t("studio.stage0"),
      uiVoice: vox.t("studio.voiceNote", { name: "X", pitch: 0.95, rate: "0.95" }),
      uiBubble: vox.t("studio.answerBubble", { n: "01" })
    };
  }
  out.probes = { ko: probe("ko"), en: probe("en"), ja: probe("ja"), zh: probe("zh") };

  var draft = JSON.parse(JSON.stringify(policy));
  draft.questions[0].q = "제가 직접 고친 질문입니다";
  draft.questions[0]._edited = true;
  draft.briefing.greetEdited = true;
  draft.briefing.greet = "제가 고친 인사말";
  vox.setLang("en", { silent: true });
  var edited = vox.localizedSession(draft);
  out.editGuard = { q: edited.questions[0].q, greet: edited.briefing.greet, field: edited.questions[0].field };

  var SCEN = window.VOX_I18N_SCEN;
  var missing = [];
  var bases = { policy: D.presets.policy, research: D.presets.research, industry: D.presets.industry, generic: D.generic };
  Object.keys(SCEN).forEach(function (key) {
    ["en", "ja", "zh"].forEach(function (lang) {
      var block = SCEN[key][lang], base = bases[key];
      if (!block) { missing.push(key + "." + lang); return; }
      if (!block.briefing || !block.briefing.greet || !block.briefing.why || !block.briefing.agenda) missing.push(key + "." + lang + ".briefing");
      base.questions.forEach(function (q) {
        var tr = block.questions && block.questions[q.id];
        if (!tr) { missing.push(key + "." + lang + "." + q.id); return; }
        ["field", "short", "brief", "q", "guess", "intent", "reflect", "transcript"].forEach(function (f) {
          if (!tr[f]) missing.push(key + "." + lang + "." + q.id + "." + f);
        });
        if (!tr.claims || tr.claims.length !== q.claims.length) missing.push(key + "." + lang + "." + q.id + ".claims");
        if (q.followup && !tr.followup) missing.push(key + "." + lang + "." + q.id + ".followup");
        if (q.pushback && (!tr.pushback || !tr.pushback.text || !tr.pushback.persona)) missing.push(key + "." + lang + "." + q.id + ".pushback");
      });
      if (base.refs) {
        Object.keys(base.refs).forEach(function (id) {
          var r = block.refs && block.refs[id];
          if (!r) { missing.push(key + "." + lang + "." + id); return; }
          ["kind", "label", "head", "body", "highlight", "note"].forEach(function (f) {
            if (!r[f]) missing.push(key + "." + lang + "." + id + "." + f);
          });
        });
      }
      var qa = block.briefing.qa || [];
      if (qa.length !== (base.briefing.qa || []).length) missing.push(key + "." + lang + ".qa-count");
      if (qa.some(function (x) { return !x.a || !x.keys || !x.keys.length; })) missing.push(key + "." + lang + ".qa-keys");
    });
  });
  out.missing = missing;
  out.uiCount = { en: Object.keys(window.VOX_I18N.ui.en).length, ja: Object.keys(window.VOX_I18N.ui.ja).length, zh: Object.keys(window.VOX_I18N.ui.zh || {}).length };
  return out;
})())
"""


def main():
    ctx = quickjs.Context()
    ctx.set_memory_limit(256 * 1024 * 1024)
    ctx.set_max_stack_size(4 * 1024 * 1024)
    ctx.eval(PRELUDE)
    for name in ["i18n.js", "i18n-scen.js", "i18n-zh.js", "i18n-scen-zh.js", "data.js", "app.js"]:
        ctx.eval((WEB / name).read_text(encoding="utf-8"))
    data = json.loads(ctx.eval(PROBE))

    ui = json.loads(ctx.eval("JSON.stringify({en: Object.keys(window.VOX_I18N.ui.en), ja: Object.keys(window.VOX_I18N.ui.ja), zh: Object.keys(window.VOX_I18N.ui.zh || {})})"))
    html = (WEB / "index.html").read_text(encoding="utf-8")
    app = (WEB / "app.js").read_text(encoding="utf-8")
    used = sorted(set(re.findall(r'data-i18n(?:-html|-ph|-aria)?="([^"]+)"', html)))
    js_keys = sorted(set(re.findall(r'tt\("([a-zA-Z0-9.]+)"', app)))

    data["ui"] = {
        "en": len(ui["en"]), "ja": len(ui["ja"]), "zh": len(ui["zh"]),
        "onlyEn": [k for k in ui["en"] if k not in ui["ja"]],
        "onlyJa": [k for k in ui["ja"] if k not in ui["en"]],
        "missingZh": [k for k in ui["en"] if k not in ui["zh"]],
    }
    data["htmlKeys"] = {
        "count": len(used),
        "missingEn": [k for k in used if k not in ui["en"]],
        "missingJa": [k for k in used if k not in ui["ja"]],
        "missingZh": [k for k in used if k not in ui["zh"]],
    }
    data["jsKeys"] = {
        "count": len(js_keys),
        "missingEn": [k for k in js_keys if k not in ui["en"]],
        "missingJa": [k for k in js_keys if k not in ui["ja"]],
        "missingZh": [k for k in js_keys if k not in ui["zh"]],
    }
    # keys the script uses dynamically (character state, speed presets, assemble
    # steps) are referenced as plain strings, not through tt("...") — Korean needs
    # them too, or the Korean screen would print the key itself.
    ko = json.loads(ctx.eval("JSON.stringify(Object.keys(window.VOX_I18N.ui.ko))"))
    dynamic = [k for k in ui["en"] if re.search(r'"%s"' % re.escape(k), app) and k not in ko]
    data["koDynamicKeys"] = {"missing": [k for k in dynamic if k != "doc.title"]}

    (ROOT / "qa" / "lang_logic_report.json").write_text(
        json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(data, ensure_ascii=False, indent=1))

    bad = data["missing"] or data["ui"]["onlyEn"] or data["ui"]["onlyJa"] or data["ui"]["missingZh"] \
        or data["htmlKeys"]["missingEn"] or data["htmlKeys"]["missingJa"] or data["htmlKeys"]["missingZh"] \
        or data["jsKeys"]["missingEn"] or data["jsKeys"]["missingJa"] or data["jsKeys"]["missingZh"] \
        or data["koDynamicKeys"]["missing"]
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
