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
  /* v0.5.1 · the two modules that make the page do real work without a server:
     the URL-fragment codec (invite + response package) and the BYOK adapter.
     Both are plain browser scripts loaded before this file. */
  const CODEC = window.VOX_CODEC || {};
  const BYOK = window.VOX_BYOK || {};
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
    /* a preset may carry its own card strings (title · org · fee) while the
       scenario translation supplies the briefing and questions — keep both */
    const ov = own ? Object.assign({}, demo || {}, own) : demo;
    if (!ov) return session;
    const out = Object.assign({}, session);
    if (ov.sector) out.sector = ov.sector;
    if (ov.title) out.title = ov.title;
    if (ov.org) out.org = ov.org;
    if (ov.fee) out.fee = ov.fee;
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
    renderFileWarn();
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
    const activeSend = $(".view.is-active");
    if (activeSend && activeSend.id === "view-send") renderSend();
    if (S.pii && S.pii.length && $("#pii-banner") && !$("#pii-banner").hidden) showPII(S.pii, { demo: S.piiDemo });
    if (S.localResponse) renderInbox();
    if (S.invite) renderGate();
    renderByok();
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
    focusStep: 1,
    pii: [],
    piiOpen: false,
    piiDemo: false,
    fileWarn: null,
    lastDoc: null,
    resultsShown: false,
    localResponse: null,
    origin: null,
    letter: null,
    pkg: null,
    imported: [],
    invite: null,
    inviteUnlocked: false,
    inviteToken: "",
    pinTries: 0,
    invitesIssued: 0,
    responder: { name: "", affil: "" },
    byok: BYOK.loadConfig ? BYOK.loadConfig() : { provider: "gemini", key: "", model: "", baseUrl: "", remember: false },
    ai: { busy: false, error: null, last: null },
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
    /* an invite link is a locked door: the responder screens only open after
       the 6-digit PIN has been checked against the hash in the link */
    if ((name === "studio" || name === "output") && S.invite && !S.inviteUnlocked) {
      name = "reply";
      toast(tt("reply.pinBtn"));
    }
    if (name === "studio" && !S.session) {
      if (!DATA.presets || !DATA.presets.policy) { toast(tt("send.needRequest")); name = "start"; }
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
    if (inviteTokenFromHash()) return;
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
      const p = localizedSession(DATA.presets[key]);
      if (!p) return "";
      return `
        <button class="preset" data-preset="${esc(key)}" type="button">
          <span class="preset-top">
            <span class="preset-sector">${esc(p.sector)}</span>
            <span class="preset-kind">${esc(String(p.kind).toUpperCase())}</span>
          </span>
          <h4>${esc(p.title)}</h4>
          <span class="preset-org">${esc(p.org)}</span>
          <span class="preset-meta">${esc(tt("send.presetMeta", { n: p.questions.length, m: p.minutes, fee: p.fee }))}</span>
          <span class="preset-go"><svg viewBox="0 0 24 24"><use href="#i-arrow"/></svg></span>
        </button>`;
    }).join("");
    $$(".preset", grid).forEach(btn => {
      btn.addEventListener("click", () => {
        const preset = DATA.presets[btn.dataset.preset];
        if (!preset) return;
        runIntake({ session: clone(preset), sample: true });
      });
    });
    // the sample titles are the request's own words: mark their language so
    // Korean ones keep keep-all even on an EN/JA/ZH screen
    $$(".preset h4", grid).forEach(h => setContentLang(h, h.textContent));
  }

  /* ── requester track ─────────────────────────────────────────── */
  function openDraft(session, opts = {}) {
    if (!session) return;
    S.draft = clone(session);
    if (opts.sample) S.draft._sample = true;
    S.invited = false;
    S.invitedSession = null;
    S.resultsShown = false;
    S.pin = null;
    renderSend();
    const grid = $("#review-grid");
    if (grid) grid.hidden = false;
    const lock = $("#step2-lock");
    if (lock) lock.hidden = true;
    const invite = $("#send-invite");
    if (invite) invite.hidden = true;
    setStepFocus(2, { scroll: !opts.silent });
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
    const lock = $("#step2-lock");
    if (lock) lock.hidden = !!S.draft;
    const reviewState = $("#review-state");
    if (reviewState) {
      reviewState.textContent = S.draft
        ? tt("send.p2stateCount", { n: S.draft.questions.length, m: S.draft.minutes || 10 })
        : tt("send.p2stateEmpty");
    }
    const step1State = $("#step1-state");
    if (step1State) {
      if (S.draft) {
        const locDraft = localizedSession(S.draft) || S.draft;
        step1State.textContent = S.draft._sample
          ? tt("send.p1stateSample", { title: locDraft.title })
          : tt("send.p1stateFile", { name: S.draft.file || locDraft.title || "" });
      } else if (S.uploaded) {
        step1State.textContent = tt("send.p1stateFile", { name: S.uploaded.name });
      } else {
        step1State.textContent = tt("send.p1state");
      }
    }
    const invite = $("#send-invite");
    if (invite) invite.hidden = !(S.draft && S.invited);
    const inviteStatus = $("#invite-status");
    if (inviteStatus && !S.invited) {
      inviteStatus.textContent = tt("send.inviteReady", { pin: S.pin || (DATA.shared && DATA.shared.pin) || "482913" });
    }
    const resultsState = $("#results-state");
    if (resultsState) {
      resultsState.textContent = S.resultsShown
        ? tt("send.p3stateDone", { n: inboxResponses().length })
        : tt("send.p3stateWait");
    }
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
    if (greet) greet.value = lb.greet || b.greet || "";
    const gPrev = $("#review-greet-preview");
    if (gPrev) { gPrev.hidden = true; gPrev.innerHTML = ""; }
    const why = $("#review-why");
    if (why) why.innerHTML = ((lb.why || b.why) || []).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join("");
    const ctx = $("#review-context");
    if (ctx) ctx.innerHTML = ((lb.context || b.context) || []).map(c => `
      <li>
        <span class="ctx-kind">${esc(c.kind)}</span>
        <div><p class="ctx-title">${esc(c.title)}</p><p class="ctx-text">${esc(c.text)}</p></div>
      </li>`).join("");
    const agenda = $("#review-agenda");
    if (agenda) agenda.innerHTML = ((lb.agenda || b.agenda) || []).map((a, i) => `
      <li>
        <span class="ag-num">${String(i + 1).padStart(2, "0")}</span>
        <div><p class="ag-field">${esc(a.field)}</p><p class="ag-hint">${esc(a.hint || "")}</p></div>
      </li>`).join("");
    const hypoBlock = $("#review-hypo-block");
    const hypoList = $("#review-hypo");
    const hypos = s.hypotheses || [];
    if (hypoBlock) hypoBlock.hidden = !hypos.length;
    if (hypoList) hypoList.innerHTML = hypos.map(h => `<li>${esc(h)}</li>`).join("");
    set("#review-count", tt("send.count", { n: s.questions.length }));
    const langNote = $("#review-lang-note");
    if (langNote) {
      langNote.textContent = langCode() === "ko"
        ? tt("send.langNoteKo")
        : tt("send.langNote", { lang: langMeta().label });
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
      list.innerHTML = `<li class="rq-empty">${esc(tt("send.rqEmpty"))}</li>`;
    } else {
      list.innerHTML = s.questions.map((q, i) => {
        const lq = locQs[i] || {};
        const shownQ = lq.q || q.q;
        const shownField = lq.field || q.field || tt("send.addedField");
        return `
        <li class="rq">
          <div class="rq-head">
            <span class="rq-num">Q.${String(i + 1).padStart(2, "0")}</span>
            <span class="rq-field">${esc(shownField)}</span>
            <button type="button" class="rq-del" data-del="${i}" aria-label="${esc(tt("send.qDel"))}">${esc(tt("send.qDel"))}</button>
          </div>
          <textarea class="rq-input" data-q="${i}" rows="2" aria-label="Q.${i + 1}">${esc(shownQ)}</textarea>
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
      if (rc) rc.textContent = tt("send.count", { n: S.draft.questions.length });
      const rs = $("#review-state");
      if (rs) rs.textContent = tt("send.p2stateCount", { n: S.draft.questions.length, m: S.draft.minutes || 10 });
      renderReviewQuestions();
    }));
    const rc = $("#review-count");
    if (rc) rc.textContent = tt("send.count", { n: s.questions.length });
  }

  /* v0.5.1: setInviteCode / issueInvite / newPin live in the invite block below,
     where the link itself is built (see #invite= codec). */

  function startPreviewSession() {
    if (!S.draft) { toast(tt("send.needRequest")); return; }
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
          <p class="result-name">${esc(r.name)} <span>${esc(r.affil || "")}</span>${r.fresh ? `<em class="fresh-tag">${esc(tt("inbox.fresh"))}</em>` : ""}</p>
          <p class="result-meta">${esc(r.done || "")} · ${esc(tt("inbox.ivMeta", { n: (r.interview || []).length, m: (r.interview || []).filter(x => x.followup).length, min: r.minutes || 10 }))}</p>
        </div>
        <div class="result-docs">
          <span class="doc-pill">${esc(tt("inbox.formDoc"))}</span>
          <span class="doc-pill doc-pill--alt">${esc(tt("inbox.ivDoc"))}</span>
        </div>
        <a class="btn btn-ghost btn-sm" href="#/inbox">${esc(tt("inbox.open"))}</a>
      </div>`).join("") + `
      <div class="result-more">
        <p>${esc(tt("send.resultsMore"))}</p>
        <a class="btn btn-primary btn-sm" href="#/inbox">${esc(tt("send.resultsAll"))} <svg><use href="#i-arrow"/></svg></a>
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

    const hypoBlock = $("#opening-hypo-block");
    const hypoList = $("#opening-hypo");
    const hypos = s.hypotheses || [];
    if (hypoBlock) hypoBlock.hidden = !hypos.length;
    if (hypoList) hypoList.innerHTML = hypos.map(h => `<li>${esc(h)}</li>`).join("");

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

  function probeHTML(q, saved, a) {
    const probe = q.pushback || (a && a.probeAI ? { text: a.probeAI } : (q.followup ? { text: q.followup } : null));
    if (!probe) return "";
    const isPush = !!q.pushback;
    return `
      <div class="probe ${isPush ? "probe--pushback" : "probe--follow"}">
        <div class="probe-head">
          ${isPush ? esc(tt("studio.pushback")) : esc(tt("studio.followup"))}
          ${q.pushback ? `<span class="persona">${esc(tt("studio.lens", { p: q.pushback.persona }))}</span>` : ""}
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
      ${probeHTML(q, a.followup, a)}`;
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
    if (aiReady()) {
      aiFollowup(q, text).then(res => {
        if (!stillHere()) return;
        const a = S.answers[qid];
        if (!a) return;
        if (res.reflect) a.reflect = res.reflect;
        if (res.followup) a.probeAI = res.followup;
        if (res.claims && res.claims.length) a.claims = res.claims;
        renderStream();
        renderQuestion();
        hostSay([a.reflect || "", a.probeAI || ""]);
      }).catch(err => {
        if (!stillHere()) return;
        hostSay([q.reflect || "", q.pushback ? q.pushback.text : (q.followup || "")]);
        toast((err && err.message) || String(err));
      });
      return;
    }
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
    /* the letter is assembled from the answers first (works offline), then the
       model is asked to rewrite it when a key is connected */
    const answered = Object.keys(S.answers || {}).length;
    S.letter = answered ? composeLetter(S.session, S.answers) : null;
    S.localResponse = buildLocalResponse();
    S.pkg = buildPackage();
    renderPkg();
    renderInbox();
    const after = () => {
      renderOutput();
      setView("output");
      if (aiReady() && answered) writeLetterAI();
    };
    const overlay = $("#assemble");
    if (!overlay || instant) {
      after();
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
      after();
    }, 380 * steps.length + 700);
  }

  /* ── output ──────────────────────────────────────────────────── */
  function renderOutput() {
    const doc = S.session && S.session.doc;
    const letter = S.letter;
    const paper = $("#paper");
    if (!paper) return;
    if (!doc && !letter) {
      paper.innerHTML = `<p class="paper-lead">${esc(tt("output.noDoc"))}</p>`;
      return;
    }
    const head = letter || doc;
    const tagHtml = (tags) => (tags || []).map(t => {
      let cls = "tag-ai";
      if (t.indexOf("발언") === 0) cls = "tag-say";
      else if (t.indexOf("문헌") === 0) cls = "tag-doc";
      else if (t.indexOf("법령") === 0) cls = "tag-law";
      return `<span class="tag ${cls}">${esc(t)}</span>`;
    }).join("");

    const sections = (letter ? (letter.sections || []) : (doc.sections || [])).map(sec => `
      <section class="paper-section">
        <h3>${esc(sec.h)}</h3>
        <p>${esc(sec[S.tone] || convert(sec.official, S.tone))}</p>
        <div class="tags">${tagHtml(sec.tags)}</div>
      </section>`).join("");

    paper.innerHTML = `
      <div class="paper-docno"><span>문서번호 ${esc(head.no)}</span><span>${esc(head.date)}</span></div>
      <div class="paper-seal" aria-hidden="true">자문</div>
      <h2 class="paper-title">${esc(head.title)}</h2>
      <dl class="paper-meta">
        <dt>수신</dt><dd>${esc(head.to)}</dd>
        <dt>발신</dt><dd>${esc(head.from)}</dd>
        <dt>일자</dt><dd>${esc(head.date)}</dd>
        <dt>비고</dt><dd>서면자문 회신</dd>
      </dl>
      <p class="paper-lead">${esc(head.lead)}</p>
      ${sections}
      <p class="paper-closing">${esc(head.closing)}</p>
      <div class="paper-sign">
        <p class="sign-date">${esc(head.date)}</p>
        <p class="sign-name"><b>${esc((S.session.expert && S.session.expert.name) || (S.responder && S.responder.name) || (DATA.expert && DATA.expert.name) || "자문위원")}</b> (서명)
          <svg class="signature" viewBox="0 0 120 40" aria-hidden="true"><path d="M4 30c9-15 17-19 23-10s1 17 9 14 13-21 21-17 4 17 12 14 15-11 23-6 11 8 20 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
        </p>
      </div>
      <div class="paper-foot"><span>${esc(S.session.org)} · ${esc(head.no)}</span><span>1 / 1</span></div>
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
        () => toast(tt("toast.copied")),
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
    try { document.execCommand("copy"); toast(tt("toast.copied")); }
    catch (e) { toast(tt("toast.copyBlocked")); }
    document.body.removeChild(ta);
  }

  function downloadPaper() {
    downloadReply("docx");
  }

  /* ── panel ───────────────────────────────────────────────────── */
  function renderPanel() {
    const p = S.imported.length ? panelFromImported() : DATA.panel;
    if (!p) return;
    const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };
    set("#panel-title", p.title);
    set("#panel-org", tt("panel.orgMeta", { org: p.org, n: p.invited, m: p.responded }));
    set("#panel-response", `${p.responded} / ${p.invited}`);
    const agree = p.issues.filter(i => i.consensus).length;
    set("#panel-agree", String(agree));
    set("#panel-disagree", String(p.issues.filter(i => !i.consensus && !i.single).length));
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
        const pct = issue.total ? Math.round((issue.agree / issue.total) * 100) : 0;
        const rows = issue.rows.map(r => `
          <tr><td>${esc(r.who)}</td><td><span class="stance-pill">${esc(r.stance)}</span></td><td>${esc(r.text)}</td></tr>`).join("");
        const badge = issue.single
          ? `<span class="badge">${esc(tt("panel.single"))}</span>`
          : `<span class="badge ${issue.consensus ? "badge-agree" : "badge-dis"}">${esc(issue.consensus ? tt("panel.agree") : tt("panel.disagree"))}</span>`;
        return `
          <article class="issue">
            <div class="issue-head">
              <h3>${esc(issue.h)}</h3>
              ${badge}
              <div class="issue-bar"><span>${issue.agree} / ${issue.total}</span><i style="--w:${pct}%"></i></div>
            </div>
            <div class="issue-table">
              <table>
                <thead><tr><th>${esc(tt("panel.tableWho"))}</th><th>${esc(tt("panel.tableStance"))}</th><th>${esc(tt("panel.tableQuote"))}</th></tr></thead>
                <tbody>${rows}</tbody>
              </table>
            </div>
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
    const expert = (s.expert || DATA.expert || {});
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
    const name = (S.responder && S.responder.name) || expert.name || tt("gate.defaultName");
    const affil = (S.responder && S.responder.affil) || expert.affil || "";
    const base = String(s.file || s.title || "자문요청서").replace(/\.(hwp|hwpx|docx?|pdf|txt|md)$/i, "");
    const doc = s.doc || {};
    const letter = S.letter;
    return {
      name: name,
      affil: affil,
      done: stamp,
      minutes: minutes,
      status: "회신 완료",
      lang: lang,
      langLabel: langMeta().label,
      origLabel: LANGS.ko.label,
      form: `${base}_${name}.hwpx`,
      note: `문항 ${(s.questions || []).length}개 기입 · 서명란 포함`,
      paper: letter ? {
        no: letter.no || s.docNo || "자문 회신",
        date: letter.date || stamp,
        title: letter.title || s.title || "서면자문 회신서",
        lead: letter.lead || "",
        closing: letter.closing || "",
        sections: (letter.sections || []).map(sec => ({ h: sec.h, text: sec.official }))
      } : {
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
    if (S.imported.length) return S.imported.map(r => Object.assign({}, r));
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
    const real = S.imported.length > 0;
    const invited = real
      ? Math.max(responses.length, S.invitesIssued || 0, 1)
      : (meta.invited || 5);
    const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };
    const title = real
      ? ((responses[0] && responses[0].org) || meta.title || "")
      : (meta.title || "");
    set("#inbox-title", title ? tt("inbox.titleHeadingWith", { title: title }) : tt("inbox.titleHeading"));
    const orgLine = real
      ? (responses[0] && responses[0].org) || ""
      : `${meta.org || ""}${meta.docNo ? " · " + meta.docNo : ""}`;
    set("#inbox-org", `${orgLine} · ${tt("inbox.responseMeta", { n: invited, m: responses.length })}`);
    set("#inbox-response", `${responses.length} / ${invited}`);
    set("#inbox-response-sub", tt("inbox.responseMeta", { n: invited, m: responses.length }));
    set("#inbox-forms", tt("inbox.formsValue", { n: responses.length }));
    set("#inbox-q-sub", tt("inbox.summaryQ", { n: (responses[0] && (responses[0].interview || []).length) || 6 }));
    const avg = responses.length
      ? Math.round(responses.reduce((n, r) => n + (Number(r.minutes) || 10), 0) / responses.length)
      : 0;
    set("#inbox-minutes", avg ? tt("inbox.minValue", { n: avg }) : "—");
    set("#inbox-deadline", real ? "—" : (meta.deadline || "—"));
    const left = real ? null : daysToDeadline(meta.deadline);
    set("#inbox-deadline-sub", real ? "" : (left == null ? tt("inbox.summaryDue") : (left > 0 ? tt("inbox.daysLeft", { n: left }) : (left === 0 ? tt("inbox.dueToday") : tt("inbox.overdue", { n: Math.abs(left) })))));

    const box = $("#inbox-list");
    if (!box) return;
    box.innerHTML = responses.map((r, i) => inboxCard(r, i)).join("") +
      (real ? "" : (meta.pending || []).map(p => `
        <article class="rcard rcard--pending">
          <header class="rcard-head">
            <span class="avatar">${esc(String(p.name || "?").slice(0, 1))}</span>
            <div class="rcard-id">
              <p class="rcard-name">${esc(p.name)}<span>${esc(p.affil || "")}</span></p>
              <p class="rcard-meta">${esc(tt("inbox.pendingAt", { at: p.invitedAt || "" }))}</p>
            </div>
            <span class="badge badge-wait">${esc(tt("inbox.pendingTag"))}</span>
          </header>
          <p class="rcard-pending-note">${esc(tt("inbox.pendingNote"))}</p>
        </article>`).join(""));

    $$("[data-copy-form]", box).forEach(b => b.addEventListener("click", () => {
      const r = responses[Number(b.dataset.copyForm)];
      if (r) copyText(inboxPlainText(r));
    }));
    $$("[data-dl-form]", box).forEach(b => b.addEventListener("click", () => {
      const r = responses[Number(b.dataset.dlForm)];
      if (r) downloadInboxForm(r, "docx");
    }));
    $$("[data-dl-form-md]", box).forEach(b => b.addEventListener("click", () => {
      const r = responses[Number(b.dataset.dlFormMd)];
      if (r) downloadInboxForm(r, "md");
    }));
    $$("[data-dl-form-txt]", box).forEach(b => b.addEventListener("click", () => {
      const r = responses[Number(b.dataset.dlFormTxt)];
      if (r) downloadInboxForm(r, "txt");
    }));
    $$("[data-dl-iv]", box).forEach(b => b.addEventListener("click", () => {
      const r = responses[Number(b.dataset.dlIv)];
      if (r) downloadInboxInterview(r, "docx");
    }));
    $$("[data-dl-iv-md]", box).forEach(b => b.addEventListener("click", () => {
      const r = responses[Number(b.dataset.dlIvMd)];
      if (r) downloadInboxInterview(r, "md");
    }));
    $$("[data-dl-iv-txt]", box).forEach(b => b.addEventListener("click", () => {
      const r = responses[Number(b.dataset.dlIvTxt)];
      if (r) downloadInboxInterview(r, "txt");
    }));
    $$("[data-copy-iv]", box).forEach(b => b.addEventListener("click", () => {
      const r = responses[Number(b.dataset.copyIv)];
      if (r) copyText(inboxInterviewText(r));
    }));
    $$(".doc-box", box).forEach(d => d.addEventListener("toggle", () => {
      const t = $(".doc-toggle", d);
      if (t) t.textContent = d.open ? tt("inbox.collapse") : tt("inbox.expand");
    }));
  }

  function inboxCard(r, i) {
    return `
      <article class="rcard${r.fresh ? " is-fresh" : ""}">
        <header class="rcard-head">
          <span class="avatar">${esc(String(r.name || "?").slice(0, 1))}</span>
          <div class="rcard-id">
            <p class="rcard-name">${esc(r.name)}${r.fresh ? `<em class="fresh-tag">${esc(tt("inbox.fresh"))}</em>` : ""}${r.imported ? `<em class="fresh-tag">${esc(tt("inbox.imported"))}</em>` : ""}<span>${esc(r.affil || "")}</span></p>
            <p class="rcard-meta">${esc(tt("inbox.ivMeta", { n: (r.interview || []).length, m: (r.interview || []).filter(x => x.followup).length, min: r.minutes || 10 }))}</p>
          </div>
          ${r.lang && r.lang !== "ko" ? `<span class="lang-badge" title="${esc(tt("inbox.crossNote", { lang: r.langLabel || r.lang, lang2: r.origLabel || "한국어" }))}">${esc(String(r.langLabel || r.lang).slice(0, 3).toUpperCase())}</span>` : ""}
          <span class="badge badge-agree">${esc(tt("inbox.statusDone"))}</span>
        </header>
        ${r.lang && r.lang !== "ko" ? `<p class="rcard-cross">${esc(tt("inbox.crossNote", { lang: r.langLabel || r.lang, lang2: r.origLabel || "한국어" }))}</p>` : ""}
        <div class="rcard-docs">
          <details class="doc-box">
            <summary>
              <span class="doc-mark">${esc(tt("inbox.markLetter"))}</span>
              <span class="doc-title"><b>${esc(tt("inbox.formDoc"))}</b><i>${esc(r.form)}</i></span>
              <span class="doc-toggle">${esc(tt("inbox.expand"))}</span>
            </summary>
            <div class="doc-body">
              ${inboxPaperHTML(r)}
              <div class="doc-actions">
                <button class="btn btn-ghost btn-sm" type="button" data-copy-form="${i}">${esc(tt("inbox.copyBody"))}</button>
                <button class="btn btn-primary btn-sm" type="button" data-dl-form="${i}"><svg><use href="#i-word"/></svg>${esc(tt("inbox.docBtnForm"))}</button>
                <button class="btn btn-ghost btn-sm" type="button" data-dl-form-md="${i}">.md</button>
                <button class="btn btn-ghost btn-sm" type="button" data-dl-form-txt="${i}">.txt</button>
              </div>
              <p class="doc-note">${esc(tt("inbox.docNote"))}</p>
            </div>
          </details>
          <details class="doc-box">
            <summary>
              <span class="doc-mark doc-mark--alt">${esc(tt("inbox.markSummary"))}</span>
              <span class="doc-title"><b>${esc(tt("inbox.ivDoc"))}</b><i>${esc(tt("inbox.ivMeta", { n: (r.interview || []).length, m: (r.interview || []).filter(x => x.followup).length, min: r.minutes || 10 }))}</i></span>
              <span class="doc-toggle">${esc(tt("inbox.expand"))}</span>
            </summary>
            <div class="doc-body">
              ${inboxInterviewHTML(r)}
              <div class="doc-actions">
                <button class="btn btn-ghost btn-sm" type="button" data-copy-iv="${i}">${esc(tt("inbox.copyIv"))}</button>
                <button class="btn btn-primary btn-sm" type="button" data-dl-iv="${i}"><svg><use href="#i-word"/></svg>${esc(tt("inbox.docBtnIv"))}</button>
                <button class="btn btn-ghost btn-sm" type="button" data-dl-iv-md="${i}">.md</button>
                <button class="btn btn-ghost btn-sm" type="button" data-dl-iv-txt="${i}">.txt</button>
              </div>
              <p class="doc-note">${esc(tt("inbox.ivNote"))}</p>
            </div>
          </details>
        </div>
      </article>`;
  }

  function inboxPaperHTML(r) {
    const p = r.paper || {};
    const secs = (p.sections || []).map(sec => `
      <section class="mp-sec"><h5>${esc(sec.h)}</h5><p>${esc(sec.text)}</p></section>`).join("")
      || `<p class="mp-empty">본문은 회신서에 정리되어 있습니다.</p>`;
    return `
      <div class="mini-paper">
        <div class="mp-head"><span>${esc(p.no || "")}</span><span>${esc(p.date || "")}</span></div>
        <h4 class="mp-title">${esc(p.title || "서면자문 회신서")}</h4>
        <div class="mp-meta"><span>수신 · ${esc((DATA.inbox && DATA.inbox.org) || "의뢰기관")}</span><span>발신 · ${esc(r.name)}</span><span>문항 순서 유지</span></div>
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

  function inboxReplyBlocks(r) {
    const p = r.paper || {};
    return {
      no: p.no,
      date: p.date,
      title: p.title || "서면자문 회신서",
      to: (DATA.inbox && DATA.inbox.org) || "의뢰기관",
      from: r.name,
      org: (DATA.inbox && DATA.inbox.org) || "",
      lead: "",
      sections: (p.sections || []).map(sec => ({ h: sec.h, text: sec.text })),
      closing: "",
      signer: r.name,
      bundle: null
    };
  }
  function interviewBlocks(r) {
    const list = r.interview || [];
    const sections = list.map((it, i) => {
      const body = [`Q. ${it.q}`, `A. ${it.a || "미응답"}`];
      if (it.qLocal) body.push(`(${String(it.lang || "").toUpperCase()}) ${it.qLocal}`);
      if (it.followup) body.push(`보완 · ${it.followup}`);
      if ((it.claims || []).length) body.push(`논지 · ${it.claims.join(" / ")}`);
      return { h: `Q.${String(i + 1).padStart(2, "0")}  ${it.q.slice(0, 60)}`, text: body.slice(1).join("\n") };
    });
    return {
      no: "",
      date: r.done || "",
      title: `인터뷰 정리본 · ${r.name}`,
      to: (DATA.inbox && DATA.inbox.org) || "",
      from: r.name,
      org: (DATA.inbox && DATA.inbox.org) || "",
      lead: `${list.length}문항 · ${r.minutes || 10}분`,
      sections,
      closing: "",
      signer: r.name,
      bundle: null
    };
  }
  function downloadInboxForm(r, fmt = "docx") {
    const blocks = inboxReplyBlocks(r);
    const base = tt("dl.replyName", { no: safeName(blocks.no || r.form || "reply") });
    try {
      if (fmt === "docx") downloadBlob(new Blob([buildDocx(blocks)], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), `${base}.docx`);
      else if (fmt === "md") downloadBlob(new Blob([replyMarkdown(blocks)], { type: "text/markdown;charset=utf-8" }), `${base}.md`);
      else downloadBlob(new Blob([replyPlain(blocks)], { type: "text/plain;charset=utf-8" }), `${base}.txt`);
      toast(tt("dl.replyDone", { fmt: fmtsLabel(fmt) }));
    } catch (e) { toast(tt("dl.fail")); }
  }

  function downloadInboxInterview(r, fmt = "docx") {
    const blocks = interviewBlocks(r);
    const base = tt("dl.summaryName", { name: safeName(r.name) });
    try {
      if (fmt === "docx") downloadBlob(new Blob([buildDocx(blocks)], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), `${base}.docx`);
      else if (fmt === "md") downloadBlob(new Blob([replyMarkdown(blocks)], { type: "text/markdown;charset=utf-8" }), `${base}.md`);
      else downloadBlob(new Blob([inboxInterviewText(r)], { type: "text/plain;charset=utf-8" }), `${base}.txt`);
      toast(tt("dl.summaryDone", { fmt: fmtsLabel(fmt) }));
    } catch (e) { toast(tt("dl.fail")); }
  }

  function panelText() {
    const p = S.imported.length ? panelFromImported() : DATA.panel;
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
    S.uploaded = file;
    const preset = clone((DATA.presets && DATA.presets.policy) || {});
    if (preset.file) preset.file = file.name;
    runIntake({ file: file, session: preset });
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
      hideFileWarn();
      const pii = $("#pii-banner");
      if (pii) pii.hidden = true;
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
      if (text.length < 20) { toast(tt("send.pasteTooShort")); return; }
      const session = clone(DATA.generic);
      session.title = text.split("\n")[0].slice(0, 60);
      S.pendingSession = session;
      runIntake({ text: text, session: session });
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
      toast(tt("reply.fileReady"));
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
      if (!S.uploaded) { toast(tt("reply.needFile")); return; }
      const session = clone(DATA.presets.policy);
      session.file = S.uploaded.name;
      S.origin = "reply";
      startSession(session);
    });
    const rPaste = $("#r-btn-paste");
    if (rPaste) rPaste.addEventListener("click", () => {
      const ta = $("#r-paste");
      const text = ta ? ta.value.trim() : "";
      if (text.length < 20) { toast(tt("send.pasteTooShort")); return; }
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
  }

  async function submitPin() {
    const pins = $$("#pin-inputs input");
    const code = pins.map(p => p.value).join("");
    if (code.length !== 6) { toast(tt("reply.pinToast6")); return; }
    if (S.invite) { await unlockInvite(code); return; }
    S.pin = code;
    S.origin = "invite";
    const session = S.invitedSession || (DATA.presets && DATA.presets.policy);
    if (!session) { toast(tt("send.noSession")); return; }
    toast(tt("reply.pinToastOk"));
    window.setTimeout(() => startSession(session), 400);
  }

  /* ══ v0.5 · security & privacy modal ═══════════════════════════ */
  let secReturnFocus = null;
  function openSecurity() {
    const modal = $("#security-modal");
    if (!modal) return;
    secReturnFocus = document.activeElement;
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    const close = $(".sec-close", modal);
    if (close) window.setTimeout(() => close.focus({ preventScroll: true }), 40);
  }
  function closeSecurity() {
    const modal = $("#security-modal");
    if (!modal || !modal.classList.contains("is-open")) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (secReturnFocus && secReturnFocus.focus) secReturnFocus.focus({ preventScroll: true });
    secReturnFocus = null;
  }

  /* ══ v0.5 · step-by-step focus ═════════════════════════════════ */
  function setStepFocus(n, opts = {}) {
    S.focusStep = n;
    $$("#view-send .work-panel[data-step]").forEach(panel => {
      const step = Number(panel.dataset.step);
      panel.classList.toggle("is-collapsed", step !== n);
      panel.classList.toggle("is-focus", step === n);
      const open = $(".step-open", panel);
      if (open) open.hidden = step === n;
    });
    $$("#send-track li").forEach(li => li.classList.toggle("is-open", Number(li.dataset.track) === n));
    if (opts.scroll) {
      const el = $("#send-step" + n);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
  function gotoStep(n) {
    const step = Number(n) || 1;
    if (step === 2 && !S.draft) { toast(tt("send.needRequest")); setStepFocus(1, { scroll: true }); return; }
    setStepFocus(step, { scroll: true });
  }

  /* ══ v0.5 · intake: read → mask → draft ════════════════════════
     One pass over the request so the waiting time shows what is actually
     happening: structure read, PII masked, questions drafted. The file read
     is real (plain text straight, docx/hwpx through their ZIP XML) and falls
     back to the demo request body when the format cannot be read in-browser. */
  const INTAKE_MS = 560;
  function wait(ms) { return new Promise(resolve => window.setTimeout(resolve, ms)); }

  const PII_RULES = [
    { kind: "rrn", re: /\b\d{6}\s?[-–]\s?[1-4]\d{6}\b/g },
    { kind: "card", re: /\b(?:\d{4}[-\s]){3}\d{4}\b/g },
    { kind: "phone", re: /(?<!\d)0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}(?!\d)/g },
    { kind: "email", re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g }
  ];
  function maskValue(kind, raw) {
    const s = String(raw || "");
    if (kind === "email") {
      const at = s.indexOf("@");
      const user = at > 0 ? s.slice(0, at) : s;
      return `${user.slice(0, 1)}***${at > 0 ? s.slice(at) : ""}`;
    }
    if (kind === "rrn") return s.replace(/(\d{6})\s?[-–]\s?([1-4])\d{6}/, "$1-$2******");
    if (kind === "card") {
      const digits = s.replace(/\D/g, "");
      return `**** **** **** ${digits.slice(-4)}`;
    }
    return s.replace(/(\d{2,3})[-.\s]?(\d{3,4})[-.\s]?(\d{4})/, (m, a, b, c) => `${a}-****-${c}`);
  }
  function piiKindLabel(kind) {
    return tt("pii.kind" + kind.charAt(0).toUpperCase() + kind.slice(1));
  }
  function detectPII(text) {
    const s = String(text || "");
    if (!s) return [];
    const spans = [];
    const hits = [];
    PII_RULES.forEach(rule => {
      rule.re.lastIndex = 0;
      let m;
      while ((m = rule.re.exec(s)) !== null) {
        const start = m.index;
        const end = start + m[0].length;
        if (spans.some(sp => !(end <= sp[0] || start >= sp[1]))) continue;
        spans.push([start, end]);
        hits.push({ kind: rule.kind, raw: m[0], masked: maskValue(rule.kind, m[0]), at: start });
        if (m[0].length === 0) rule.re.lastIndex += 1;
      }
    });
    return hits.sort((a, b) => a.at - b.at).slice(0, 8);
  }
  function demoRequestBody(session) {
    const src = session || (DATA.presets && DATA.presets.policy) || {};
    const req = src.request || {};
    return [src.title || "", req.to || ""].concat(req.lines || []).join("\n");
  }
  /* docx/hwpx are ZIP files; read the main document part without a library */
  async function readZipText(file) {
    if (typeof DecompressionStream !== "function") return null;
    const buf = new Uint8Array(await file.arrayBuffer());
    const view = new DataView(buf.buffer);
    const enc = new TextDecoder("utf-8");
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i -= 1) {
      if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) return null;
    const count = view.getUint16(eocd + 10, true);
    let p = view.getUint32(eocd + 16, true);
    let target = null;
    for (let i = 0; i < count; i += 1) {
      if (view.getUint32(p, true) !== 0x02014b50) break;
      const method = view.getUint16(p + 10, true);
      const compSize = view.getUint32(p + 20, true);
      const nameLen = view.getUint16(p + 28, true);
      const extraLen = view.getUint16(p + 30, true);
      const commentLen = view.getUint16(p + 32, true);
      const localOff = view.getUint32(p + 42, true);
      const name = enc.decode(buf.subarray(p + 46, p + 46 + nameLen)).replace(/\\/g, "/");
      if (/(^|\/)word\/document\.xml$|(^|\/)Contents\/section\d*\.xml$/i.test(name)) {
        target = { name, method, compSize, localOff };
        if (/document\.xml$/i.test(name)) break;
      }
      p += 46 + nameLen + extraLen + commentLen;
    }
    if (!target) return null;
    const lp = target.localOff;
    if (view.getUint32(lp, true) !== 0x04034b50) return null;
    const lNameLen = view.getUint16(lp + 26, true);
    const lExtraLen = view.getUint16(lp + 28, true);
    const dataStart = lp + 30 + lNameLen + lExtraLen;
    let bytes = buf.subarray(dataStart, dataStart + (target.compSize || (buf.length - dataStart)));
    if (target.method === 8) {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    } else if (target.method !== 0) {
      return null;
    }
    const xml = new TextDecoder("utf-8").decode(bytes);
    return xml
      .replace(/<w:tab[^>]*\/>/g, "\t")
      .replace(/<\/w:p>/g, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&")
      .replace(/[ \t]{2,}/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }
  /* ── PDF text layer (pdf.js, bundled under vendor/pdfjs) ──────────
     Text PDFs are opened in this browser; nothing is uploaded. A scan PDF has
     no text layer and the app runs no OCR, so the caller is told to paste.
     Items are grouped into lines by their y position and joined by the gap
     between them, which keeps Korean syllable runs together while keeping
     real word spacing. */
  const PDF_MAX_PAGES = 30;
  function pdfItemsToText(items) {
    const lines = [];
    let line = null;
    (items || []).forEach(item => {
      const raw = typeof item.str === "string" ? item.str : "";
      const tr = item.transform || null;
      if (!raw || !tr) return;
      const x = tr[4];
      const y = tr[5];
      const h = Math.abs(tr[3]) || item.height || 10;
      if (!line || Math.abs(line.y - y) > Math.max(1.6, h * 0.55)) {
        line = { y: y, h: h, parts: [] };
        lines.push(line);
      }
      line.parts.push({ x: x, w: item.width || 0, s: raw });
    });
    return lines.map(line => {
      let out = "";
      let end = null;
      line.parts.slice().sort((a, b) => a.x - b.x).forEach(p => {
        if (end !== null) {
          const gap = p.x - end;
          if (gap > Math.max(1.2, line.h * 0.14) && !/\s$/.test(out) && !/^\s/.test(p.s)) out += " ";
        }
        out += p.s;
        end = p.x + (p.w || 0);
      });
      return out.replace(/\s+$/, "");
    }).filter(l => l.trim()).join("\n");
  }
  async function readPdfText(file) {
    const lib = window.pdfjsLib;
    if (!lib) return null;
    try { lib.GlobalWorkerOptions.workerSrc = "vendor/pdfjs/pdf.worker.min.js"; } catch (e) { /* keep the default */ }
    const data = new Uint8Array(await file.arrayBuffer());
    const doc = await lib.getDocument({ data: data, isEvalSupported: false }).promise;
    try {
      const pages = [];
      const total = Math.min(doc.numPages || 1, PDF_MAX_PAGES);
      for (let i = 1; i <= total; i += 1) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        const text = pdfItemsToText(content.items);
        if (text) pages.push(text);
        page.cleanup();
      }
      const text = pages.join("\n\n").replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim();
      return { text: text.slice(0, 20000), pages: doc.numPages || total, scan: text.length < 20 };
    } finally {
      try { doc.destroy(); } catch (e) { /* already gone */ }
    }
  }
  async function readDocText(file) {
    if (!file) return null;
    const ext = (String(file.name).split(".").pop() || "").toLowerCase();
    if (ext === "pdf" || (file.type && file.type === "application/pdf")) {
      try {
        const pdf = await readPdfText(file);
        if (pdf) return pdf;
        return { text: "", failed: true };
      } catch (e) {
        return { text: "", failed: true };
      }
    }
    try {
      if (/^(txt|md|eml|csv|text)$/.test(ext) || (file.type && file.type.indexOf("text/") === 0)) {
        const text = await file.text();
        return { text: String(text || "").slice(0, 20000) };
      }
      if (/^(docx|hwpx)$/.test(ext)) {
        const text = await readZipText(file);
        if (text) return { text: text.slice(0, 20000) };
      }
    } catch (e) { /* unreadable here: fall back to the demo body */ }
    return null;
  }

  function showPII(hits, opts = {}) {
    const box = $("#pii-banner");
    if (!box) return;
    const list = Array.isArray(hits) ? hits : [];
    S.pii = list;
    box.hidden = false;
    const text = $("#pii-text");
    if (text) text.innerHTML = list.length ? tt("pii.banner", { n: list.length }) : esc(tt("pii.none"));
    const sub = $("#pii-sub");
    if (sub) {
      sub.hidden = !opts.demo;
      sub.textContent = opts.demo ? tt("pii.demoNote") : "";
    }
    const ul = $("#pii-list");
    if (ul) {
      ul.innerHTML = list.map(h => `<li><span class="pii-kind">${esc(piiKindLabel(h.kind))}</span><code>${esc(h.raw)}</code><span class="pii-arrow" aria-hidden="true">→</span><code class="pii-masked">${esc(h.masked)}</code></li>`).join("");
      ul.hidden = !(S.piiOpen && list.length);
    }
    const toggle = $("#btn-pii-toggle");
    if (toggle) {
      toggle.hidden = !list.length;
      toggle.setAttribute("aria-expanded", S.piiOpen && list.length ? "true" : "false");
      const label = toggle.querySelector("span");
      if (label) label.textContent = S.piiOpen && list.length ? tt("pii.hide") : tt("pii.show");
    }
    const note = $("#pii-note");
    if (note) note.hidden = !list.length;
  }
  function togglePII() {
    S.piiOpen = !S.piiOpen;
    showPII(S.pii || [], { demo: S.piiDemo });
  }

  /* A PDF with no text layer (a scan) or one that will not open cannot be read
     here. Say exactly that next to the drop zone and point at the paste box,
     instead of running the check on the demo request as if it were the file. */
  function showFileWarn(kind) {
    const box = $("#file-warn");
    S.fileWarn = kind === "error" ? "error" : "scan";
    if (!box) return;
    box.hidden = false;
    renderFileWarn();
  }
  function renderFileWarn() {
    if (!S.fileWarn) return;
    const pre = S.fileWarn === "error" ? "send.pdfError" : "send.scanPdf";
    const title = $("#file-warn-title");
    const body = $("#file-warn-body");
    if (title) title.textContent = tt(pre + "Title");
    if (body) body.textContent = tt(pre + "Body");
  }
  function hideFileWarn() {
    S.fileWarn = null;
    const box = $("#file-warn");
    if (box) box.hidden = true;
  }

  function fillParseResult(session, file) {
    const box = $("#parse-result");
    if (!box) return;
    box.hidden = false;
    const source = session || (DATA.presets && DATA.presets.policy) || {};
    const loc = localizedSession(source) || source;
    const rows = (loc.parse && loc.parse.length ? loc.parse : (source.parse || [])).slice(0, 3);
    const kind = $("#file-kind");
    const name = $("#file-name");
    const meta = $("#file-meta");
    const ext = file ? (String(file.name).split(".").pop() || "").toUpperCase() : "";
    if (kind) kind.textContent = ext || (source.kind ? String(source.kind).toUpperCase() : "TEXT");
    if (name) name.textContent = file ? file.name : (source.file || loc.title || "");
    if (meta) meta.textContent = rows.length ? rows.map(r => r.detail).filter(Boolean).join(" · ") : "";
    const steps = $("#parse-steps");
    if (steps) {
      steps.innerHTML = rows.map(r => `
        <li><span class="tick"><svg viewBox="0 0 24 24"><use href="#i-check"/></svg></span>
        <span><strong>${esc(r.label)}</strong> · ${esc(r.detail || "")}</span></li>`).join("");
      $$("li", steps).forEach((li, i) => window.setTimeout(() => li.classList.add("is-done"), 220 * (i + 1)));
    }
    const start = $("#btn-review-open");
    if (start) start.disabled = false;
  }

  async function runIntake(opts = {}) {
    let session = opts.session || (DATA.presets && DATA.presets.policy);
    if (!session) return;
    const box = $("#intake");
    if (!box) { openDraft(session, opts); return; }
    const parse = $("#parse-result");
    if (parse) parse.hidden = true;
    const pii = $("#pii-banner");
    if (pii) pii.hidden = true;
    hideFileWarn();
    box.hidden = false;
    box.classList.remove("is-done");
    S.piiOpen = false;
    const title = $("#intake-title");
    if (title) title.textContent = tt("intake.title");
    const fileEl = $("#intake-file");
    if (fileEl) fileEl.textContent = opts.file ? opts.file.name : (session.title || "");
    const count = $("#intake-count");
    const bar = $("#intake-bar");
    const steps = $$("#intake-steps li");
    steps.forEach(li => li.classList.remove("is-active", "is-done"));
    if (bar) bar.style.width = "0%";

    const mark = (i, state) => {
      if (!steps[i]) return;
      steps[i].classList.toggle("is-active", state === "active");
      steps[i].classList.toggle("is-done", state === "done");
      if (count) count.textContent = `${Math.min(i + (state === "done" ? 2 : 1), 3)} / 3`;
      if (bar) bar.style.width = `${Math.min(((i + (state === "done" ? 1 : 0.45)) / 3) * 100, 100)}%`;
    };

    mark(0, "active");
    const started = Date.now();
    let body = opts.text || "";
    let unreadable = false;
    let read = null;
    if (opts.file) {
      read = await readDocText(opts.file);
      if (read && (read.scan || read.failed)) {
        /* stop before the checklist finishes: no demo body, no false "read" */
        box.hidden = true;
        const input = $("#file-input");
        if (input) input.value = "";
        S.uploaded = null;
        S.pendingSession = null;
        S.lastDoc = null;
        showFileWarn(read.scan ? "scan" : "error");
        toast(tt(read.scan ? "send.scanPdfToast" : "send.pdfErrorToast"));
        return;
      }
      if (read && read.text) body = read.text;
      else unreadable = true;
    }
    if (!body) { body = demoRequestBody(session); unreadable = !!opts.file; }
    await wait(Math.max(160, INTAKE_MS - (Date.now() - started)));
    mark(0, "done");

    mark(1, "active");
    await wait(INTAKE_MS);
    const hits = detectPII(body);
    mark(1, "done");
    S.lastDoc = {
      name: opts.file ? opts.file.name : "",
      ext: opts.file ? (String(opts.file.name).split(".").pop() || "").toLowerCase() : "text",
      pages: (read && read.pages) || 0,
      chars: body.length,
      pii: hits.length,
      demo: unreadable
    };

    mark(2, "active");
    const ctx = { session, opts, body, masked: maskBody(body, hits), hits, unreadable };
    let nextSession = null;
    if (aiReady()) {
      /* the model is the slow step: keep the checklist's third row spinning
         until it answers, and let the user choose retry or demo on failure */
      for (;;) {
        nextSession = await tryPlanForIntake(ctx);
        if (nextSession) break;
        const choice = await new Promise(resolve => { intakeWaiter = resolve; });
        intakeWaiter = null;
        if (choice !== "retry") break;
      }
    } else {
      await wait(INTAKE_MS);
    }
    if (nextSession) {
      ctx.session = nextSession;
      session = nextSession;
      hideAiError();
    } else {
      hideAiError();
    }
    mark(2, "done");
    box.classList.add("is-done");
    if (count) count.textContent = "3 / 3";
    if (bar) bar.style.width = "100%";
    if (title) title.textContent = tt("intake.done");

    S.piiDemo = unreadable;
    showPII(hits, { demo: unreadable });
    fillParseResult(session, opts.file);
    await wait(420);
    box.hidden = true;
    openDraft(session, { silent: true, sample: !!opts.sample });
    /* the masked list is the proof that the check ran: keep it on screen with
       the review that just opened below it */
    const banner = $("#pii-banner");
    if (banner) banner.scrollIntoView({ behavior: "smooth", block: "start" });
    if (opts.sample) toast(tt("send.presetOpened"));
  }

  /* AI plan, with a paused state: the error card keeps the choice in place
     instead of silently falling back to the demo questions. */
  let intakeWaiter = null;
  async function tryPlanForIntake(ctx) {
    const title = $("#intake-title");
    if (title) title.textContent = tt("ai.busy");
    hideAiError();
    try {
      const plan = await requestPlan(ctx.session, ctx.masked);
      const merged = applyPlan(ctx.session, plan);
      merged._masked = ctx.masked;
      S.ai.error = null;
      return merged;
    } catch (e) {
      S.ai.error = { message: (e && e.message) || String(e), kind: (e && e.kind) || "error" };
      showAiError(e);
      return null;
    }
  }
  function retryIntakePlan() { if (intakeWaiter) intakeWaiter("retry"); }
  function continueIntakeDemo() { if (intakeWaiter) intakeWaiter("demo"); }

  /* ══ v0.5 · real files: .docx (OOXML) · .md · .txt ═════════════
     Built in the browser from the assembled letter, so the download is the
     document itself — not a screenshot or a print dialog. */
  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();
  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zipStore(files) {
    const enc = new TextEncoder();
    const parts = [];
    const central = [];
    let offset = 0;
    files.forEach(file => {
      const nameBytes = enc.encode(file.name);
      const data = typeof file.data === "string" ? enc.encode(file.data) : file.data;
      const crc = crc32(data);
      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lh.set(nameBytes, 30);
      parts.push(lh, data);
      const ch = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      central.push(ch);
      offset += lh.length + data.length;
    });
    const cdSize = central.reduce((sum, c) => sum + c.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [eocd]));
  }
  function xmlEsc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/\t/g, " ");
  }
  function docxRun(text, bold) {
    const lines = String(text == null ? "" : text).split("\n");
    return lines.map((line, i) => `${i ? "<w:r><w:br/></w:r>" : ""}<w:r>${bold ? "<w:rPr><w:b/></w:rPr>" : ""}<w:t xml:space="preserve">${xmlEsc(line)}</w:t></w:r>`).join("");
  }
  function docxPara(text, opts = {}) {
    const pPr = [opts.style ? `<w:pStyle w:val="${opts.style}"/>` : "", opts.align ? `<w:jc w:val="${opts.align}"/>` : "", opts.keepNext ? "<w:keepNext/>" : ""].join("");
    return `<w:p><w:pPr>${pPr}</w:pPr>${docxRun(text, opts.bold)}</w:p>`;
  }
  function docxTable(rows) {
    const borders = "<w:tblBorders><w:top w:val=\"single\" w:sz=\"4\" w:color=\"D3CBB9\"/><w:left w:val=\"single\" w:sz=\"4\" w:color=\"D3CBB9\"/><w:bottom w:val=\"single\" w:sz=\"4\" w:color=\"D3CBB9\"/><w:right w:val=\"single\" w:sz=\"4\" w:color=\"D3CBB9\"/><w:insideH w:val=\"single\" w:sz=\"4\" w:color=\"E4DFD3\"/><w:insideV w:val=\"single\" w:sz=\"4\" w:color=\"E4DFD3\"/></w:tblBorders>";
    const body = rows.map(row => `<w:tr>${row.map((cell, i) => `<w:tc><w:tcPr><w:tcW w:w="${i ? 7000 : 1500}" w:type="dxa"/>${i ? "" : "<w:shd w:val=\"clear\" w:fill=\"F4F1E8\"/>"}</w:tcPr>${docxPara(cell, { bold: !i })}</w:tc>`).join("")}</w:tr>`).join("");
    return `<w:tbl><w:tblPr><w:tblW w:w="8500" w:type="dxa"/>${borders}</w:tblPr><w:tblGrid><w:gridCol w:w="1500"/><w:gridCol w:w="7000"/></w:tblGrid>${body}</w:tbl>${docxPara("")}`;
  }
  const DOCX_STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Malgun Gothic" w:hAnsi="Malgun Gothic" w:eastAsia="Malgun Gothic"/><w:sz w:val="21"/><w:szCs w:val="21"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="340" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:styleId="Normal" w:default="1"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:jc w:val="center"/><w:spacing w:before="240" w:after="280"/></w:pPr><w:rPr><w:b/><w:sz w:val="34"/><w:szCs w:val="34"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="260" w:after="100"/></w:pPr><w:rPr><w:b/><w:sz w:val="23"/><w:szCs w:val="23"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Meta"><w:name w:val="Meta"/><w:basedOn w:val="Normal"/><w:rPr><w:color w:val="6F7482"/><w:sz w:val="18"/><w:szCs w:val="18"/></w:rPr></w:style>
