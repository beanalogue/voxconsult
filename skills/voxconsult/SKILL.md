---
name: voxconsult
description: Run a written consultation as two independent tracks, in Korean, English, Japanese or Chinese. A requester parses the request (.hwp, .hwpx, .docx, .pdf, or pasted text), reviews the AI background briefing and questions the responder will receive, sends a 6-digit invite, then collects the reply letter in the original form plus an interview summary and panels. A responder enters by invite PIN or by uploading the request, hears the briefing, answers by voice, and reviews the filled original form. Use when handling a 서면자문 / written advisory request, filling a consultation reply form, inviting experts, collecting several opinions into one comparison, converting a stiff questionnaire into an interview, or interviewing a non-Korean expert in their own language and returning the reply letter in the requester's language.
argument-hint: "[파일경로 또는 요청서 텍스트] [--role requester|responder] [--lang ko|en|ja|zh] [--out 회신서.hwpx]"
user-invocable: true
allowed-tools: Read Write Edit Bash Glob Grep WebSearch WebFetch AskUserQuestion
---

# voxconsult

A written consultation request is a document, but answering it is an interview. `voxconsult` reads the request and its references first, opens with a background briefing — why the request exists, what it has already read, which three questions it will ask — and only when the expert says they are ready does it start asking, one question at a time with a tentative hypothesis attached. When the expert stops talking, it puts the answers back into the requester's own form — reply letter, career summary, fee statement and signature block.

The point is not to summarize the request. The point is that a busy expert can answer in ten minutes of speech and receive a finished document, and that a requester receives an answer that covers the form instead of a half-filled one.

## The one rule

**Never read the form back to the expert.** The request document is evidence about what the requester needs; it is not a script. If a question could be answered by copying a line of the request, rewrite it until it cannot. See `references/interview-design.md` for the rewrite test and worked examples.

## When to use

Use when the task includes any of these:

- A `.hwp` / `.hwpx` / `.docx` / `.pdf` / email-body consultation request that must be answered in a specific form.
- A consultation reply that needs a career summary, fee statement, or signature.
- Several experts answering the same request, needing one comparison (공통 합의 vs 쟁점별 이견).
- A long questionnaire that would be better conducted as a conversation with a domain expert.

Do not use for ordinary Q&A, for writing a paper from scratch, or when there is no source document and no output form — a plain conversation is cheaper.

## Two independent tracks

The web session ships both sides as separate screens. In the skill, the role decides which deliverables matter; both can run in one workspace.

| Track | Intake | Work | Deliverable |
|---|---|---|---|
| **Requester** — 자문 보내기 · 취합 | request file (`.hwp`/`.hwpx`/`.docx`/`.pdf`/text) | review the briefing and questions the responder will receive, adjust them, issue an invite link with a 6-digit PIN, collect replies | **회신서 (original form) + 인터뷰 정리본** per responder; `panel_compare.md` when several |
| **Responder** — 자문 답하기 · 회신 | invite link/PIN, or the request file directly | STEP 0 background briefing (listen / ask more), then the interview | the request's **original form** filled in, reviewed, downloadable |

**On-screen interviewer** — the session stage gives the AI interviewer a face: three selectable SVG characters (서진 차분한 진행자 · 하은 명쾌한 분석가 · 도윤 친근한 대담자), each with a Web Speech voice preset (voice match, pitch, rate) that the responder can override and preview inside the studio. Next to the figure, `목소리 · 속도` opens three fields — **language / voice / speed**. The language list is short on purpose: the four interview languages (page language first) plus thirteen major international ones (Bahasa Indonesia, Español, Français, Deutsch, Tiếng Việt, ไทย, Português, العربية, Русский, Italiano, हिन्दी, Türkçe, Bahasa Melayu). A device's dozens of minor voices (Konkani, Welsh, …) never appear; the voice field lists only the chosen language's voices. The greeting, each question, the follow-up and the pushback appear as the character's `“ … ”` speech bubble, and the figure moves through `idle` (breathing, blinking), `speaking` (mouth, voice wave), `listening` (nod) and `thinking` (glance, dots). Preferences persist in `localStorage`; when `speechSynthesis` is unavailable the bubble typing, progress highlight and motions still run.

