# voxconsult

**서면자문을, 10분의 대면 인터뷰로.**

> Written consultation, reimagined as a voice interview — with the two sides kept apart. The requester uploads the request, reviews the briefing and questions the responder will hear, and sends a six-digit invite. The responder hears the background first, answers one question at a time, and gets the requester's own form back, filled in. The requester receives that reply letter together with an interview summary.

[![License: MIT](https://img.shields.io/badge/license-MIT-2B4C7E.svg)](LICENSE)
[![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-9A6B32.svg)](https://code.claude.com/docs/en/plugins)
[![Live demo](https://img.shields.io/badge/demo-GitHub%20Pages-2B4C7E.svg)](https://beanalogue.github.io/voxconsult/)

- **웹 데모** — https://beanalogue.github.io/voxconsult/
- **클로드 코드 스킬** — `/voxconsult [파일경로]`

![의뢰자 모드 · 응답자가 받을 인터뷰 확인](qa/two-desktop-03-review.png)

![수신 결과 · 회신서와 인터뷰 정리본](qa/two-desktop-10-inbox.png)

---

## 왜 필요한가

서면자문은 두 번 힘들다.

1. **답하는 사람** — 요청서와 참고자료를 읽고, 컴퓨터 앞에 앉아, 정해진 양식 칸마다 글로 써야 한다. 바쁜 전문가에게 이 노동은 늘 뒤로 밀린다.
2. **묻는 사람** — 답이 모호하거나 칸이 비면 메일로 다시 묻고, 다시 기다린다. 며칠이 핑퐁으로 사라진다.

`voxconsult`는 이 두 지점을 동시에 바꾼다. 요청서를 **AI가 먼저 읽고 배경을 짚어 주며 인터뷰하고**, 답변을 **원본 양식 그대로** 돌려준다. 응답자는 말만 하면 되고, 의뢰자는 빈칸 없는 회신서를 받는다.

화면은 처음부터 **의뢰자 모드(자문 보내기 · 취합)**와 **응답자 모드(자문 답하기 · 회신)**로 나뉜다. 서로의 진행에 기대지 않고, 각자 필요한 세 단계만 본다.

## 웹 데모 둘러보기

https://beanalogue.github.io/voxconsult/

**의뢰자로 해 보기**

1. `의뢰자로 시작` → 샘플 자문(공공정책) 선택
2. 바뀌는 화면: **응답자가 받을 AI 배경 브리핑과 질문 6개** — 첫 인사말을 고치거나 질문을 빼고 더할 수 있다
3. `이 질문으로 초대 링크 발급` → `vox.consult/i/…` 링크와 **PIN 482913**
4. `응답자 화면 미리 보기` → STEP 0 브리핑 → 인터뷰 → 회신서
5. 돌아와 `데모 응답 4건 보기` 또는 `수신 결과` → **회신서 · 인터뷰 정리본** · 패널 취합

**응답자로 해 보기**

1. `응답자로 시작` → `PIN 482913` 입력 후 `인터뷰 입장`, 또는 받은 요청서 파일을 올리고 `인터뷰 준비`
2. **STEP 0 배경 브리핑** — `🔊 배경 설명 듣기`, `배경·자료 더 물어보기`
3. `네, 이해했습니다 · 첫 질문 시작` → 말로 답하기(마이크) 또는 타이핑 → 회신서 조립 → 검수·내려받기

의뢰자 모드에서 초대를 발급한 뒤 응답자 모드로 오면, 방금 고친 질문과 인사말이 그대로 열린다. 인터뷰를 마치면 그 회신서가 의뢰자 `수신 결과`에 `방금 도착`으로 올라간다.

## 기존 인터뷰 스킬과 무엇이 다른가

`interview-me` 계열 클로드 스킬은 “AI가 질문해 생각을 끌어낸다”는 점에서 훌륭하지만, 결과물이 마크다운 요약문이고 입력은 열린 프로젝트 폴더다.

| | 일반 `interview-me` 스킬 | **voxconsult** |
|---|---|---|
| 입력 | 폴더·코드·주제 | **HWP · HWPX · DOCX · PDF · 메일 본문** |
| 진행 | 터미널에서 1문 1답 타이핑 | **무로그인 웹 + 음성(TTS/STT)**, 이동 중 10분 |
| 질문 | 주제 기반 | **요청서의 기입 칸을 역산**한 Q + AI 가설 + 배경 브리핑 |
| 언어 | 한국어 | **요청서는 원문 언어, 인터뷰는 KO·EN·JA·ZH** — 언어가 달라도 같은 깊이 |
| 반박 | 개발자 관점 | **IRB 위원·평가위원·저널 리뷰어·규제 실무자** 페르소나 |
| 출구 | `SPEC.md` | **원본 양식 회신서 + 경력요약서 + 수당명세서 + 서명** |
| 여러 명 | 없음 | **패널 취합** — 공통 합의 vs 쟁점별 이견 |

## 두 개의 독립 트랙

voxconsult는 **묻는 사람(의뢰자)**과 **답하는 사람(응답자)**의 화면과 결과물을 나눠 둡니다. 한쪽만 쓰고 끝낼 수도 있습니다.

| | 의뢰자 모드 · 자문 보내기 · 취합 | 응답자 모드 · 자문 답하기 · 회신 |
|---|---|---|
| **1. 넣기** | 자문요청 서류 (`.hwp` · `.hwpx` · `.docx` · `.pdf` · 텍스트) | 받은 초대 링크·6자리 PIN, 또는 받은 요청서 직접 업로드·붙여넣기 |
| **2. 하기** | 응답자가 받을 **AI 배경 브리핑 + 인터뷰 질문을 미리 확인·조정**하고 초대 링크·PIN 발송 | **STEP 0 배경 브리핑**(🔊 듣기 · 추가 질문) → 말/글로 약 10분 인터뷰 — **KO · EN · JA · ZH** 중 고른 언어로 |
| **3. 얻기** | **원본 양식 그대로의 회신서 + 인터뷰 정리본** 수신 (여러 명이면 패널 취합) | 요청받은 **원본 서면자문 양식 그대로** 채워진 회신서 완성·검수·내려받기 |

- 의뢰자는 링크를 보내기 전에 브리핑 첫 인사말과 질문을 고치고 빼고 더할 수 있습니다. 그 수정이 응답자 화면과 회신서 문항에 그대로 반영됩니다.
- 응답자는 계정을 만들지 않습니다. 6자리 PIN 하나로 들어오고, 답변은 그 기기에만 남습니다.
- 의뢰자가 받는 두 문서는 **회신서(원본 양식)**와 **인터뷰 정리본(문항별 발언·보완·논지)**입니다. 회신서 문장의 근거가 정리본에 남습니다.

## 다국적 전문가 · 인터뷰 언어 전환 (KO · EN · JA · ZH)

서면자문은 국내 기관만 하는 일이 아니다. 국제 공동연구, 해외 학회 자문, 외국인 전문가 패널에서는 **묻는 쪽의 언어와 답하는 쪽의 언어가 다르다**. voxconsult는 그 둘을 분리한다.

| | 요청서 · 회신서 | 인터뷰 |
|---|---|---|
| **언어** | 요청서 **원문 언어**(한국어) | 응답자가 고른 **인터뷰 언어** — `한국어 KO` · `English EN` · `日本語 JA` · `中文 ZH` |
| **바뀌는 것** | 문서 양식·서체·문항 번호 그대로 | **첫 화면**(히어로·두 트랙 비교·HOW IT WORKS·패널 안내), STEP 0 브리핑(취지·맥락·핵심 3가지·버튼), `Q.01~` 질문·AI 가설·참고자료 카드, 인터뷰어 이름/역할/소개와 `“ … ”` 말풍선 대사, **음성**(내장 원어민 음성 · `ko-KR`/`en-US`/`ja-JP`/`zh-CN`)과 **음성 인식** 언어 |
| **유지되는 것** | — | 캐릭터별 톤(피치·속도), 말풍선 타이핑·모션, 근거 구분 체계, 무로그인 PIN |

- 상단의 `인터뷰 언어 KO·EN·JA·ZH`를 누르면 **지금 화면이 즉시** 그 언어로 바뀐다. 인터뷰 중에 바꿔도 말풍선·질문·다음 음성부터 바로 적용된다.
- **첫 화면도 같은 언어로 바뀐다.** 히어로 헤드라인·서브 설명, 모드 카드 2종과 3단계 설명, 받는 결과물 라벨, HOW IT WORKS, 패널 안내, 푸터까지 KO·EN·JA·ZH 완역이라, 외국인 전문가가 링크를 열자마자 자기 언어로 안내받는다(문구는 `i18n.js`의 `start.*`·`foot.line` 키).
- 의뢰자 작업 화면(`자문 보내기`·`수신 결과`·`패널 취합`)은 요청서 원문 언어(한국어)로 유지된다 — 첫 화면에서 언어를 바꿔 들어가도 의뢰자 화면은 한국어다.
- 응답자는 자기 기기에서 언어를 고르고, 초대 링크에 `?lang=en`을 붙여 언어를 고정할 수도 있다.
- 영어·일본어로 인터뷰를 마쳐도 **공식 회신서는 요청서 원문 언어(한국어)로 조립**된다. 회신서 화면에는 `한국어 회신서 + English 인터뷰` 배지와 **원문 대조 미리보기**(요청서가 던진 질문 ↔ 응답자가 말한 원문)가 붙고, 의뢰자 `수신 결과`의 인터뷰 정리본에도 `EN`/`JA` 표시가 남는다.
- 의뢰자가 미리보기에서 고친 인사말·질문은 언어를 바꿔도 **고친 문장이 그대로** 쓰인다(자동 번역본으로 덮어쓰지 않는다).
- 데모에는 4개 시나리오(공공정책·학술연구·산업규제·붙여넣은 요청문)의 EN·JA 번역이 모두 들어 있다. 스킬은 같은 자리에 `i18n` 블록을 채운다.

```jsonc
// 02_scenario.json — 언어별 블록 (요청서 doc은 원문 언어 그대로 둔다)
{
  "briefing": { "greet": "자문위원님, …", "why": ["…"],
                "i18n": { "en": { "greet": "Good afternoon. …", "why": ["…"] },
                          "ja": { "greet": "こんにちは。…", "why": ["…"] } } },
  "questions": [ { "id": "q1", "q": "…",
                   "i18n": { "en": { "q": "…" }, "ja": { "q": "…" } } } ],
  "refs": { "ref1": { "label": "…", "i18n": { "en": { "label": "…" } } } }
}
```

## 음성 엔진 — 내장 원어민 음성 + 기기 음성

모바일 크롬(안드로이드)에는 `en-US`·`ja-JP`·`zh-CN` 시스템 음성이 없는 경우가 많습니다. 그 상태에서 `speechSynthesis`는 기본 음성(한국어)으로 번역문을 읽어, 언어를 바꿔도 한국어 발음으로 읽히는 것처럼 들립니다.

- **내장 음성 우선** — 데모 시나리오의 고정 대사(브리핑·질문·피드백·배경 Q&A·인터뷰어 샘플)는 `edge-tts`로 언어별 원어민 음성 MP3를 미리 만들어 `web/audio/`에 넣고, 문장 해시로 찾아 먼저 재생합니다(`audio/manifest.js`). 대본에 없는 문장(응답자가 쓴 글 등)은 `speechSynthesis`로 넘어갑니다.
- **음성 선택은 항상 이긴다** — 드롭다운은 ① 현재 인터뷰 언어 음성을 위에, ② 다른 언어 시스템 음성(인도네시아어·중국어·스페인어 등)을 아래에 모두 보여 줍니다. 무엇을 고르든 그 즉시 `u.voice`·`u.lang`으로 적용되고, 내장 MP3는 그 선택을 덮지 않습니다. 음성 인식 언어도 고른 음성의 `lang`을 따르므로, Bahasa Indonesia를 고르면 듣기도 `id-ID`가 됩니다.
- **언어를 바꾸면** 다른 언어로 고른 음성은 '자동(내장 음성)'으로 돌아갑니다.
- **재생성** — `python3 tools/build_voice_audio.py --langs ko,en,ja,zh` (edge-tts + ffmpeg, 24 kbps mono). 432문장 · 13 MB. 스킬 사본(`skills/.../assets/session/`)은 코드만 싣고 빈 manifest를 두어 브라우저 음성으로 폴백합니다.
- **검수** — `python3 qa/voice_check.py` (실제 Chromium + 가짜 음성 기기): 언어별 내장 음성 매칭, 드롭다운 그룹, 선택 즉시 적용, 인식 언어, 언어 전환 시 초기화.

## 설치

### 1) 클로드 코드 플러그인 (권장)

```bash
/plugin marketplace add beanalogue/voxconsult
/plugin install voxconsult@voxconsult
```

설치 후 `/voxconsult`가 `/` 메뉴에 나타난다. 업데이트는 `/plugin update voxconsult`.

### 2) 수동 설치

```bash
git clone https://github.com/beanalogue/voxconsult.git
mkdir -p ~/.claude/skills
cp -r voxconsult/skills/voxconsult ~/.claude/skills/voxconsult
```

개발 중에는 복사 대신 심볼릭 링크를 써도 된다.

```bash
ln -s "$(pwd)/voxconsult/skills/voxconsult" ~/.claude/skills/voxconsult
```

### 3) 웹 데모만 보기

```bash
git clone https://github.com/beanalogue/voxconsult.git
cd voxconsult
python3 -m http.server 8787 --directory docs
# http://localhost:8787
```

## 사용

```bash
# 응답자(답하는 사람) — 받은 요청서로 회신서까지
/voxconsult ~/Downloads/자문요청서.hwpx --role responder
/voxconsult ~/Downloads/개정안_검토요청.pdf --role responder --out 회신서.docx
/voxconsult "아래 요청으로 자문 회신서를 만들어 줘: …" --role responder

# 의뢰자(묻는 사람) — 요청서 해부, 인터뷰 확인, 초대 링크, 수신·취합
/voxconsult ~/Downloads/자문요청서.hwpx --role requester
/voxconsult panel ./03_answers/ --out 04_output/
```

스킬은 먼저 네 가지만 확인한다.

1. **역할** — 의뢰자(요청·확인·취합)인가, 응답자(답변·회신)인가
2. **출력** — 원본 양식에 기입할지, 독립 회신서(DOCX/PDF)를 만들지
3. **초대** — 응답자 수, 초대 링크·PIN, 만료 시간
4. **서명·소속** — 문서에 들어갈 표기와 저장된 서명 이미지 유무

그다음 두 트랙이 같은 파이프라인을 공유한다.

```
① 파싱      5종 입력 → consultation_schema.json (01_parsed.json)
② 리서치    법령·지침·선례 확인 → 브리핑 + Q + GUESS 시나리오 (02_scenario.json)
③ 확인·인터뷰  의뢰자: 브리핑·질문 검수 → 초대 링크 (03_invite/)
             응답자: STEP 0 브리핑 → Q.01~Q.N (03_session/, 03_answers.json)
④ 조립      톤 변환 → 원본 양식 기입 → 회신서 + 인터뷰 정리본 (04_output/)
⑤ 수신·취합  의뢰자: 회신서·정리본 수신함 → 패널 합의/이견 (panel_compare.md)
```

## 지원 입력

| 형식 | 읽기 | 쓰기(회신) |
|---|---|---|
| `.hwpx` | 표·문단·빈칸·각주 | **원본 칸에 기입** + PDF 미리보기 |
| `.hwp` | pyhwp(`hwp5txt`) 또는 한글/ LibreOffice 변환 | `.hwpx` 변환본에 기입 |
| `.docx` / `.doc` | 문단·표·콘텐츠 컨트롤 | **원본 칸에 기입** |
| `.pdf` | 텍스트·레이아웃 (스캔본은 OCR) | 독립 `회신서.docx` + `.pdf` |
| 텍스트 / 메일 | 번호·요청 문형으로 구조화 | `회신서.docx` + 붙여넣기용 텍스트 |

`.hwp` 바이너리는 표준 라이브러리로 읽을 수 없다. `hwp5txt`가 없으면 조용히 빈 문서를 만들지 않고, 변환본을 요청한다.

## 인터뷰 설계 원칙

- **설문 대독 금지** — 요청서 문장을 그대로 묻지 않는다. 복사해서 답할 수 있는 질문은 다시 쓴다.
- **직군 중립 호칭** — 자문위원은 학계·의료·법조·산업·공공 어디에나 있다. “교수님”을 기본값으로 쓰지 않고, 요청서·전문가 프로필에 지정된 호칭이 있으면 그것을, 없으면 “자문위원님” 또는 “선생님”을 쓴다.
- **의뢰자 사전 검수** — 링크를 보내기 전에 의뢰자가 브리핑 첫 인사말과 질문을 보고 고칠 수 있다. 의뢰자가 고친 문장은 응답자 화면·회신서 문항과 어긋나지 않아야 한다.
- **마주 앉은 인터뷰어** — 응답자 화면에는 AI 인터뷰어가 캐릭터로 앉아 있다. **서진**(차분한 진행자) · **하은**(명쾌한 분석가) · **도윤**(친근한 대담자) 중 고르고, 캐릭터마다 맞춰 둔 목소리·속도를 스튜디오에서 바꾸거나 미리 들어 본다(`localStorage` 저장). 첫 인사, 질문, 꼬리 질문, 논지·반박 피드백은 캐릭터의 `“ … ”` 말풍선 대사로 나오고, 캐릭터는 `idle`(호흡·눈 깜박임) · `speaking`(입 모양·음성 웨이브) · `listening`(끄덕임) · `thinking`(시선·점)으로 움직인다. 음성 합성이 없는 브라우저에서도 말풍선 타이핑·진행 하이라이트·모션은 그대로 돈다.
- **2단계 진입** — 스튜디오는 바로 질문하지 않는다. AI 인터뷰어가 마주 앉아 **배경·취지, 미리 읽은 맥락 2~3개, 오늘 여쭐 핵심 3가지와 소요 시간**을 먼저 브리핑하고, 응답자가 `첫 질문 시작`을 누를 때 Q.01이 열린다. 배경·자료 질문은 같은 검증 자료 안에서만 답한다.
- **2~3문장 배경 브리핑** — 문항마다 사실 → 쟁점 → 왜 지금 이 질문인지. 그 이상은 읽지 않는다.
- **Q + AI 가설** — 검증 가능한 가설을 한 줄 붙인다. 맞으면 3초에 넘어가고, 틀리면 한 문장으로 고친다.
- **참고자료 서랍** — 평소엔 닫혀 있다. 응답자가 “그 조문 원문이요” 할 때만 연다.
- **2차 반박** — 실제 심사자 페르소나로 세션당 두 번까지. “더 자세히”는 반박이 아니다.
- **출처 분리** — `[발언]` · `[문헌]` · `[법령]` · `[AI 보완]`. 숫자와 고유명사는 확인 없이 만들지 않는다.
- **톤 3종** — 공문/보고서체 · 학술/자문 의견체 · 핵심 개조식. 의미는 그대로, 문장만 바꾼다.
- **두 문서 함께** — 응답자에게는 원본 양식 회신서를, 의뢰자에게는 회신서와 문항별 인터뷰 정리본을 함께 건넨다. 응답자는 회신서를 최종 검수·서명한 뒤 내려받는다.
- **언어 분리** — 인터뷰 언어(응답자)와 회신서 언어(요청서 원문)를 섞지 않는다. 응답 원문은 정리본에 남기고, 회신서 문장은 요청서 언어로 조립한 뒤 원문 대조로 근거를 보여 준다.

자세한 규칙은 [`skills/voxconsult/references/interview-design.md`](skills/voxconsult/references/interview-design.md).

## 패널 취합

한 기관이 5~10명에게 같은 요청서를 돌릴 때, 응답마다 PIN이 다른 링크를 만들고 `03_answers.json`을 모으면:

- 쟁점별 **합의 / 이견**과 응답률
- 이견은 **발언자 귀속 인용**으로 (평균으로 뭉개지 않음)
- 무응답과 반대를 구분
- 2차 라운드가 필요한 항목 표시

```bash
python3 skills/voxconsult/scripts/assemble.py \
  --scenario 02_scenario.json --panel panel/a.json panel/b.json panel/c.json \
  --out 04_output/
```

## 저장소 구조

```
voxconsult/
├── .claude-plugin/
│   ├── plugin.json               # 플러그인 매니페스트
│   └── marketplace.json          # 마켓플레이스 정의
├── skills/voxconsult/
│   ├── SKILL.md                  # /voxconsult 본체 (4단계 파이프라인)
│   ├── references/
│   │   ├── schema-and-parsers.md # 5종 파싱 · 양식 기입 · 출력
│   │   └── interview-design.md   # 브리핑 · Q+GUESS · 반박 · 톤 · 패널
│   ├── assets/
│   │   ├── consultation_schema.json
│   │   └── session/              # 무로그인 음성 인터뷰 웹앱 (레퍼런스 구현)
│   └── scripts/
│       ├── ingest.py
│       ├── build_session.py
│       ├── assemble.py
│       └── sync_session_assets.sh
├── web/                          # 웹앱 개발 원본
├── docs/                         # GitHub Pages (web/와 동일, 범용 샘플만)
└── qa/                           # 1440px · 390px 검수 스크린샷
```

## 개인정보와 보안

- 전문가에게 **계정을 만들게 하지 않는다.** 6자리 PIN 초대 링크, 72시간 만료, 세션당 1회.
- 음성·답변은 기본적으로 **전문가 기기 안에** 머문다. 서버 음성인식을 쓸 경우 녹음 전에 알리고 전사 후 오디오를 지운다.
- 주민등록번호·계좌·주소 같은 민감 정보는 **모델이 채우지 않는다.** 최종 양식에서 전문가가 직접 넣는다.
- 요청서 파일을 사용자 모르게 외부 서비스로 보내지 않는다. 파싱은 로컬, 리서치는 개인정보가 없는 질의만.
- 데모의 기관·인물·법령 인용은 **모두 가상의 샘플**이다.

## 요구 사항

- Python 3.10+
- `python-docx`, `pymupdf` (권장) — `pip install python-docx pymupdf`
- `.hwp` 지원 시 `pyhwp` 또는 한글/LibreOffice
- 스캔 PDF OCR 시 `ocrmypdf` + `tesseract -kor`
- 웹 세션: 최신 Chromium/Safari. 음성은 Web Speech API(있으면)와 텍스트 입력을 함께 제공한다.

## 로드맵

- [ ] HWPX 표 셀 자동 좌표 인식률 개선 (병합 셀)
- [ ] 세션 답변의 서버 없는 P2P 전달 (의뢰자 취합 자동화)
- [ ] 수당명세서 세무 서식 프리셋 (기관별)
- [ ] 영문 자문서(consulting letter) 톤
- [ ] 패널 2차 라운드 자동 생성

## 라이선스

MIT. 기여는 이슈와 PR로. 새 입력 형식은 `ingest.py`의 `READERS`에 추가하고, 스키마를 바꿀 때는 `consultation_schema.json`과 두 참고문서를 함께 고친다.
