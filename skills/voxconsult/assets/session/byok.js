/* voxconsult — BYOK (bring your own key) AI adapter
   The page is a static site: there is no voxconsult server anywhere, so the
   browser talks straight to the provider the user chose, with the key the user
   typed. Nothing here stores or forwards the key on its own; the settings live
   in this browser (sessionStorage by default, localStorage if the user asks).

   Four adapters share one shape so the rest of the app does not care who answers:
     buildRequest(cfg, {system, user, maxTokens}) -> {url, headers, body}
     parseReply(cfg, json)                       -> {text, usage}
   Both are pure, which is what the unit checks exercise without any key.

   Loaded before app.js. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.VOX_BYOK = api;
}(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const STORE_KEY = "voxconsult.byok.v1";

  /* Model ids were checked against the providers' own catalogues on
     2026-12-12. They are editable fields, not constants: providers retire ids
     (gpt-5 and gemini-2.5-flash were both retired this month), so the app never
     hard-codes a call path around them. */
  const PROVIDERS = {
    gemini: {
      id: "gemini",
      label: "Gemini · Google AI Studio",
      model: "gemini-4-hydrogen",
      models: ["gemini-4-hydrogen", "gemini-3.5-flash-lite", "gemini-4-neon", "gemini-4-carbon"],
      keyUrl: "https://aistudio.google.com/apikey",
      note: "무료 등급 키로도 동작합니다. 요청 본문에 store=false를 넣어 저장을 끕니다."
    },
    openai: {
      id: "openai",
      label: "OpenAI",
      model: "gpt-6.1-terra",
      models: ["gpt-6.1-terra", "gpt-6-luna", "gpt-6.2-sol"],
      keyUrl: "https://platform.openai.com/api-keys",
      note: "브라우저에서 api.openai.com으로 직접 호출합니다(서버 경유 없음)."
    },
    anthropic: {
      id: "anthropic",
      label: "Anthropic · Claude",
      model: "claude-sonnet-5-5",
      models: ["claude-sonnet-5-5", "claude-haiku-5-5", "claude-opus-5-5"],
      keyUrl: "https://platform.claude.com/settings/keys",
      note: "브라우저 직접 호출에는 anthropic-dangerous-direct-browser-access 헤더가 필요해 함께 보냅니다."
    },
    custom: {
      id: "custom",
      label: "커스텀 · OpenAI 호환 (Ollama 등)",
      model: "llama3.1",
      models: ["llama3.1", "qwen2.5:14b", "gemma3:12b"],
      baseUrl: "http://localhost:11434/v1",
      keyUrl: "",
      note: "Ollama는 OLLAMA_ORIGINS에 이 사이트 주소를 허용해야 합니다. https 페이지에서 http://localhost 호출은 브라우저가 막으므로, https 터널 주소나 로컬 파일 실행을 쓰세요."
    }
  };
  const ORDER = ["gemini", "openai", "anthropic", "custom"];

  function provider(id) { return PROVIDERS[id] || PROVIDERS.gemini; }

  function normalizeConfig(input) {
    const c = input && typeof input === "object" ? input : {};
    const id = PROVIDERS[c.provider] ? c.provider : "custom" === c.provider ? "custom" : "gemini";
    const p = provider(id);
    const key = String(c.key == null ? "" : c.key).trim();
    const model = String(c.model == null ? "" : c.model).trim() || p.model;
    const baseUrl = String(c.baseUrl == null ? "" : c.baseUrl).trim() || (p.baseUrl || "");
    return { provider: id, key, model, baseUrl, remember: !!c.remember };
  }

  function hasKey(cfg) {
    const c = normalizeConfig(cfg);
    if (c.provider === "custom") return !!(c.baseUrl && c.model);
    return !!c.key;
  }

  function statusLine(cfg) {
    const c = normalizeConfig(cfg);
    if (!hasKey(c)) return { ready: false, text: "데모 모드 · 키 없음", provider: c.provider, model: c.model };
    return { ready: true, text: `${provider(c.provider).label.split(" · ")[0]} · ${c.model}`, provider: c.provider, model: c.model };
  }

  /* ── settings storage (never leaves this browser) ─────────────── */
  function readStored(kind) {
    try {
      const s = root[kind === "session" ? "sessionStorage" : "localStorage"];
      const raw = s && s.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function loadConfig() {
    const local = readStored("local");
    if (local) return normalizeConfig(Object.assign({ remember: true }, local));
    const sess = readStored("session");
    return sess ? normalizeConfig(sess) : normalizeConfig(null);
  }
  function saveConfig(cfg) {
    const c = normalizeConfig(cfg);
    const payload = { provider: c.provider, key: c.key, model: c.model, baseUrl: c.baseUrl };
    try {
      if (c.remember) {
        root.localStorage.setItem(STORE_KEY, JSON.stringify(payload));
        root.sessionStorage.removeItem(STORE_KEY);
      } else {
        root.sessionStorage.setItem(STORE_KEY, JSON.stringify(payload));
        root.localStorage.removeItem(STORE_KEY);
      }
    } catch (e) { /* storage can be blocked; the in-memory config still works */ }
    return c;
  }
  function clearConfig() {
    try { root.localStorage.removeItem(STORE_KEY); } catch (e) { /* ignore */ }
    try { root.sessionStorage.removeItem(STORE_KEY); } catch (e) { /* ignore */ }
  }

  /* ── adapters ─────────────────────────────────────────────────── */
  function trimBase(url) {
    return String(url || "").trim().replace(/\/+$/, "").replace(/\/chat\/completions$/, "");
  }
  function customEndpoint(baseUrl) {
    const base = trimBase(baseUrl) || PROVIDERS.custom.baseUrl;
    return /\/v\d+$/.test(base) ? `${base}/chat/completions` : `${base}/v1/chat/completions`;
  }

  function buildRequest(cfgInput, opts) {
    const cfg = normalizeConfig(cfgInput);
    const o = opts || {};
    const system = String(o.system == null ? "" : o.system);
    const user = String(o.user == null ? "" : o.user);
    const maxTokens = Number(o.maxTokens) || 2048;
    const temperature = o.temperature == null ? 0.2 : Number(o.temperature);

    if (cfg.provider === "gemini") {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.key)}`;
      const body = {
        store: false,
        systemInstruction: system ? { parts: [{ text: system }] } : undefined,
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: { temperature, maxOutputTokens: maxTokens, responseMimeType: "application/json" }
      };
      return { url, method: "POST", headers: { "Content-Type": "application/json" }, body };
    }

    if (cfg.provider === "anthropic") {
      const body = {
        model: cfg.model,
        max_tokens: maxTokens,
        temperature,
        system,
        messages: [{ role: "user", content: user }]
      };
      return {
        url: "https://api.anthropic.com/v1/messages",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": cfg.key,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true"
        },
        body
      };
    }

    /* OpenAI and any OpenAI-compatible endpoint (Ollama, LM Studio, vLLM …) */
    const endpoint = cfg.provider === "openai" ? "https://api.openai.com/v1/chat/completions" : customEndpoint(cfg.baseUrl);
    const headers = { "Content-Type": "application/json" };
    if (cfg.key) headers.Authorization = `Bearer ${cfg.key}`;
    const body = {
      model: cfg.model,
      store: false,
      temperature,
      max_tokens: maxTokens,
      messages: [].concat(system ? [{ role: "system", content: system }] : [], [{ role: "user", content: user }])
    };
    return { url: endpoint, method: "POST", headers, body };
  }

  function parseReply(cfgInput, json) {
    const cfg = normalizeConfig(cfgInput);
    const data = json || {};
    if (cfg.provider === "gemini") {
      const cand = (data.candidates || [])[0] || {};
      const parts = (cand.content && cand.content.parts) || [];
      const text = parts.map(p => p && p.text ? p.text : "").join("").trim();
      const block = cand.finishReason || (data.promptFeedback && data.promptFeedback.blockReason) || "";
      if (!text) {
        if (block) throw makeError("blocked", `응답이 생성되지 않았습니다 (${block}). 요청문에 민감한 내용이 있는지 확인해 주세요.`);
        throw makeError("parse", "Gemini가 빈 응답을 돌려주었습니다.");
      }
      return { text, usage: data.usageMetadata || null, finish: block };
    }
    if (cfg.provider === "anthropic") {
      const blocks = data.content || [];
      const text = blocks.map(b => (b && b.type === "text" ? b.text : "")).join("").trim();
      if (!text) throw makeError("parse", `Claude가 빈 응답을 돌려주었습니다${data.stop_reason ? ` (${data.stop_reason})` : ""}.`);
      return { text, usage: data.usage || null, finish: data.stop_reason || "" };
    }
    const choice = (data.choices || [])[0] || {};
    const msg = choice.message || {};
    let text = "";
    if (typeof msg.content === "string") text = msg.content;
    else if (Array.isArray(msg.content)) text = msg.content.map(p => (p && (p.text || p.content)) || "").join("");
    text = String(text || "").trim();
    if (!text) throw makeError("parse", `${provider(cfg.provider).label.split(" · ")[0]}가 빈 응답을 돌려주었습니다.`);
    return { text, usage: data.usage || null, finish: choice.finish_reason || "" };
  }

  /* ── errors a person can act on ───────────────────────────────── */
  function makeError(kind, message, extra) {
    const err = new Error(message);
    err.kind = kind;
    if (extra) Object.assign(err, extra);
    return err;
  }

  function errorFromStatus(cfgInput, status, detail) {
    const cfg = normalizeConfig(cfgInput);
    const name = provider(cfg.provider).label.split(" · ")[0];
    const tail = detail ? ` — ${String(detail).slice(0, 220)}` : "";
    if (status === 401 || status === 403) {
      return makeError("auth",
        `${name}가 API 키를 거부했습니다 (${status}). 키를 다시 붙여넣고, 키에 이 모델 사용 권한이 있는지 확인해 주세요.${tail}`,
        { status });
    }
    if (status === 429) {
      return makeError("quota", `${name} 사용 한도에 걸렸습니다 (429). 잠시 뒤 다시 시도하거나 다른 키·모델을 쓰세요.${tail}`, { status });
    }
    if (status === 404) {
      return makeError("model", `${name}에 '${cfg.model}' 모델이 없습니다 (404). 모델 이름을 확인해 주세요.${tail}`, { status });
    }
    if (status >= 500) {
      return makeError("server", `${name} 쪽 오류입니다 (${status}). 잠시 뒤 다시 시도해 주세요.${tail}`, { status });
    }
    return makeError("request", `${name} 요청이 거부되었습니다 (${status}).${tail}`, { status });
  }

  function errorFromNetwork(cfgInput, cause) {
    const cfg = normalizeConfig(cfgInput);
    const name = provider(cfg.provider).label.split(" · ")[0];
    const hint = cfg.provider === "custom"
      ? "브라우저에서 직접 연결하지 못했습니다(CORS·네트워크). Ollama라면 OLLAMA_ORIGINS에 이 사이트 주소를 넣고, https 페이지에서는 https 주소로 연결하세요."
      : "브라우저에서 제공자 도메인으로 직접 연결하지 못했습니다(CORS·네트워크·광고 차단 확장). 데모 모드로 계속할 수 있습니다.";
    const base = cause && cause.name === "AbortError" ? `${name} 응답이 제한 시간(60초) 안에 오지 않았습니다.` : `${name}에 연결하지 못했습니다.`;
    return makeError("network", `${base} ${hint}`, { status: 0 });
  }

  /* ── JSON extraction: models wrap JSON in fences or prose ─────── */
  function extractJson(text) {
    let s = String(text || "").trim();
    if (!s) throw makeError("parse", "빈 응답입니다.");
    s = s.replace(/^```[a-zA-Z]*\s*/, "").replace(/\s*```$/, "").trim();
    try { return JSON.parse(s); } catch (e) { /* fall through to brace scan */ }
    const start = s.indexOf("{");
    if (start < 0) throw makeError("parse", "응답에서 JSON을 찾지 못했습니다.");
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let i = start; i < s.length; i += 1) {
      const ch = s[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === "\\") esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') inStr = true;
      else if (ch === "{") depth += 1;
      else if (ch === "}") {
        depth -= 1;
        if (depth === 0) {
          const slice = s.slice(start, i + 1);
          try { return JSON.parse(slice); } catch (err) { break; }
        }
      }
    }
    throw makeError("parse", "응답의 JSON 형식이 깨졌습니다.");
  }

  /* ── the one call path ────────────────────────────────────────── */
  async function call(cfgInput, opts) {
    const cfg = normalizeConfig(cfgInput);
    if (!hasKey(cfg)) throw makeError("nokey", "API 키가 설정되지 않았습니다.");
    const req = buildRequest(cfg, opts);
    const timeout = Number(opts && opts.timeoutMs) || 60000;
    const fetchImpl = (opts && opts.fetch) || (root && root.fetch);
    if (!fetchImpl) throw makeError("network", "이 브라우저에서 네트워크 호출을 할 수 없습니다.");
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeout) : null;
    let res;
    try {
      res = await fetchImpl(req.url, {
        method: req.method,
        headers: req.headers,
        body: JSON.stringify(req.body),
        signal: ctrl ? ctrl.signal : undefined,
        mode: "cors"
      });
    } catch (err) {
      if (timer) clearTimeout(timer);
      throw errorFromNetwork(cfg, err);
    }
    if (timer) clearTimeout(timer);
    if (!res.ok) {
      let detail = "";
      try {
        const raw = await res.text();
        try {
          const j = JSON.parse(raw);
          detail = (j.error && (j.error.message || j.error.status)) || raw;
        } catch (e) { detail = raw; }
      } catch (e) { detail = ""; }
      throw errorFromStatus(cfg, res.status, detail);
    }
    let data;
    try { data = await res.json(); } catch (e) { throw makeError("parse", "제공자 응답을 JSON으로 읽지 못했습니다."); }
    return parseReply(cfg, data);
  }

  /* ── prompts ──────────────────────────────────────────────────────
     Everything the model sees is already masked (PII replaced before this
     point). The prompts ask for JSON only, forbid invented facts, and carry
     the interview language so a Japanese page gets Japanese questions. */
  const LANG_NAME = { ko: "Korean (한국어)", en: "English", ja: "Japanese (日本語)", zh: "Simplified Chinese (中文)" };

  const PLAN_SHAPE = `{
  "title": "string — short title of this consultation, keeping the request's own wording where possible",
  "deadline": "string — the reply deadline written in the request, or '' if none",
  "briefing": {
    "greet": "string — 1-2 sentences greeting the expert and saying what happens next",
    "why": ["string — 2 paragraphs: why this was requested, what decision it feeds, what is at stake"],
    "context": [{"kind": "법령|원문|자료|요청문", "title": "string", "text": "string — 1-2 sentences of what this document says"}],
    "agenda": [{"field": "string — short label", "hint": "string — what the requester needs from the expert"}],
    "timeNote": "string — one sentence about how long the interview takes"
  },
  "hypotheses": ["string — 2-4 hypotheses you hold before hearing the expert, each phrased as a guess"],
  "questions": [{
    "id": "q1",
    "field": "string — short label of the issue",
    "short": "string — 2-4 word tab label",
    "q": "string — one spoken question sentence",
    "brief": "string — why this is asked, one sentence",
    "guess": "string — your preliminary guess or the risk you expect, clearly a guess",
    "intent": "string — what the requester will do with this answer",
    "claims": ["string — 2-4 short topic tags"]
  }]
}`;

  function planPrompt(opts) {
    const o = opts || {};
    const lang = LANG_NAME[o.lang] || LANG_NAME.ko;
    const system = [
      "You prepare a written-consultation interview for voxconsult, a tool used by Korean public institutions, hospitals and research labs.",
      "You receive the requester's document with personal data already masked.",
      `Write every string in ${lang}.`,
      "Rules you must not break:",
      "- Use only facts, numbers, deadlines and citations present in the document. Never invent a law article, statistic, name, date or reference.",
      "- Masked values (010-****-1234, h***@example.com) stay masked; never guess or restore them.",
      "- Do not answer the consultation yourself; you are preparing questions for a human expert.",
      "- Each question must be answerable in one to three minutes of speech.",
      "- No preamble, no commentary: return one JSON object only."
    ].join("\n");
    const user = [
      `DOCUMENT (already masked)`,
      "-----",
      String(o.request || "").slice(0, 16000),
      "-----",
      `Requesting organisation: ${o.org || "(not stated)"}`,
      `Document number: ${o.docNo || "(not stated)"}`,
      `Known title: ${o.title || "(not stated)"}`,
      "",
      "Produce 5 to 7 questions and the same number of agenda entries. Return JSON with exactly this shape:",
      PLAN_SHAPE
    ].join("\n");
    return { system, user };
  }

  function followupPrompt(opts) {
    const o = opts || {};
    const lang = LANG_NAME[o.lang] || LANG_NAME.ko;
    const system = [
      "You are the AI interviewer inside voxconsult, listening to a subject-matter expert answer one question.",
      `Write in ${lang}, politely, in at most two sentences each.`,
      "Summarise only what the answer actually establishes; if the answer is vague or misses the question, ask one concrete follow-up.",
      "Never add facts, numbers or citations the expert did not say.",
      "Return one JSON object only."
    ].join("\n");
    const user = [
      `QUESTION: ${o.question || ""}`,
      `EXPERT ANSWER: ${String(o.answer || "").slice(0, 4000)}`,
      "",
      'Return JSON: {"reflect": "1-2 sentences that summarise the answer to the expert", "followup": "one short clarifying question, or \\"\\" if the answer is already complete", "claims": ["2-4 short topic tags"]}'
    ].join("\n");
    return { system, user };
  }

  const TONE_RULE = {
    official: "공문체 — every sentence ends in '-합니다/-입니다' (formal written Korean).",
    academic: "학술체 — every sentence ends in '-한다/-이다' (plain declarative).",
    brief: "개조식 — each point starts with '· ' and ends with a noun form ('-함', '-음'), no full sentences."
  };

  function letterPrompt(opts) {
    const o = opts || {};
    const lang = LANG_NAME[o.lang] || LANG_NAME.ko;
    const tone = TONE_RULE[o.tone] || TONE_RULE.official;
    const qa = (o.answers || []).map((x, i) => `Q${i + 1}. ${x.q}\nA${i + 1}. ${x.a || "(미응답)"}${x.followup ? `\n   보완: ${x.followup}` : ""}`).join("\n\n");
    const system = [
      "You assemble a written consultation reply (서면자문 회신서) from an expert's interview answers, for a Korean institution.",
      `Write in ${lang}. Tone: ${tone}`,
      "Rules:",
      "- Use only what the expert said plus the request document. Never invent numbers, law articles, statistics or references.",
      "- Keep every figure exactly as stated; if a figure is missing, write '확인 필요' rather than estimating.",
      "- Keep each section to 2-5 sentences; do not repeat the question verbatim.",
      "- No preamble, no markdown, no commentary: return one JSON object."
    ].join("\n");
    const user = [
      `REQUEST: ${o.title || ""} (${o.org || ""} ${o.docNo || ""})`,
      `REQUEST SUMMARY: ${String(o.request || "").slice(0, 4000)}`,
      "",
      "INTERVIEW",
      qa || "(no answers)",
      "",
      'Return JSON: {"lead": "one opening paragraph addressed to the requesting organisation", "sections": [{"h": "heading taken from the question label", "text": "2-5 sentences"}], "closing": "one closing sentence"}'
    ].join("\n");
    return { system, user };
  }

  /* ── LLM output → app session (validated, never trusted blindly) ── */
  function str(v, max) {
    const s = typeof v === "string" ? v.trim() : (v == null ? "" : String(v).trim());
    return max && s.length > max ? s.slice(0, max) : s;
  }
  function strList(v, maxItems, maxLen) {
    if (!Array.isArray(v)) return [];
    return v.map(x => str(x, maxLen)).filter(Boolean).slice(0, maxItems || 8);
  }

  function mapPlan(raw, fallback) {
    const o = raw && typeof raw === "object" ? raw : {};
    const base = fallback || {};
    const b = o.briefing && typeof o.briefing === "object" ? o.briefing : {};
    const qs = Array.isArray(o.questions) ? o.questions : [];
    const questions = qs.map((q, i) => ({
      id: str(q && q.id, 24) || `ai${i + 1}`,
      field: str(q && q.field, 60) || `문항 ${i + 1}`,
      short: str(q && q.short, 28) || str(q && q.field, 28) || `Q${i + 1}`,
      q: str(q && q.q, 400),
      brief: str(q && q.brief, 240),
      guess: str(q && q.guess, 400),
      intent: str(q && q.intent, 240),
      refs: [],
      claims: strList(q && q.claims, 4, 40),
      transcript: ""
    })).filter(q => q.q.length >= 4).slice(0, 8);
    if (!questions.length) throw makeError("parse", "AI가 질문을 만들지 못했습니다. 요청문이 너무 짧은지 확인해 주세요.");
    const agenda = (Array.isArray(b.agenda) ? b.agenda : []).map((a, i) => ({
      field: str(a && a.field, 60) || questions[i] && questions[i].field || "",
      hint: str(a && a.hint, 200) || ""
    })).slice(0, 8);
    const context = (Array.isArray(b.context) ? b.context : []).map(c => ({
      kind: str(c && c.kind, 12) || "자료",
      title: str(c && c.title, 90),
      text: str(c && c.text, 400)
    })).filter(c => c.title || c.text).slice(0, 5);
    const why = strList(b.why, 4, 900);
    const greet = str(b.greet, 400);
    if (!why.length && !greet) throw makeError("parse", "AI가 배경 브리핑을 만들지 못했습니다.");
    return {
      title: str(o.title, 120) || base.title || "",
      deadline: str(o.deadline, 60) || base.deadline || "",
      briefing: {
        greet: greet || (base.briefing && base.briefing.greet) || "",
        why: why.length ? why : ((base.briefing && base.briefing.why) || []),
        context,
        agenda: agenda.length ? agenda : ((base.briefing && base.briefing.agenda) || []),
        timeNote: str(b.timeNote, 300) || "",
        after: str(b.after, 200) || "네, 그럼 첫 질문부터 여쭙겠습니다.",
        chips: strList(b.chips, 4, 90).length ? strList(b.chips, 4, 90) : ((base.briefing && base.briefing.chips) || []),
        qa: (base.briefing && base.briefing.qa) || [],
        fallback: (base.briefing && base.briefing.fallback) || ""
      },
      hypotheses: strList(o.hypotheses, 5, 300),
      questions
    };
  }

  function mapFollowup(raw) {
    const o = raw && typeof raw === "object" ? raw : {};
    const reflect = str(o.reflect, 400);
    const followup = str(o.followup, 300);
    if (!reflect && !followup) throw makeError("parse", "AI가 후속 확인을 만들지 못했습니다.");
    return { reflect, followup, claims: strList(o.claims, 4, 40) };
  }

  function mapLetter(raw, fallbackSections) {
    const o = raw && typeof raw === "object" ? raw : {};
    const fallback = Array.isArray(fallbackSections) ? fallbackSections : [];
    const sections = (Array.isArray(o.sections) ? o.sections : []).map((s, i) => ({
      h: str(s && s.h, 90) || (fallback[i] && fallback[i].h) || `문항 ${i + 1}`,
      text: str(s && s.text, 1800)
    })).filter(s => s.text);
    if (!sections.length) throw makeError("parse", "AI가 회신서 본문을 만들지 못했습니다.");
    return {
      lead: str(o.lead, 800) || (fallback[0] && fallback[0].text) || "",
      sections,
      closing: str(o.closing, 400) || ""
    };
  }

  /* ── panel synthesis (deterministic, no model needed) ───────────── */
  function tokens(text) {
    return new Set(String(text || "").toLowerCase().replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/)
      .filter(w => w.length >= 2));
  }
  function overlap(a, b) {
    const A = tokens(a);
    const B = tokens(b);
    if (!A.size || !B.size) return 0;
    let hit = 0;
    A.forEach(w => { if (B.has(w)) hit += 1; });
    return hit / Math.min(A.size, B.size);
  }

  return {
    PROVIDERS, ORDER, provider, normalizeConfig, hasKey, statusLine,
    loadConfig, saveConfig, clearConfig,
    buildRequest, parseReply, extractJson, call,
    errorFromStatus, errorFromNetwork, makeError,
    planPrompt, followupPrompt, letterPrompt,
    mapPlan, mapFollowup, mapLetter,
    overlap, STORE_KEY
  };
}));
