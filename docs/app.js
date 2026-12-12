/* voxconsult — prototype interactions
   No framework, no storage of personal data. The only network calls are the
   free, key-less translation endpoints used when the responder asks to hear the
   interview in a language the demo was not authored in (see translateText). */
(function () {
  "use strict";

  const DATA = window.VOX_DATA || {};
  const I18N = window.VOX_I18N || { ui: {}, hosts: {} };
  const SCEN = window.VOX_I18N_SCEN || {};
  /* Pre-rendered interviewer audio (edge-tts): audio/manifest.js. Each entry is
     keyed by interview language + a hash of the exact sentence, so the demo's
     authored lines are read by a native voice even on devices that ship no
     en-US / ja-JP / zh-CN system voice. Anything not in the manifest still goes
     through speechSynthesis. */
  const VOICE = window.VOX_VOICE || { entries: {} };
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* Interview languages. `ko` is the authored base of every scenario; `en` and
     `ja` are overlaid from the scenario's i18n block (or the demo translations).
     speech: BCP-47 tag for speechSynthesis / SpeechRecognition. */
  const LANGS = {
    ko: { code: "ko", speech: "ko-KR", label: "한국어", name: { ko: "한국어", en: "Korean", ja: "韓国語", zh: "韩语" } },
    en: { code: "en", speech: "en-US", label: "English", name: { ko: "영어", en: "English", ja: "英語", zh: "英语" } },
    ja: { code: "ja", speech: "ja-JP", label: "日本語", name: { ko: "일본어", en: "Japanese", ja: "日本語", zh: "日语" } },
    zh: { code: "zh", speech: "zh-CN", label: "中文", name: { ko: "중국어", en: "Chinese", ja: "中国語", zh: "中文" } }
  };
  const LANG_KEY = "voxconsult.lang.v1";

  /* Major international languages the responder may also hear and answer in.
     The picker offers only these plus the four interview languages above, so a
     device that ships dozens of regional voices (Konkani, Welsh, …) no longer
     floods the dropdown. `speech` is what speechSynthesis / SpeechRecognition
     take; `tl` is what the free translation endpoints take; `label` is the
     language's own name and `ko` its Korean name. */
  const MAJOR = [
    { code: "id", speech: "id-ID", tl: "id", label: "Bahasa Indonesia", ko: "인도네시아어" },
    { code: "ms", speech: "ms-MY", tl: "ms", label: "Bahasa Melayu", ko: "말레이어" },
    { code: "vi", speech: "vi-VN", tl: "vi", label: "Tiếng Việt", ko: "베트남어" },
    { code: "th", speech: "th-TH", tl: "th", label: "ไทย", ko: "태국어" },
    { code: "es", speech: "es-ES", tl: "es", label: "Español", ko: "스페인어" },
    { code: "fr", speech: "fr-FR", tl: "fr", label: "Français", ko: "프랑스어" },
    { code: "de", speech: "de-DE", tl: "de", label: "Deutsch", ko: "독일어" },
    { code: "it", speech: "it-IT", tl: "it", label: "Italiano", ko: "이탈리아어" },
    { code: "pt", speech: "pt-BR", tl: "pt", label: "Português", ko: "포르투갈어" },
    { code: "ru", speech: "ru-RU", tl: "ru", label: "Русский", ko: "러시아어" },
    { code: "ar", speech: "ar-SA", tl: "ar", label: "العربية", ko: "아랍어" },
    { code: "hi", speech: "hi-IN", tl: "hi", label: "हिन्दी", ko: "힌디어" },
    { code: "tr", speech: "tr-TR", tl: "tr", label: "Türkçe", ko: "터키어" }
  ];
  const MAJOR_BY = {};
  MAJOR.forEach(m => { MAJOR_BY[m.code] = m; });

  /* every language the voice picker offers; the four interview languages keep
     their UI metadata from LANGS */
  function speechMeta(code) {
    if (LANGS[code]) return LANGS[code];
    return MAJOR_BY[code] || LANGS.ko;
  }
  /* the name shown in the picker: native name, plus the Korean name on a KO page */
  function pickLabel(code) {
    if (LANGS[code]) return langName(code);
    const m = MAJOR_BY[code];
    if (!m) return String(code || "");
    return (langCode() === "ko" && m.ko) ? `${m.label} · ${m.ko}` : m.label;
  }
  /* the name used inside a sentence ("…로 읽습니다"): one name only */
  function spokenLangName(code) {
    if (LANGS[code]) return langName(code);
    const m = MAJOR_BY[code];
    if (!m) return String(code || "");
    return langCode() === "ko" ? m.ko : m.label;
  }

  /* ── language helpers ────────────────────────────────────────── */
  function langCode() { return LANGS[S.lang] ? S.lang : "ko"; }
  function langMeta() { return LANGS[langCode()]; }
  /* the name of language `code` in the language now on screen */
  function langName(code) {
    const m = LANGS[code] || LANGS.ko;
    return (m.name && m.name[langCode()]) || m.label;
  }

  /* ── voice language (what the interviewer speaks, may differ from the page) ──
     Default: the page language, read with the authored text and the native
     audio. Choosing another language translates each line on the fly and reads
     it with that language's system voice. */
  function voiceLangCode() {
    const c = S.hostVoiceLang;
    if (c && (LANGS[c] || MAJOR_BY[c])) return c;
    return langCode();
  }
  function voiceLangMeta() { return speechMeta(voiceLangCode()); }
  function isVoiceTranslated() { return voiceLangCode() !== langCode(); }
  function voiceLabel() { return pickLabel(voiceLangCode()); }
  function translateSource() { return langCode() === "zh" ? "zh-CN" : langCode(); }
  function translateTarget(code) {
    if (code === "zh") return "zh-CN";
    const m = MAJOR_BY[code];
    return m ? m.tl : code;
  }
  /* ── 글의 언어 ──────────────────────────────────────────────────
     화면 언어(langCode)와 말풍선에 표시되는 글의 언어는 다를 수 있다. 응답자 모드에서
     인터뷰어가 일본어로 말하면 화면은 한국어인 채 말풍선만 일본어가 되는데,
     한국어 문서의 `word-break: keep-all`를 그대로 물려받아 일본어·중국어가
     한 줄로 뻗어 카드 밖으로 넘쳤다. 글자 종류로 언어를 읽어 요소의 `lang`을
     정하고, CSS가 그 `lang`으로 줄바꿈을 고른다. */
  function contentLang(text) {
    const s = String(text == null ? "" : text);
    if (/[\u3040-\u30ff\u31f0-\u31ff\uff66-\uff9f]/.test(s)) return "ja";
    if (/[\uac00-\ud7af\u1100-\u11ff\u3131-\u318f]/.test(s)) return "ko";
    if (/[\u4e00-\u9fff\u3400-\u4dbf]/.test(s)) return "zh";
    if (/[\u0600-\u06ff]/.test(s)) return "ar";
    if (/[\u0e00-\u0e7f]/.test(s)) return "th";
    if (/[\u0900-\u097f]/.test(s)) return "hi";
    return "";
  }
  function setContentLang(el, text) {
    if (!el) return;
    const code = contentLang(text);
    if (code) el.setAttribute("lang", code);
    else el.removeAttribute("lang");
  }

  function t(key, vars) {
    const dict = (I18N.ui && I18N.ui[langCode()]) || {};
    let out = dict[key];
    if (out == null) return null;
    if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
    return out;
  }
  function tt(key, vars) {
    const out = t(key, vars);
    return out == null ? key : out;
  }
  function loadLang() {
    let lang = "";
    try { lang = window.localStorage.getItem(LANG_KEY) || ""; } catch (e) { /* storage is optional */ }
    // an invite link may pin the interview language: ?lang=en
    try {
      const q = new URLSearchParams(window.location.search || "").get("lang") || "";
      if (LANGS[q]) lang = q;
    } catch (e) { /* URLSearchParams is optional */ }
    if (!LANGS[lang]) {
      const nav = String((navigator.language || "").split("-")[0]).toLowerCase();
      lang = LANGS[nav] ? nav : "ko";
    }
    S.lang = LANGS[lang] ? lang : "ko";
  }
  function saveLang() {
    try { window.localStorage.setItem(LANG_KEY, S.lang); } catch (e) { /* storage is optional */ }
  }

  /* Overlay a scenario's i18n block on the Korean base. Answers keep their ids.
     A question the requester edited keeps its edited wording in every language. */
  function localizedSession(session) {
    if (!session) return session;
    const lang = langCode();
    if (lang === "ko") return session;
    const demo = (session.key && SCEN[session.key] && SCEN[session.key][lang]) || null;
    const own = (session.i18n && session.i18n[lang]) || null;
    const ov = own || demo;
    if (!ov) return session;
    const out = Object.assign({}, session);
    if (ov.sector) out.sector = ov.sector;
    if (ov.parse) out.parse = ov.parse;
    if (ov.opening) out.opening = ov.opening;
    const bOv = (session.briefing && session.briefing.i18n && session.briefing.i18n[lang]) || (ov && ov.briefing) || null;
    if (bOv) {
      const merged = Object.assign({}, session.briefing, bOv);
      if (session.briefing && session.briefing.greetEdited) merged.greet = session.briefing.greet;
      out.briefing = merged;
    }
    const qs = (ov && ov.questions) || {};
    out.questions = (session.questions || []).map(q => {
      const o = qs[q.id] || (q.i18n && q.i18n[lang]) || null;
      if (!o) return q;
      const merged = Object.assign({}, q, o);
      if (q._edited) merged.q = q.q;
      return merged;
    });
    const rs = (ov && ov.refs) || {};
    if (session.refs) {
      const refs = {};
      Object.keys(session.refs).forEach(id => {
        const r = session.refs[id] || {};
        const o = rs[id] || (r.i18n && r.i18n[lang]) || null;
        refs[id] = o ? Object.assign({}, r, o) : r;
      });
      out.refs = refs;
    }
    return out;
  }

  function refreshView() { S.view = localizedSession(S.session); }
  function viewS() { return S.view || S.session; }

  const ORIG_TEXT = new WeakMap();
  function origOf(el) {
    let o = ORIG_TEXT.get(el);
    if (!o) { o = { text: el.textContent, html: el.innerHTML, ph: el.getAttribute("placeholder"), aria: el.getAttribute("aria-label") }; ORIG_TEXT.set(el, o); }
    return o;
  }
  function applyI18n(root) {
    const scope = root || document;
    document.documentElement.lang = langCode();
    const title = t("doc.title");
    if (title) document.title = title;
    scope.querySelectorAll("[data-i18n]").forEach(el => {
      const o = origOf(el);
      const v = t(el.dataset.i18n);
      el.textContent = v == null ? o.text : v;
    });
    scope.querySelectorAll("[data-i18n-html]").forEach(el => {
      const o = origOf(el);
      const v = t(el.dataset.i18nHtml);
      el.innerHTML = v == null ? o.html : v;
    });
    scope.querySelectorAll("[data-i18n-ph]").forEach(el => {
      const o = origOf(el);
      const v = t(el.dataset.i18nPh);
      el.setAttribute("placeholder", v == null ? (o.ph || "") : v);
    });
    scope.querySelectorAll("[data-i18n-aria]").forEach(el => {
      const o = origOf(el);
      const v = t(el.dataset.i18nAria);
      el.setAttribute("aria-label", v == null ? (o.aria || "") : v);
    });
    syncLangUI();
    updateAssembleLabels();
  }

  function updateAssembleLabels() {
    const n = (S.session && S.session.questions ? S.session.questions.length : 6);
    const cells = n + 3;
    const set = (id, key, vars) => { const el = $(id); if (el) el.textContent = tt(key, vars); };
    set("#as-1", "studio.assemble1", { n: n });
    set("#as-2", "studio.assemble2");
    set("#as-3", "studio.assemble3", { n: cells });
    set("#as-4", "studio.assemble4");
  }
  function syncLangUI() {
    $$("[data-lang]").forEach(b => {
      const on = b.dataset.lang === langCode();
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    const note = $("#lang-note");
    if (note) note.textContent = tt("top.langNote");
  }

  function setLang(lang, opts = {}) {
    if (!LANGS[lang] || lang === S.lang) return;
    S.lang = lang;
    saveLang();
    hostStop();
    // the voice follows the page language again: an authored line keeps its
    // native audio, a translated reading would no longer match the page text
    S.hostVoiceLang = lang;
    if (S.hostVoice) {
      const v = hostVoiceList().find(x => x.voiceURI === S.hostVoice);
      if (!v || langTag(v.lang) !== langTag(langMeta().speech)) {
        S.hostVoice = "";
      }
    }
    saveHostPrefs();
    refreshView();
    applyI18n(document);
    if (S.session) renderSession();
    if (S.draft) renderSend();
    if (S.localResponse) renderInbox();
    const active = $(".view.is-active");
    if (active && active.id === "view-output") renderOutput();
    if (active && active.id === "view-inbox") renderInbox();
    if (!opts.silent) toast(`${langMeta().label} · ${langMeta().speech}`);
  }

  const S = {
    mode: "requester",
    lang: "ko",
    view: null,
    session: null,
    draft: null,
    invited: false,
    invitedSession: null,
    pin: null,
    resultsShown: false,
    localResponse: null,
    origin: null,
    stage: "opening",
    qi: 0,
    answers: {},
    tone: "official",
    bundle: false,
    recording: false,
    recSecs: 0,
    recTimer: null,
    recClock: null,
    typeTimer: null,
    refTab: 0,
    uploaded: null,
    pendingSession: null,
    askOpen: false,
    askThread: [],
    briefSpeaking: false,
    askRec: null,
    hostChar: "seojin",
    hostVoice: "",
    hostVoiceLang: "",
    hostRate: null,
    hostState: "idle",
    hostToken: 0,
    hostTyping: null,
    hostTimer: null,
    hostWatchdog: null,
    hostSpeaking: false,
    audioEl: null,
    lastEngine: "",
    lastVoiceURI: "",
    lastSpoken: "",
    lastTranslate: null,
    bubbleText: "",
    bubbleSeq: 0
  };

  const PRESET_ORDER = ["policy", "research", "industry"];

  /* ── utils ───────────────────────────────────────────────────── */
  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function toast(message) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = message;
    el.classList.add("is-on");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("is-on"), 2600);
  }
  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

  function nounize(text) {
    return text
      .replace(/판단됩니다/g, "판단됨").replace(/권고드립니다/g, "권고함")
      .replace(/권고합니다/g, "권고함").replace(/제안합니다/g, "제안함")
      .replace(/하여야 합니다/g, "하여야 함").replace(/필요합니다/g, "필요함")
      .replace(/있습니다/g, "있음").replace(/없습니다/g, "없음")
      .replace(/됩니다/g, "됨").replace(/합니다/g, "함").replace(/입니다/g, "임");
  }

  function toBrief(text) {
    const lines = String(text).split(/\n/).map(s => s.trim()).filter(Boolean);
    const out = [];
    const push = (s) => {
      const v = s.replace(/\.{2,}/g, ".").replace(/\s+/g, " ").trim();
      if (v) out.push("· " + v.replace(/\.$/, "") + ".");
    };
    for (let i = 0; i < lines.length; i += 1) {
      const label = lines[i].match(/^([가-힣])\.\s+(.+)$/);
      if (label && i + 1 < lines.length) {
        const body = nounize(lines[i + 1]).replace(/\.$/, "");
        out.push("· " + label[2] + " — " + body + ".");
        i += 1;
        continue;
      }
      if (/^[가-힣]\.$/.test(lines[i])) continue;
      nounize(lines[i]).split(/(?<=[.다])\s+/).forEach(push);
    }
    return out.join("\n");
  }

  function convert(text, tone) {
    if (!text || tone === "official") return text || "";
    if (tone === "academic") {
      return text
        .replace(/판단됩니다/g, "판단된다").replace(/권고드립니다/g, "권고한다")
        .replace(/권고합니다/g, "권고한다").replace(/제안합니다/g, "제안한다")
        .replace(/하여야 합니다/g, "하여야 한다").replace(/필요합니다/g, "필요하다")
        .replace(/있습니다/g, "있다").replace(/없습니다/g, "없다")
        .replace(/바랍니다/g, "바란다").replace(/됩니다/g, "된다")
        .replace(/합니다/g, "한다").replace(/입니다/g, "이다");
    }
    return toBrief(text);
  }

  /* ── routing ─────────────────────────────────────────────── */
  const VIEWS = ["start", "send", "reply", "studio", "output", "inbox", "panel"];
  const MODE_OF_VIEW = {
    start: null,
    send: "requester",
    inbox: "requester",
    panel: "requester",
    reply: "responder",
    studio: "responder",
    output: "responder"
  };

  function syncModeTabs() {
    $$(".mode-tabs button").forEach(b => {
      const on = b.dataset.mode === S.mode;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function setView(name, opts = {}) {
    if (!VIEWS.includes(name)) name = "start";
    if (name === "studio" && !S.session) {
      if (!DATA.presets || !DATA.presets.policy) { toast("인터뷰 세션이 없습니다."); name = "start"; }
      else startSession(DATA.presets.policy, { silent: true });
    }
    if (name === "output" && !S.session) {
      if (DATA.presets && DATA.presets.policy) {
        startSession(DATA.presets.policy, { silent: true });
        finish(true);
        return;
      }
      name = "start";
    }
    if (MODE_OF_VIEW[name]) S.mode = MODE_OF_VIEW[name];
    VIEWS.forEach(v => {
      const el = $("#view-" + v);
      if (el) el.classList.toggle("is-active", v === name);
    });
    syncModeTabs();
    if (name === "send") renderSend();
    if (name === "reply") renderReplyState();
    if (name === "output") renderOutput();
    if (name === "inbox") renderInbox();
    if (name === "panel") renderPanel();
    if (!opts.noHash && location.hash !== "#/" + name) {
      history.replaceState(null, "", "#/" + name);
    }
    if (!opts.noScroll) window.scrollTo({ top: 0, behavior: "auto" });
    syncDock();
  }

  function viewFromHash() {
    const raw = (location.hash || "").replace(/^#\/?/, "");
    setView(VIEWS.includes(raw) ? raw : "start", { noHash: true });
  }

  /* ── mode entry ──────────────────────────────────────────────── */
  function setMode(mode) {
    if (mode === "responder") {
      S.mode = "responder";
      setView("reply");
    } else {
      S.mode = "requester";
      setView("send");
    }
  }

  function renderPresets() {
    const grid = $("#preset-grid");
    if (!grid || !DATA.presets) return;
    grid.innerHTML = PRESET_ORDER.map(key => {
      const p = DATA.presets[key];
      if (!p) return "";
      return `
        <button class="preset" data-preset="${esc(key)}" type="button">
          <span class="preset-top">
            <span class="preset-sector">${esc(p.sector)}</span>
            <span class="preset-kind">${esc(String(p.kind).toUpperCase())}</span>
          </span>
          <h4>${esc(p.title)}</h4>
          <span class="preset-org">${esc(p.org)}</span>
          <span class="preset-meta">${p.questions.length}문항 · 약 ${esc(p.minutes)}분 · ${esc(p.fee)}</span>
          <span class="preset-go"><svg viewBox="0 0 24 24"><use href="#i-arrow"/></svg></span>
        </button>`;
    }).join("");
    $$(".preset", grid).forEach(btn => {
      btn.addEventListener("click", () => openDraft(DATA.presets[btn.dataset.preset]));
    });
    // the sample titles are the request's own words: mark their language so
    // Korean ones keep keep-all even on an EN/JA/ZH screen
    $$(".preset h4", grid).forEach(h => setContentLang(h, h.textContent));
  }

  /* ── requester track ─────────────────────────────────────────── */
  function openDraft(session, opts = {}) {
    if (!session) return;
    S.draft = clone(session);
    S.invited = false;
    S.invitedSession = null;
    S.resultsShown = false;
    S.pin = null;
    renderSend();
    const grid = $("#review-grid");
    if (grid) grid.hidden = false;
    const invite = $("#send-invite");
    if (invite) invite.hidden = true;
    if (!opts.silent) {
      const panel = $("#send-step2");
      if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function sendTrackState() {
    if (!S.draft) return 1;
    if (!S.invited) return 2;
    if (!S.resultsShown) return 2;
    return 3;
  }

  function renderSend() {
    const track = $("#send-track");
    if (!track) return;
    const active = sendTrackState();
    $$("li", track).forEach(li => {
      const n = Number(li.dataset.track);
      li.classList.toggle("is-done", n < active);
      li.classList.toggle("is-current", n === active);
    });

    const grid = $("#review-grid");
    if (grid) grid.hidden = !S.draft;
    const reviewState = $("#review-state");
    if (reviewState) {
      reviewState.textContent = S.draft
        ? `질문 ${S.draft.questions.length}개 · 약 ${S.draft.minutes || 10}분`
        : "요청서를 먼저 넣어 주세요";
    }
    const invite = $("#send-invite");
    if (invite) invite.hidden = !(S.draft && S.invited);
    const resultsState = $("#results-state");
    if (resultsState) resultsState.textContent = S.resultsShown ? "도착 4건 · 회신서 · 정리본" : "대기 중";
    const empty = $("#results-empty");
    const list = $("#results-list");
    if (empty) empty.hidden = !!S.resultsShown;
    if (list) {
      list.hidden = !S.resultsShown;
      if (S.resultsShown) renderResultsTeaser(list);
    }
    if (S.draft) {
      renderReview();
      if (S.pin) setInviteCode(S.pin);
    }
  }

  function renderReview() {
    const s = S.draft;
    if (!s) return;
    const b = s.briefing || {};
    const loc = localizedSession(s) || s;
    const lb = loc.briefing || b;
    const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };
    const greet = $("#review-greet");
    if (greet) greet.value = b.greet || "";
    const gPrev = $("#review-greet-preview");
    if (gPrev) {
      const shown = lb.greet && lb.greet !== b.greet ? lb.greet : "";
      gPrev.hidden = !shown;
      gPrev.innerHTML = shown ? `<b>${esc(langMeta().label)}</b>${esc(shown)}` : "";
    }
    const why = $("#review-why");
    if (why) why.innerHTML = (b.why || []).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join("");
    const ctx = $("#review-context");
    if (ctx) ctx.innerHTML = (b.context || []).map(c => `
      <li>
        <span class="ctx-kind">${esc(c.kind)}</span>
        <div><p class="ctx-title">${esc(c.title)}</p><p class="ctx-text">${esc(c.text)}</p></div>
      </li>`).join("");
    const agenda = $("#review-agenda");
    if (agenda) agenda.innerHTML = (b.agenda || []).map((a, i) => `
      <li>
        <span class="ag-num">${String(i + 1).padStart(2, "0")}</span>
        <div><p class="ag-field">${esc(a.field)}</p><p class="ag-hint">${esc(a.hint || "")}</p></div>
      </li>`).join("");
    set("#review-count", `${s.questions.length}문항`);
    const langNote = $("#review-lang-note");
    if (langNote) {
      langNote.textContent = langCode() === "ko"
        ? "응답자 화면·질문·말풍선·음성이 한국어로 진행되고, 회신서도 요청서 원문 언어(한국어)로 조립됩니다."
        : `응답자 화면·질문·말풍선·음성이 ${langMeta().label}로 진행되고, 회신서는 요청서 원문 언어(한국어)로 조립됩니다. 아래 미리보기가 응답자가 들을 문장입니다.`;
    }
    renderReviewQuestions();
  }

  function renderReviewQuestions() {
    const list = $("#review-list");
    const s = S.draft;
    if (!list || !s) return;
    const loc = localizedSession(s) || s;
    const locQs = loc.questions || [];
    if (!s.questions.length) {
      list.innerHTML = `<li class="rq-empty">남은 질문이 없습니다. 아래에서 질문을 추가해 주세요.</li>`;
    } else {
      list.innerHTML = s.questions.map((q, i) => {
        const shown = locQs[i] && locQs[i].q && locQs[i].q !== q.q ? locQs[i].q : "";
        return `
        <li class="rq">
          <div class="rq-head">
            <span class="rq-num">Q.${String(i + 1).padStart(2, "0")}</span>
            <span class="rq-field">${esc(q.field || "추가 질문")}</span>
            <button type="button" class="rq-del" data-del="${i}" aria-label="이 질문 빼기">빼기</button>
          </div>
          <textarea class="rq-input" data-q="${i}" rows="2" aria-label="질문 ${i + 1}">${esc(q.q)}</textarea>
          ${shown ? `<p class="rq-preview"><b>${esc(langMeta().label)}</b>${esc(shown)}</p>` : ""}
        </li>`;
      }).join("");
    }
    $$(".rq-input", list).forEach(ta => ta.addEventListener("input", () => {
      const i = Number(ta.dataset.q);
      if (S.draft.questions[i]) {
        S.draft.questions[i].q = ta.value;
        S.draft.questions[i]._edited = true;
      }
    }));
    $$(".rq-del", list).forEach(btn => btn.addEventListener("click", () => {
      S.draft.questions.splice(Number(btn.dataset.del), 1);
      const rc = $("#review-count");
      if (rc) rc.textContent = `${S.draft.questions.length}문항`;
      const rs = $("#review-state");
      if (rs) rs.textContent = `질문 ${S.draft.questions.length}개 · 약 ${S.draft.minutes || 10}분`;
      renderReviewQuestions();
    }));
    const rc = $("#review-count");
    if (rc) rc.textContent = `${s.questions.length}문항`;
  }

  function setInviteCode(pin) {
    const code = $("#invite-pin");
    if (code) code.textContent = pin;
    const link = $("#invite-link");
    if (link) link.textContent = `vox.consult/i/${inviteSlug(pin)}`;
    const sessionPin = $("#pin");
    if (sessionPin) sessionPin.textContent = pin;
  }

  function inviteSlug(pin) {
    const seed = String(pin || "482913");
    let h = 2166136261;
    for (let i = 0; i < seed.length; i += 1) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const base = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let out = "";
    for (let i = 0; i < 6; i += 1) {
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      out += base[Math.abs(h) % base.length];
    }
    return `${out.slice(0, 3)}-${out.slice(3)}`;
  }

  function issueInvite() {
    if (!S.draft) return;
    S.invited = true;
    S.pin = S.pin || (DATA.shared && DATA.shared.pin) || "482913";
    S.invitedSession = clone(S.draft);
    setInviteCode(S.pin);
    const invite = $("#send-invite");
    if (invite) invite.hidden = false;
    const status = $("#invite-status");
    if (status) status.textContent = `초대 발급됨 · 72시간 유효 · 데모 코드 ${S.pin}`;
    renderSend();
    if (invite) invite.scrollIntoView({ behavior: "smooth", block: "center" });
    toast("초대 링크와 PIN을 만들었습니다. 응답자 화면에서 이 질문 그대로 인터뷰합니다.");
  }

  function newPin() {
    const pin = String(Math.floor(100000 + Math.random() * 900000));
    S.pin = pin;
    setInviteCode(pin);
    if (S.invited) S.invitedSession = clone(S.draft);
    const status = $("#invite-status");
    if (status) status.textContent = `새 코드 발급됨 · 72시간 유효 · 데모 코드 ${pin}`;
    toast(`초대 코드를 ${pin}으로 바꿨습니다.`);
  }

  function startPreviewSession() {
    if (!S.draft) { toast("먼저 요청서를 넣어 주세요."); return; }
    S.invitedSession = S.invitedSession || clone(S.draft);
    S.origin = "send";
    startSession(S.draft);
  }

  function renderResultsTeaser(box) {
    const rows = inboxResponses();
    box.innerHTML = rows.map(r => `
      <div class="result-row${r.fresh ? " is-fresh" : ""}">
        <span class="avatar">${esc(String(r.name || "?").slice(0, 1))}</span>
        <div class="result-id">
          <p class="result-name">${esc(r.name)} <span>${esc(r.affil || "")}</span>${r.fresh ? `<em class="fresh-tag">방금 도착</em>` : ""}</p>
          <p class="result-meta">${esc(r.done || "")} · 인터뷰 ${(r.interview || []).length}문항 · ${esc(String(r.minutes || 10))}분</p>
        </div>
        <div class="result-docs">
          <span class="doc-pill">회신서</span>
          <span class="doc-pill doc-pill--alt">인터뷰 정리본</span>
        </div>
        <a class="btn btn-ghost btn-sm" href="#/inbox">열기</a>
      </div>`).join("") + `
      <div class="result-more">
        <p>회신서 본문과 문항별 정리본은 수신 결과에서 문서로 열립니다.</p>
        <a class="btn btn-primary btn-sm" href="#/inbox">수신 결과 전체 보기 <svg><use href="#i-arrow"/></svg></a>
      </div>`;
  }

  /* ── responder track ─────────────────────────────────────────── */
  function renderReplyState() {
    $$("#reply-track li").forEach((li, i) => li.classList.toggle("is-current", i === 0));
    const langBlock = $("#reply-lang-block");
    if (langBlock) {
      if (langCode() === "ko") langBlock.textContent = "이 인터뷰는 한국어로 진행됩니다. 회신서도 요청서 원문 언어(한국어)로 조립됩니다.";
      else langBlock.innerHTML = tt("reply.langBlock");
      langBlock.hidden = false;
    }
    const pins = $$("#pin-inputs input");
    if (pins.length) {
      const empty = pins.every(p => !p.value);
      if (empty && S.invited && S.pin) {
        String(S.pin).split("").forEach((d, i) => { if (pins[i]) pins[i].value = d; });
      }
    }
    const name = $("#r-file-name");
    if (name && S.uploaded) name.textContent = S.uploaded.name;
  }


  /* ── session ─────────────────────────────────────────────────── */
  function startSession(session, opts = {}) {
    S.session = clone(session);
    S.stage = "opening";
    S.qi = 0;
    S.answers = {};
    S.analysisOpen = false;
    S.askOpen = false;
    S.askThread = [];
    stopBriefing();
    refreshView();
    renderSession();
    setView("studio", { noScroll: true });
    if (!opts.silent) window.scrollTo({ top: 0, behavior: "auto" });
  }

  function current() {
    const s = viewS();
    return s && s.questions ? s.questions[S.qi] : null;
  }

  function renderSession() {
    const s = viewS();
    if (!s) return;
    renderHost();
    const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };

    set("#s-title", s.title);
    setContentLang($("#s-title"), s.title);
    set("#s-org", s.org);
    set("#s-doc", s.docNo || "");
    set("#s-min", s.minutes || 10);
    const pin = S.pin || (DATA.shared && DATA.shared.pin) || "482913";
    set("#pin", pin);
    const back = $("#btn-back-mode");
    if (back) {
      const to = S.origin === "send" ? "send" : (S.origin ? "reply" : "");
      back.hidden = !to;
      if (to) back.textContent = to === "send" ? tt("studio.backRequester") : tt("studio.backResponder");
    }

    const parseList = $("#parse-list");
    if (parseList) {
      parseList.innerHTML = (s.parse || []).map(row => `
        <div><dt>${esc(row.label)}</dt><dd>${esc(row.detail)}</dd></div>`).join("");
    }
    renderRail();
    renderStage();
    renderStream();
    renderQuestion();
    renderCoverage();
  }

  /* ── stage 0 · opening briefing ──────────────────────────────── */
  function renderStage() {
    const s = viewS();
    if (!s) return;
    const opening = S.stage === "opening";
    const openCard = $("#opening-card");
    const qCard = $("#question-card");
    const ans = $("#answer-box");
    if (openCard) openCard.hidden = !opening;
    if (qCard) qCard.hidden = opening;
    if (ans) ans.hidden = opening;
    const chip = $("#s-stage");
    if (chip) {
      chip.textContent = opening ? tt("studio.stage0") : tt("studio.stage1");
      chip.classList.toggle("is-next", !opening);
    }
    const rc = $("#ref-count");
    if (rc) {
      const total = Object.keys(s.refs || {}).length;
      const cur = current();
      rc.textContent = String(opening ? total : ((cur && cur.refs) || []).filter(id => s.refs && s.refs[id]).length);
    }
    if (opening) renderOpening();
    syncDock();
  }

  /* Mobile thumb-zone dock: mirrors the card's primary actions so 듣기 / 말하기 /
     다음 stay inside the thumb zone on a 390px screen without scrolling. */
  function syncDock() {
    const dock = $("#dock");
    if (!dock) return;
    const active = $(".view.is-active");
    dock.hidden = !(active && active.id === "view-studio");
    const opening = S.stage === "opening";
    const q = current();
    const answered = !!(q && S.answers[q.id]);
    const listen = $("#dock-listen");
    const begin = $("#dock-begin");
    const mic = $("#dock-mic");
    const submit = $("#dock-submit");
    if (listen) {
      listen.hidden = !opening;
      const lbl = $("#dock-listen-label");
      if (lbl) lbl.textContent = listenLabelText();
      listen.classList.toggle("is-speaking", !!S.briefSpeaking);
      listen.classList.toggle("is-loading", trPrepBusy() && !S.briefSpeaking);
    }
    if (begin) begin.hidden = !opening;
    if (mic) {
      mic.hidden = opening;
      const lbl = $("#dock-mic-label");
      if (lbl) lbl.textContent = S.recording ? tt("studio.micListening", { s: String(S.recSecs || 0).padStart(2, "0") }) : tt("studio.mic");
      mic.classList.toggle("is-recording", !!S.recording);
    }
    if (submit) {
      submit.hidden = opening;
      const sp = submit.querySelector("span");
      if (sp) sp.textContent = answered ? tt("studio.next") : tt("studio.submit");
    }
  }

  function renderOpening() {
    const s = viewS();
    if (!s) return;
    const b = s.briefing || {};
    const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };

    set("#opening-time", tt("studio.minutes", { n: s.minutes || 10 }));
    set("#opening-greet", b.greet || "질문에 들어가기 전에, 이 자문의 배경을 먼저 설명드리겠습니다.");

    const why = $("#opening-why");
    if (why) {
      const paras = (b.why && b.why.length) ? b.why : [s.opening || ""];
      why.innerHTML = paras.filter(Boolean).map(p => `<p>${esc(p)}</p>`).join("");
    }

    const ctx = $("#opening-context");
    if (ctx) {
      ctx.innerHTML = (b.context || []).map(c => `
        <li>
          <span class="ctx-kind">${esc(c.kind)}</span>
          <div>
            <p class="ctx-title">${esc(c.title)}</p>
            <p class="ctx-text">${esc(c.text)}</p>
          </div>
        </li>`).join("")
        || `<li><span class="ctx-kind">${esc(tt("studio.ctxKind"))}</span><div><p class="ctx-text">${esc(tt("studio.noCtx"))}</p></div></li>`;
    }

    const agenda = $("#opening-agenda");
    if (agenda) {
      agenda.innerHTML = (b.agenda || []).map((a, i) => `
        <li>
          <span class="ag-num">${String(i + 1).padStart(2, "0")}</span>
          <div>
            <p class="ag-field">${esc(a.field)}</p>
            <p class="ag-hint">${esc(a.hint || "")}</p>
          </div>
        </li>`).join("");
    }

    set("#opening-count", tt("studio.openingCount", { n: s.questions.length, m: s.minutes || 10 }));
    set("#opening-time-note", b.timeNote || tt("studio.openingTimeNote", { n: s.questions.length, m: s.minutes || 10 }));
    set("#context-fold-count", tt("studio.contextFold", { n: (b.context || []).length }));

    const chips = $("#ask-chips");
    if (chips) {
      chips.innerHTML = (b.chips || []).map((c, i) => `
        <button class="ask-chip" type="button" data-chip="${i}">${esc(c)}</button>`).join("");
      $$(".ask-chip", chips).forEach(btn => btn.addEventListener("click", () => {
        const q = (b.chips || [])[Number(btn.dataset.chip)];
        if (q) askMore(q);
      }));
    }

    const ask = $("#opening-ask");
    if (ask) ask.hidden = !S.askOpen;
    const listenLabel = $("#listen-label");
    if (listenLabel) listenLabel.textContent = listenLabelText();
    syncDock();
    const toggle = $("#btn-ask-toggle");
    if (toggle) toggle.setAttribute("aria-expanded", S.askOpen ? "true" : "false");
    renderAskThread();

    // 첫 인사는 캐릭터가 말풍선으로 건넨다(카드 안 같은 문장은 인쇄용으로 남긴다).
    if (!S.hostSpeaking && S.hostState !== "listening" && S.hostState !== "thinking") {
      const greet = b.greet || "질문에 들어가기 전에, 이 자문의 배경을 먼저 설명드리겠습니다.";
      if (S.bubbleText !== greet) showBubble(greet, { typing: true });
      setHostState("idle");
    }
  }

  function renderAskThread() {
    const box = $("#ask-thread");
    if (!box) return;
    if (!S.askThread.length) { box.innerHTML = ""; return; }
    box.innerHTML = S.askThread.map(item => `
      <div class="ask-q"><span>${esc(tt("studio.me"))}</span>${esc(item.q)}</div>
      ${item.a
        ? `<div class="ask-a"><span class="ask-who">${esc(tt("studio.askWho"))}</span>${esc(item.a)}</div>`
        : `<div class="ask-a is-typing"><span class="ask-who">${esc(tt("studio.askWho"))}</span><span class="dots" aria-label="${esc(tt("studio.thinking"))}"><i></i><i></i><i></i></span></div>`}`).join("");
    const last = box.lastElementChild;
    if (last) last.scrollIntoView({ block: "nearest" });
  }

  function answerFor(question) {
    const b = (S.session && S.session.briefing) || {};
    const norm = String(question).replace(/\s+/g, "").toLowerCase();
    const hit = (b.qa || []).find(item => (item.keys || []).some(k => norm.includes(String(k).replace(/\s+/g, "").toLowerCase())));
    return hit ? hit.a : (b.fallback || tt("studio.answerFallback"));
  }

  function askMore(text, spoken) {
    const q = String(text == null ? "" : text).trim();
    if (q.length < 2) return;
    const item = { q: q, a: null };
    S.askThread.push(item);
    const input = $("#ask-input");
    if (input) input.value = "";
    renderAskThread();
    window.setTimeout(() => {
      item.a = answerFor(q);
      renderAskThread();
      hostSay(item.a);
    }, 460);
  }

  function toggleAskPanel(force) {
    S.askOpen = typeof force === "boolean" ? force : !S.askOpen;
    const ask = $("#opening-ask");
    if (ask) ask.hidden = !S.askOpen;
    const toggle = $("#btn-ask-toggle");
    if (toggle) toggle.setAttribute("aria-expanded", S.askOpen ? "true" : "false");
    if (S.askOpen) {
      const input = $("#ask-input");
      if (input) window.setTimeout(() => input.focus({ preventScroll: true }), 60);
      if (ask) ask.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function briefingText() {
    return briefParts().join(" ");
  }

  function briefParts() {
    const s = viewS();
    if (!s) return [];
    const b = s.briefing || {};
    const parts = [];
    if (b.greet) parts.push(b.greet);
    if (b.why && b.why.length) parts.push(...b.why);
    if (b.context && b.context.length) {
      parts.push(tt("studio.briefContextLead"));
      b.context.forEach(c => parts.push(`${c.title}. ${c.text}`));
    }
    if (b.agenda && b.agenda.length) {
      parts.push(tt("studio.briefAgendaLead", { items: b.agenda.map((a, i) => `${i + 1}. ${a.field}. ${a.hint || ""}`).join(" ") }));
    }
    if (b.timeNote) parts.push(b.timeNote);
    parts.push(tt("studio.briefReady"));
    return parts;
  }

  function toggleBriefingSpeech() {
    const btn = $("#btn-listen");
    const label = $("#listen-label");
    if (S.briefSpeaking) { stopBriefing(); return; }
    S.briefSpeaking = true;
    if (btn) btn.classList.add("is-speaking");
    if (label) label.textContent = tt("studio.listenStop");
    hostSay(briefParts(), { onDone: stopBriefing });
  }

  function stopBriefing() {
    if (!S.briefSpeaking) return;
    S.briefSpeaking = false;
    hostStop();
    setHostState("idle");
    const btn = $("#btn-listen");
    const label = $("#listen-label");
    if (btn) { btn.classList.remove("is-speaking"); btn.classList.toggle("is-loading", trPrepBusy()); }
    if (label) label.textContent = listenLabelText();
  }

  function beginInterview() {
    if (!S.session || S.stage === "interview") return;
    stopBriefing();
    S.stage = "interview";
    renderStage();
    syncDock();
    renderRail();
    renderStream();
    renderQuestion();
    renderCoverage();
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => {
      const t = $("#q-text");
      if (t) speak(t.textContent);
    }, 480);
  }

  function renderRail() {
    const list = $("#rail-list");
    const s0 = viewS();
    if (!list || !s0) return;
    list.innerHTML = s0.questions.map((q, i) => {
      const done = !!S.answers[q.id];
      const cur = i === S.qi && S.stage === "interview";
      return `<li><button class="rail-item ${done ? "is-done" : ""} ${cur ? "is-current" : ""}" data-q="${i}" type="button">
        <span class="n">${String(i + 1).padStart(2, "0")}</span>
        <span>${esc(q.short || q.field)}</span>
        <span class="dot"></span>
      </button></li>`;
    }).join("");
    $$(".rail-item", list).forEach(btn => {
      btn.addEventListener("click", () => {
        if (S.stage === "opening") { toast(tt("studio.railLocked")); return; }
        const idx = Number(btn.dataset.q);
        if (idx <= S.qi || S.answers[viewS().questions[idx].id]) {
          S.qi = idx;
          renderRail(); renderQuestion(); renderCoverage();
        } else {
          toast(tt("studio.railUnanswered"));
        }
      });
    });
  }

  function renderStream() {
    const stream = $("#stream");
    const s = viewS();
    if (!stream || !s) return;
    const parts = [];
    if (S.stage === "interview") {
      const intro = (s.briefing && s.briefing.after) || s.opening;
      if (intro) parts.push(`<div class="bubble bubble--ai"><span class="b-label">${esc(tt("studio.askWho"))}</span>${esc(intro)}</div>`);
    }
    s.questions.forEach((q, i) => {
      const a = S.answers[q.id];
      if (!a) return;
      parts.push(`<div class="bubble bubble--answer"><span class="b-label">${esc(tt("studio.answerBubble", { n: String(i + 1).padStart(2, "0") }))}</span>${esc(a.text)}</div>`);
      if (a.followup) {
        parts.push(`<div class="bubble bubble--answer"><span class="b-label">${esc(tt("studio.refine"))}</span>${esc(a.followup)}</div>`);
      }
      if (a.reflect) {
        parts.push(`<div class="bubble bubble--reflect">${esc(a.reflect)}</div>`);
      }
    });
    stream.innerHTML = parts.join("");
    const last = stream.lastElementChild;
    if (last) last.scrollIntoView({ block: "nearest" });
  }

  function renderCoverage() {
    const track = $("#coverage-track");
    const s = viewS();
    if (!track || !s) return;
    const qs = s.questions;
    const done = qs.filter(q => S.answers[q.id]).length;
    track.innerHTML = qs.map((q, i) => {
      const cls = S.answers[q.id] ? "is-done" : (i === S.qi && S.stage === "interview" ? "is-current" : "");
      return `<span class="cov-seg ${cls}"></span>`;
    }).join("");
    const count = $("#cov-count");
    if (count) count.textContent = S.stage === "opening" ? `0 / ${qs.length}` : `${Math.min(S.qi + 1, qs.length)} / ${qs.length}`;
    const pct = Math.round((done / qs.length) * 100);
    track.setAttribute("aria-valuenow", String(pct));
    const pctEl = $("#progress-pct");
    if (pctEl) pctEl.textContent = String(pct);
    const note = $("#progress-note");
    if (note) note.textContent = S.stage === "opening"
      ? tt("studio.covProgressOpening", { n: qs.length })
      : tt("studio.covProgress", { n: qs.length, d: done });
    const covNote = $("#cov-note");
    if (covNote) {
      covNote.textContent = S.stage === "opening"
        ? tt("studio.covOpening")
        : done === qs.length
          ? tt("studio.covDone")
          : tt("studio.covLeft", { n: qs.length - done });
    }
  }

  function renderQuestion() {
    const q = current();
    if (!q || !viewS()) return;
    const a = S.answers[q.id];
    const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };

    set("#q-num", "Q." + String(S.qi + 1).padStart(2, "0"));
    set("#q-field", q.field);
    set("#q-brief", q.brief);
    set("#q-text", q.q);
    setContentLang($("#q-text"), q.q);
    renderQTranslation(q.q);
    set("#guess-text", q.guess);
    set("#intent-text", q.intent || "");

    const input = $("#answer-input");
    if (input) {
      input.value = a ? a.text : "";
      updateCharCount();
    }

    const refs = (q.refs || []).filter(id => viewS().refs && viewS().refs[id]);
    const rc = $("#ref-count");
    if (rc && S.stage === "interview") rc.textContent = String(refs.length);
    ["#btn-refs", "#btn-refs-2"].forEach(sel => {
      const b = $(sel);
      if (b) b.disabled = refs.length === 0 && S.stage === "interview";
    });
    const guess = $("#q-guess");
    if (guess) guess.style.display = q.guess ? "" : "none";

    renderClaims(a);
    renderAnalysis(a, q);

    const submit = $("#btn-submit");
    if (submit) {
      submit.textContent = a
        ? (S.qi === viewS().questions.length - 1 ? tt("studio.assemble") : tt("studio.next"))
        : tt("studio.submit");
    }
    const hint = $("#answer-hint");
    if (hint) hint.textContent = a ? tt("studio.answerHintSaved") : tt("studio.answerHint");
    const micLabel = $("#mic-label");
    if (micLabel && !S.recording) micLabel.textContent = tt("studio.mic");

    if (S.stage === "interview" && !S.hostSpeaking && S.hostState !== "listening" && S.hostState !== "thinking") {
      const line = a ? (a.reflect || "") : q.q;
      if (line && S.bubbleText !== line) showBubble(line, { typing: false });
      setHostState("idle");
    }
    syncDock();
  }

  /* The question card keeps the requester's own language (it is what the reply
     letter is assembled from). When the responder hears another language, a
     translated copy sits under it, in the same place as the spoken line. */
  function renderQTranslation(pageText) {
    const box = $("#q-translated");
    if (!box) return;
    const card = $("#question-card");
    const tl = voiceLangCode();
    if (tl === langCode() || !pageText || S.stage !== "interview") {
      box.hidden = true;
      box.textContent = "";
      box.removeAttribute("lang");
      box.classList.remove("is-pending");
      if (card) card.classList.remove("is-translated");
      return;
    }
    const want = normSpeech(pageText);
    box.hidden = false;
    box.classList.add("is-pending");
    box.textContent = tt("studio.translating");
    if (card) card.classList.add("is-translated");
    translateText(pageText, tl).then(res => {
      const cur = $("#q-text");
      if (!res || !res.text) {
        box.hidden = true;
        box.textContent = "";
        box.removeAttribute("lang");
        if (card) card.classList.remove("is-translated");
        return;
      }
      if (!cur || normSpeech(cur.textContent) !== want) return;
      box.classList.remove("is-pending");
      box.textContent = res.text;
      setContentLang(box, res.text);
    });
  }

  function renderClaims(a) {
    const box = $("#claims");
    if (!box) return;
    if (!a || !a.claims || !a.claims.length) {
      box.innerHTML = `<li class="claims-empty">${esc(tt("studio.claimsEmpty"))}</li>`;
      return;
    }
    box.innerHTML = a.claims.map(c => `<li>${esc(c)}</li>`).join("");
  }

  function probeHTML(q, saved) {
    const probe = q.pushback || (q.followup ? { text: q.followup } : null);
    if (!probe) return "";
    const isPush = !!q.pushback;
    return `
      <div class="probe ${isPush ? "probe--pushback" : "probe--follow"}">
        <div class="probe-head">
          ${isPush ? esc(tt("studio.pushback")) : esc(tt("studio.followup"))}
          ${isPush ? `<span class="persona">${esc(tt("studio.lens", { p: q.pushback.persona }))}</span>` : ""}
        </div>
        <p>${esc(probe.text)}</p>
        <textarea id="probe-input" placeholder="${esc(isPush ? tt("studio.probePhPush") : tt("studio.probePhFollow"))}">${esc(saved || "")}</textarea>
        <button class="probe-skip" type="button" id="probe-skip">${esc(tt("studio.probeSkip"))}</button>
      </div>`;
  }

  function renderAnalysis(a, q) {
    const box = $("#analysis");
    if (!box) return;
    if (!a) {
      box.hidden = true;
      box.innerHTML = "";
      return;
    }
    box.hidden = false;
    box.innerHTML = `
      ${a.reflect ? `<p class="reflect">${esc(a.reflect)}</p>` : ""}
      <div class="claims-row">${(a.claims || []).map(c => `<span class="claim-chip">${esc(c)}</span>`).join("")}</div>
      ${probeHTML(q, a.followup)}`;
    const skip = $("#probe-skip");
    if (skip) skip.addEventListener("click", () => advance());
  }

  /* ── answer flow ─────────────────────────────────────────────── */
  function updateCharCount() {
    const input = $("#answer-input");
    const counter = $("#char-count");
    if (counter) counter.textContent = `${input ? input.value.trim().length : 0}${langCode() === "ko" ? "자" : tt("studio.charUnit")}`;
  }

  function submit() {
    const q = current();
    if (!q) return;
    const input = $("#answer-input");
    if (!input) return;
    const text = input.value.trim();

    if (S.answers[q.id]) { advance(); return; }

    if (text.length < 8) {
      toast(tt("studio.tooShort"));
      input.focus();
      return;
    }

    S.answers[q.id] = {
      text: text,
      claims: (q.claims || []).slice(0, 4),
      reflect: q.reflect || "",
      followup: "",
      lang: langCode()
    };
    const qid = q.id;
    renderRail();
    renderStream();
    renderQuestion();
    renderCoverage();
    syncDock();
    window.setTimeout(() => {
      const box = $("#analysis");
      if (box) box.scrollIntoView({ behavior: "smooth", block: "center" });
      const probe = $("#probe-input");
      if (probe) probe.focus({ preventScroll: true });
    }, 120);

    // 답변을 읽고 논지를 정리하는 동안 생각하는 모션 → 논지·반박 피드백을 말풍선으로
    const stillHere = () => S.session && current() && current().id === qid;
    hostStop();
    setHostState("thinking");
    showBubble(tt("studio.thinkingLine"), { typing: true });
    window.setTimeout(() => {
      if (!stillHere()) return;
      hostSay([q.reflect || "", q.pushback ? q.pushback.text : (q.followup || "")]);
    }, 1000);
  }

  function advance() {
    const q = current();
    if (!q) return;
    const probe = $("#probe-input");
    if (probe && S.answers[q.id]) S.answers[q.id].followup = probe.value.trim();

    if (S.qi >= S.session.questions.length - 1) { finish(); return; }
    S.qi += 1;
    renderRail(); renderStream(); renderQuestion(); renderCoverage(); syncDock();
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => {
      const t = $("#q-text");
      if (t) speak(t.textContent);
    }, 260);
  }

  function finish(instant) {
    if (!S.session) return;
    hostStop();
    S.localResponse = buildLocalResponse();
    renderInbox();
    const overlay = $("#assemble");
    if (!overlay || instant) {
      renderOutput();
      setView("output");
      return;
    }
    overlay.classList.add("is-open");
    overlay.setAttribute("aria-hidden", "false");
    const steps = $$("#assemble-steps li");
    steps.forEach(li => li.classList.remove("is-done"));
    const bar = $(".assemble-bar i");
    if (bar) bar.style.width = "0%";
    steps.forEach((li, i) => {
      window.setTimeout(() => {
        li.classList.add("is-done");
        if (bar) bar.style.width = `${((i + 1) / steps.length) * 100}%`;
      }, 380 * (i + 1));
    });
    window.setTimeout(() => {
      overlay.classList.remove("is-open");
      overlay.setAttribute("aria-hidden", "true");
      renderOutput();
      setView("output");
    }, 380 * steps.length + 700);
  }

  /* ── output ──────────────────────────────────────────────────── */
  function renderOutput() {
    const doc = S.session && S.session.doc;
    const paper = $("#paper");
    if (!paper) return;
    if (!doc) {
      paper.innerHTML = `<p class="paper-lead">회신서 데이터가 없습니다.</p>`;
      return;
    }
    const tagHtml = (tags) => (tags || []).map(t => {
      let cls = "tag-ai";
      if (t.indexOf("발언") === 0) cls = "tag-say";
      else if (t.indexOf("문헌") === 0) cls = "tag-doc";
      else if (t.indexOf("법령") === 0) cls = "tag-law";
      return `<span class="tag ${cls}">${esc(t)}</span>`;
    }).join("");

    const sections = (doc.sections || []).map(sec => `
      <section class="paper-section">
        <h3>${esc(sec.h)}</h3>
        <p>${esc(sec[S.tone] || convert(sec.official, S.tone))}</p>
        <div class="tags">${tagHtml(sec.tags)}</div>
      </section>`).join("");

    paper.innerHTML = `
      <div class="paper-docno"><span>문서번호 ${esc(doc.no)}</span><span>${esc(doc.date)}</span></div>
      <div class="paper-seal" aria-hidden="true">자문</div>
      <h2 class="paper-title">${esc(doc.title)}</h2>
      <dl class="paper-meta">
        <dt>수신</dt><dd>${esc(doc.to)}</dd>
        <dt>발신</dt><dd>${esc(doc.from)}</dd>
        <dt>일자</dt><dd>${esc(doc.date)}</dd>
        <dt>비고</dt><dd>서면자문 회신 · 원본 양식 유지</dd>
      </dl>
      <p class="paper-lead">${esc(doc.lead)}</p>
      ${sections}
      <p class="paper-closing">${esc(doc.closing)}</p>
      <div class="paper-sign">
        <p class="sign-date">${esc(doc.date)}</p>
        <p class="sign-name"><b>${esc((S.session.expert && S.session.expert.name) || (DATA.expert && DATA.expert.name) || "자문위원")}</b> (서명)
          <svg class="signature" viewBox="0 0 120 40" aria-hidden="true"><path d="M4 30c9-15 17-19 23-10s1 17 9 14 13-21 21-17 4 17 12 14 15-11 23-6 11 8 20 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
        </p>
      </div>
      <div class="paper-foot"><span>${esc(S.session.org)} · ${esc(doc.no)}</span><span>1 / 1</span></div>
      ${S.bundle ? bundleHTML() : ""}`;

    const formNote = $("#form-note");
    if (formNote) formNote.textContent = tt("output.formNote", { file: S.session.file, n: (S.session.questions || []).length + 3 });
    const toneNote = $("#tone-note");
    if (toneNote) {
      toneNote.textContent = S.tone === "official"
        ? tt("output.toneOfficialNote")
        : S.tone === "academic"
          ? tt("output.toneAcademicNote")
          : tt("output.toneBriefNote");
    }
    renderCrossLingual();
    $$("#tone-switch button").forEach(b => b.classList.toggle("is-active", b.dataset.tone === S.tone));
    const check1 = $("#check-1");
    if (check1) check1.textContent = tt("output.check1", { n: (S.session.questions || []).length });
    const bundleToggle = $("#bundle-toggle");
    if (bundleToggle) bundleToggle.checked = S.bundle;
  }

  /* ── cross-lingual output · request language vs interview language ── */
  function renderCrossLingual() {
    const strip = $("#xl-strip");
    if (!strip) return;
    const lang = langCode();
    if (lang === "ko" || !S.session) { strip.hidden = true; return; }
    strip.hidden = false;
    const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };
    const origName = langName("ko");
    // the language the expert actually answered in (answers keep their own tag)
    const answeredLangs = Object.keys(S.answers || {})
      .map(id => S.answers[id] && S.answers[id].lang)
      .filter(Boolean);
    const shownLang = answeredLangs.length && answeredLangs.every(l => l === answeredLangs[0]) ? answeredLangs[0] : lang;
    const shownName = langName(shownLang);
    set("#xl-title", tt("xl.title"));
    const badges = $("#xl-badges");
    if (badges) {
      badges.innerHTML = `
        <span class="xl-badge xl-badge--reply">${esc(tt("xl.badgeReply", { lang: origName }))}</span>
        <span class="xl-badge xl-badge--interview">${esc(tt("xl.badgeInterview", { lang: shownName }))}</span>`;
    }
    set("#xl-note", tt("xl.note", { lang: shownName, orig: origName }));
    const toggle = $("#btn-xl-toggle");
    if (toggle) toggle.textContent = ($("#xl-body") && !$("#xl-body").hidden) ? tt("xl.close") : tt("xl.open");
    set("#xl-compare-note", tt("xl.compareNote", { orig: origName, lang: shownName }));
    const list = $("#xl-list");
    if (!list) return;
    const baseQs = (S.session.questions || []);
    const locQs = (viewS() && viewS().questions) || baseQs;
    list.innerHTML = baseQs.map((bq, i) => {
      const a = S.answers[bq.id];
      const lq = locQs[i] || bq;
      const qLocal = (lq.q && lq.q !== bq.q) ? lq.q : "";
      const aLang = (a && a.lang) || lang;
      return `<li class="xl-item">
        <div class="xl-col xl-col--orig">
          <p class="xl-label">${esc(tt("xl.qOriginal", { orig: origName }))}</p>
          <p class="xl-q">${esc(bq.q)}</p>
        </div>
        <div class="xl-col xl-col--loc">
          ${qLocal ? `<p class="xl-label">${esc(tt("xl.qAsked", { lang: langName(lang) }))}</p>
          <p class="xl-q xl-q--soft">${esc(qLocal)}</p>` : ""}
          <p class="xl-label">${esc(tt("xl.aLabel", { lang: langName(aLang) }))}</p>
          ${a ? `<p class="xl-a">${esc(a.text || "")}</p>` : `<p class="xl-a is-empty">${esc(tt("xl.empty"))}</p>`}
        </div>
      </li>`;
    }).join("");
  }

  function bundleHTML() {
    const b = (S.session && S.session.bundle) || {};
    const career = (b.career || []).map(row => `
      <tr><th>${esc(row[0] || "〃")}</th><td>${esc(row[1] || "")}</td></tr>`).join("");
    const fee = b.fee || {};
    const feeRows = (fee.rows || []).map((row, i) => `
      <tr class="${i === (fee.rows || []).length - 1 ? "total" : ""}"><th>${esc(row[0])}</th><td>${esc(row[1])}</td></tr>`).join("");
    return `
      <section class="bundle">
        <h3>붙임 · 경력 및 수당</h3>
        <h4>1. 경력요약서</h4>
        <table><tbody>${career}</tbody></table>
        <h4>2. 수당지급명세서</h4>
        <table><tbody>${feeRows}</tbody></table>
        <p class="bundle-note">지급일 ${esc(fee.payDate || "")} · ${esc(fee.note || "")}</p>
        <h4>3. 서명·날인</h4>
        <div class="sign-block">
          <div><div class="line"></div><p class="cap">자문위원 서명</p></div>
          <div><div class="line"></div><p class="cap">의뢰기관 확인</p></div>
        </div>
        <p class="bundle-note">민감 정보(주민등록번호·계좌·주소)는 모델이 채우지 않고 전문가가 직접 기입합니다.</p>
      </section>`;
  }

  function paperText() {
    const paper = $("#paper");
    return paper ? paper.innerText.replace(/\n{3,}/g, "\n\n") : "";
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(
        () => toast("복사했습니다."),
        () => fallbackCopy(text)
      );
    } else {
      fallbackCopy(text);
    }
  }
  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); toast("복사했습니다."); }
    catch (e) { toast("복사가 차단되었습니다. 직접 선택해 주세요."); }
    document.body.removeChild(ta);
  }

  function downloadPaper() {
    const doc = S.session && S.session.doc;
    const name = "voxconsult_회신서_" + (doc && doc.no ? doc.no.replace(/[^\w가-힣-]+/g, "_") : "demo") + ".html";
    const css = `
      body{font-family:"Noto Serif KR",serif;background:#FAF9F6;margin:0;padding:40px;color:#141824}
      .paper{max-width:760px;margin:0 auto;background:#fff;padding:56px 64px;border:1px solid #E4DFD3}
      .paper-title{text-align:center;font-size:26px;margin:24px 0}
      .paper-docno{display:flex;justify-content:space-between;font-family:sans-serif;font-size:11px;color:#6F7482}
      .paper-meta{display:grid;grid-template-columns:70px 1fr;gap:4px 14px;font-size:12px;border-top:1px solid #E9E5DA;border-bottom:1px solid #E9E5DA;padding:12px 0}
      .paper-meta dt{font-family:sans-serif;font-size:10px;color:#6F7482;margin:0}
      .paper-meta dd{margin:0}
      .paper-section{margin-top:24px}.paper-section h3{font-size:15px}
      .paper-section p{font-size:14px;line-height:2;white-space:pre-line;text-align:justify}
      .paper-section .tags{margin-top:8px}.tag{font-family:sans-serif;font-size:9px;border:1px solid #ddd;border-radius:3px;padding:1px 4px;margin-right:4px;color:#555}
      .paper-sign{text-align:right;margin-top:30px}.signature{width:80px;height:34px;color:#2B4C7E}
      .paper-foot{margin-top:36px;border-top:1px solid #E9E5DA;padding-top:10px;font-family:sans-serif;font-size:10px;color:#969BA6;display:flex;justify-content:space-between}
      .bundle{margin-top:36px;border-top:2px solid #141824;padding-top:22px}
      .bundle table{width:100%;border-collapse:collapse;font-family:sans-serif;font-size:12px;margin-top:8px}
      .bundle th,.bundle td{border:1px solid #DAD5C8;padding:7px;text-align:left}
      .bundle-note{font-family:sans-serif;font-size:10px;color:#969BA6}
      .sign-block{display:flex;gap:24px;margin-top:16px;font-family:sans-serif;font-size:12px}
      .sign-block>div{flex:1}.line{border-bottom:1px solid #141824;height:32px}.cap{font-size:10px;color:#6F7482}
    `;
    const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>${esc((doc && doc.title) || "회신서")}</title><style>${css}</style></head><body>${$("#paper").outerHTML}</body></html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast("데모에서는 HTML로 내려받습니다. 스킬은 .hwpx/.docx를 만듭니다.");
  }

  /* ── panel ───────────────────────────────────────────────────── */
  function renderPanel() {
    const p = DATA.panel;
    if (!p) return;
    const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };
    set("#panel-title", p.title);
    set("#panel-org", `${p.org} · 전문가 ${p.invited}명 초대 · ${p.responded}명 응답`);
    set("#panel-response", `${p.responded} / ${p.invited}`);
    const agree = p.issues.filter(i => i.consensus).length;
    set("#panel-agree", String(agree));
    set("#panel-disagree", String(p.issues.length - agree));
    set("#panel-conclusion", p.conclusion);
    set("#panel-opinion", p.opinion);

    const members = $("#panel-members");
    if (members) {
      members.innerHTML = p.members.map(m => `
        <span class="member">
          <span class="avatar">${esc(m.name.slice(0, 1))}</span>
          <span>${esc(m.name)}</span>
          <span class="m-affil">${esc(m.affil)}</span>
          <span class="m-stance">${esc(m.stance)}</span>
        </span>`).join("");
    }

    const issues = $("#panel-issues");
    if (issues) {
      issues.innerHTML = p.issues.map(issue => {
        const pct = Math.round((issue.agree / issue.total) * 100);
        const rows = issue.rows.map(r => `
          <tr><td>${esc(r.who)}</td><td><span class="stance-pill">${esc(r.stance)}</span></td><td>${esc(r.text)}</td></tr>`).join("");
        return `
          <article class="issue">
            <div class="issue-head">
              <h3>${esc(issue.h)}</h3>
              <span class="badge ${issue.consensus ? "badge-agree" : "badge-dis"}">${issue.consensus ? "합의" : "이견"}</span>
              <div class="issue-bar"><span>${issue.agree} / ${issue.total}</span><i style="--w:${pct}%"></i></div>
            </div>
            <table>
              <thead><tr><th>전문가</th><th>입장</th><th>근거 발췌</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </article>`;
      }).join("");
    }
  }

  /* ── received results (requester) ───────────────────────────── */
  function buildLocalResponse() {
    const s = S.session;
    if (!s) return null;
    const answered = Object.keys(S.answers || {}).length;
    if (!answered) return null;
    const expert = DATA.expert || {};
    const loc = viewS() || s;
    const baseQs = s.questions || [];
    const locQs = loc.questions || baseQs;
    const lang = langCode();
    const interview = baseQs.map((bq, i) => {
      const a = S.answers[bq.id] || {};
      const lq = locQs[i] || bq;
      return {
        q: bq.q,
        qLocal: (lang !== "ko" && lq.q && lq.q !== bq.q) ? lq.q : "",
        a: a.text || bq.transcript || "",
        followup: a.followup || "",
        claims: (a.claims && a.claims.length ? a.claims : bq.claims) || [],
        lang: lang
      };
    });
    const chars = interview.reduce((n, x) => n + (x.a || "").length, 0);
    const minutes = Math.max(4, Math.min(18, Math.round((answered * 1.5) + (chars / 1200))));
    const d = new Date();
    const stamp = `${d.getMonth() + 1}. ${d.getDate()}. ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    const name = expert.name || "자문위원";
    const base = String(s.file || "자문요청서").replace(/\.(hwp|hwpx|docx?|pdf|txt|md)$/i, "");
    const doc = s.doc || {};
    return {
      name: name,
      affil: expert.affil || "",
      done: stamp,
      minutes: minutes,
      status: "회신 완료",
      lang: lang,
      langLabel: langMeta().label,
      origLabel: LANGS.ko.label,
      form: `${base}_${name}.hwpx`,
      note: `원본 양식 ${(s.questions || []).length + 3}칸 기입 · 서명 포함`,
      paper: {
        no: doc.no || s.docNo || "자문 회신",
        date: doc.date || stamp,
        title: doc.title || s.title || "서면자문 회신서",
        sections: (doc.sections || []).map(sec => ({
          h: sec.h,
          text: sec.official || sec[S.tone] || convert(sec.official || "", "official")
        }))
      },
      interview: interview
    };
  }

  function inboxResponses() {
    const base = (DATA.inbox && DATA.inbox.responses) || [];
    const local = S.localResponse;
    if (!local) return base.slice();
    const rest = base.filter(r => r.name !== local.name);
    return [Object.assign({}, local, { fresh: true })].concat(rest);
  }

  function daysToDeadline(text) {
    const m = /(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})/.exec(String(text || ""));
    if (!m) return null;
    const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59);
    const diff = Math.ceil((target.getTime() - Date.now()) / 86400000);
    return diff;
  }

  function renderInbox() {
    const meta = DATA.inbox || {};
    const responses = inboxResponses();
    const invited = meta.invited || 5;
    const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };
    const title = meta.title || "";
    set("#inbox-title", title ? `${title} · 회신 결과` : "수신 결과");
    set("#inbox-org", `${meta.org || ""}${meta.docNo ? " · " + meta.docNo : ""} · 초대 ${invited}명 · 응답 ${responses.length}명`);
    set("#inbox-response", `${responses.length} / ${invited}`);
    set("#inbox-forms", `${responses.length}부`);
    const avg = responses.length
      ? Math.round(responses.reduce((n, r) => n + (Number(r.minutes) || 10), 0) / responses.length)
      : 0;
    set("#inbox-minutes", avg ? `${avg}분` : "—");
    set("#inbox-deadline", meta.deadline || "—");
    const left = daysToDeadline(meta.deadline);
    set("#inbox-deadline-sub", left == null ? "회신기한" : (left > 0 ? `${left}일 남음` : (left === 0 ? "오늘 마감" : `${Math.abs(left)}일 지남`)));

    const box = $("#inbox-list");
    if (!box) return;
    box.innerHTML = responses.map((r, i) => inboxCard(r, i)).join("") +
      (meta.pending || []).map(p => `
        <article class="rcard rcard--pending">
          <header class="rcard-head">
            <span class="avatar">${esc(String(p.name || "?").slice(0, 1))}</span>
            <div class="rcard-id">
              <p class="rcard-name">${esc(p.name)}<span>${esc(p.affil || "")}</span></p>
              <p class="rcard-meta">초대 ${esc(p.invitedAt || "")} · 아직 회신 없음</p>
            </div>
            <span class="badge badge-wait">미응답</span>
          </header>
          <p class="rcard-pending-note">재촉 메일을 보내거나, 회신기한 뒤 미응답으로 기록합니다.</p>
        </article>`).join("");

    $$("[data-copy-form]", box).forEach(b => b.addEventListener("click", () => {
      const r = responses[Number(b.dataset.copyForm)];
      if (r) copyText(inboxPlainText(r));
    }));
    $$("[data-dl-form]", box).forEach(b => b.addEventListener("click", () => {
      const r = responses[Number(b.dataset.dlForm)];
      if (r) downloadInboxForm(r);
    }));
    $$("[data-dl-iv]", box).forEach(b => b.addEventListener("click", () => {
      const r = responses[Number(b.dataset.dlIv)];
      if (r) downloadInboxInterview(r);
    }));
    $$("[data-copy-iv]", box).forEach(b => b.addEventListener("click", () => {
      const r = responses[Number(b.dataset.copyIv)];
      if (r) copyText(inboxInterviewText(r));
    }));
    $$(".doc-box", box).forEach(d => d.addEventListener("toggle", () => {
      const t = $(".doc-toggle", d);
      if (t) t.textContent = d.open ? "접기" : "펼치기";
    }));
  }

  function inboxCard(r, i) {
    return `
      <article class="rcard${r.fresh ? " is-fresh" : ""}">
        <header class="rcard-head">
          <span class="avatar">${esc(String(r.name || "?").slice(0, 1))}</span>
          <div class="rcard-id">
            <p class="rcard-name">${esc(r.name)}${r.fresh ? `<em class="fresh-tag">방금 도착</em>` : ""}<span>${esc(r.affil || "")}</span></p>
            <p class="rcard-meta">회신 ${esc(r.done || "")} · 인터뷰 ${(r.interview || []).length}문항 · ${esc(String(r.minutes || 10))}분 · ${esc(r.note || "원본 양식 유지")}</p>
          </div>
          ${r.lang && r.lang !== "ko" ? `<span class="lang-badge" title="${esc(tt("inbox.crossNote", { lang: r.langLabel || r.lang, lang2: r.origLabel || "한국어" }))}">${esc(String(r.langLabel || r.lang).slice(0, 3).toUpperCase())}</span>` : ""}
          <span class="badge badge-agree">${esc(r.status || "회신 완료")}</span>
        </header>
        ${r.lang && r.lang !== "ko" ? `<p class="rcard-cross">${esc(tt("inbox.crossNote", { lang: r.langLabel || r.lang, lang2: r.origLabel || "한국어" }))}</p>` : ""}
        <div class="rcard-docs">
          <details class="doc-box">
            <summary>
              <span class="doc-mark">회</span>
              <span class="doc-title"><b>회신서</b><i>${esc(r.form)}</i></span>
              <span class="doc-toggle">펼치기</span>
            </summary>
            <div class="doc-body">
              ${inboxPaperHTML(r)}
              <div class="doc-actions">
                <button class="btn btn-ghost btn-sm" type="button" data-copy-form="${i}">본문 복사</button>
                <button class="btn btn-primary btn-sm" type="button" data-dl-form="${i}"><svg><use href="#i-download"/></svg>회신서 내려받기</button>
              </div>
              <p class="doc-note">데모는 HTML로 내려받습니다. 스킬은 요청서의 .hwpx/.docx 양식에 직접 기입합니다.</p>
            </div>
          </details>
          <details class="doc-box">
            <summary>
              <span class="doc-mark doc-mark--alt">정</span>
              <span class="doc-title"><b>인터뷰 정리본</b><i>${(r.interview || []).length}문항 · 보완 ${(r.interview || []).filter(x => x.followup).length} · ${esc(String(r.minutes || 10))}분</i></span>
              <span class="doc-toggle">펼치기</span>
            </summary>
            <div class="doc-body">
              ${inboxInterviewHTML(r)}
              <div class="doc-actions">
                <button class="btn btn-ghost btn-sm" type="button" data-copy-iv="${i}">정리본 복사</button>
                <button class="btn btn-ghost btn-sm" type="button" data-dl-iv="${i}"><svg><use href="#i-download"/></svg>정리본 내려받기</button>
              </div>
              <p class="doc-note">회신서 문장의 근거가 된 발언과 보완 답변입니다. 출처 표시는 회신서에 유지됩니다.</p>
            </div>
          </details>
        </div>
      </article>`;
  }

  function inboxPaperHTML(r) {
    const p = r.paper || {};
    const secs = (p.sections || []).map(sec => `
      <section class="mp-sec"><h5>${esc(sec.h)}</h5><p>${esc(sec.text)}</p></section>`).join("")
      || `<p class="mp-empty">본문은 회신서 원본 양식에 기입되어 있습니다.</p>`;
    return `
      <div class="mini-paper">
        <div class="mp-head"><span>${esc(p.no || "")}</span><span>${esc(p.date || "")}</span></div>
        <h4 class="mp-title">${esc(p.title || "서면자문 회신서")}</h4>
        <div class="mp-meta"><span>수신 · ${esc((DATA.inbox && DATA.inbox.org) || "의뢰기관")}</span><span>발신 · ${esc(r.name)}</span><span>원본 양식 유지</span></div>
        ${secs}
        <div class="mp-sign"><span>${esc(r.name)} (서명)</span><b>${esc(r.form || "")}</b></div>
      </div>`;
  }

  function inboxInterviewHTML(r) {
    const list = r.interview || [];
    if (!list.length) return `<p class="iv-empty">정리된 답변이 없습니다.</p>`;
    return `<ol class="iv-list">${list.map((it, i) => `
      <li>
        <p class="iv-q"><span>Q.${String(i + 1).padStart(2, "0")}</span>${esc(it.q)}</p>
        ${it.qLocal ? `<p class="iv-orig"><b>${esc(String(it.lang || "").toUpperCase())}</b>${esc(it.qLocal)}</p>` : ""}
        <p class="iv-a">${it.lang && it.lang !== "ko" ? `<b class="iv-lang">${esc(String(it.lang).toUpperCase())}</b>` : ""}${esc(it.a || "미응답")}</p>
        ${it.followup ? `<p class="iv-follow"><b>보완</b> ${esc(it.followup)}</p>` : ""}
        ${(it.claims || []).length ? `<p class="iv-claims">${(it.claims || []).map(c => `<span>${esc(c)}</span>`).join("")}</p>` : ""}
      </li>`).join("")}</ol>`;
  }

  function inboxPlainText(r) {
    const p = r.paper || {};
    const lines = [`${p.title || "서면자문 회신서"}`, `${p.no || ""} · ${p.date || ""}`, "", `수신 · 의뢰기관`, `발신 · ${r.name}`, ""];
    (p.sections || []).forEach(sec => { lines.push(`[${sec.h}]`, sec.text, ""); });
    lines.push(`${r.name} (서명)`);
    return lines.join("\n");
  }

  function inboxInterviewText(r) {
    const lines = [`인터뷰 정리본 · ${r.name}`, `${r.done || ""} · ${(r.interview || []).length}문항 · ${r.minutes || 10}분`, ""];
    (r.interview || []).forEach((it, i) => {
      lines.push(`Q.${String(i + 1).padStart(2, "0")} ${it.q}`, `A. ${it.a || "미응답"}`);
      if (it.followup) lines.push(`보완. ${it.followup}`);
      lines.push("");
    });
    return lines.join("\n");
  }

  function saveFile(name, mime, text) {
    const blob = new Blob([text], { type: mime });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  function downloadInboxForm(r) {
    const css = `
      body{font-family:"Noto Serif KR",serif;background:#FAF9F6;margin:0;padding:40px;color:#141824}
      .mp{max-width:760px;margin:0 auto;background:#fff;padding:56px 64px;border:1px solid #E4DFD3}
      .mp-head{display:flex;justify-content:space-between;font-family:sans-serif;font-size:11px;color:#6F7482}
      .mp-title{text-align:center;font-size:24px;margin:26px 0}
      .mp-meta{display:flex;gap:18px;font-family:sans-serif;font-size:11px;color:#6F7482;border-top:1px solid #E9E5DA;border-bottom:1px solid #E9E5DA;padding:10px 0}
      .mp-sec h5{font-size:14px;margin:22px 0 8px}.mp-sec p{font-size:14px;line-height:2;white-space:pre-line;text-align:justify}
      .mp-sign{display:flex;justify-content:space-between;margin-top:34px;border-top:1px solid #E9E5DA;padding-top:12px;font-family:sans-serif;font-size:11px;color:#6F7482}
      .mp-empty{font-size:14px;color:#6F7482}
    `;
    const p = r.paper || {};
    const secs = (p.sections || []).map(sec => `<section class="mp-sec"><h5>${esc(sec.h)}</h5><p>${esc(sec.text)}</p></section>`).join("");
    const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>${esc(p.title || "회신서")}</title><style>${css}</style></head><body><div class="mp"><div class="mp-head"><span>${esc(p.no || "")}</span><span>${esc(p.date || "")}</span></div><h1 class="mp-title">${esc(p.title || "서면자문 회신서")}</h1><div class="mp-meta"><span>수신 · 의뢰기관</span><span>발신 · ${esc(r.name)}</span><span>원본 양식 유지</span></div>${secs}<div class="mp-sign"><span>${esc(r.name)} (서명)</span><span>${esc(r.form || "")}</span></div></div></body></html>`;
    const base = String(r.form || "회신서").replace(/\.hwpx?$/i, "");
    saveFile(`voxconsult_${base}.html`, "text/html;charset=utf-8", html);
    toast("회신서를 내려받았습니다. 데모는 HTML, 스킬은 원본 .hwpx/.docx에 기입합니다.");
  }

  function downloadInboxInterview(r) {
    saveFile(`voxconsult_인터뷰정리본_${r.name}.txt`, "text/plain;charset=utf-8", inboxInterviewText(r));
    toast("인터뷰 정리본을 내려받았습니다.");
  }

  function panelText() {
    const p = DATA.panel;
    if (!p) return "";
    const lines = [`패널 취합 · ${p.title}`, `${p.org} · ${p.responded}/${p.invited} 응답`, ""];
    p.issues.forEach(i => {
      lines.push(`[${i.h}] ${i.consensus ? "합의" : "이견"} ${i.agree}/${i.total}`);
      i.rows.forEach(r => lines.push(`- ${r.who} (${r.stance}): ${r.text}`));
      lines.push("");
    });
    lines.push("취합 의견", p.opinion);
    return lines.join("\n");
  }

  /* ── reference drawer ────────────────────────────────────────── */
  function openDrawer() {
    if (!S.session) return;
    const s = viewS();
    const refs = S.stage === "opening"
      ? Object.keys(s.refs || {}).map(id => s.refs[id]).filter(Boolean)
      : ((current() || {}).refs || []).map(id => s.refs && s.refs[id]).filter(Boolean);
    if (!refs.length) { toast(tt("studio.noRefsForQ")); return; }
    S.refList = refs;
    S.refTab = 0;
    renderDrawerTabs();
    renderDrawerBody();
    const drawer = $("#drawer");
    drawer.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }
  function closeDrawer() {
    const drawer = $("#drawer");
    if (drawer) drawer.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }
  function renderDrawerTabs() {
    const tabs = $("#drawer-tabs");
    if (!tabs) return;
    tabs.innerHTML = S.refList.map((r, i) => `
      <button type="button" data-tab="${i}" class="${i === S.refTab ? "is-active" : ""}" role="tab">${esc(r.kind)} · ${esc(r.label)}</button>`).join("");
    $$("button", tabs).forEach(b => b.addEventListener("click", () => {
      S.refTab = Number(b.dataset.tab);
      renderDrawerTabs(); renderDrawerBody();
    }));
  }
  function renderDrawerBody() {
    const body = $("#drawer-body");
    const r = S.refList && S.refList[S.refTab];
    if (!body || !r) return;
    let text = esc(r.body || "");
    if (r.highlight) {
      text = text.replace(esc(r.highlight), `<mark>${esc(r.highlight)}</mark>`);
    }
    body.innerHTML = `
      <p class="ref-kind">${esc(r.kind)}</p>
      <p class="ref-cite">${esc(r.label)}</p>
      <p class="ref-head">${esc(r.head || "")}</p>
      <div class="ref-body">${text}</div>
      <p class="ref-note">${esc(r.note || "")}</p>
      <p class="ref-demo">${esc(tt("studio.refDemo"))}</p>`;
  }

  /* ── 인터뷰어 캐릭터 · 말풍선 · 목소리 ──────────────────────── */
  const HOST_KEY = "voxconsult.host.v1";
  const HOST_ORDER = ["seojin", "haeun", "doyun"];
  const HOST_STATE_KEYS = { idle: "studio.stateIdle", speaking: "studio.stateSpeaking", listening: "studio.stateListening", thinking: "studio.stateThinking" };
  const HOST_RATES = [
    { v: 0.85, key: "studio.rate085" },
    { v: 0.95, key: "studio.rate095" },
    { v: 1, key: "studio.rate100" },
    { v: 1.05, key: "studio.rate105" },
    { v: 1.15, key: "studio.rate115" }
  ];
  function hostStateLabel(state) { return tt(HOST_STATE_KEYS[state] || "studio.stateIdle"); }

  function hostSVG(o) {
    return `<svg viewBox="0 0 120 120" role="img" aria-label="${esc(o.name)} 인터뷰어 캐릭터">
  <ellipse class="hc-halo" cx="60" cy="58" rx="35" ry="37"/>
  <g class="hc-body">
    <path class="hc-neck" d="M53.6 64h12.8v26H53.6z"/>
    <path class="hc-cloth" style="fill:${o.cloth}" d="M11 120c2-17 14-27 31-31l7-2.5 11 9 11-9 7 2.5c17 4 29 14 31 31z"/>
    ${o.clothDetail || ""}
  </g>
  <g class="hc-head">
    <ellipse class="hc-ear" cx="36.9" cy="56.4" rx="3.9" ry="5.6"/>
    <ellipse class="hc-ear" cx="83.1" cy="56.4" rx="3.9" ry="5.6"/>
    ${o.hairBack || ""}
    <ellipse class="hc-skin" cx="60" cy="52.5" rx="22.6" ry="26"/>
    ${o.hairFront || ""}
    ${o.beard || ""}
    <g class="hc-brows">
      <path class="hc-brow" style="stroke-width:${o.browW || 1.6}" d="${o.browL}"/>
      <path class="hc-brow" style="stroke-width:${o.browW || 1.6}" d="${o.browR}"/>
    </g>
    <g class="hc-eyes">
      <ellipse class="hc-eye" cx="50.5" cy="56.2" rx="2.25" ry="2.9"/>
      <ellipse class="hc-eye" cx="69.5" cy="56.2" rx="2.25" ry="2.9"/>
    </g>
    ${o.glasses || ""}
    <path class="hc-nose" d="M60.6 59.2v5.4c0 1.4.9 2.2 2.3 2.5"/>
    <path class="hc-mouth-line" d="M55.2 69.6c3.1 2.3 6.5 2.3 9.6 0"/>
    <path class="hc-mouth-listen" d="M55.6 69.3c2.8 2.7 6 2.7 8.8 0"/>
    <ellipse class="hc-mouth-open" cx="60" cy="69.9" rx="4.2" ry="2.2"/>
    <g class="hc-wave">
      <path d="M86 64c2.4 3.4 2.4 7.2 0 10.6"/>
      <path d="M90.6 60.4c4 5.4 4 11.2 0 16.6"/>
      <path d="M95.2 56.8c5.8 7.4 5.8 15 0 22.4"/>
    </g>
    ${o.extra || ""}
  </g>
  <g class="hc-think-dots">
    <circle cx="46" cy="18.5" r="1.5"/><circle cx="52.4" cy="14" r="1.9"/><circle cx="59.6" cy="9.6" r="2.3"/>
  </g>
</svg>`;
  }

  const HOSTS = {
    seojin: {
      id: "seojin",
      name: "서진",
      role: "차분한 진행자",
      desc: "차분하게 짚고, 답을 재촉하지 않습니다.",
      accent: "#2B4C7E",
      cloth: "#E9EEF6",
      pitch: 0.95,
      rate: 0.95,
      prefer: ["yuna", "유나", "sunhi", "선희", "heami", "혜미", "google 한국의"],
      sample: "안녕하십니까, 서진입니다. 오늘은 제가 질문을 하나씩 여쭐 테니 편하게 말씀해 주세요.",
      browL: "M46.4 48.6c2.7-2 5.7-1.9 8 .4",
      browR: "M65.6 49c2.3-2.3 5.3-2.4 8-.4",
      hairBack: `<path class="hc-hair" d="M34.8 54c0-16 11.4-26.8 25.2-26.8S85.2 38 85.2 54v13c0 3.6-2.8 6.2-6.2 6.2h-3.4c1.6-3 2.4-6.6 2.4-10.6V52H42v10.6c0 4 .8 7.6 2.4 10.6h-3.4c-3.4 0-6.2-2.6-6.2-6.2z"/>`,
      hairFront: `<path class="hc-hair" d="M35.8 52.6C35.8 36.4 46.2 25.4 60 25.4s24.2 11 24.2 27.2C79.4 46 71.6 43 60 43S40.6 46 35.8 52.6z"/><path d="M58.2 28.6c-.6 4.6-.4 8.6.6 12" stroke="rgba(255,255,255,.2)" stroke-width="1.2" fill="none" stroke-linecap="round"/>`,
      clothDetail: `<path class="hc-cloth-line" d="M46.6 94.5 60 106l13.4-11.5"/><path class="hc-cloth-line" d="M60 106v14"/><circle class="hc-pin" cx="46.8" cy="104.4" r="2"/>`
    },
    haeun: {
      id: "haeun",
      name: "하은",
      role: "명쾌한 분석가",
      desc: "쟁점을 짧게 정리하고, 근거를 되묻습니다.",
      accent: "#9A6B32",
      cloth: "#F4E8D4",
      pitch: 1.12,
      rate: 1.05,
      prefer: ["seoyeon", "서연", "jimin", "지민", "gowoon", "고운", "narae", "나래"],
      sample: "반갑습니다, 하은입니다. 답변에서 쟁점을 바로 뽑아 드리고, 근거를 한 번 더 확인하겠습니다.",
      browL: "M46.2 47.9l8.4-1",
      browR: "M65.4 46.9l8.4 1",
      browW: 1.5,
      hairBack: `<circle class="hc-hair" cx="72.6" cy="24.8" r="7.4"/><path d="M67 26.6c2.4-2.4 5.2-3 7.8-1.8" stroke="rgba(255,255,255,.32)" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
      hairFront: `<path class="hc-hair" d="M35.8 52.6C35.8 36.4 46.2 25.4 60 25.4s24.2 11 24.2 27.2C79.4 46 71.6 43 60 43S40.6 46 35.8 52.6z"/><path class="hc-hair" d="M36.8 48.2c-1.2 5.2-.9 9.8.7 13.8.9-.8 1.2-1.8 1.2-3.2.1-3.8.2-7.4.3-10.6z"/><path class="hc-hair" d="M83.2 48.2c1.2 5.2.9 9.8-.7 13.8-.9-.8-1.2-1.8-1.2-3.2-.1-3.8-.2-7.4-.3-10.6z"/>`,
      glasses: `<g class="hc-glasses"><rect x="42.8" y="50.4" width="13.4" height="11.2" rx="5.2"/><rect x="63.8" y="50.4" width="13.4" height="11.2" rx="5.2"/><path d="M56.2 54.6h7.6M42.8 53.6l-4.4-1M77.2 53.6l4.4-1"/></g>`,
      clothDetail: `<path class="hc-cloth-line" d="M45.6 93.6 60 105.4l14.4-11.8"/><path class="hc-cloth-line" d="M67.6 103.8l6.2 3.2"/>`
    },
    doyun: {
      id: "doyun",
      name: "도윤",
      role: "친근한 대담자",
      desc: "편하게 받아 주고, 반대편 시선도 꺼냅니다.",
      accent: "#5F6B57",
      cloth: "#E8EAE3",
      pitch: 0.82,
      rate: 1,
      prefer: ["injoon", "인준", "minsu", "민수", "hyunsu", "현수", "male", "남성"],
      sample: "안녕하세요, 도윤입니다. 편하게 말씀해 주시면 제가 반대편 시선까지 같이 꺼내 볼게요.",
      browL: "M45.8 47.4c3-1.6 6.2-1.4 8.8.6",
      browR: "M65.4 48c2.6-2 5.8-2.2 8.8-.6",
      browW: 2,
      hairFront: `<path class="hc-hair" d="M35.8 52.6C35.8 36.4 46.2 25.4 60 25.4s24.2 11 24.2 27.2C79.4 48.4 71.6 46.2 60 46.2S40.6 48.4 35.8 52.6z"/><path class="hc-hair" d="M37.4 48.6c-.6 4.6-.4 8.8.8 12.4.9-.2 1.3-1 1.4-2.2.2-3.4.2-6.8.1-9.8z"/><path class="hc-hair" d="M82.6 48.6c.6 4.6.4 8.8-.8 12.4-.9-.2-1.3-1-1.4-2.2-.2-3.4-.2-6.8-.1-9.8z"/>`,
      clothDetail: `<path class="hc-cloth-line" d="M48.2 92.4c3 6.4 7 9.6 11.8 9.6s8.8-3.2 11.8-9.6"/><path class="hc-cloth-line" d="M60 102v18"/>`
    }
  };

  HOST_ORDER.forEach(id => { HOSTS[id].svg = hostSVG(HOSTS[id]); });

  function reducedMotion() {
    try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
  }

  function hostCharFor(id) {
    const base = HOSTS[id] || HOSTS.seojin;
    const ov = I18N.hosts && I18N.hosts[langCode()] && I18N.hosts[langCode()][base.id];
    return ov ? Object.assign({}, base, ov) : base;
  }

  function hostChar() { return hostCharFor(S.hostChar); }

  function renderHostPicker() {
    const picker = $("#host-picker");
    if (!picker) return;
    picker.innerHTML = HOST_ORDER.map(id => {
      const c = hostCharFor(id);
      return `<button class="host-pick" type="button" data-host="${c.id}" aria-pressed="${id === S.hostChar ? "true" : "false"}" title="${esc(c.name)} · ${esc(c.role)}"><b style="--mono-accent:${c.accent}">${esc(c.name.charAt(0))}</b><span>${esc(c.name)}</span></button>`;
    }).join("");
  }

  function loadHostPrefs() {
    try {
      const raw = window.localStorage.getItem(HOST_KEY);
      if (!raw) return;
      const prefs = JSON.parse(raw) || {};
      if (HOSTS[prefs.id]) S.hostChar = prefs.id;
      if (typeof prefs.voiceURI === "string") S.hostVoice = prefs.voiceURI;
      if (typeof prefs.voiceLang === "string" && (LANGS[prefs.voiceLang] || MAJOR_BY[prefs.voiceLang])) S.hostVoiceLang = prefs.voiceLang;
      if (typeof prefs.rate === "number") S.hostRate = prefs.rate;
    } catch (e) { /* storage is optional */ }
  }

  function saveHostPrefs() {
    try {
      window.localStorage.setItem(HOST_KEY, JSON.stringify({ id: S.hostChar, voiceURI: S.hostVoice, voiceLang: S.hostVoiceLang, rate: S.hostRate }));
    } catch (e) { /* storage is optional */ }
  }

  function hostVoiceList() {
    try { return ("speechSynthesis" in window) ? (window.speechSynthesis.getVoices() || []) : []; } catch (e) { return []; }
  }

  function langPrefix(tag) { return String(tag || "").toLowerCase().slice(0, 2); }
  /* the language subtag of a BCP-47 tag. Full subtag, not two letters: "kok-IN"
     (Konkani) must never count as "ko" (Korean). */
  function langTag(tag) { return String(tag || "").toLowerCase().split("-")[0]; }

  /* The voice actually used by speechSynthesis.
     - a voice the responder picked in the dropdown always wins, as long as it
       belongs to the language being spoken;
     - otherwise only a voice of that language is accepted. Falling back to the
       Korean system voice is what used to read English and Japanese text with
       Korean pronunciation. */
  function resolveHostVoice(speechTag) {
    const vs = hostVoiceList();
    if (!vs.length) return null;
    const prefix = langTag(speechTag || voiceLangMeta().speech);
    if (S.hostVoice) {
      const saved = vs.find(v => v.voiceURI === S.hostVoice);
      if (saved && langTag(saved.lang) === prefix) return saved;
    }
    const same = vs.filter(v => langTag(v.lang) === prefix);
    if (!same.length) return null;
    const pref = hostChar().prefer || [];
    for (let i = 0; i < pref.length; i += 1) {
      const hit = same.find(v => String(v.name || "").toLowerCase().indexOf(pref[i]) >= 0);
      if (hit) return hit;
    }
    return same[Math.max(0, HOST_ORDER.indexOf(S.hostChar)) % same.length];
  }

  function voiceCounts() {
    const counts = { ko: 0, en: 0, ja: 0, zh: 0 };
    hostVoiceList().forEach(v => {
      const p = langPrefix(v.lang);
      if (counts[p] != null) counts[p] += 1;
    });
    return counts;
  }

  /* speech recognition follows the language being spoken (and the chosen
     voice's tag when it belongs to that language), so an expert can also answer
     in Bahasa Indonesia after choosing it, not only listen in it */
  function recLang() {
    const tag = voiceLangMeta().speech;
    const v = S.hostVoice ? hostVoiceList().find(x => x.voiceURI === S.hostVoice) : null;
    if (v && langTag(v.lang) === langTag(tag)) return v.lang;
    return tag;
  }

  /* ── pre-rendered audio lookup ──────────────────────────────── */
  function hash32(text) {
    let h = 0x811C9DC5;
    for (let i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ("0000000" + h.toString(16)).slice(-8);
  }
  function normSpeech(text) { return String(text == null ? "" : text).replace(/\s+/g, " ").trim(); }
  function audioEntry(text) {
    const entries = VOICE && VOICE.entries;
    if (!entries) return null;
    const e = entries[langCode() + "|" + hash32(normSpeech(text))];
    return e && e.f ? e : null;
  }
  function hostAudioEl() {
    if (!S.audioEl) {
      const el = new window.Audio();
      el.preload = "auto";
      S.audioEl = el;
    }
    return S.audioEl;
  }
  function stopAudio() {
    if (!S.audioEl) return;
    try {
      S.audioEl.pause();
      S.audioEl.onended = null;
      S.audioEl.onerror = null;
      S.audioEl.removeAttribute("src");
    } catch (e) { /* noop */ }
  }

  function hostRate() {
    const r = Number(S.hostRate);
    if (isFinite(r) && r >= 0.5 && r <= 1.6) return r;
    return hostChar().rate;
  }

  /* ── free, key-less translation ─────────────────────────────────
     Used only when the responder picks a language other than the page language.
     Three endpoints are tried in order and the first non-empty answer wins:
       1. translate.googleapis.com/translate_a/single (gtx) — the one asked for;
       2. clients5.google.com/translate_a/t (Chrome's dict client) — the same
          machine often answers this one when gtx replies 429;
       3. api.mymemory.translated.net — an independent fallback.
     Results are cached per (source, target, sentence) so reading the same
     briefing twice moves no bytes. Nothing but the sentence on screen is sent:
     no answers, no name, no PIN. If every endpoint fails, the caller keeps the
     original text and tells the responder. */
  const TR_CACHE = new Map();
  const TR_INFLIGHT = new Map();
  const TR_LIMIT = 600;

  function fetchJSON(url, ms) {
    return new Promise((resolve, reject) => {
      let ctrl = null;
      let timer = 0;
      try { ctrl = typeof AbortController !== "undefined" ? new AbortController() : null; } catch (e) { ctrl = null; }
      if (ctrl) timer = window.setTimeout(() => { try { ctrl.abort(); } catch (e) { /* noop */ } }, ms);
      const done = () => { if (timer) clearTimeout(timer); };
      fetch(url, ctrl ? { signal: ctrl.signal, credentials: "omit" } : { credentials: "omit" })
        .then(r => { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
        .then(v => { done(); resolve(v); })
        .catch(e => { done(); reject(e); });
    });
  }

  function trGoogle(text, sl, tl) {
    const url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=" + encodeURIComponent(sl) +
      "&tl=" + encodeURIComponent(tl) + "&dt=t&q=" + encodeURIComponent(text);
    return fetchJSON(url, 3600).then(data => {
      if (!Array.isArray(data) || !Array.isArray(data[0])) return "";
      return data[0].map(seg => (seg && seg[0]) || "").join("").trim();
    });
  }
  trGoogle.engine = "google";

  function trChromeClient(text, sl, tl) {
    const url = "https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=" + encodeURIComponent(sl) +
      "&tl=" + encodeURIComponent(tl) + "&q=" + encodeURIComponent(text);
    return fetchJSON(url, 4800).then(data => {
      const flat = [];
      const walk = v => {
        if (typeof v === "string") { if (v.trim()) flat.push(v.trim()); return; }
        if (Array.isArray(v)) v.forEach(walk);
      };
      walk(data);
      return flat.join(" ").trim();
    });
  }
  trChromeClient.engine = "google-clients";

  function trMyMemory(text, sl, tl) {
    const pair = langPrefix(sl) + "|" + langPrefix(tl);
    const url = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(text) +
      "&langpair=" + encodeURIComponent(pair);
    return fetchJSON(url, 5200).then(data => {
      const d = data && data.responseData;
      const out = d && d.translatedText ? String(d.translatedText).trim() : "";
      if (!out || /MYMEMORY WARNING/i.test(out)) return "";
      if (data && data.responseStatus != null && String(data.responseStatus) !== "200") return "";
      return out;
    });
  }
  trMyMemory.engine = "mymemory";

  function translateText(text, code) {
    const src = normSpeech(text);
    const sl = translateSource();
    const tl = translateTarget(code || voiceLangCode());
    if (!src || !tl || langPrefix(tl) === langPrefix(sl)) return Promise.resolve({ text: src, engine: "none", tl });
    const key = sl + ">" + tl + "|" + src;
    if (TR_CACHE.has(key)) {
      S.lastTranslate = { sl, tl, engine: "cache", ok: true };
      return Promise.resolve({ text: TR_CACHE.get(key), engine: "cache", tl });
    }
    // the same sentence may be asked for twice at once (the preview line and the
    // preparation batch): one request serves both
    if (TR_INFLIGHT.has(key)) return TR_INFLIGHT.get(key);
    const tries = [trGoogle, trChromeClient, trMyMemory];
    let chain = Promise.resolve(null);
    tries.forEach(fn => {
      chain = chain.then(hit => {
        if (hit) return hit;
        return fn(src, sl, tl).then(out => (out ? { text: out, engine: fn.engine } : null)).catch(() => null);
      });
    });
    const job = chain.then(hit => {
      if (!hit) {
        S.lastTranslate = { sl, tl, engine: "none", ok: false };
        return { text: "", engine: "none", tl };
      }
      TR_CACHE.set(key, hit.text);
      if (TR_CACHE.size > TR_LIMIT) TR_CACHE.delete(TR_CACHE.keys().next().value);
      S.lastTranslate = { sl, tl, engine: hit.engine, ok: true };
      return { text: hit.text, engine: hit.engine, tl };
    });
    TR_INFLIGHT.set(key, job);
    const clear = () => { TR_INFLIGHT.delete(key); };
    job.then(clear, clear);
    return job;
  }

  /* ── translation progress ─────────────────────────────────────────
     Picking another language used to leave the bubble quiet while the first
     sentence travelled to the translation endpoint, so a slow network looked
     like a frozen screen. Now the switch paints a spinner, a counted line
     ("인도네시아어 번역 준비 중… (2/7)") and a thin bar before a single byte is
     sent; the count is real work finished, not a timer. The batch holds the
     interviewer's sample and every question, so walking through the interview
     afterwards needs no wait. A line translated later (the briefing parts read
     one at a time) shows the same strip while its own request is open. */
  const TR = {
    seq: 0, code: "", state: "idle", total: 0, done: 0,
    ready: "", lines: 0, sample: false, endTimer: 0,
    lineTimer: 0, lineHide: 0, lineShown: false
  };

  function trTl(code) { return translateTarget(code || voiceLangCode()); }
  function trKey(text, code) {
    return translateSource() + ">" + trTl(code) + "|" + normSpeech(text);
  }
  function trCached(text, code) {
    const s = normSpeech(text);
    if (!s) return true;
    const key = trKey(text, code);
    return TR_CACHE.has(key) || TR_INFLIGHT.has(key);
  }
  /* cached only: used to say "준비 중" on the preview button until the line the
     button would speak actually exists in the chosen language */
  function trReady(text, code) {
    const s = normSpeech(text);
    if (!s) return true;
    return TR_CACHE.has(trKey(text, code));
  }
  function trPrepTexts() {
    const out = [];
    const seen = Object.create(null);
    const push = v => {
      const s = normSpeech(v);
      if (!s || seen[s]) return;
      seen[s] = 1;
      out.push(String(v));
    };
    push(hostChar().sample);
    const s = viewS();
    ((s && s.questions) || []).forEach(q => { if (q && q.q) push(q.q); });
    return out;
  }
  function trPrepStart(code) {
    const lang = (LANGS[code] || MAJOR_BY[code]) ? code : voiceLangCode();
    if (!lang || lang === langCode()) { trPrepReset(); return; }
    const key = lang + "<" + langCode();
    if (TR.state === "loading" && TR.code === lang) return;
    if (TR.ready === key) return;
    const texts = trPrepTexts();
    if (!texts.length) { renderTrPrep(); return; }
    TR.seq += 1;
    const seq = TR.seq;
    const budget = Date.now() + 15000;
    TR.code = lang;
    TR.state = "loading";
    TR.total = texts.length;
    TR.done = 0;
    TR.ready = "";
    clearTimeout(TR.endTimer);
    TR.endTimer = 0;
    renderTrPrep();
    // three requests in flight at most: quick enough that the strip clears in a
    // couple of seconds, gentle enough for the free endpoints
    let cursor = 0;
    const step = () => {
      if (seq !== TR.seq) return;
      if (cursor >= texts.length) return;
      const i = cursor;
      cursor += 1;
      // past the budget an item counts as finished, so a dead endpoint can
      // never pin the strip to the screen
      const wait = Date.now() > budget
        ? Promise.resolve(null)
        : Promise.race([
          translateText(texts[i], lang).catch(() => null),
          new Promise(res => window.setTimeout(() => res(null), 7000))
        ]);
      wait.then(() => {
        if (seq !== TR.seq) return;
        TR.done += 1;
        renderTrPrep();
        if (TR.done >= texts.length) { trPrepFinish(seq, key); return; }
        step();
      });
    };
    for (let k = 0; k < Math.min(3, texts.length); k += 1) step();
  }
  function trPrepFinish(seq, key) {
    if (seq !== TR.seq) return;
    TR.state = "done";
    TR.ready = key;
    renderTrPrep();
    clearTimeout(TR.endTimer);
    TR.endTimer = window.setTimeout(() => {
      if (seq !== TR.seq) return;
      TR.state = "idle";
      TR.total = 0;
      TR.done = 0;
      renderTrPrep();
    }, 760);
  }
  function trPrepReset() {
    TR.seq += 1;
    TR.state = "idle";
    TR.code = "";
    TR.total = 0;
    TR.done = 0;
    TR.ready = "";
    TR.sample = false;
    TR.lines = 0;
    TR.lineShown = false;
    clearTimeout(TR.endTimer);
    clearTimeout(TR.lineTimer);
    clearTimeout(TR.lineHide);
    TR.endTimer = 0;
    TR.lineTimer = 0;
    TR.lineHide = 0;
    renderTrPrep();
  }
  function trPrepBusy() { return TR.state === "loading"; }
  function trStatusText() {
    const lang = spokenLangName(TR.code || voiceLangCode());
    if (TR.state === "done") return tt("studio.trReady");
    if (TR.state === "loading" && TR.total > 1) {
      return tt("studio.trPrep", { lang: lang, done: TR.done, total: TR.total });
    }
    return tt("studio.trLoading", { lang: lang });
  }
  function listenLabelText() {
    if (S.briefSpeaking) return tt("studio.listenStop");
    if (trPrepBusy()) return tt("studio.trPreparing");
    return tt("studio.listen");
  }
  function syncTrChip() {
    const chip = $("#host-engine");
    if (!chip) return;
    const want = TR.state === "loading" ? "loading" : "normal";
    if (chip.dataset.prep === want) return;
    chip.dataset.prep = want;
    if (want === "loading") {
      chip.textContent = tt("studio.trPreparing");
      chip.dataset.engine = "loading";
      chip.classList.add("is-loading");
    } else {
      chip.classList.remove("is-loading");
      renderHostVoiceNote();
    }
  }
  function renderTrPrep() {
    const shown = TR.state === "loading" || TR.state === "done" || TR.lineShown;
    const done = TR.state === "done";
    const pct = done ? 100 : (TR.total ? Math.round((TR.done / TR.total) * 100) : 0);
    const text = trStatusText();
    [["#host-tr", "#host-tr-text", "#host-tr-bar"],
     ["#host-tr-badge", "#host-tr-badge-text", "#host-tr-badge-bar"]].forEach(sel => {
      const box = $(sel[0]);
      if (!box) return;
      box.hidden = !shown;
      box.classList.toggle("is-done", done);
      box.classList.toggle("is-indeterminate", shown && !done && TR.done === 0);
      const label = $(sel[1]);
      if (label) label.textContent = text;
      const bar = $(sel[2]);
      if (bar) bar.style.width = pct + "%";
    });
    const preview = $("#btn-host-preview");
    if (preview) {
      const sampleBusy = isVoiceTranslated() && (!trReady(hostChar().sample, voiceLangCode()) || !!TR.sample);
      preview.classList.toggle("is-loading", sampleBusy);
      const sp = preview.querySelector("span");
      if (sp) {
        // the Korean dictionary carries only the strings JS writes; the label
        // the HTML authors (미리듣기) is the fallback there
        const v = t(sampleBusy ? "studio.trPreparing" : "studio.preview");
        sp.textContent = v != null ? v : (sampleBusy ? tt("studio.trPreparing") : origOf(sp).text);
      }
    }
    const busy = trPrepBusy();
    [["#btn-listen", "#listen-label"], ["#dock-listen", "#dock-listen-label"]].forEach(sel => {
      const btn = $(sel[0]);
      if (btn) btn.classList.toggle("is-loading", busy);
      const label = $(sel[1]);
      if (label) label.textContent = listenLabelText();
    });
    syncTrChip();
  }
  /* a line translated on demand (the briefing parts, read one at a time) shows
     the same strip, but only once the request has taken more than a blink, and
     it lingers a moment so consecutive parts do not make it blink */
  function trLineBegin() {
    TR.lines += 1;
    clearTimeout(TR.lineHide);
    TR.lineHide = 0;
    if (TR.lineShown || TR.lineTimer) return;
    TR.lineTimer = window.setTimeout(() => {
      TR.lineTimer = 0;
      if (TR.lines <= 0) return;
      TR.lineShown = true;
      renderTrPrep();
    }, 220);
  }
  function trLineEnd() {
    TR.lines = Math.max(0, TR.lines - 1);
    if (TR.lines > 0) return;
    clearTimeout(TR.lineTimer);
    TR.lineTimer = 0;
    if (!TR.lineShown) return;
    clearTimeout(TR.lineHide);
    TR.lineHide = window.setTimeout(() => {
      TR.lineHide = 0;
      if (TR.lines > 0) return;
      TR.lineShown = false;
      renderTrPrep();
    }, 420);
  }

  function setHostText(sel, text) { const el = $(sel); if (el) el.textContent = text; }

  function setHostState(state) {
    S.hostState = state;
    const host = $("#host");
    if (!host) return;
    host.dataset.state = state;
    setHostText("#host-state-label", hostStateLabel(state));
    const bubble = $("#host-bubble");
    if (bubble) bubble.classList.toggle("is-speaking", state === "speaking");
  }

  function setHostFlow(ratio) {
    const bar = $("#host-flow-bar");
    if (bar) bar.style.width = `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%`;
  }

  function setHostOrig(text) {
    const el = $("#host-orig");
    if (!el) return;
    const t = String(text == null ? "" : text).replace(/\s+/g, " ").trim();
    el.hidden = !t;
    el.textContent = t ? tt("studio.origLine", { text: t }) : "";
    setContentLang(el, t);
  }

  function setHostLine(text, opts = {}) {
    const line = $("#host-line");
    const live = $("#host-live");
    const full = String(text == null ? "" : text).replace(/\s+/g, " ").trim();
    S.bubbleText = full;
    S.bubbleSeq = (S.bubbleSeq || 0) + 1;
    if (live) live.textContent = full;
    setHostOrig(opts.orig || "");
    if (!line) return;
    setContentLang(line, full);
    clearInterval(S.hostTyping);
    S.hostTyping = null;
    if (!full) {
      line.textContent = "";
      line.classList.add("is-empty");
      setHostFlow(0);
      return;
    }
    line.classList.remove("is-empty");
    if (opts.typing === false || reducedMotion()) {
      line.textContent = full;
      setHostFlow(1);
      return;
    }
    const total = full.length;
    const step = Math.max(1, Math.ceil(total / 80));
    let i = 0;
    line.textContent = "";
    setHostFlow(0);
    S.hostTyping = window.setInterval(() => {
      i = Math.min(total, i + step);
      line.textContent = full.slice(0, i);
      setHostFlow(i / total);
      if (i >= total) {
        clearInterval(S.hostTyping);
        S.hostTyping = null;
      }
    }, 24);
  }

  function finishHostLine() {
    const line = $("#host-line");
    if (!line || !S.bubbleText) return;
    clearInterval(S.hostTyping);
    S.hostTyping = null;
    if (line.textContent !== S.bubbleText) line.textContent = S.bubbleText;
    setHostFlow(1);
  }

  /* A page-language line shown in the bubble without being spoken (the
     greeting, a status line). When the responder hears another language the
     translation takes its place and the original stays underneath; the page
     language line only appears if the translation is slow or unavailable, so
     the bubble does not flip from Korean to Indonesian in front of them. */
  function showBubble(pageText, opts = {}) {
    const text = String(pageText == null ? "" : pageText);
    const tl = voiceLangCode();
    if (tl === langCode()) { setHostLine(text, opts); return; }
    const want = normSpeech(text);
    const seq = S.bubbleSeq || 0;
    let mine = -1;
    const slow = window.setTimeout(() => {
      if (S.bubbleSeq !== seq) return;
      mine = (S.bubbleSeq || 0) + 1;
      setHostLine(text, opts);
    }, 800);
    const pending = !trCached(text, tl);
    if (pending) trLineBegin();
    translateText(text, tl).then(res => {
      window.clearTimeout(slow);
      if (pending) trLineEnd();
      if (S.bubbleSeq !== seq && S.bubbleSeq !== mine) return;
      if (!res || !res.text) { setHostLine(text, opts); return; }
      setHostLine(res.text, Object.assign({}, opts, { orig: want }));
    });
  }

  function estimateSpeech(text) {
    const len = String(text || "").length;
    return Math.max(1600, Math.min(9000, Math.round((len * 110) / Math.max(0.85, hostRate()))));
  }

  function speechWatchdog(text) {
    const len = String(text || "").length;
    return Math.round((len * 260) / Math.max(0.85, hostRate())) + 3000;
  }

  function hostStop() {
    S.hostToken += 1;
    clearInterval(S.hostTyping);
    S.hostTyping = null;
    clearTimeout(S.hostTimer);
    S.hostTimer = null;
    clearTimeout(S.hostWatchdog);
    S.hostWatchdog = null;
    S.hostSpeaking = false;
    stopAudio();
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (e) { /* noop */ }
    }
  }

  function hostSay(partsIn, opts = {}) {
    const parts = (Array.isArray(partsIn) ? partsIn : [partsIn])
      .map(t => String(t == null ? "" : t).trim()).filter(Boolean);
    if (!parts.length) return;
    hostStop();
    const token = S.hostToken;
    const canSynth = opts.tts !== false && ("speechSynthesis" in window) && typeof SpeechSynthesisUtterance !== "undefined";
    const quiet = opts.bubble === false;
    const typing = opts.typing !== false;
    setHostState(opts.state || "speaking");
    let idx = 0;

    const done = () => {
      if (token !== S.hostToken) return;
      finishHostLine();
      S.hostSpeaking = false;
      if (typeof opts.onDone === "function") { opts.onDone(); return; }
      window.setTimeout(() => {
        if (token === S.hostToken && S.hostState === "speaking") setHostState("idle");
      }, 380);
    };

    /* one page-language part → whatever runs now (audio, browser voice)
       speakOut receives the text actually read (translated, when it is) and the
       BCP-47 tag to read it with. */
    const speakOut = (pageText, outText, speechTag) => {
      if (token !== S.hostToken) return;
      const spoken = String(outText == null ? pageText : outText);
      const translated = langTag(speechTag) !== langTag(langMeta().speech) || spoken !== pageText;
      if (!quiet) setHostLine(spoken, { typing, orig: translated && spoken !== pageText ? pageText : "" });
      const est = estimateSpeech(spoken);
      let settled = false;
      const advance = (keepPace) => {
        if (settled) return;
        settled = true;
        clearTimeout(S.hostWatchdog);
        S.hostWatchdog = null;
        if (token !== S.hostToken) return;
        // 음성이 아예 나오지 않는 환경(voice 없음·합성 실패)에서는 말풍선 흐름 속도로 이어 간다
        if (keepPace) { S.hostTimer = window.setTimeout(next, est); return; }
        next();
      };

      const synth = () => {
        if (!canSynth) { S.hostTimer = window.setTimeout(next, est); return; }
        try {
          const u = new SpeechSynthesisUtterance(spoken);
          const v = resolveHostVoice(speechTag);
          // the engine reads a voice with the voice's own tag; setting u.lang to
          // the page language instead is what made a picked voice do nothing
          u.lang = (v && v.lang) || speechTag;
          if (v) u.voice = v;
          S.lastSpoken = spoken;
          S.lastSpeech = u.lang;
          S.lastVoiceURI = v ? v.voiceURI : "";
          S.lastEngine = "browser";
          u.pitch = hostChar().pitch;
          u.rate = hostRate();
          let started = false;
          u.onstart = () => { started = true; };
          u.onend = () => advance(false);
          u.onerror = e => {
            const err = e && e.error ? String(e.error) : "";
            advance(err !== "interrupted" && err !== "canceled");
          };
          S.hostSpeaking = true;
          S.hostWatchdog = window.setTimeout(() => advance(true), speechWatchdog(spoken));
          // 음성 엔진이 시작 신호조차 주지 않는 환경(보이스 없음)이면 말풍선 속도로 넘어간다
          window.setTimeout(() => {
            if (started || settled) return;
            try { window.speechSynthesis.cancel(); } catch (e) { /* noop */ }
            advance(true);
          }, 900);
          window.speechSynthesis.speak(u);
        } catch (e) {
          advance(true);
        }
      };

      // 1) an authored line, read by the native voice baked into the app — used
      //    only while the interview language is the page language, unless the
      //    responder deliberately picked a system voice. A translated reading
      //    never plays an MP3: the file holds the page-language sentence.
      const entry = (opts.tts === false || S.hostVoice || spoken !== pageText) ? null : audioEntry(pageText);
      if (entry) {
        const el = hostAudioEl();
        S.lastSpoken = pageText;
        S.lastSpeech = "audio:" + entry.f;
        S.lastEngine = "native";
        S.hostSpeaking = true;
        el.onended = () => advance(false);
        el.onerror = () => synth();
        el.src = entry.f;
        const tone = 1 + (Number(hostChar().pitch) - 1) * 0.4;
        try {
          el.playbackRate = Math.max(0.6, Math.min(1.5, hostRate() * tone));
          el.preservesPitch = false;
        } catch (e) { /* older engines ignore it */ }
        S.hostWatchdog = window.setTimeout(() => advance(false), (entry.d || est) + 2600);
        const p = el.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => { clearTimeout(S.hostWatchdog); S.hostWatchdog = null; synth(); });
        }
        return;
      }
      synth();
    };

    const next = () => {
      if (token !== S.hostToken) return;
      if (idx >= parts.length) { done(); return; }
      const text = parts[idx];
      idx += 1;
      const tl = voiceLangCode();
      const tag = voiceLangMeta().speech;
      if (tl === langCode() || opts.tts === false) { speakOut(text, text, langMeta().speech); return; }
      // a translated reading: the page-language line appears only if the
      // translation is slow, so a fast answer goes straight to the other language
      const slow = window.setTimeout(() => {
        if (token === S.hostToken && !quiet) setHostLine(text, { typing });
      }, 800);
      const pending = !trCached(text, tl);
      if (pending) trLineBegin();
      translateText(text, tl).then(res => {
        window.clearTimeout(slow);
        if (pending) trLineEnd();
        if (token !== S.hostToken) return;
        if (!res || !res.text) {
          toast(tt("studio.translateFailed", { lang: spokenLangName(tl) }));
          speakOut(text, text, langMeta().speech);
          return;
        }
        speakOut(text, res.text, tag);
      });
    };
    next();
  }

  function renderHostVoiceNote() {
    const note = $("#host-voice-note");
    const hasSynth = ("speechSynthesis" in window) && typeof SpeechSynthesisUtterance !== "undefined";
    const vs = hostVoiceList();
    const tl = voiceLangCode();
    const langPlain = spokenLangName(tl);
    const prefix = langTag(voiceLangMeta().speech);
    const same = vs.filter(v => langTag(v.lang) === prefix);
    const picked = S.hostVoice ? vs.find(v => v.voiceURI === S.hostVoice) : null;
    const translated = tl !== langCode();
    // engine chip next to the character: which voice the responder is hearing
    // (while a translation batch runs, syncTrChip keeps the chip in its
    // loading state, so this leaves it alone)
    const chip = $("#host-engine");
    if (chip && TR.state !== "loading") {
      if (translated) {
        chip.textContent = tt("studio.engineTranslated", { lang: langPlain });
        chip.dataset.engine = "translated";
      } else if (picked) {
        chip.textContent = tt("studio.enginePicked", { name: picked.name });
        chip.dataset.engine = "picked";
      } else {
        chip.textContent = tt("studio.engineNative", { lang: langMeta().label });
        chip.dataset.engine = "native";
      }
    }
    if (!note) return;
    if (!hasSynth) {
      note.textContent = tt("studio.voiceNone");
      return;
    }
    if (translated) {
      note.textContent = same.length
        ? tt("studio.voiceTrans", { lang: langPlain, n: same.length })
        : tt("studio.voiceTransNoVoice", { lang: langPlain });
      return;
    }
    const countsLine = tt("studio.voiceCountFor", { lang: langPlain, n: same.length });
    if (picked) {
      note.textContent = tt("studio.voicePicked", { name: picked.name, lang: picked.lang }) + " · " + countsLine;
      return;
    }
    if (!vs.length) {
      note.textContent = tt("studio.voiceZero");
      return;
    }
    if (!same.length) {
      note.textContent = tt("studio.voiceMissing", { lang: langMeta().label }) + " · " + countsLine;
      return;
    }
    note.textContent = tt("studio.voiceNative", { lang: langMeta().label, n: same.length }) + " · " + countsLine;
  }

  function fillHostRateSelect() {
    const rate = $("#host-rate-select");
    if (!rate) return;
    rate.innerHTML = HOST_RATES.map(r => `<option value="${r.v}">${esc(tt(r.key))}</option>`).join("");
    rate.value = String(hostRate());
  }

  /* The language the interviewer speaks. Only the four interview languages and
     the major international ones are offered, so a device's full voice list
     (Konkani, Welsh, …) never floods the picker. The page language leads the
     recommended group; the rest follow. */
  function fillHostLangSelect() {
    const sel = $("#host-lang-select");
    if (!sel) return;
    const cur = voiceLangCode();
    const rec = Object.keys(LANGS).filter(code => LANGS[code]);
    rec.sort((a, b) => (a === langCode() ? -1 : b === langCode() ? 1 : 0));
    const opt = code => {
      const label = pickLabel(code) + (code === langCode() ? " · " + tt("studio.voiceLangPage") : "");
      return `<option value="${esc(code)}">${esc(label)}</option>`;
    };
    sel.innerHTML =
      `<optgroup label="${esc(tt("studio.voiceLangRec"))}">` + rec.map(opt).join("") + "</optgroup>" +
      `<optgroup label="${esc(tt("studio.voiceLangMajor"))}">` + MAJOR.map(m => opt(m.code)).join("") + "</optgroup>";
    sel.value = cur;
  }

  /* The voices of the chosen language only. A language with no installed voice
     stays selectable: the translation is still shown and read with the device's
     default voice (see hostSay / resolveHostVoice). */
  function fillHostVoiceSelect() {
    const sel = $("#host-voice-select");
    if (!sel) return;
    const vs = hostVoiceList();
    const tl = voiceLangCode();
    const prefix = langTag(voiceLangMeta().speech);
    const byName = (a, b) => String(a.name || "").localeCompare(String(b.name || ""));
    const same = vs.filter(v => langTag(v.lang) === prefix).sort(byName);
    const opt = v => `<option value="${esc(v.voiceURI)}">${esc(v.name)} · ${esc(v.lang)}</option>`;
    const autoKey = tl !== langCode() ? "studio.voiceAutoDevice" : "studio.voiceAuto";
    const opts = [`<option value="">${esc(tt(autoKey, { lang: spokenLangName(tl) }))}</option>`];
    if (same.length) {
      opts.push(`<optgroup label="${esc(tt("studio.voiceThisLang", { lang: pickLabel(tl), n: same.length }))}">` + same.map(opt).join("") + "</optgroup>");
    } else {
      opts.push(`<option value="" disabled>${esc(tt("studio.voiceNoVoiceShort", { lang: pickLabel(tl) }))}</option>`);
    }
    sel.innerHTML = opts.join("");
    sel.value = (S.hostVoice && same.some(v => v.voiceURI === S.hostVoice)) ? S.hostVoice : "";
    sel.disabled = vs.length === 0;
    const rate = $("#host-rate-select");
    if (rate) rate.value = String(hostRate());
    fillHostLangSelect();
    renderHostVoiceNote();
  }

  function renderHost() {
    const host = $("#host");
    if (!host) return;
    const c = hostChar();
    host.dataset.char = c.id;
    host.style.setProperty("--host-accent", c.accent);
    const fig = $("#host-figure");
    if (fig && fig.dataset.char !== c.id) {
      fig.innerHTML = c.svg;
      fig.dataset.char = c.id;
    }
    setHostText("#host-name", c.name);
    setHostText("#host-role", c.role);
    setHostText("#host-desc", c.desc);
    renderHostPicker();
    $$(".host-pick").forEach(b => b.setAttribute("aria-pressed", b.dataset.host === c.id ? "true" : "false"));
    fillHostRateSelect();
    fillHostVoiceSelect();
    setHostState(S.hostState);
    // a persisted "listen in Indonesian" preference should prepare on arrival
    if (S.session && isVoiceTranslated()) trPrepStart(voiceLangCode());
  }

  function selectHost(id) {
    if (!HOSTS[id]) return;
    const same = id === S.hostChar;
    S.hostChar = id;
    S.hostVoice = "";
    S.hostRate = null;
    saveHostPrefs();
    renderHost();
    const c = hostChar();
    if (!same) toast(tt("host.sampleChanged", { name: c.name, role: c.role }));
    hostSay(c.sample);
  }

  function previewHostVoice() {
    const c = hostChar();
    const code = voiceLangCode();
    if (code === langCode()) {
      TR.sample = false;
      renderTrPrep();
      hostSay(c.sample);
      return;
    }
    if (!trReady(c.sample, code)) {
      TR.sample = true;
      renderTrPrep();
      translateText(c.sample, code).then(() => {
        TR.sample = false;
        renderTrPrep();
      });
    }
    hostSay(c.sample);
  }

  /* Pick the language the interviewer speaks. A language other than the page
     language turns on live translation of every line and reads it with that
     language's system voice; the page language turns back to authored text and
     the pre-rendered native audio. */
  function setHostVoiceLang(code) {
    const next = (LANGS[code] || MAJOR_BY[code]) ? code : langCode();
    if (S.briefSpeaking) stopBriefing();
    S.hostVoiceLang = next;
    S.hostVoice = "";
    saveHostPrefs();
    // 0 ms feedback: the strip and the badges go up before the first request
    if (next === langCode()) trPrepReset();
    else trPrepStart(next);
    fillHostVoiceSelect();
    renderHostVoiceNote();
    renderTrPrep();
    if (next === langCode()) toast(`${langMeta().label} · ${langMeta().speech}`);
    else toast(tt("studio.voiceLangToast", { lang: spokenLangName(next) }));
    previewHostVoice();
  }

  function initHost() {
    loadHostPrefs();
    const picker = $("#host-picker");
    if (picker) {
      picker.addEventListener("click", e => {
        const btn = e.target.closest(".host-pick");
        if (btn) selectHost(btn.dataset.host);
      });
    }

    const rate = $("#host-rate-select");
    if (rate) {
      rate.addEventListener("change", () => {
        S.hostRate = Number(rate.value);
        saveHostPrefs();
        renderHostVoiceNote();
      });
    }
    const voice = $("#host-voice-select");
    if (voice) {
      voice.addEventListener("change", () => {
        S.hostVoice = voice.value;
        saveHostPrefs();
        renderHostVoiceNote();
        previewHostVoice();
      });
    }
    const langSel = $("#host-lang-select");
    if (langSel) {
      langSel.addEventListener("change", () => {
        if (langSel.value === voiceLangCode()) { renderHostVoiceNote(); return; }
        setHostVoiceLang(langSel.value);
      });
    }
    const toggle = $("#btn-voice");
    if (toggle) {
      toggle.addEventListener("click", () => {
        const panel = $("#host-voice");
        if (!panel) return;
        panel.hidden = !panel.hidden;
        toggle.classList.toggle("is-on", !panel.hidden);
        toggle.setAttribute("aria-expanded", panel.hidden ? "false" : "true");
        if (!panel.hidden) fillHostVoiceSelect();
      });
    }
    const preview = $("#btn-host-preview");
    if (preview) preview.addEventListener("click", previewHostVoice);

    if ("speechSynthesis" in window) {
      const refresh = () => fillHostVoiceSelect();
      try { window.speechSynthesis.addEventListener("voiceschanged", refresh); } catch (e) {
        window.speechSynthesis.onvoiceschanged = refresh;
      }
      window.setTimeout(refresh, 300);
      window.setTimeout(refresh, 1200);
    }
    renderHost();
  }

  /* ── speech & mic ────────────────────────────────────────────── */
  function speak(text) {
    if (!text) return;
    hostSay(text);
  }

  function toggleAskMic() {
    const btn = $("#btn-ask-mic");
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      toast(tt("studio.micUnsupported"));
      return;
    }
    if (S.askRec) {
      try { S.askRec.stop(); } catch (e) { /* noop */ }
      S.askRec = null;
      if (btn) btn.classList.remove("is-recording");
      setHostState("idle");
      return;
    }
    hostStop();
    setHostState("listening");
    showBubble(tt("studio.askListeningLine"), { typing: true });
    const rec = new SR();
    rec.lang = recLang();
    S.lastRecLang = rec.lang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    S.askRec = rec;
    if (btn) btn.classList.add("is-recording");
    rec.onresult = e => {
      const t = e.results && e.results[0] && e.results[0][0] ? e.results[0][0].transcript : "";
      if (t) askMore(t, true);
    };
    rec.onerror = () => toast(tt("studio.micFailed"));
    rec.onend = () => {
      S.askRec = null;
      if (btn) btn.classList.remove("is-recording");
      if (S.hostState === "listening") setHostState("idle");
    };
    try { rec.start(); } catch (e) {
      S.askRec = null;
      if (btn) btn.classList.remove("is-recording");
    }
  }

  function toggleMic() {
    const btn = $("#btn-mic");
    const label = $("#mic-label");
    if (!btn || !label) return;
    if (S.recording) { stopMic(); return; }
    if (S.typeTimer) return;

    hostStop();
    setHostState("listening");
    showBubble(tt("studio.listeningLine"), { typing: true });
    S.recording = true;
    btn.classList.add("is-recording");
    btn.setAttribute("aria-pressed", "true");
    const input = $("#answer-input");
    if (input) input.value = "";
    let secs = 0;
    S.recSecs = 0;
    label.textContent = tt("studio.micListening", { s: "00" });
    syncDock();
    S.recClock = window.setInterval(() => {
      secs += 1;
      S.recSecs = secs;
      label.textContent = tt("studio.micListening", { s: String(secs).padStart(2, "0") });
      syncDock();
    }, 1000);
    S.recTimer = window.setTimeout(stopMic, 3600);
  }

  function stopMic() {
    if (!S.recording) return;
    S.recording = false;
    clearTimeout(S.recTimer);
    clearInterval(S.recClock);
    const btn = $("#btn-mic");
    const label = $("#mic-label");
    if (btn) { btn.classList.remove("is-recording"); btn.setAttribute("aria-pressed", "false"); }
    if (label) label.textContent = tt("studio.mic");
    S.recSecs = 0;
    syncDock();
    typeTranscript(current() ? current().transcript : "");
    setHostState("idle");
    showBubble(tt("studio.transcribedLine"), { typing: true });
  }

  function typeTranscript(text) {
    const input = $("#answer-input");
    if (!input || !text) return;
    input.value = "";
    let i = 0;
    clearInterval(S.typeTimer);
    S.typeTimer = window.setInterval(() => {
      i += 2;
      input.value = text.slice(0, i);
      updateCharCount();
      if (i >= text.length) {
        clearInterval(S.typeTimer);
        S.typeTimer = null;
        input.focus();
      }
    }, 18);
  }

  /* ── upload & pin ────────────────────────────────────────────── */
  function handleFile(file) {
    if (!file) return;
    const ext = (file.name.split(".").pop() || "").toUpperCase();
    S.uploaded = file;
    const box = $("#parse-result");
    if (!box) return;
    box.hidden = false;
    const kind = $("#file-kind");
    const name = $("#file-name");
    const meta = $("#file-meta");
    if (kind) kind.textContent = ext;
    if (name) name.textContent = file.name;
    const preset = DATA.presets && DATA.presets.policy;
    if (meta) meta.textContent = preset ? `${(preset.parse || []).map(p => p.detail).slice(0, 1).join("")}` : "요청서를 읽었습니다";
    const steps = $("#parse-steps");
    const rows = (preset && preset.parse) || [
      { label: "문서 구조 해석", detail: "" },
      { label: "문항·기입 항목 정규화", detail: "" },
      { label: "배경 자료 연결", detail: "" }
    ];
    if (steps) {
      steps.innerHTML = rows.map(r => `
        <li><span class="tick"><svg viewBox="0 0 24 24"><use href="#i-check"/></svg></span>
        <span><strong>${esc(r.label)}</strong> · ${esc(r.detail)}</span></li>`).join("");
      $$("li", steps).forEach((li, i) => window.setTimeout(() => li.classList.add("is-done"), 260 * (i + 1)));
    }
    const start = $("#btn-review-open");
    if (start) start.disabled = false;
    box.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function bootPresets() {
    renderPresets();
    const fileInput = $("#file-input");
    const drop = $("#dropzone");
    if (drop && fileInput) {
      const open = () => fileInput.click();
      drop.addEventListener("click", open);
      drop.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
      });
      ["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => {
        e.preventDefault(); drop.classList.add("is-over");
      }));
      ["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => {
        e.preventDefault(); drop.classList.remove("is-over");
      }));
      drop.addEventListener("drop", e => {
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        handleFile(f);
      });
      fileInput.addEventListener("change", () => handleFile(fileInput.files && fileInput.files[0]));
    }

    const clear = $("#btn-clear-file");
    if (clear) clear.addEventListener("click", () => {
      const box = $("#parse-result");
      if (box) box.hidden = true;
      if (fileInput) fileInput.value = "";
      S.uploaded = null;
      S.pendingSession = null;
    });

    const reviewOpen = $("#btn-review-open");
    if (reviewOpen) reviewOpen.addEventListener("click", () => {
      if (S.pendingSession) { openDraft(S.pendingSession); return; }
      if (DATA.presets && DATA.presets.policy) {
        const session = clone(DATA.presets.policy);
        if (S.uploaded) session.file = S.uploaded.name;
        openDraft(session);
      }
    });

    const pasteBtn = $("#btn-paste");
    if (pasteBtn) pasteBtn.addEventListener("click", () => {
      const ta = $("#paste-input");
      const text = ta ? ta.value.trim() : "";
      if (text.length < 20) { toast("요청문을 20자 이상 붙여넣어 주세요."); return; }
      const session = clone(DATA.generic);
      session.title = text.split("\n")[0].slice(0, 60);
      const box = $("#parse-result");
      if (box) box.hidden = false;
      const kind = $("#file-kind");
      const name = $("#file-name");
      if (kind) kind.textContent = "TEXT";
      if (name) name.textContent = "붙여넣은 요청문";
      const meta = $("#file-meta");
      if (meta) meta.textContent = `문항 ${session.questions.length}개 추출`;
      const steps = $("#parse-steps");
      if (steps) {
        steps.innerHTML = session.parse.map(r => `
          <li><span class="tick"><svg viewBox="0 0 24 24"><use href="#i-check"/></svg></span>
          <span><strong>${esc(r.label)}</strong> · ${esc(r.detail)}</span></li>`).join("");
        $$("li", steps).forEach((li, i) => window.setTimeout(() => li.classList.add("is-done"), 220 * (i + 1)));
      }
      S.pendingSession = session;
      const startBtn = $("#btn-review-open");
      if (startBtn) startBtn.disabled = false;
      box.scrollIntoView({ behavior: "smooth", block: "center" });
    });

    /* responder · direct request intake */
    const rInput = $("#r-file-input");
    const rDrop = $("#r-dropzone");
    const rStart = $("#r-btn-start");
    const rName = $("#r-file-name");
    const acceptFile = (file) => {
      if (!file) return;
      S.uploaded = file;
      if (rName) rName.textContent = `${file.name} · 읽을 준비됨`;
      if (rStart) rStart.disabled = false;
      if (rDrop) rDrop.classList.add("is-over");
      toast("요청서를 받았습니다. 인터뷰 준비를 누르면 배경 브리핑이 시작됩니다.");
    };
    if (rDrop && rInput) {
      const open = () => rInput.click();
      rDrop.addEventListener("click", open);
      rDrop.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
      });
      ["dragenter", "dragover"].forEach(ev => rDrop.addEventListener(ev, e => {
        e.preventDefault(); rDrop.classList.add("is-over");
      }));
      ["dragleave", "drop"].forEach(ev => rDrop.addEventListener(ev, e => {
        e.preventDefault(); rDrop.classList.remove("is-over");
      }));
      rDrop.addEventListener("drop", e => acceptFile(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]));
      rInput.addEventListener("change", () => acceptFile(rInput.files && rInput.files[0]));
    }
    if (rStart) rStart.addEventListener("click", () => {
      if (!S.uploaded) { toast("먼저 자문요청 파일을 선택해 주세요. 붙여넣기로도 시작할 수 있습니다."); return; }
      const session = clone(DATA.presets.policy);
      session.file = S.uploaded.name;
      S.origin = "reply";
      startSession(session);
    });
    const rPaste = $("#r-btn-paste");
    if (rPaste) rPaste.addEventListener("click", () => {
      const ta = $("#r-paste");
      const text = ta ? ta.value.trim() : "";
      if (text.length < 20) { toast("요청문을 20자 이상 붙여넣어 주세요."); return; }
      const session = clone(DATA.generic);
      session.title = text.split("\n")[0].slice(0, 60);
      S.origin = "reply";
      startSession(session);
    });

    const pins = $$("#pin-inputs input");
    pins.forEach((inp, i) => {
      inp.addEventListener("input", () => {
        inp.value = inp.value.replace(/\D/g, "").slice(0, 1);
        if (inp.value && pins[i + 1]) pins[i + 1].focus();
      });
      inp.addEventListener("keydown", e => {
        if (e.key === "Backspace" && !inp.value && pins[i - 1]) pins[i - 1].focus();
      });
      inp.addEventListener("paste", e => {
        const digits = (e.clipboardData ? e.clipboardData.getData("text") : "").replace(/\D/g, "").slice(0, 6);
        if (!digits) return;
        e.preventDefault();
        pins.forEach((p, j) => { if (digits[j]) p.value = digits[j]; });
        pins[Math.min(digits.length, 5)].focus();
      });
    });
    const pinBtn = $("#btn-pin");
    if (pinBtn) pinBtn.addEventListener("click", () => {
      const code = pins.map(p => p.value).join("");
      if (code.length !== 6) { toast(tt("reply.pinToast6")); return; }
      S.pin = code;
      S.origin = "invite";
      const session = S.invitedSession || (DATA.presets && DATA.presets.policy);
      if (!session) { toast("열 수 있는 자문이 없습니다."); return; }
      toast(tt("reply.pinToastOk"));
      window.setTimeout(() => startSession(session), 400);
    });
  }

  /* ── wiring ──────────────────────────────────────────────────── */
  function wire() {
    $$(".mode-tabs button").forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode)));
    $$("[data-lang]").forEach(b => b.addEventListener("click", () => setLang(b.dataset.lang)));
    const xlToggle = $("#btn-xl-toggle");
    if (xlToggle) xlToggle.addEventListener("click", () => {
      const body = $("#xl-body");
      if (!body) return;
      body.hidden = !body.hidden;
      xlToggle.setAttribute("aria-expanded", body.hidden ? "false" : "true");
      xlToggle.textContent = body.hidden ? tt("xl.open") : tt("xl.close");
    });
    window.addEventListener("hashchange", viewFromHash);
    initHost();

    const input = $("#answer-input");
    if (input) {
      input.addEventListener("input", updateCharCount);
      input.addEventListener("keydown", e => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); submit(); }
      });
    }
    const submitBtn = $("#btn-submit");
    if (submitBtn) submitBtn.addEventListener("click", submit);
    const mic = $("#btn-mic");
    if (mic) mic.addEventListener("click", toggleMic);
    const speakBtn = $("#btn-speak");
    if (speakBtn) speakBtn.addEventListener("click", () => speak($("#q-text") ? $("#q-text").textContent : ""));

    ["#btn-refs", "#btn-refs-2"].forEach(sel => {
      const b = $(sel);
      if (b) b.addEventListener("click", openDrawer);
    });
    $$("[data-close]").forEach(b => b.addEventListener("click", closeDrawer));
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") closeDrawer();
    });
    const cite = $("#btn-cite");
    if (cite) cite.addEventListener("click", () => {
      const r = S.refList && S.refList[S.refTab];
      const ta = $("#answer-input");
      if (!r || !ta) return;
      const citation = ` (${r.label})`;
      const start = ta.selectionStart || ta.value.length;
      ta.value = ta.value.slice(0, start) + citation + ta.value.slice(start);
      ta.focus();
      ta.selectionStart = ta.selectionEnd = start + citation.length;
      updateCharCount();
      closeDrawer();
      toast("인용을 답변에 넣었습니다.");
    });

    const pause = $("#btn-pause");
    if (pause) pause.addEventListener("click", () => toast("세션을 저장했습니다. 같은 링크로 다시 열면 이어집니다."));
    const fin = $("#btn-finish");
    if (fin) fin.addEventListener("click", () => finish());

    /* stage 0 · opening briefing */
    const listen = $("#btn-listen");
    if (listen) listen.addEventListener("click", toggleBriefingSpeech);
    const askToggle = $("#btn-ask-toggle");
    if (askToggle) askToggle.addEventListener("click", () => toggleAskPanel());
    const begin = $("#btn-begin");
    if (begin) begin.addEventListener("click", beginInterview);
    const askForm = $("#ask-form");
    if (askForm) askForm.addEventListener("submit", e => {
      e.preventDefault();
      const input = $("#ask-input");
      askMore(input ? input.value : "");
    });
    const askMic = $("#btn-ask-mic");
    if (askMic) askMic.addEventListener("click", toggleAskMic);

    /* the thumb-zone dock just presses the card's own controls */
    const dockListen = $("#dock-listen");
    if (dockListen) dockListen.addEventListener("click", () => { const b = $("#btn-listen"); if (b) b.click(); });
    const dockBegin = $("#dock-begin");
    if (dockBegin) dockBegin.addEventListener("click", beginInterview);
    const dockMic = $("#dock-mic");
    if (dockMic) dockMic.addEventListener("click", toggleMic);
    const dockSubmit = $("#dock-submit");
    if (dockSubmit) dockSubmit.addEventListener("click", () => {
      const q = current();
      if (q && S.answers[q.id]) advance(); else submit();
    });

    $$("#tone-switch button").forEach(b => b.addEventListener("click", () => {
      S.tone = b.dataset.tone;
      renderOutput();
    }));
    const bundle = $("#bundle-toggle");
    if (bundle) bundle.addEventListener("change", () => {
      S.bundle = bundle.checked;
      renderOutput();
    });
    const copy = $("#btn-copy");
    if (copy) copy.addEventListener("click", () => copyText(paperText()));
    const dl = $("#btn-download");
    if (dl) dl.addEventListener("click", downloadPaper);
    const pr = $("#btn-print");
    if (pr) pr.addEventListener("click", () => window.print());

    const pc = $("#btn-panel-copy");
    if (pc) pc.addEventListener("click", () => copyText(panelText()));
    const pd = $("#btn-panel-download");
    if (pd) pd.addEventListener("click", () => {
      const blob = new Blob([panelText()], { type: "text/plain;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "panel_compare.txt";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      toast("취합본을 내려받았습니다.");
    });

    const invite = $("#btn-invite");
    if (invite) invite.addEventListener("click", issueInvite);

    /* requester review · invite */
    const greet = $("#review-greet");
    if (greet) greet.addEventListener("input", () => {
      if (S.draft) {
        S.draft.briefing = S.draft.briefing || {};
        S.draft.briefing.greet = greet.value;
        S.draft.briefing.greetEdited = true;
      }
    });
    const addForm = $("#add-q-form");
    if (addForm) addForm.addEventListener("submit", e => {
      e.preventDefault();
      const input = $("#add-q-input");
      const text = input ? input.value.trim() : "";
      if (!S.draft) { toast("먼저 요청서를 넣어 주세요."); return; }
      if (text.length < 6) { toast("질문을 한 문장으로 적어 주세요."); return; }
      S.draft.questions.push({
        id: "add" + (S.draft.questions.length + 1),
        field: "추가 질문",
        short: "추가 질문",
        q: text,
        brief: "의뢰자가 직접 추가한 질문입니다.",
        guess: "",
        intent: "의뢰자가 추가로 확인하려는 사항입니다.",
        refs: [],
        claims: [],
        transcript: ""
      });
      if (input) input.value = "";
      renderReviewQuestions();
      const rs = $("#review-state");
      if (rs) rs.textContent = `질문 ${S.draft.questions.length}개 · 약 ${S.draft.minutes || 10}분`;
      toast("질문을 추가했습니다. 응답자 화면과 회신서에 함께 반영됩니다.");
    });
    const issue = $("#btn-issue");
    if (issue) issue.addEventListener("click", issueInvite);
    const newPinBtn = $("#btn-new-pin");
    if (newPinBtn) newPinBtn.addEventListener("click", newPin);
    const copyInvite = $("#btn-copy-invite");
    if (copyInvite) copyInvite.addEventListener("click", () => {
      const pin = S.pin || (DATA.shared && DATA.shared.pin) || "482913";
      copyText(`voxconsult 자문 요청 · ${(S.draft && S.draft.title) || ""}\nvox.consult/i/${inviteSlug(pin)}\nPIN ${pin} (72시간)`);
    });
    ["#btn-preview-responder", "#btn-preview-responder-2"].forEach(sel => {
      const b = $(sel);
      if (b) b.addEventListener("click", startPreviewSession);
    });
    const showResults = $("#btn-show-results");
    if (showResults) showResults.addEventListener("click", () => {
      S.resultsShown = true;
      renderSend();
      toast("데모 응답 4건을 불러왔습니다. 문서를 펼쳐 회신서와 인터뷰 정리본을 볼 수 있습니다.");
    });
    const backMode = $("#btn-back-mode");
    if (backMode) backMode.addEventListener("click", () => {
      setView(S.origin === "send" ? "send" : "reply");
    });
  }

  function boot() {
    loadLang();
    applyI18n(document);
    wire();
    bootPresets();
    if (DATA.session) {
      startSession(DATA.session, { silent: true });
      setView("studio", { noScroll: true });
      return;
    }
    viewFromHash();
    if (!location.hash) setView("start", { noScroll: true });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  /* Debug/QA hook: lets a headless check read the language overlay without
     driving every screen. No user data passes through it. */
  window.__vox = {
    get lang() { return S.lang; },
    get lastSpeech() { return S.lastSpeech || null; },
    get lastEngine() { return S.lastEngine || null; },
    get lastVoice() { return S.lastVoiceURI || null; },
    get lastRecLang() { return S.lastRecLang || null; },
    get lastSpoken() { return S.lastSpoken || null; },
    get lastTranslate() { return S.lastTranslate || null; },
    get voiceLang() { return voiceLangCode(); },
    setVoiceLang: code => setHostVoiceLang(code),
    get prep() { return { code: TR.code, state: TR.state, done: TR.done, total: TR.total, lines: TR.lines, sample: !!TR.sample }; },
    listenLabel: () => listenLabelText(),
    translate: (text, code) => translateText(text, code),
    major: MAJOR.map(m => ({ code: m.code, speech: m.speech, label: m.label })),
    voiceCounts,
    voices: () => hostVoiceList().map(v => ({ name: v.name, lang: v.lang, voiceURI: v.voiceURI })),
    audioFor: text => audioEntry(text),
    languages: LANGS,
    setLang,
    localizedSession,
    view: viewS,
    t: tt,
    state: S,
    applyI18n
  };
})();
