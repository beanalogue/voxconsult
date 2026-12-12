#!/usr/bin/env python3
"""v0.5.1 — BYOK unit checks + a stubbed end-to-end run (no API key needed).

A · pure builders/parsers for all four providers, JSON extraction, error mapping,
    plan/follow-up/letter normalisation, prompt language + PII masking, storage.
B · the real app wired to a stubbed fetch: connect in the UI, paste a request,
    watch the briefing/questions/hypotheses arrive, answer one question and see
    the model's follow-up, finish and check the letter came from the model.
C · failure paths: 401 and a network rejection show a Korean, actionable error
    with a demo fallback that actually works.

usage: python3 qa/byok_unit.py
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
OUT = f"{ROOT}/qa/byok_report_{os.environ.get('VOX_TAG', 'local')}.json"
report = {"url": URL, "units": {}, "e2e": {}, "errors": {}, "failures": []}


def fail(name, detail):
    report["failures"].append({"check": name, "detail": detail})
    print("FAIL", name, json.dumps(detail, ensure_ascii=False)[:500])


STUB = """
window.__stub = null;
window.__queue = [];
window.__stubDefault = null;
window.__calls = [];
(() => {
  const real = window.fetch.bind(window);
  window.fetch = async (url, opt) => {
    let body = null;
    try { body = opt && opt.body ? JSON.parse(opt.body) : null; } catch (e) { body = opt && opt.body; }
    window.__calls.push({ url: String(url), headers: (opt && opt.headers) || {}, body });
    if (window.__queue && window.__queue.length) return answer(window.__queue.shift(), real, url, opt);
    if (window.__stubDefault) return answer(window.__stubDefault, real, url, opt);
    return real(url, opt);
  };
  function answer(s, real, url, opt) {
    if (s.throw) throw new TypeError("Failed to fetch");
    return new Response(JSON.stringify(s.body || {}), { status: s.status || 200, headers: { "Content-Type": "application/json" } });
  }
})();
"""

PLAN = {
    "title": "AI가 읽은 자문 요청 · 지역보건계획",
    "deadline": "2026. 12. 19.",
    "briefing": {
        "greet": "자문위원님, 요청서를 읽었습니다. 배경부터 짚고 질문 여섯 개를 여쭙겠습니다.",
        "why": ["연구원이 개정안의 집행력을 검토하고 있습니다.", "회신기한은 12월 19일입니다."],
        "context": [{"kind": "원문", "title": "개정안 제8조의2", "text": "참여를 보장하도록 노력하여야 한다는 연성 규정입니다."}],
        "agenda": [{"field": "참여의 법적 성격", "hint": "의무인지 권고인지"}],
        "timeNote": "문항은 여섯 개, 약 10분입니다.",
    },
    "hypotheses": ["개정안은 집행력이 약할 것이다.", "지자체 격차가 클 것이다."],
    "questions": [
        {"id": "q1", "field": "참여의 법적 성격", "short": "법적 성격", "q": "개정안의 참여 조항은 의무로 볼 수 있습니까?",
         "brief": "집행력 판단", "guess": "권고 수준에 머문다고 봅니다.", "intent": "지침 문구 보완", "claims": ["연성규정"]},
        {"id": "q2", "field": "참여 시점", "short": "시점", "q": "계획 수립 어느 단계에서 참여해야 합니까?",
         "brief": "절차 설계", "guess": "초기 단계가 적절합니다.", "intent": "절차 명시", "claims": ["절차"]},
        {"id": "q3", "field": "역량 격차", "short": "격차", "q": "인력이 없는 지자체는 어떻게 보완해야 합니까?",
         "brief": "격차 보완", "guess": "광역 지원이 필요합니다.", "intent": "지원 방안", "claims": ["지원"]},
    ],
}
FOLLOW = {"reflect": "의무 규정이 아니라 권고 수준이라는 점을 확인했습니다.", "followup": "그렇다면 집행력을 높일 문구는 무엇입니까?", "claims": ["연성규정", "집행력"]}
LETTER = {
    "lead": "요청하신 개정안 검토 사항에 대하여 아래와 같이 회신드립니다.",
    "sections": [
        {"h": "01. 참여의 법적 성격", "text": "개정안의 참여 조항은 권고 수준으로 판단됩니다. 집행력 확보에는 별도 근거가 필요합니다."},
        {"h": "02. 참여 시점", "text": "계획 수립 초기 단계에 참여하는 것이 적절합니다."},
        {"h": "03. 역량 격차", "text": "인력이 없는 지자체는 광역 지원으로 보완하여야 합니다."},
    ],
    "closing": "이상과 같이 회신드립니다.",
}
LETTER_ACADEMIC = {
    "lead": "요청하신 개정안 검토 사항에 대하여 아래와 같이 답한다.",
    "sections": [
        {"h": "01. 참여의 법적 성격", "text": "개정안의 참여 조항은 권고 수준으로 판단된다."},
        {"h": "02. 참여 시점", "text": "계획 수립 초기 단계에 참여하는 것이 적절하다."},
        {"h": "03. 역량 격차", "text": "인력이 없는 지자체는 광역 지원으로 보완하여야 한다."},
    ],
    "closing": "이상과 같이 답한다.",
}
PASTE = ("안녕하세요. 지역보건의료계획 개정안 검토를 요청드립니다. "
         "1. 한의약 부문 참여의 법적 성격 2. 참여 시점 3. 역량 격차 보완 "
         "담당 박서연 010-1234-5678 seoyeon.park@example.kr 주민 880312-1234567")

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--no-sandbox"])

    # ── A · pure units ──────────────────────────────────────────────
    page = browser.new_context().new_page()
    page.goto(URL + "#/start")
    page.wait_for_timeout(700)
    units = page.evaluate("""() => {
      const B = window.VOX_BYOK;
      const out = { build: {}, parse: {}, errors: {}, json: {}, prompt: {}, maps: {}, storage: {} };
      for (const id of ["gemini", "openai", "anthropic", "custom"]) {
        const cfg = { provider: id, key: "KEY-" + id, model: "model-" + id, baseUrl: "http://localhost:11434/v1" };
        const r = B.buildRequest(cfg, { system: "SYS", user: "USR", maxTokens: 100 });
        out.build[id] = { url: r.url, method: r.method, headers: r.headers, body: r.body };
      }
      const samples = {
        gemini: { candidates: [{ content: { parts: [{ text: '{"a":1}' }] }, finishReason: "STOP" }], usageMetadata: { totalTokenCount: 3 } },
        openai: { choices: [{ message: { content: '{"a":1}' }, finish_reason: "stop" }] },
        anthropic: { content: [{ type: "text", text: '{"a":1}' }], stop_reason: "end_turn" },
        custom: { choices: [{ message: { content: '{"a":1}' } }] }
      };
      for (const id of Object.keys(samples)) {
        try {
          const r = B.parseReply({ provider: id, key: "k", model: "m" }, samples[id]);
          out.parse[id] = { text: r.text, usage: !!r.usage };
        } catch (e) { out.parse[id] = { error: String(e.message || e) }; }
      }
      out.parse.empty = (() => { try { B.parseReply({ provider: "openai" }, { choices: [{ message: { content: "" } }] }); return "no-throw"; } catch (e) { return e.kind + ": " + e.message.slice(0, 40); } })();
      [401, 403, 404, 429, 500, 400].forEach(s => { out.errors[s] = B.errorFromStatus({ provider: "openai" }, s, "detail").message; });
      out.errors.network = B.errorFromNetwork({ provider: "custom" }, new TypeError("x")).message;
      out.errors.networkGemini = B.errorFromNetwork({ provider: "gemini" }, new TypeError("x")).message;
      out.json.fenced = B.extractJson('```json\\n{"x":1}\\n```');
      out.json.prose = B.extractJson('Sure, here it is: {"x":{"y":2}} done');
      out.json.broken = (() => { try { B.extractJson("no json here"); return "no-throw"; } catch (e) { return e.kind; } })();
      const plan = B.mapPlan(JSON.parse(JSON.stringify(%s)), { title: "fallback" });
      out.maps.plan = { title: plan.title, q: plan.questions.length, hypo: plan.hypotheses.length, greet: plan.briefing.greet.slice(0, 12), ctx: plan.briefing.context.length };
      out.maps.planBad = (() => { try { B.mapPlan({ questions: [] }, {}); return "no-throw"; } catch (e) { return e.kind; } })();
      out.maps.follow = B.mapFollowup({ reflect: "ok", followup: "more?", claims: ["a"] });
      out.maps.letter = B.mapLetter({ lead: "L", sections: [{ h: "h", text: "t" }], closing: "C" }, []);
      const pp = B.planPrompt({ request: "010-****-5678 h***@example.kr", lang: "en", org: "O", docNo: "D", title: "T" });
      out.prompt.planLang = pp.system.indexOf("English") >= 0;
      out.prompt.planMasked = pp.user.indexOf("010-****-5678") >= 0;
      const jp = B.planPrompt({ request: "x", lang: "ja" });
      out.prompt.planJa = jp.system.indexOf("Japanese") >= 0;
      const lp = B.letterPrompt({ lang: "ko", tone: "academic", title: "T", org: "O", docNo: "D", request: "R", answers: [{ q: "Q", a: "A" }] });
      out.prompt.letterTone = lp.system.indexOf("-한다") >= 0;
      out.prompt.letterQA = lp.user.indexOf("A1. A") >= 0;
      B.clearConfig();
      B.saveConfig({ provider: "openai", key: "k1", model: "m1", remember: true });
      out.storage.local = !!localStorage.getItem(B.STORE_KEY);
      out.storage.sessionAfterLocal = !!sessionStorage.getItem(B.STORE_KEY);
      B.clearConfig();
      B.saveConfig({ provider: "gemini", key: "k2", model: "m2", remember: false });
      out.storage.session = !!sessionStorage.getItem(B.STORE_KEY);
      out.storage.localAfterSession = !!localStorage.getItem(B.STORE_KEY);
      out.storage.loaded = B.loadConfig();
      B.clearConfig();
      out.storage.cleared = { l: !!localStorage.getItem(B.STORE_KEY), s: !!sessionStorage.getItem(B.STORE_KEY) };
      out.statusDemo = B.statusLine({ provider: "gemini" });
      out.statusReady = B.statusLine({ provider: "openai", key: "k", model: "gpt-6.1-terra" });
      return out;
    }""" % json.dumps(PLAN))
    report["units"] = units

    # assertions
    b = units["build"]
    if not b["gemini"]["url"].startswith("https://generativelanguage.googleapis.com/v1beta/models/model-gemini:generateContent?key=KEY-gemini"):
        fail("gemini-url", b["gemini"]["url"])
    if b["gemini"]["body"].get("store") is not False:
        fail("gemini-store-off", b["gemini"]["body"].get("store"))
    if b["gemini"]["body"].get("systemInstruction", {}).get("parts", [{}])[0].get("text") != "SYS":
        fail("gemini-system", b["gemini"]["body"])
    if "KEY-gemini" in json.dumps(b["gemini"]["body"]):
        fail("gemini-key-in-body", "key leaked into the body")
    if b["openai"]["url"] != "https://api.openai.com/v1/chat/completions":
        fail("openai-url", b["openai"]["url"])
    if b["openai"]["headers"].get("Authorization") != "Bearer KEY-openai":
        fail("openai-auth", b["openai"]["headers"])
    if b["openai"]["body"]["messages"][0] != {"role": "system", "content": "SYS"}:
        fail("openai-messages", b["openai"]["body"]["messages"])
    if b["anthropic"]["headers"].get("anthropic-dangerous-direct-browser-access") != "true":
        fail("anthropic-browser-header", b["anthropic"]["headers"])
    if b["anthropic"]["headers"].get("x-api-key") != "KEY-anthropic" or b["anthropic"]["body"].get("system") != "SYS":
        fail("anthropic-shape", b["anthropic"])
    if b["custom"]["url"] != "http://localhost:11434/v1/chat/completions":
        fail("custom-url", b["custom"]["url"])
    if b["custom"]["headers"].get("Authorization") != "Bearer KEY-custom":
        fail("custom-auth", b["custom"]["headers"])

    for pid in ("gemini", "openai", "anthropic", "custom"):
        if units["parse"].get(pid, {}).get("text") != '{"a":1}':
            fail("parse-" + pid, units["parse"].get(pid))
    if not str(units["parse"]["empty"]).startswith("parse"):
        fail("parse-empty", units["parse"]["empty"])
    for code, must in ((401, "거부"), (404, "모델"), (429, "한도"), (500, "오류")):
        if must not in units["errors"][str(code)]:
            fail("error-" + str(code), units["errors"][str(code)])
    if "CORS" not in units["errors"]["network"] or "OLLAMA_ORIGINS" not in units["errors"]["network"]:
        fail("error-network", units["errors"]["network"])
    if "CORS" not in units["errors"]["networkGemini"]:
        fail("error-network-gemini", units["errors"]["networkGemini"])
    if units["json"]["fenced"] != {"x": 1} or units["json"]["prose"] != {"x": {"y": 2}} or units["json"]["broken"] != "parse":
        fail("json-extract", units["json"])
    if units["maps"]["plan"]["q"] != 3 or units["maps"]["plan"]["hypo"] != 2 or units["maps"]["plan"]["ctx"] != 1:
        fail("map-plan", units["maps"]["plan"])
    if units["maps"]["planBad"] != "parse":
        fail("map-plan-invalid", units["maps"]["planBad"])
    if units["maps"]["letter"]["sections"][0]["text"] != "t":
        fail("map-letter", units["maps"]["letter"])
    if not (units["prompt"]["planLang"] and units["prompt"]["planMasked"] and units["prompt"]["planJa"]):
        fail("prompt-plan", units["prompt"])
    if not units["prompt"]["letterTone"] or not units["prompt"]["letterQA"]:
        fail("prompt-letter", units["prompt"])
    st = units["storage"]
    if not st["local"] or st["sessionAfterLocal"] or not st["session"] or st["localAfterSession"]:
        fail("storage-switch", st)
    if st["cleared"]["l"] or st["cleared"]["s"]:
        fail("storage-clear", st["cleared"])
    if units["statusDemo"]["ready"] or not units["statusReady"]["ready"]:
        fail("status-line", [units["statusDemo"], units["statusReady"]])
    page.close()

    # ── B · stubbed end-to-end through the real UI ─────────────────
    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    ctx.add_init_script(STUB)
    pg = ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
    pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
    pg.goto(URL + f"{SEP}lang=ko#/send")
    pg.wait_for_timeout(900)
    # connect through the panel, as a person would
    pg.click("#btn-byok")
    pg.wait_for_timeout(250)
    pg.select_option("#byok-provider", "openai")
    pg.wait_for_timeout(150)
    pg.fill("#byok-key", "sk-test-123")
    pg.fill("#byok-model", "gpt-6.1-terra")
    pg.check("#byok-remember")
    pg.click("#btn-byok-save")
    pg.wait_for_timeout(400)
    report["e2e"]["connected"] = pg.inner_text("#btn-byok")
    report["e2e"]["status_after_save"] = pg.evaluate("() => window.__vox.state.byok")

    # queue: plan → follow-up → letter
    llm = lambda payload: {"choices": [{"message": {"content": json.dumps(payload, ensure_ascii=False)}}]}
    pg.evaluate("""(queue) => {
      window.__calls = [];
      window.__queue = queue.slice();
      window.__stubDefault = queue[queue.length - 1];
    }""", [{"body": llm(PLAN)}, {"body": llm(FOLLOW)}, {"body": llm(FOLLOW)}, {"body": llm(FOLLOW)}, {"body": llm(LETTER)}, {"body": llm(LETTER_ACADEMIC)}])
    pg.fill("#paste-input", PASTE)
    pg.click("#btn-paste")
    pg.wait_for_timeout(4500)
    report["e2e"]["review_questions"] = pg.eval_on_selector_all("#review-list .rq-input", "els => els.map(e => e.value)")
    report["e2e"]["hypo_visible"] = pg.evaluate("() => !document.querySelector('#review-hypo-block').hidden")
    report["e2e"]["hypo_items"] = pg.eval_on_selector_all("#review-hypo li", "els => els.map(e => e.innerText)")
    report["e2e"]["review_greet"] = pg.input_value("#review-greet")
    report["e2e"]["review_why"] = pg.inner_text("#review-why")
    calls = pg.evaluate("() => window.__calls")
    report["e2e"]["plan_calls"] = len(calls)
    sent = json.dumps(calls, ensure_ascii=False)
    report["e2e"]["plan_prompt_masked"] = ("010-****-5678" in sent) and ("010-1234-5678" not in sent) and ("seoyeon.park@example.kr" not in sent)
    report["e2e"]["plan_auth"] = (calls[0]["headers"] or {}).get("Authorization") if calls else None
    report["e2e"]["plan_model"] = ((calls[0]["body"] or {}).get("model") if calls else None)
    if len(report["e2e"]["review_questions"]) != 3:
        fail("e2e-plan-questions", report["e2e"]["review_questions"])
    if not report["e2e"]["hypo_visible"] or not report["e2e"]["hypo_items"]:
        fail("e2e-plan-hypotheses", report["e2e"]["hypo_visible"])
    if not report["e2e"]["plan_prompt_masked"]:
        fail("e2e-pii-masked", {"prompt_has_masked": "010-****-5678" in sent, "raw_phone": "010-1234-5678" in sent, "raw_email": "seoyeon.park@example.kr" in sent})
    if report["e2e"]["plan_auth"] != "Bearer sk-test-123":
        fail("e2e-auth-header", report["e2e"]["plan_auth"])

    # respond: the follow-up is the model's, not the demo's
    pg.click("#btn-preview-responder")
    pg.wait_for_timeout(1200)
    pg.click("#btn-begin")
    pg.wait_for_timeout(800)
    pg.fill("#answer-input", "권고 수준이라 집행력은 약하다고 봅니다. 별도 근거가 필요합니다.")
    pg.click("#btn-submit")
    pg.wait_for_timeout(1800)
    report["e2e"]["ai_reflect"] = pg.inner_text("#analysis .reflect") if pg.is_visible("#analysis .reflect") else ""
    report["e2e"]["ai_probe"] = pg.inner_text(".probe p") if pg.is_visible(".probe") else ""
    if "권고 수준" not in report["e2e"]["ai_reflect"]:
        fail("e2e-followup", report["e2e"]["ai_reflect"])
    if "집행력" not in report["e2e"]["ai_probe"]:
        fail("e2e-probe", report["e2e"]["ai_probe"])

    # finish the remaining questions, then the letter
    pg.click("#btn-submit")  # advance past q1
    pg.wait_for_timeout(500)
    for i in range(2):
        pg.fill("#answer-input", f"{i + 2}번 문항 답변입니다. 절차와 지원 방안을 적습니다.")
        pg.click("#btn-submit")
        pg.wait_for_timeout(900)
        pg.click("#btn-submit")
        pg.wait_for_timeout(600)
    pg.wait_for_timeout(3000)
    report["e2e"]["output_view"] = pg.evaluate("() => (document.querySelector('.view.is-active') || {}).id")
    report["e2e"]["letter_source"] = pg.evaluate("() => (window.__vox.state.letter || {}).source")
    report["e2e"]["paper_sections"] = pg.eval_on_selector_all(".paper-section p", "els => els.map(e => e.innerText)")
    report["e2e"]["letter_calls"] = pg.evaluate("() => window.__calls.length")
    report["e2e"]["pkg_answer_count"] = pg.evaluate("() => ((window.__vox.state.pkg || {}).interview || []).length")
    if report["e2e"]["letter_source"] != "ai":
        fail("e2e-letter-source", report["e2e"]["letter_source"])
    if not any("권고 수준으로 판단됩니다" in t for t in report["e2e"]["paper_sections"]):
        fail("e2e-letter-text", report["e2e"]["paper_sections"])
    if report["e2e"]["pkg_answer_count"] != 3:
        fail("e2e-package", report["e2e"]["pkg_answer_count"])

    # switching the tone asks the model for that tone (academic queue entry)
    pg.click("#tone-switch button[data-tone='academic']")
    pg.wait_for_timeout(1500)
    report["e2e"]["tone"] = pg.evaluate("() => (window.__vox.state.letter || {}).tone")
    report["e2e"]["tone_sections"] = pg.eval_on_selector_all(".paper-section p", "els => els.map(e => e.innerText)")
    report["e2e"]["tone_true"] = pg.evaluate("() => Array.from(document.querySelectorAll('#tone-switch button')).map(b => b.dataset.tone + ':' + b.classList.contains('is-active'))")
    if report["e2e"]["tone"] != "academic":
        fail("e2e-tone", report["e2e"]["tone"])
    if not any("판단된다" in t for t in report["e2e"]["tone_sections"]):
        fail("e2e-tone-text", report["e2e"]["tone_sections"])
    if "official:false" not in report["e2e"]["tone_true"] or "academic:true" not in report["e2e"]["tone_true"]:
        fail("e2e-tone-switch", report["e2e"]["tone_true"])
    pg.screenshot(path=f"{ROOT}/qa/v051-{os.environ.get('VOX_TAG', 'local')}-byok-e2e.png")
    report["errors"]["e2e"] = errs
    if errs:
        fail("e2e-console", errs[:5])
    ctx.close()

    # ── C · failure paths ──────────────────────────────────────────
    c2 = browser.new_context(viewport={"width": 1280, "height": 900})
    c2.add_init_script(STUB)
    p2 = c2.new_page()
    p2.goto(URL + f"{SEP}lang=ko#/send")
    p2.wait_for_timeout(700)
    p2.evaluate("""() => {
      const B = window.VOX_BYOK;
      B.saveConfig({ provider: "openai", key: "sk-bad", model: "gpt-6.1-terra", remember: false });
    }""")
    p2.reload()
    p2.wait_for_timeout(900)
    p2.evaluate("""() => {
      window.__queue = [];
      window.__stubDefault = { status: 401, body: { error: { message: "Incorrect API key provided" } } };
      window.__calls = [];
    }""")
    p2.click(".preset[data-preset='policy']")
    p2.wait_for_timeout(2600)
    report["e2e"]["err_card"] = p2.evaluate("() => !document.querySelector('#ai-error').hidden")
    report["e2e"]["err_text"] = p2.inner_text("#ai-error-body") if report["e2e"]["err_card"] else ""
    p2.screenshot(path=f"{ROOT}/qa/v051-{os.environ.get('VOX_TAG', 'local')}-byok-error-card.png")
    if not report["e2e"]["err_card"] or "401" not in report["e2e"]["err_text"]:
        fail("error-card", report["e2e"]["err_text"])
    # retry → network failure message, then demo fallback still opens the review
    p2.evaluate("() => { window.__stubDefault = { throw: true }; }")
    p2.click("#btn-ai-retry")
    p2.wait_for_timeout(1500)
    report["e2e"]["err_network"] = p2.inner_text("#ai-error-body")
    if "연결" not in report["e2e"]["err_network"]:
        fail("error-network-card", report["e2e"]["err_network"])
    p2.click("#btn-ai-demo")
    p2.wait_for_timeout(1800)
    report["e2e"]["demo_questions"] = p2.eval_on_selector_all("#review-list .rq-input", "els => els.length")
    report["e2e"]["demo_error_hidden"] = p2.evaluate("() => document.querySelector('#ai-error').hidden")
    if report["e2e"]["demo_questions"] != 6:
        fail("demo-fallback", report["e2e"]["demo_questions"])
    c2.close()

    # ── D · a key that is empty stays in demo mode (no network at all) ──
    c3 = browser.new_context(viewport={"width": 1280, "height": 900})
    c3.add_init_script(STUB)
    p3 = c3.new_page()
    p3.goto(URL + f"{SEP}lang=ko#/send")
    p3.wait_for_timeout(700)
    p3.evaluate("() => { window.VOX_BYOK.clearConfig(); }")
    p3.reload()
    p3.wait_for_timeout(800)
    p3.click(".preset[data-preset='policy']")
    p3.wait_for_timeout(2600)
    report["e2e"]["demo_calls"] = p3.evaluate("() => window.__calls.length")
    report["e2e"]["demo_review"] = p3.eval_on_selector_all("#review-list .rq-input", "els => els.length")
    if report["e2e"]["demo_calls"] != 0:
        fail("demo-no-network", report["e2e"]["demo_calls"])
    if report["e2e"]["demo_review"] != 6:
        fail("demo-questions", report["e2e"]["demo_review"])
    c3.close()
    browser.close()

report["ok"] = not report["failures"]
print(json.dumps({"ok": report["ok"], "failures": report["failures"], "e2e": report["e2e"]}, ensure_ascii=False, indent=1))
json.dump(report, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("report:", OUT)
sys.exit(0 if report["ok"] else 1)