The requester must be able to change the greeting and the question list before the link is sent; those edits are what the responder sees and what the reply letter answers. The responder's answers plus the per-question follow-ups and claims become `04_output/interview_summary.md`, which travels with the reply letter.

## Cross-lingual consultation

The requester's language and the expert's language are not always the same — international joint research, a foreign reviewer on a panel, an overseas expert answering a Korean institute. Keep the two apart and never let one quietly replace the other.

| | Language |
|---|---|
| **Request and reply letter** | the request's **original language**, unchanged. The form, fonts, cells and article numbering are the requester's. |
| **Interview** | the **responder's language**, one of `ko` · `en` · `ja` · `zh` (`--lang`), or one of the thirteen major international languages chosen in the interviewer's voice panel. STEP 0 briefing (greeting, why, context, agenda, buttons), every `Q.01~` (`field`, `brief`, `q`, `guess`, `intent`, drawer summaries), the interviewer's name/role/intro and every `“ … ”` bubble line (greeting, question, follow-up, pushback, claim reflection), the TTS voice (`ko-KR` / `en-US` / `ja-JP` / `zh-CN`) and the speech-recognition language all switch together. A major international language picked in the studio means live translation: each bubble line (and the question card) is translated on the fly and read with that language's system voice, while the page itself stays in the four authored languages. |

Rules:

- **Scenario carries the languages.** Every localisable field takes an `i18n` block keyed by language code — `briefing.i18n.en`, `questions[].i18n.ja`, `refs[id].i18n.en`, plus a session-level `i18n` for `sector` and `parse`. `doc` (the reply letter skeleton) stays in the request's language; do not translate it. `build_session.py` passes these blocks through to `03_session/data.js` untouched.
- **Same depth, not a summary.** The English/Japanese question is a rewrite of the same interview, not a shorter one: same `claims`, same follow-up, same pushback persona, same drawer citation, same sector-neutral honorific ("the expert" / 「先生」 rather than a default title). If a language block is missing, say so — do not fall back to Korean silently and do not let the expert answer Korean questions in an English session.
- **Assemble in the requester's language.** After an EN/JA interview, `doc.sections` are written in the request's original language from the expert's answers, and `interview_summary.md` keeps the expert's own words with an `EN`/`JA` tag per answer plus the question as the request set it. The reply letter's sentences must be traceable to that original text; never machine-translate a number, name or citation.
- **Character tone survives the switch.** Pitch and rate belong to the character (서진 · 하은 · 도윤), the voice belongs to the language: match a voice by its whole language subtag (`kok-IN` is Konkani, not Korean), keep the same pitch/rate, and fall back to the browser default rather than speaking Korean with English text.
- **Major languages are translated live, with a plan B.** Beyond the four authored languages the studio calls a free key-less translation endpoint (Google first, MyMemory as fallback) and reads the translated sentence with that language's voice. If the network or every endpoint fails, keep the original sentence, say so with a toast, and never present a machine translation as the expert's own words in the reply letter.
- **Requester edits win.** If the requester edits the greeting or a question before issuing the invite, that edited wording is used in every language; never overwrite it with the pre-translated variant.
- **The first screen follows the language too.** The landing page (hero headline and lede, both mode cards with their three steps and output labels, HOW IT WORKS, the panel teaser, the footer) is translated for the same `ko` · `en` · `ja` switch — `index.html` marks those nodes with `data-i18n`/`data-i18n-html` on `start.*` and `foot.line` keys in `i18n.js`. The requester's workspace (send, received, panel) stays in the request's language. When you add a landing sentence, add both `en` and `ja` so the parity check (`qa/lang_logic_check.py`) passes.
- **State the languages in the hand-off.** Tell the requester which language the expert was interviewed in and that the letter is in the request's language, so nobody signs a letter they think was written in the other language.