</w:styles>`;
  function buildDocx(blocks) {
    const body = [];
    body.push(docxPara(blocks.no ? `문서번호 ${blocks.no}` : "", { style: "Meta", align: "right" }));
    body.push(docxPara(blocks.title || "서면자문 회신서", { style: "Title" }));
    body.push(docxTable([
      ["수신", blocks.to || ""],
      ["발신", blocks.from || ""],
      ["일자", blocks.date || ""],
      ["비고", "서면자문 회신"]
    ]));
    if (blocks.lead) body.push(docxPara(blocks.lead));
    (blocks.sections || []).forEach(section => {
      body.push(docxPara(section.h, { style: "Heading1" }));
      String(section.text || "").split(/\n{2,}/).forEach(par => { if (par.trim()) body.push(docxPara(par.trim())); });
    });
    if (blocks.closing) body.push(docxPara(blocks.closing));
    body.push(docxPara(""));
    body.push(docxPara(blocks.date || "", { align: "right", style: "Meta" }));
    body.push(docxPara(`${blocks.signer || "자문위원"} (서명)`, { align: "right", bold: true }));
    if (blocks.bundle) {
      body.push(docxPara("붙임 · 경력 및 수당", { style: "Heading1" }));
      body.push(docxPara("1. 경력요약서", { bold: true }));
      body.push(docxTable(blocks.bundle.career || []));
      body.push(docxPara("2. 수당지급명세서", { bold: true }));
      body.push(docxTable((blocks.bundle.fee || {}).rows || []));
      body.push(docxPara(`지급일 ${(blocks.bundle.fee || {}).payDate || ""} · ${(blocks.bundle.fee || {}).note || ""}`, { style: "Meta" }));
      body.push(docxPara("3. 서명·날인", { bold: true }));
      body.push(docxPara("자문위원 서명 ______________________        의뢰기관 확인 ______________________"));
    }
    if (blocks.org) body.push(docxPara(`${blocks.org} · ${blocks.no || ""}`, { style: "Meta" }));
    const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body.join("")}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1418" w:right="1418" w:bottom="1418" w:left="1418" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
    const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`;
    const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
    const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
    return zipStore([
      { name: "[Content_Types].xml", data: contentTypes },
      { name: "_rels/.rels", data: rels },
      { name: "word/document.xml", data: document },
      { name: "word/styles.xml", data: DOCX_STYLES },
      { name: "word/_rels/document.xml.rels", data: docRels }
    ]);
  }

  function replyBlocks() {
    const s = S.session;
    if (!s) return null;
    const doc = s.doc;
    const letter = S.letter;
    if (!doc && !letter) return null;
    const bundle = (s.bundle) || {};
    const d = doc || {};
    const L = letter || {};
    return {
      no: L.no || d.no || s.docNo || "",
      date: L.date || d.date || todayStamp(),
      title: L.title || d.title || s.title || "서면자문 회신서",
      to: L.to || d.to || (s.request && s.request.to) || s.org || "",
      from: L.from || d.from || (S.responder && S.responder.name) || (s.expert && s.expert.name) || "",
      org: s.org,
      lead: letter ? L.lead : d.lead,
      sections: letter
        ? (L.sections || []).map(sec => ({ h: sec.h, text: sec[S.tone] || convert(sec.official, S.tone) }))
        : (d.sections || []).map(sec => ({ h: sec.h, text: sec[S.tone] || convert(sec.official, S.tone) })),
      closing: letter ? L.closing : d.closing,
      signer: (s.expert && s.expert.name) || (S.responder && S.responder.name) || (DATA.expert && DATA.expert.name) || "자문위원",
      bundle: S.bundle ? { career: bundle.career || [], fee: bundle.fee || {} } : null
    };
  }
  function safeName(text) {
    return String(text || "document").replace(/[\\/:*?"<>|]+/g, "_").replace(/\s+/g, "_").slice(0, 80);
  }
  function downloadBlob(blob, name) {    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function replyMarkdown(blocks) {
    const lines = [`# ${blocks.title || "서면자문 회신서"}`, ""];
    if (blocks.no) lines.push(`- 문서번호: ${blocks.no}`);
    if (blocks.to) lines.push(`- 수신: ${blocks.to}`);
    if (blocks.from) lines.push(`- 발신: ${blocks.from}`);
    if (blocks.date) lines.push(`- 일자: ${blocks.date}`);
    lines.push("", "---", "");
    if (blocks.lead) lines.push(blocks.lead, "");
    (blocks.sections || []).forEach(section => {
      lines.push(`## ${section.h}`, "");
      String(section.text || "").split(/\n{2,}/).forEach(par => { if (par.trim()) lines.push(par.trim(), ""); });
    });
    if (blocks.closing) lines.push(blocks.closing, "");
    lines.push(blocks.date || "", `**${blocks.signer} (서명)**`, "");
    if (blocks.bundle) {
      lines.push("---", "", "## 붙임 · 경력 및 수당", "", "### 1. 경력요약서", "");
      (blocks.bundle.career || []).forEach(row => lines.push(`- ${row[0] || "〃"}: ${row[1] || ""}`));
      lines.push("", "### 2. 수당지급명세서", "");
      (blocks.bundle.fee.rows || []).forEach(row => lines.push(`- ${row[0]}: ${row[1]}`));
      lines.push("", `지급일 ${blocks.bundle.fee.payDate || ""} · ${blocks.bundle.fee.note || ""}`);
    }
    return lines.join("\n");
  }
  function replyPlain(blocks) {
    const lines = [blocks.title || "서면자문 회신서", `${blocks.no || ""}${blocks.date ? " · " + blocks.date : ""}`, ""];
    lines.push(`수신 · ${blocks.to || ""}`, `발신 · ${blocks.from || ""}`, "");
    if (blocks.lead) lines.push(blocks.lead, "");
    (blocks.sections || []).forEach(section => {
      lines.push(`[${section.h}]`, String(section.text || "").trim(), "");
    });
    if (blocks.closing) lines.push(blocks.closing, "");
    lines.push(`${blocks.date || ""}   ${blocks.signer} (서명)`);
    return lines.join("\n");
  }
  function dlWrapContains(node) {
    const wrap = $("#dl-wrap");
    return !!(wrap && node && wrap.contains(node));
  }
  function downloadReply(fmt) {
    const blocks = replyBlocks();
    if (!blocks) { toast(tt("dl.fail")); return; }
    const label = fmtsLabel(fmt);
    try {
      if (fmt === "docx") {
        downloadBlob(new Blob([buildDocx(blocks)], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), `${tt("dl.replyName", { no: safeName(blocks.no || "reply") })}.docx`);
      } else if (fmt === "md") {
        downloadBlob(new Blob([replyMarkdown(blocks)], { type: "text/markdown;charset=utf-8" }), `${tt("dl.replyName", { no: safeName(blocks.no || "reply") })}.md`);
      } else {
        downloadBlob(new Blob([replyPlain(blocks)], { type: "text/plain;charset=utf-8" }), `${tt("dl.replyName", { no: safeName(blocks.no || "reply") })}.txt`);
      }
      toast(tt("dl.replyDone", { fmt: label }));
    } catch (e) {
      toast(tt("dl.fail"));
    }
  }
  function fmtsLabel(fmt) {
    return fmt === "docx" ? ".docx" : fmt === "md" ? ".md" : ".txt";
  }

  /* ══ v0.5.1 · BYOK — the browser talks to the provider directly ═══
     No voxconsult server exists, so "connect" means: this browser holds the
     key and posts to the provider's own endpoint. The panel is the only place
     the key is read or written. */
  function aiReady() { return !!(BYOK.hasKey && BYOK.hasKey(S.byok)); }
  function aiModel() { return (S.byok && S.byok.model) || ""; }
  function aiProviderLabel() {
    if (!BYOK.provider) return "";
    return String(BYOK.provider(S.byok && S.byok.provider).label).split(" · ")[0];
  }
  function byokNoteKey(id) {
    return "byok.note" + String(id || "gemini").charAt(0).toUpperCase() + String(id || "gemini").slice(1);
  }
  function fillByokModels(cfg) {
    const list = $("#byok-models");
    if (!list || !BYOK.provider) return;
    const p = BYOK.provider(cfg.provider);
    list.innerHTML = (p.models || []).map(m => `<option value="${esc(m)}"></option>`).join("");
  }
  function readByokForm() {
    const provider = ($("#byok-provider") && $("#byok-provider").value) || "gemini";
    const model = $("#byok-model") ? $("#byok-model").value.trim() : "";
    const key = $("#byok-key") ? $("#byok-key").value.trim() : "";
    const baseUrl = $("#byok-base") ? $("#byok-base").value.trim() : "";
    const remember = !!($("#byok-remember") && $("#byok-remember").checked);
    return BYOK.normalizeConfig ? BYOK.normalizeConfig({ provider, model, key, baseUrl, remember }) : { provider, model, key, baseUrl, remember };
  }
  function writeByokForm(cfg) {
    if ($("#byok-provider")) $("#byok-provider").value = cfg.provider;
    if ($("#byok-model")) $("#byok-model").value = cfg.model;
    if ($("#byok-key")) $("#byok-key").value = cfg.key;
    if ($("#byok-base")) $("#byok-base").value = cfg.baseUrl || "";
    if ($("#byok-remember")) $("#byok-remember").checked = !!cfg.remember;
    const baseField = $("#byok-base-field");
    if (baseField) baseField.hidden = cfg.provider !== "custom";
    const note = $("#byok-note");
    if (note) note.textContent = tt(byokNoteKey(cfg.provider));
    fillByokModels(cfg);
  }
  function renderByok() {
    const ready = aiReady();
    const chip = $("#byok-chip");
    const dot = $("#byok-dot");
    const btn = $("#btn-byok");
    if (chip) {
      chip.hidden = !ready;
      chip.textContent = ready ? aiModel() : "";
    }
    if (dot) dot.classList.toggle("is-on", ready);
    if (btn) {
      btn.classList.toggle("is-on", ready);
      btn.setAttribute("aria-label", `${tt("byok.openAria")} · ${ready ? tt("ai.modeAi") : tt("ai.modeDemo")}`);
    }
    const status = $("#byok-status");
    if (status && !status.dataset.busy) {
      status.textContent = ready
        ? tt("byok.stateReady", { model: aiModel() })
        : tt("byok.stateDemo");
      status.classList.toggle("is-on", ready);
    }
  }
  let byokReturnFocus = null;
  function openByok() {
    const modal = $("#byok-modal");
    if (!modal) return;
    byokReturnFocus = document.activeElement;
    writeByokForm(BYOK.normalizeConfig ? BYOK.normalizeConfig(S.byok) : S.byok);
    const status = $("#byok-status");
    if (status) {
      delete status.dataset.busy;
      status.textContent = aiReady() ? tt("byok.stateReady", { model: aiModel() }) : tt("byok.stateDemo");
      status.classList.toggle("is-on", aiReady());
    }
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    const close = $(".sec-close", modal);
    if (close) window.setTimeout(() => close.focus({ preventScroll: true }), 40);
  }
  function closeByok() {
    const modal = $("#byok-modal");
    if (!modal || !modal.classList.contains("is-open")) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (byokReturnFocus && byokReturnFocus.focus) byokReturnFocus.focus({ preventScroll: true });
    byokReturnFocus = null;
  }
  function byokStatus(text, ok, busy) {
    const status = $("#byok-status");
    if (!status) return;
    if (busy) status.dataset.busy = "1"; else delete status.dataset.busy;
    status.textContent = text;
    status.classList.toggle("is-on", !!ok);
    status.classList.toggle("is-bad", ok === false);
  }
  function saveByok() {
    const cfg = readByokForm();
    S.byok = BYOK.saveConfig ? BYOK.saveConfig(cfg) : cfg;
    renderByok();
    toast(aiReady() ? tt("byok.saved") : tt("byok.cleared"));
    closeByok();
  }
  function clearByokKey() {
    if (BYOK.clearConfig && !($("#byok-remember") && $("#byok-remember").checked)) BYOK.clearConfig();
    S.byok = BYOK.normalizeConfig ? BYOK.normalizeConfig({ provider: (S.byok && S.byok.provider) || "gemini" }) : {};
    writeByokForm(S.byok);
    renderByok();
    byokStatus(tt("byok.cleared"), false);
    toast(tt("byok.cleared"));
  }
  async function testByok() {
    const cfg = readByokForm();
    if (!BYOK.hasKey || !BYOK.hasKey(cfg)) { byokStatus(tt("byok.needKey"), false); return; }
    byokStatus(tt("byok.testing"), null, true);
    const btn = $("#btn-byok-test");
    if (btn) btn.disabled = true;
    try {
      const res = await BYOK.call(cfg, {
        system: "You are a connectivity check for a browser app. Reply with the single word OK.",
        user: "ping",
        maxTokens: 32,
        temperature: 0
      });
      byokStatus(tt("byok.testOk", { model: cfg.model }), true);
      if (res && res.text) S.ai.last = { provider: cfg.provider, model: cfg.model, at: Date.now(), test: true };
    } catch (e) {
      byokStatus(tt("byok.testFail", { msg: e && e.message ? e.message : String(e) }), false);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  /* ══ v0.5.1 · invite link = the session, carried in #invite= ══════
     deflate + base64url, so a 6-question briefing is a ~2 KB fragment. The
     fragment never reaches GitHub Pages; opening the link in any other browser
     reconstructs the session, and the PIN check is a salted SHA-256. */
  const INVITE_TTL_MS = 72 * 3600 * 1000;

  function inviteBase() {
    const href = String(location.href || "").split("#")[0].split("?")[0];
    if (/^https?:/i.test(href)) return href.replace(/index\.html$/i, "");
    return href.replace(/index\.html$/i, "");
  }
  function inviteTokenFromHash() {
    const m = /^#invite=([A-Za-z0-9_.-]+)$/.exec(location.hash || "");
    return m ? m[1] : "";
  }
  function invitePinHash(payload, pin) {
    const salt = (payload && payload.h && payload.h.salt) || "";
    return CODEC.sha256Hex(`${(payload && payload.d) || ""}|${salt}|${pin}`);
  }
  async function buildInvitePayload(session, pin) {
    const s = session || S.draft;
    const salt = CODEC.randomHex(8);
    const b = s.briefing || {};
    const payload = {
      v: 1,
      id: CODEC.randomHex(6),
      t: s.title || "",
      o: s.org || "",
      d: s.docNo || "",
      l: langCode(),
      p: S.hostChar || "seojin",
      min: s.minutes || 10,
      b: {
        greet: b.greet || "",
        why: b.why || [],
        context: b.context || [],
        agenda: b.agenda || [],
        timeNote: b.timeNote || "",
        after: b.after || "",
        chips: b.chips || []
      },
      hp: s.hypotheses || [],
      rs: String(s._masked || demoRequestBody(s)).slice(0, 1600),
      q: (s.questions || []).map(q => ({
        id: q.id, field: q.field || "", short: q.short || "", q: q.q || "",
        brief: q.brief || "", guess: q.guess || "", intent: q.intent || "", claims: q.claims || []
      })),
      h: { salt },
      x: Date.now() + INVITE_TTL_MS
    };
    payload.h.hash = await invitePinHash(payload, pin);
    return payload;
  }
  function setInviteCode(pin, url) {
    if (url) S.inviteUrl = url;
    const code = $("#invite-pin");
    if (code) code.textContent = pin;
    const link = $("#invite-link");
    if (link) {
      const u = S.inviteUrl || "";
      link.textContent = u || "—";
      if (u) link.setAttribute("href", u); else link.removeAttribute("href");
    }
    const sessionPin = $("#pin");
    if (sessionPin) sessionPin.textContent = pin;
  }
  async function issueInvite(opts) {
    if (!S.draft) return;
    const quiet = !!(opts && opts.quiet);
    S.pin = S.pin || String(Math.floor(100000 + Math.random() * 900000));
    const btn = $("#btn-issue");
    if (btn) btn.disabled = true;
    try {
      const payload = await buildInvitePayload(S.draft, S.pin);
      const token = await CODEC.pack(payload);
      S.invitePayload = payload;
      S.inviteToken = token;
      S.invitedSession = clone(S.draft);
      S.invited = true;
      if (!quiet) S.invitesIssued += 1;
      setInviteCode(S.pin, `${inviteBase()}#invite=${token}`);
      const invite = $("#send-invite");
      if (invite) invite.hidden = false;
      const status = $("#invite-status");
      if (status) status.textContent = tt(quiet ? "send.inviteNew" : "send.inviteIssued", { pin: S.pin });
      renderSend();
      if (invite) invite.scrollIntoView({ behavior: "smooth", block: "center" });
      toast(tt(quiet ? "send.newCode" : "send.toastInvite"));
    } catch (e) {
      if (window.console && console.warn) console.warn("voxconsult: invite not built", e && e.message);
      toast(tt("invite.makeFail"));
    } finally {
      if (btn) btn.disabled = false;
    }
  }
  async function newPin() {
    S.pin = String(Math.floor(100000 + Math.random() * 900000));
    if (!S.draft) { setInviteCode(S.pin); return; }
    await issueInvite({ quiet: true });
  }
  function copyInviteLink() {
    if (!S.inviteUrl) { toast(tt("send.needRequest")); return; }
    copyText(tt("invite.copyBody", { title: (S.draft && S.draft.title) || "", url: S.inviteUrl, pin: S.pin || "" }));
  }

  function renderGate() {
    const p = S.invite;
    const who = $("#gate-who");
    const title = $("#gate-title");
    const org = $("#gate-org");
    const hint = $("#pin-hint");
    const err = $("#pin-error");
    if (err) { err.hidden = true; err.textContent = ""; }
    if (!p) return;
    if (who) who.hidden = false;
    if (title) title.textContent = p.t || tt("invite.title");
    if (org) org.textContent = tt("invite.meta", { org: p.o || "", doc: p.d || "" });
    if (hint) {
      const hours = Math.max(1, Math.round((((p.x || 0) - Date.now()) / 3600000)));
      hint.textContent = p.x ? tt("invite.expires", { h: hours }) : "";
    }
    const pins = $$("#pin-inputs input");
    pins.forEach(p2 => { p2.value = ""; });
    const name = $("#gate-name");
    if (name) name.value = S.responder.name || "";
    const affil = $("#gate-affil");
    if (affil) affil.value = S.responder.affil || "";
  }
  function gateError(text) {
    const err = $("#pin-error");
    if (!err) return;
    err.textContent = text;
    err.hidden = false;
  }
  async function openInvite(token) {
    S.inviteToken = token;
    S.mode = "responder";
    setView("reply", { noHash: true });
    try {
      const payload = await CODEC.unpack(token);
      if (!payload || !Array.isArray(payload.q) || !payload.q.length) throw new Error("codec:format");
      if (payload.x && Date.now() > payload.x) {
        S.invite = null;
        renderGate();
        gateError(tt("invite.expired"));
        return;
      }
      S.invite = payload;
      S.inviteUnlocked = false;
      S.pinTries = 0;
      S.pin = null;
      if (payload.l && LANGS[payload.l] && payload.l !== S.lang) {
        /* the invite pins the interview language for this visit, but opening a
           link leaves nothing behind: no language choice is written to storage */
        S.lang = payload.l;
        applyI18n(document);
        renderReplyState();
      }
      if (payload.p && hostCharFor(payload.p)) S.hostChar = payload.p;
      renderGate();
      const first = $$("#pin-inputs input")[0];
      window.setTimeout(() => {
        const box = $("#pin-inputs");
        if (box && box.getBoundingClientRect().top > window.innerHeight * 0.7) {
          box.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        if (first) first.focus({ preventScroll: true });
      }, 180);
    } catch (e) {
      S.invite = null;
      renderGate();
      gateError(tt("invite.badLink"));
    }
  }
  function inviteSession(payload) {
    const base = clone(DATA.generic || {});
    const qs = (payload.q || []).map((q, i) => ({
      id: q.id || `iq${i + 1}`,
      field: q.field || "",
      short: q.short || q.field || "",
      q: q.q || "",
      brief: q.brief || "",
      guess: q.guess || "",
      intent: q.intent || "",
      refs: [],
      claims: q.claims || [],
      transcript: ""
    })).filter(q => q.q);
    const b = payload.b || {};
    return Object.assign(base, {
      key: null,
      i18n: null,
      sector: "",
      kind: "invite",
      file: "",
      org: payload.o || "",
      dept: "",
      docNo: payload.d || "",
      title: payload.t || "",
      deadline: "",
      fee: "미기재",
      minutes: payload.min || Math.max(6, qs.length * 2),
      attachments: [],
      parse: [],
      request: { to: payload.o || "", lines: String(payload.rs || "").split(/\n+/).filter(Boolean) },
      opening: (b.why && b.why[0]) || "",
      hypotheses: payload.hp || [],
      briefing: {
        greet: b.greet || "",
        why: b.why || [],
        context: b.context || [],
        agenda: b.agenda || [],
        timeNote: b.timeNote || "",
        after: b.after || "",
        chips: b.chips || [],
        qa: (base.briefing && base.briefing.qa) || [],
        fallback: (base.briefing && base.briefing.fallback) || ""
      },
      questions: qs,
      doc: null,
      bundle: null,
      _invite: true
    });
  }
  async function unlockInvite(code) {
    const payload = S.invite;
    if (!payload) return false;
    let got = "";
    try { got = await invitePinHash(payload, code); } catch (e) { gateError(tt("invite.badLink")); return false; }
    if (!payload.h || got !== payload.h.hash) {
      S.pinTries += 1;
      if (S.pinTries >= 5) {
        gateError(tt("invite.pinWrongFatal"));
        $$("#pin-inputs input").forEach(p => { p.disabled = true; });
        const b = $("#btn-pin");
        if (b) b.disabled = true;
      } else {
        gateError(tt("invite.pinWrong", { n: 5 - S.pinTries }));
      }
      return false;
    }
    S.pin = code;
    S.inviteUnlocked = true;
    S.responder = {
      name: (($("#gate-name") && $("#gate-name").value) || "").trim(),
      affil: (($("#gate-affil") && $("#gate-affil").value) || "").trim()
    };
    S.origin = "invite";
    const err = $("#pin-error");
    if (err) err.hidden = true;
    toast(tt("invite.unlocked"));
    startSession(inviteSession(payload));
    return true;
  }

  /* ══ v0.5.1 · response package — the responder's way back ════════
     One JSON file (or the same JSON as a copyable code) that the requester
     can load without a server. Nothing is uploaded anywhere. */
  function todayStamp() {
    const d = new Date();
    return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
  }
  function fileStamp() {
    const d = new Date();
    return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  }
  function buildPackage() {
    const s = S.session;
    const rows = S.localResponse || (S.session ? buildLocalResponse() : null);
    if (!s || !rows) return null;
    const answered = (rows.interview || []).filter(x => x.a).length;
    if (!answered) return null;
    return {
      kind: "voxconsult.response",
      version: 1,
      app: "voxconsult v1.0.0",
      createdAt: new Date().toISOString(),
      inviteId: (S.invite && S.invite.id) || "",
      request: {
        title: (rows.paper && rows.paper.title) || s.title || "",
        org: s.org || "",
        docNo: s.docNo || "",
        lang: (S.invite && S.invite.l) || langCode()
      },
      responder: { name: rows.name, affil: rows.affil || "", lang: langCode() },
      minutes: rows.minutes,
      interview: rows.interview,
      paper: rows.paper,
      ai: S.ai.last ? { provider: S.ai.last.provider, model: S.ai.last.model } : null
    };
  }
  function renderPkg() {
    const card = $("#pkg-card");
    if (!card) return;
    const has = !!S.pkg;
    card.hidden = !has;
    const status = $("#pkg-status");
    if (status && !has) status.hidden = true;
  }
  function downloadPackage() {
    if (!S.pkg) { toast(tt("pkg.none")); return; }
    const name = tt("pkg.name", { name: safeName((S.pkg.responder && S.pkg.responder.name) || "expert"), date: fileStamp() });
    downloadBlob(new Blob([JSON.stringify(S.pkg, null, 1)], { type: "application/json;charset=utf-8" }), name);
    const status = $("#pkg-status");
    if (status) { status.hidden = false; status.textContent = tt("pkg.downloaded"); }
    toast(tt("pkg.downloaded"));
  }
  async function copyPackage() {
    if (!S.pkg) { toast(tt("pkg.none")); return; }
    try {
      const token = await CODEC.pack(S.pkg);
      copyText(token);
      const status = $("#pkg-status");
      if (status) { status.hidden = false; status.textContent = tt("pkg.copied"); }
      toast(tt("pkg.copied"));
    } catch (e) {
      toast(tt("dl.fail"));
    }
  }

  /* ══ v0.5.1 · requester side: load packages, re-synthesise ══════ */
  const IMPORT_KEY = "voxconsult.responses.v1";
  function packageValid(p) {
    return !!(p && (p.kind === "voxconsult.response" || (p.paper && Array.isArray(p.interview)))
      && Array.isArray(p.interview) && p.interview.length);
  }
  function packageSignature(p) {
    return hash32(JSON.stringify([
      p.inviteId || "",
      (p.responder && p.responder.name) || "",
      p.createdAt || "",
      (p.interview || []).map(x => String(x.a || "").length).join("-")
    ])).toString(36);
  }
  function responseRow(p) {
    const responder = p.responder || {};
    const req = p.request || {};
    const paper = p.paper || {};
    const d = p.createdAt ? new Date(p.createdAt) : new Date();
    const stamp = `${d.getMonth() + 1}. ${d.getDate()}. ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    const lang = responder.lang || req.lang || "ko";
    const base = String(req.title || "자문요청서").replace(/\.(hwp|hwpx|docx?|pdf|txt|md)$/i, "").slice(0, 60);
    const name = responder.name || tt("gate.defaultName");
    return {
      id: packageSignature(p),
      name,
      affil: responder.affil || "",
      done: stamp,
      minutes: p.minutes || 10,
      status: "회신 완료",
      lang,
      langLabel: (LANGS[lang] && LANGS[lang].label) || lang,
      origLabel: LANGS.ko.label,
      form: `${base}_${name}.docx`,
      note: `문항 ${(p.interview || []).length}개 기입 · 서명란 포함`,
      paper: {
        no: paper.no || req.docNo || "",
        date: paper.date || stamp,
        title: paper.title || req.title || "서면자문 회신서",
        lead: paper.lead || "",
        sections: paper.sections || [],
        closing: paper.closing || ""
      },
      interview: (p.interview || []).map(x => ({
        q: x.q || "", qLocal: x.qLocal || "", a: x.a || "",
        followup: x.followup || "", claims: x.claims || [], lang: x.lang || lang
      })),
      imported: true,
      org: req.org || "",
      pkg: p
    };
  }
  function loadImported() {
    try {
      const raw = window.localStorage.getItem(IMPORT_KEY);
      if (!raw) return [];
      const list = JSON.parse(raw);
      if (!Array.isArray(list)) return [];
      const seen = {};
      const rows = [];
      list.filter(packageValid).forEach(p => {
        const row = responseRow(p);
        if (seen[row.id]) return;
        seen[row.id] = 1;
        rows.push(row);
      });
      return rows.slice(-40);
    } catch (e) { return []; }
  }
  function persistImported() {
    try {
      const pkgs = S.imported.map(r => r.pkg).filter(Boolean);
      if (pkgs.length) window.localStorage.setItem(IMPORT_KEY, JSON.stringify(pkgs));
      else window.localStorage.removeItem(IMPORT_KEY);
    } catch (e) { /* storage may be blocked */ }
  }
  async function readPackages(text) {
    const s = String(text == null ? "" : text).trim();
    if (!s) throw new Error("empty");
    /* a code pasted from a mail client can arrive wrapped across lines */
    const compact = s.replace(/\s+/g, "");
    if (/^[zr]\.[A-Za-z0-9_-]+$/.test(compact)) {
      const one = await CODEC.unpack(compact);
      return Array.isArray(one) ? one : [one];
    }
    let json;
    try { json = JSON.parse(s); } catch (e) { throw new Error("bad"); }
    if (Array.isArray(json)) return json;
    if (json && Array.isArray(json.responses)) return json.responses;
    return [json];
  }
  function importMessage(text, kind) {
    $$("[data-import-status]").forEach(el => {
      if (!text) { el.hidden = true; el.textContent = ""; el.dataset.kind = ""; return; }
      el.hidden = false;
      el.textContent = text;
      el.dataset.kind = kind || "";
    });
  }
  function renderImportState() {
    const n = S.imported.length;
    $$("[data-import-reset]").forEach(b => { b.hidden = !n; });
    if (n) importMessage(tt("import.count", { n }), "ok");
    else importMessage("", "");
  }
  async function importText(text) {
    let list;
    try { list = await readPackages(text); } catch (e) {
      importMessage(tt(e && e.message === "empty" ? "import.empty" : "import.bad"), "bad");
      return 0;
    }
    const seen = {};
    S.imported.forEach(r => { seen[r.id] = 1; });
    let added = 0;
    let dup = 0;
    let bad = 0;
    let other = "";
    list.forEach(p => {
      if (!packageValid(p)) { bad += 1; return; }
      const row = responseRow(p);
      if (seen[row.id]) { dup += 1; return; }
      seen[row.id] = 1;
      S.imported.push(row);
      added += 1;
      const title = (p.request && p.request.title) || "";
      if (title && S.draft && S.draft.title && title !== S.draft.title) other = title;
    });
    if (added) {
      S.imported = S.imported.slice(-40);
      persistImported();
      S.resultsShown = true;
      S.localResponse = S.localResponse || null;
      renderImportState();
      renderSend();
      renderInbox();
      renderPanel();
      importMessage(tt("import.ok", { n: added }) + (other ? ` · ${tt("import.other", { title: other })}` : ""), "ok");
    } else if (dup) {
      importMessage(tt("import.dup"), "bad");
    } else if (bad) {
      importMessage(tt("import.bad"), "bad");
    }
    return added;
  }
  function clearImported() {
    S.imported = [];
    persistImported();
    renderImportState();
    renderInbox();
    renderPanel();
    renderSend();
    toast(tt("import.reset"));
  }
  function wireImportBars() {
    $$("[data-import]").forEach(bar => {
      const file = $("[data-import-file]", bar);
      const pick = $("[data-import-pick]", bar);
      const code = $("[data-import-code]", bar);
      const load = $("[data-import-load]", bar);
      if (pick && file) pick.addEventListener("click", () => file.click());
      if (file) file.addEventListener("change", async () => {
        const files = Array.from(file.files || []);
        let total = 0;
        for (const f of files) {
          try { total += await importText(await f.text()); } catch (e) { importMessage(tt("import.bad"), "bad"); }
        }
        file.value = "";
        if (total && files.length > 1) importMessage(tt("import.ok", { n: total }), "ok");
      });
      if (load && code) load.addEventListener("click", async () => {
        const text = code.value.trim();
        if (!text) { importMessage(tt("import.empty"), "bad"); return; }
        const n = await importText(text);
        if (n) code.value = "";
      });
    });
    $$("[data-import-reset]").forEach(b => b.addEventListener("click", clearImported));
  }

  /* panel built from what actually arrived */
  function panelFromImported() {
    const rows = S.imported;
    const first = rows[0] || {};
    const pkg = first.pkg || {};
    const req = pkg.request || {};
    const count = rows.length;
    const qs = (first.interview || []).map(x => x.q);
    const issues = qs.map((q, i) => {
      const answers = rows.map(r => {
        const it = (r.interview || [])[i] || {};
        const a = String(it.a || "").trim();
        return { who: r.name, a: a, followup: it.followup || "" };
      });
      const answered = answers.filter(x => x.a);
      let consensus = false;
      if (count >= 2 && answered.length === count) {
        let min = 1;
        for (let a = 0; a < answered.length; a += 1) {
          for (let b = a + 1; b < answered.length; b += 1) {
            min = Math.min(min, BYOK.overlap ? BYOK.overlap(answered[a].a, answered[b].a) : 0);
          }
        }
        consensus = min >= 0.4;
      }
      return {
        h: q || `Q${i + 1}`,
        consensus,
        single: count < 2,
        agree: consensus ? answered.length : answered.length,
        total: count,
        rows: answers.map(x => ({
          who: x.who,
          stance: x.a ? tt("panel.memberDone") : tt("panel.memberMissing"),
          text: x.a ? (x.a.length > 200 ? `${x.a.slice(0, 200)}…` : x.a) : "—"
        }))
      };
    });
    const agreeCount = issues.filter(i => i.consensus).length;
    const disCount = issues.filter(i => !i.consensus && !i.single).length;
    return {
      title: req.title || first.paper && first.paper.title || tt("panel.importedTitle"),
      org: req.org || first.org || "",
      invited: Math.max(count, S.invitesIssued || 0),
      responded: count,
      members: rows.map(r => ({ name: r.name, affil: r.affil || "", stance: tt("panel.memberDone") })),
      issues,
      conclusion: tt("panel.localSummary", { n: count, q: issues.length }),
      opinion: count < 2
        ? tt("panel.singleOpinion")
        : tt("panel.localOpinion", { n: count, q: issues.length, a: agreeCount, d: disCount })
    };
  }

  /* ══ v0.5.1 · AI at work: plan, follow-up, letter ════════════════ */
  function maskBody(text, hits) {
    if (!hits || !hits.length) return String(text || "");
    let out = String(text || "");
    hits.slice().sort((a, b) => b.at - a.at).forEach(h => {
      out = out.slice(0, h.at) + h.masked + out.slice(h.at + String(h.raw).length);
    });
    return out;
  }
  async function requestPlan(session, masked) {
    if (!BYOK.planPrompt) throw new Error("byok module missing");
    const p = BYOK.planPrompt({
      request: masked,
      lang: langCode(),
      org: session.org || "",
      docNo: session.docNo || "",
      title: session.title || ""
    });
    const res = await BYOK.call(S.byok, { system: p.system, user: p.user, maxTokens: 2600, temperature: 0.2 });
    const plan = BYOK.mapPlan(BYOK.extractJson(res.text), session);
    S.ai.last = { provider: S.byok.provider, model: S.byok.model, at: Date.now() };
    return plan;
  }
  function applyPlan(session, plan) {
    const out = clone(session);
    if (plan.title) out.title = plan.title;
    if (plan.deadline) out.deadline = plan.deadline;
    out.briefing = Object.assign({}, out.briefing || {}, plan.briefing || {});
    out.questions = plan.questions;
    out.hypotheses = plan.hypotheses || [];
    out.minutes = Math.max(6, Math.min(18, (plan.questions || []).length * 2));
    out.opening = (plan.briefing && plan.briefing.why && plan.briefing.why[0]) || out.opening;
    /* generated text exists only in the language it was written in: drop the
       demo's translation key and overlay so nothing overwrites it */
    out.key = null;
    out.i18n = null;
    out._ai = { provider: S.byok.provider, model: S.byok.model, at: Date.now() };
    out.parse = [
      { label: tt("intake.s1"), detail: `${(plan.questions || []).length}문항` },
      { label: tt("intake.s2"), detail: `${(out.briefing.why || []).length}단락` },
      { label: tt("intake.s3"), detail: `${(plan.hypotheses || []).length}가설` }
    ];
    return out;
  }
  function showAiError(err) {
    const box = $("#ai-error");
    if (!box) { toast(err && err.message ? err.message : String(err)); return; }
    box.hidden = false;
    const body = $("#ai-error-body");
    if (body) body.textContent = (err && err.message) || String(err);
    const title = $("#ai-error-title");
    if (title) title.textContent = tt("ai.failTitle");
  }
  function hideAiError() {
    const box = $("#ai-error");
    if (box) box.hidden = true;
  }
  async function aiFollowup(q, answerText) {
    if (!BYOK.followupPrompt) return null;
    const p = BYOK.followupPrompt({ lang: langCode(), question: q.q, answer: answerText });
    const res = await BYOK.call(S.byok, { system: p.system, user: p.user, maxTokens: 500, temperature: 0.3 });
    return BYOK.mapFollowup(BYOK.extractJson(res.text));
  }
  function composeLetter(session, answers) {
    const s = session || S.session;
    if (!s) return null;
    const ans = answers || S.answers || {};
    const qs = s.questions || [];
    const sections = qs.map((q, i) => {
      const a = ans[q.id] || {};
      const body = [a.text, a.followup].map(x => String(x || "").trim()).filter(Boolean).join(" ");
      return {
        h: `${String(i + 1).padStart(2, "0")}. ${String(q.field || q.short || "").replace(/^\d+[.)]\s*/, "")}`.trim(),
        official: body || "해당 없음",
        tags: (a.claims && a.claims.length ? a.claims : q.claims) || []
      };
    });
    return {
      source: "local",
      no: s.docNo || "",
      date: todayStamp(),
      title: s.title || "서면자문 회신서",
      to: (s.request && s.request.to) || s.org || "",
      from: (s.expert && s.expert.name) || "",
      lead: "요청하신 자문 사항에 대하여 아래와 같이 회신드립니다.",
      sections,
      closing: "이상과 같이 회신드립니다."
    };
  }
  function updatePkg() {
    S.localResponse = buildLocalResponse();
    S.pkg = buildPackage();
    renderPkg();
  }
  async function writeLetterAI(tone) {
    if (!aiReady() || !S.session) return null;
    const t = tone || S.tone || "official";
    const s = S.session;
    const answers = (s.questions || []).map((q, i) => ({
      q: q.q,
      a: (S.answers[q.id] || {}).text || "",
      followup: (S.answers[q.id] || {}).followup || ""
    }));
    if (!answers.some(x => x.a)) return null;
    const p = BYOK.letterPrompt({
      lang: langCode(),
      tone: t,
      title: s.title,
      org: s.org,
      docNo: s.docNo,
      request: (s.request && (s.request.lines || []).join("\n")) || "",
      answers
    });
    toast(tt("ai.letterBusy"));
    try {
      const res = await BYOK.call(S.byok, { system: p.system, user: p.user, maxTokens: 2600, temperature: 0.2 });
      const mapped = BYOK.mapLetter(BYOK.extractJson(res.text), (S.letter && S.letter.sections) || []);
      const prevSections = (S.letter && S.letter.sections) || [];
      S.letter = Object.assign({}, S.letter || {}, {
        source: "ai",
        tone: t,
        lead: mapped.lead || (S.letter && S.letter.lead) || "",
        sections: mapped.sections.map((sec, i) => {
          const prev = prevSections[i] || {};
          const out = { h: sec.h || prev.h, tags: prev.tags || [] };
          out.official = prev.official || sec.text;
          out[t] = sec.text;
          return out;
        }),
        closing: mapped.closing || (S.letter && S.letter.closing) || "",
        ai: { provider: S.byok.provider, model: S.byok.model, tone: t }
      });
      updatePkg();
      const active = $(".view.is-active");
      if (active && active.id === "view-output") renderOutput();
      if (active && active.id === "view-inbox") renderInbox();
      toast(tt("ai.letterDone"));
      return S.letter;
    } catch (e) {
      toast(tt("ai.letterFail", { msg: (e && e.message) ? e.message : String(e) }));
      return null;
    }
  }

  /* ── wiring ──────────────────────────────────────────────────── */
  function wire() {
    $$(".mode-tabs button").forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode)));
    $$("[data-lang]").forEach(b => b.addEventListener("click", () => setLang(b.dataset.lang)));

    /* security & privacy modal */
    $$("[data-open-security]").forEach(b => b.addEventListener("click", openSecurity));
    $$("[data-close-security]").forEach(b => b.addEventListener("click", closeSecurity));

    /* step rail — 01 · 02 · 03 are always one press away */
    $$("[data-goto]").forEach(b => b.addEventListener("click", () => gotoStep(b.dataset.goto)));

    /* PII banner · show what the browser masked */
    const piiToggle = $("#btn-pii-toggle");
    if (piiToggle) piiToggle.addEventListener("click", togglePII);

    /* download menu */
    const dlBtn = $("#btn-download");
    const dlMenu = $("#dl-menu");
    const setDlOpen = (open) => {
      if (!dlMenu) return;
      dlMenu.hidden = !open;
      if (dlBtn) dlBtn.setAttribute("aria-expanded", open ? "true" : "false");
    };
    if (dlBtn) dlBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      setDlOpen(!!dlMenu && dlMenu.hidden);
    });
    if (dlMenu) {
      $$("[data-dl]", dlMenu).forEach(b => b.addEventListener("click", () => {
        const fmt = b.dataset.dl;
        setDlOpen(false);
        if (fmt === "print") { window.print(); return; }
        downloadReply(fmt);
      }));
      document.addEventListener("click", (e) => {
        if (dlMenu.hidden) return;
        if (dlWrapContains(e.target)) return;
        setDlOpen(false);
      });
    }

    const xlToggle = $("#btn-xl-toggle");
    if (xlToggle) xlToggle.addEventListener("click", () => {
      const body = $("#xl-body");
      if (!body) return;
      body.hidden = !body.hidden;
      xlToggle.setAttribute("aria-expanded", body.hidden ? "false" : "true");
      xlToggle.textContent = body.hidden ? tt("xl.open") : tt("xl.close");
    });
    window.addEventListener("hashchange", () => {
      const token = inviteTokenFromHash();
      if (token) { openInvite(token); return; }
      viewFromHash();
    });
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
      if (e.key !== "Escape") return;
      closeDrawer();
      closeSecurity();
      closeByok();
      const menu = $("#dl-menu");
      if (menu) menu.hidden = true;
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
      toast(tt("studio.cited"));
    });

    const pause = $("#btn-pause");
    if (pause) pause.addEventListener("click", () => toast(tt("studio.paused")));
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
      /* with a model connected, the switched tone is written by the model:
         the converted text shows immediately, then the draft replaces it */
      if (aiReady() && S.session && S.letter && S.letter.source === "ai" && S.letter.tone !== S.tone) {
        writeLetterAI(S.tone);
      }
    }));
    const bundle = $("#bundle-toggle");
    if (bundle) bundle.addEventListener("change", () => {
      S.bundle = bundle.checked;
      renderOutput();
    });
    const copy = $("#btn-copy");
    if (copy) copy.addEventListener("click", () => copyText(paperText()));
    const pr = $("#btn-print");
    if (pr) pr.addEventListener("click", () => window.print());

    const pc = $("#btn-panel-copy");
    if (pc) pc.addEventListener("click", () => copyText(panelText()));
    const pd = $("#btn-panel-download");
    if (pd) pd.addEventListener("click", () => {
      const blob = new Blob([panelText()], { type: "text/plain;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${tt("dl.panelName")}.txt`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      toast(tt("panel.toastDownload"));
    });

    const invite = $("#btn-invite");
    if (invite) invite.addEventListener("click", () => issueInvite());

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
      if (!S.draft) { toast(tt("send.needRequest")); return; }
      if (text.length < 6) { toast(tt("send.addTooShort")); return; }
      S.draft.questions.push({
        id: "add" + (S.draft.questions.length + 1),
        field: tt("send.addedField"),
        short: tt("send.addedField"),
        q: text,
        brief: tt("send.addedBrief"),
        guess: "",
        intent: tt("send.addedIntent"),
        refs: [],
        claims: [],
        transcript: ""
      });
      if (input) input.value = "";
      renderReviewQuestions();
      const rs = $("#review-state");
      if (rs) rs.textContent = `질문 ${S.draft.questions.length}개 · 약 ${S.draft.minutes || 10}분`;
      toast(tt("send.added"));
    });
    const issue = $("#btn-issue");
    if (issue) issue.addEventListener("click", () => issueInvite());
    const newPinBtn = $("#btn-new-pin");
    if (newPinBtn) newPinBtn.addEventListener("click", () => newPin());
    const copyInviteBtn = $("#btn-copy-invite");
    if (copyInviteBtn) copyInviteBtn.addEventListener("click", copyInviteLink);
    /* BYOK · AI 연결 */
    const byokBtn = $("#btn-byok");
    if (byokBtn) byokBtn.addEventListener("click", openByok);
    $$("[data-close-byok]").forEach(b => b.addEventListener("click", closeByok));
    const byokProv = $("#byok-provider");
    if (byokProv) byokProv.addEventListener("change", () => {
      const cfg = readByokForm();
      const p = BYOK.provider ? BYOK.provider(cfg.provider) : { model: "" };
      if ($("#byok-model")) $("#byok-model").value = p.model || "";
      if ($("#byok-base") && !$("#byok-base").value && p.baseUrl) $("#byok-base").value = p.baseUrl;
      writeByokForm(readByokForm());
    });
    const byokSave = $("#btn-byok-save");
    if (byokSave) byokSave.addEventListener("click", saveByok);
    const byokTest = $("#btn-byok-test");
    if (byokTest) byokTest.addEventListener("click", testByok);
    const byokClear = $("#btn-byok-clear");
    if (byokClear) byokClear.addEventListener("click", clearByokKey);

    /* 응답 패키지 · 의뢰자에게 보내기 */
    const pkgDl = $("#btn-pkg-download");
    if (pkgDl) pkgDl.addEventListener("click", downloadPackage);
    const pkgCopy = $("#btn-pkg-copy");
    if (pkgCopy) pkgCopy.addEventListener("click", copyPackage);
    wireImportBars();

    /* AI 실패 시 선택 */
    const aiRetry = $("#btn-ai-retry");
    if (aiRetry) aiRetry.addEventListener("click", () => retryIntakePlan());
    const aiDemo = $("#btn-ai-demo");
    if (aiDemo) aiDemo.addEventListener("click", () => continueIntakeDemo());

    const pinBtn = $("#btn-pin");
    if (pinBtn) pinBtn.addEventListener("click", () => submitPin());

    ["#btn-preview-responder", "#btn-preview-responder-2"].forEach(sel => {
      const b = $(sel);
      if (b) b.addEventListener("click", startPreviewSession);
    });
    const showResults = $("#btn-show-results");
    if (showResults) showResults.addEventListener("click", () => {
      S.resultsShown = true;
      renderSend();
      toast(tt("send.resultsLoaded"));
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
    S.imported = loadImported();
    renderImportState();
    renderByok();
    setStepFocus(S.focusStep, { scroll: false });
    const token = inviteTokenFromHash();
    if (token) {
      renderGate();
      openInvite(token);
      return;
    }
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
    get lastDoc() { return S.lastDoc || null; },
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