## Pipeline

Four stages. Each writes a file that the next stage reads; never carry the whole request in context alone.

| Stage | What happens | Output |
|---|---|---|
| 0. Intake | Identify role, request file(s), output form, deadline, fee, and who signs | `manifest.json` |
| 1. Parse | 5 input types → one normalized schema | `01_parsed.json`, `01_parsed.md` |
| 2. Research & scenario | Verify legal/reference basis; generate the opening briefing, Q + GUESS, pushback | `02_scenario.json` |
| 3. Interview | Serve a no-login voice session — Step 0 briefing, then Q.01…Q.N, spoken by the on-screen interviewer; save answers | `03_session/`, `03_answers.json` |
| 4. Assemble | Tone conversion, form filling, bundle, panel comparison, interview summary | `04_output/` |

Working directory for one consultation:

```
.voxconsult/<slug>/
├── manifest.json          # role, requester, form, deadline, fee, signer, tone
├── manifest.json
├── 00_input/              # untouched originals
├── 01_parsed.json         # normalized (consultation_schema.json)
├── 01_parsed.md           # human-readable questions/fields for confirmation
├── 02_scenario.json       # interview scenario + reference drawer
├── 03_session/            # standalone interview app (data.js replaced)
├── 03_invite/             # requester track: invite link, PIN, expiry, reviewed questions
├── 03_answers.json        # answers, follow-ups, per-question seconds
└── 04_output/             # 회신서, 인터뷰정리본, 경력요약서, 수당명세서, panel_compare.md
```

### Stage 0 — Intake

Ask only what the document cannot tell you, in one `AskUserQuestion` batch:

- Role: requester (create the request, review the interview, invite, collect) or responder (answer it).
- Signer identity, affiliation as it must appear, and whether a saved signature image exists.
- Output form: fill the original file, or produce a clean DOCX/PDF when the input was a PDF or plain text.
- Tone: 공문/보고서체, 학술/자문 의견체, 핵심 개조식.

Never invent an affiliation, credential, fee, or registration number. Leave personal identifiers (주민등록번호, 계좌, 주소) blank for the expert to fill.

### Stage 1 — Parse five input types into one schema

```bash
python3 "${CLAUDE_PLUGIN_ROOT}/skills/voxconsult/scripts/ingest.py" \
  --input 00_input/*.hwp 00_input/*.hwpx 00_input/*.docx 00_input/*.pdf 00_input/request.txt \
  --out 01_parsed.json
```

> Installed manually at `~/.claude/skills/voxconsult`? `${CLAUDE_PLUGIN_ROOT}` is not set — use that directory instead: `python3 ~/.claude/skills/voxconsult/scripts/ingest.py`.

The parser extracts text, tables, empty form cells, headings, deadlines and attachments from each format. `.hwp` (binary) needs `hwp5txt` (pyhwp) or a LibreOffice/Hangul conversion; when neither is available the parser stops with an explicit message instead of guessing — ask for a `.hwpx` or `.pdf` copy.

Then normalize into `consultation_schema.json` (see `references/schema-and-parsers.md`). Fields you are unsure about go into `confirm_required[]` instead of being filled by assumption. Show `01_parsed.md` to the requester and confirm the field list before generating questions.

### Stage 2 — Research and build the scenario

Read the request's claims against primary sources with `WebSearch` / `WebFetch`: the cited statute, the current guideline, the earlier consultation it refers to. Record every source with a URL and access date in `refs`. A source you could not open is not a source — drop the claim or mark it `unverified`.

Write `02_scenario.json`:

- `meta`: requester, title, deadline, fee, attachments, expected minutes.
- `briefing` 호칭: the expert's sector ranges across 학계·의료·법조·산업·공공, and only some of them are called 교수. Do not use a sector-bound title such as "교수님" as the default greeting. If the request or expert profile gives a title, use it (`"이하준 교수님"`, `"김 변호사님"`, `"박 실장님"`); if not, open with `"자문위원님"` or `"선생님"`. The same rule applies to every line the session says out loud — greeting, follow-ups and closing.
- `briefing`: what the AI interviewer says **before Q.01** — `greet` (one line, sitting down), `why[]` (two short paragraphs: why this request now, the decision behind it, the deadline), `context[]` (2–3 points already verified, each `{kind, title, text}`), `agenda[]` (the three things the session settles, each `{field, hint}`), `timeNote`, `after` (the line that opens Q.01), `chips[]` (suggested follow-ups), `qa[]` (`{keys[], a}` answers for `배경·자료 더 물어보기`) and `fallback` (what to say when the question runs past the material). Every fact in it must come from `meta`/`refs`/the parsed request — see `references/interview-design.md` §2.
- `briefing.i18n.{en,ja}`, `questions[].i18n.{en,ja}`, `refs[id].i18n.{en,ja}`, session-level `i18n.{en,ja}`: the same content in the interview languages, with `qa[].keys` translated too (the keyword match runs in the interview language). See **Cross-lingual consultation** above.
- `questions[]`: 5–7 items, each with `field` (the form cell it fills), `short`, `brief` (2–3 sentences), `q`, `guess` (a falsifiable hypothesis), `intent`, `refs[]`, `claims[]` (what to extract), `followup` when the answer is likely thin, and `pushback` with a real reviewer persona.
- `refs{}`: the drawer contents — statute article, guideline excerpt, precedent — each with a highlighted phrase and one line on why it matters.
- `doc`: the reply letter skeleton the model will fill from answers in Stage 4.
- `bundle`: career rows and fee rows.

Order questions by conversational logic, not by form order. Every form field must be reachable from at least one question; keep a field→question map in the scenario.

### Stage 3 — Build and run the interview session

```bash
cp -r "${CLAUDE_PLUGIN_ROOT}/skills/voxconsult/assets/session" 03_session
python3 "${CLAUDE_PLUGIN_ROOT}/skills/voxconsult/scripts/build_session.py" \
  --scenario 02_scenario.json --out 03_session/data.js
python3 -m http.server 8787 --directory 03_session
```

- The session opens on **Step 0 · 배경 브리핑**: why the request exists, the 2–3 points already read, the three questions ahead and the minutes. Q.01 stays hidden until the expert presses `네, 이해했습니다 · 첫 질문 시작`.
- The session is a static app: no account, no server-side transcript. A PIN in the invite link is the only gate.
- Speech output uses the browser's Web Speech API; speech input uses the mic plus the browser recognizer when available, otherwise the expert types. Both paths write the same answer field. The TTS utterance `lang` and the recognizer `lang` follow the selected interview language (`ko-KR` / `en-US` / `ja-JP`), and `?lang=en` on the session URL pins it.
- The reference drawer stays closed until the expert asks for a citation.
- Answers autosave to `localStorage`; the expert can download `03_answers.json` at the end, or the requester can collect it from the same device.

For a requester running a panel, generate one `data.js` per expert with a distinct PIN and the same `refs`, then collect each `03_answers.json`.

On the requester track, write the reviewed scenario and the invite to `03_invite/` before sending: `invite.json` (link slug, 6-digit PIN, expiry, invitee label) plus `review.md` (the greeting and question list exactly as the responder will see them). The web prototype shows this as the `응답자가 받을 인터뷰 확인 · 조정` step; the skill must not issue a link whose scenario the requester has not seen.

### Stage 4 — Assemble the reply

After the interview, the model writes `doc.sections` from the answers (not from the request), then runs:

```bash
python3 "${CLAUDE_PLUGIN_ROOT}/skills/voxconsult/scripts/assemble.py" \
  --scenario 02_scenario.json --answers 03_answers.json \
  --tone official --form 00_input/request.hwpx --placeholders 04_output/map.json \
  --out 04_output/
```

- `--tone official|academic|brief` converts the same content. Keep meaning identical; change sentence endings, connectives and structure only.
- `--form` fills the original `.hwpx`/`.docx` in place via `{{token}}` placeholders, preserving fonts, tables and page setup. Never reflow a form the user must submit.
- `--bundle` appends 경력요약서, 수당지급명세서 and a signature block.
- Write `04_output/interview_summary.md` from `03_answers.json`: every question, the expert's answer, the follow-up answer, and the claims extracted. This is the second document the requester receives; it must not contain anything the reply letter does not.
- With several `03_answers.json` files, add `--panel a.json b.json c.json` to produce `panel_compare.md`: agreement by issue, dissent table with attributed quotes, and a neutral synthesis that does not force consensus.

## Quality gates — check before delivering

1. **Coverage**: every required form field is answered or explicitly `해당 없음`; the coverage map shows 100% or a written waiver.
2. **Not a form read-out**: no question is a verbatim copy of a request line. If one is, rewrite it.
3. **Guess is falsifiable**: each `guess` states its basis and can be rejected in one sentence.
4. **Sources separated**: every claim in the output carries `[발언]`, `[문헌]`, `[법령]` or `[AI 보완]`. Numbers, proper nouns and citations are traceable to an answer or an opened source.
5. **Tone matches the requester's world**: plain official Korean, no promotional or emotive filler, no English jargon the requester did not use.
6. **Form untouched**: original fonts, table widths, page setup and field positions survive; print output checked for physical page count and odd/even page numbers.
7. **Signature and identifiers**: only the expert's saved signature is placed; personal identifiers remain blank until the expert fills them.
8. **Opening briefing grounded**: every line in Step 0 traces to `meta`, `refs` or the parsed request, and the greeting addresses the expert by the title the material gives or by a sector-neutral "자문위원님"/"선생님" — never a default "교수님"; `배경·자료 더 물어보기` answers from the same material and says `확인` when it runs out; Q.01 does not appear until the expert starts it.
9. **Human final check**: the expert confirms the assembled document before it is sent. State this in the hand-off.
10. **Requester preview**: the greeting and every question shown to the requester before the invite match what the responder sees, and the edited wording reaches the assembled letter.
11. **Two documents delivered**: the requester receives the reply letter in the original form and the interview summary; the responder receives the reply letter alone. Neither document contains a claim absent from the other.
12. **Cross-lingual integrity**: in an EN/JA session no Korean sentence leaks into the landing page, briefing, question, bubble, drawer or TTS language; the TTS `lang` matches the selected language; the reply letter is in the request's original language with an original-text comparison, and the summary keeps the expert's own words with a language tag.

## Failure modes

| Symptom | Cause | Do this |
|---|---|---|
| `.hwp` parse fails | binary HWP, no `hwp5txt`/office suite | ask for `.hwpx` or `.pdf`; try LibreOffice `--convert-to hwpx` |
| PDF has no text | scanned images | OCR (`ocrmypdf`, `tesseract -l kor`), keep page images for the drawer |
| Form cells not found | merged cells, content controls | read `01_parsed.md` with the requester and mark cells manually |
| Mic or TTS unavailable | browser permission, no voices | fall back to typing; the session must remain usable without audio |
| Answer too thin to fill the cell | expert gave a one-liner | use the follow-up question once, then record `미응답` rather than inventing |
| Tone sounds like AI | long noun phrases, three-item parallelism, no agent | shorten, name the actor, cut adjectives; see `references/interview-design.md` |

## What ships in this skill

```
skills/voxconsult/
├── SKILL.md
├── references/
│   ├── schema-and-parsers.md      # 5 formats → one schema; form filling; outputs
│   └── interview-design.md        # briefing, Q+GUESS, pushback, tone, panel
├── assets/
│   ├── consultation_schema.json   # JSON Schema for 01_parsed.json
│   └── session/                   # standalone voice interview app (reference implementation)
└── scripts/
    ├── ingest.py                  # parse 5 input types
    ├── build_session.py           # scenario → session data.js
    ├── assemble.py                # tone + form + bundle + panel → 04_output/
    └── sync_session_assets.sh     # refresh assets/session from the repo's web/
```
