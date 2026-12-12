# voxconsult

**서면자문을, 10분의 대면 인터뷰로.**

> A written consultation, reimagined as a voice interview — with the two sides kept apart. The requester adds the request, reviews the briefing and questions the responder will hear, and sends a six-digit invite. The responder hears the background first, answers one question at a time, and gets a finished reply letter. The requester receives that letter together with an interview summary.

[![License: MIT](https://img.shields.io/badge/license-MIT-2B4C7E.svg)](LICENSE)
[![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-9A6B32.svg)](https://code.claude.com/docs/en/plugins)
[![Live demo](https://img.shields.io/badge/demo-GitHub%20Pages-2B4C7E.svg)](https://beanalogue.github.io/voxconsult/)

- **웹 앱** — https://beanalogue.github.io/voxconsult/ (설치·가입 없음)
- **클로드 코드 스킬** — `/voxconsult [파일경로]`
- **버전** — v1.0.0 (2026-12-12)

![의뢰자 모드 · 응답자가 받을 인터뷰 확인 (v1.0.0)](qa/readme-requester-review.png)

![수신 결과 · 회신서와 인터뷰 정리본 (v1.0.0)](qa/readme-inbox.png)

---

## 1. 무엇을 하는가

서면자문은 두 번 힘들다.

1. **답하는 사람** — 요청서와 참고자료를 읽고, 컴퓨터 앞에 앉아, 정해진 양식 칸마다 글로 써야 한다. 바쁜 전문가에게 이 노동은 늘 뒤로 밀린다.
2. **묻는 사람** — 답이 모호하거나 칸이 비면 메일로 다시 묻고, 다시 기다린다. 며칠이 핑퐁으로 사라진다.

`voxconsult`는 이 두 지점을 동시에 바꾼다. 요청서를 **AI가 먼저 읽고 배경을 짚어 주며 인터뷰하고**, 답변을 **회신서와 인터뷰 정리본으로 돌려준다.** 응답자는 말만 하면 되고, 의뢰자는 빈칸 없는 회신서를 받는다.

화면은 처음부터 **의뢰자 모드(자문 보내기 · 취합)**와 **응답자 모드(자문 답하기 · 회신)**로 나뉜다. 서로의 진행에 기대지 않고, 각자 필요한 세 단계만 본다.

## 2. 두 가지 형태 — 웹 앱과 클로드 스킬

같은 파이프라인을 공유하지만, **회신서를 만드는 방식이 다르다.** 이 차이를 먼저 아는 것이 중요하다.

| | **웹 앱** (GitHub Pages) | **클로드 코드 스킬** (`/voxconsult`) |
|---|---|---|
| 실행 | 브라우저. 정적 페이지라 서버가 없다 | Claude Code 세션 (Python 3.10+) |
| 입력 | `.hwpx` · `.docx` · `.pdf`(텍스트) · `.txt` · `.md` · `.eml` · 붙여넣은 본문 | `.hwp` · `.hwpx` · `.docx` · `.pdf` · 텍스트 (5종) |
| 바이너리 `.hwp` · 스캔 `.pdf` | 브라우저에서 읽지 못한다. 본문을 붙여넣어 같은 점검을 한다 | `hwp5txt`/LibreOffice 변환, PDF 텍스트 추출(스캔본은 OCR) |
| AI | BYOK(내 API 키)를 연결하면 실제 모델, 키가 없으면 샘플 데모 | 실행 중인 클로드 세션 |
| **회신서** | **요청서의 문항 순서대로 조립한 표준 서신** `.docx` · `.md` · `.txt` | **원본 `.hwpx`/`.docx`의 표·서체·페이지 설정을 유지한 채** `{{token}}` 자리에 기입 |
| 인터뷰 정리본 | O (`.docx`/`.md`/`.txt`) | O (`interview_summary.md`) |
| 초대 | `#invite=` 링크 + 6자리 PIN, 72시간 | `03_invite/invite.json` + `review.md` |
| 취합 | 응답 패키지(`.voxconsult.json`)·응답 코드를 **직접 불러와** 합산 | `03_answers.json`을 모아 `panel_compare.md` 생성 |
| 붙임(경력·수당·서명) | 선택 시 표준 양식으로 붙임 | `--bundle`로 기관 양식에 맞춰 붙임 |

> 웹 앱은 원본 파일의 표와 서체를 건드리지 않는다. 원본 양식에 그대로 채워 넣어야 하는 제출 서류라면 클로드 스킬을 쓴다. 웹 앱의 회신서는 문항 순서와 제목을 맞춘 **새 표준 서신**이다.

## 3. 웹에서 10분 안에 해 보기

https://beanalogue.github.io/voxconsult/

**의뢰자로 해 보기**

1. `의뢰자로 시작` → 샘플 자문(공공정책) 선택
2. 바뀌는 화면: **응답자가 받을 AI 배경 브리핑과 질문 6개** — 첫 인사말을 고치거나 질문을 빼고 더할 수 있다
3. `이 질문으로 초대 링크 발급` → **실제 URL**(`…/voxconsult/#invite=…`, 데모 기준 약 4.3KB)과 **6자리 PIN**. 링크 안에 제목·기관·문서번호·언어·브리핑·질문·가설·가린 요청문·PIN 검증 해시·만료 시각이 압축되어 실리므로 다른 기기에서 그대로 열린다. `새 코드`를 누르면 새 PIN과 새 링크가 발급된다.
4. `수신 결과`의 **응답 패키지 불러오기**에 응답자가 보낸 `.voxconsult.json`(또는 응답 코드)을 넣으면 그 응답이 목록과 패널 취합에 합산된다
5. `응답자 화면 미리 보기` → STEP 0 브리핑 → 인터뷰 → 회신서
6. 상단 `03 회신서 · 인터뷰 받기` 스텝을 눌러 `데모 응답 4건 보기` → **회신서 내려받기(`.docx`/`.md`/`.txt`) · 인터뷰 정리본 · 패널 취합**

**응답자로 해 보기**

1. 받은 초대 링크를 열면 **PIN 입력 화면**이 먼저 뜬다(맞으면 인터뷰, 틀리면 남은 횟수를 알려 주고 5회에서 잠근다). `응답자로 시작`에서 `PIN 482913`으로도 들어갈 수 있다.
2. **STEP 0 배경 브리핑** — `🔊 배경 설명 듣기`, `배경·자료 더 물어보기`
3. `네, 이해했습니다 · 첫 질문 시작` → 말로 답하기(마이크) 또는 타이핑 → 회신서 조립 → 검수·내려받기
4. 회신서 화면 오른쪽 **의뢰자에게 보내기** → `.voxconsult.json` 내려받기 또는 응답 코드 복사

의뢰자 모드에서 초대를 발급한 뒤 응답자 모드로 오면, 방금 고친 질문과 인사말이 그대로 열린다. 인터뷰를 마치면 그 회신서가 의뢰자 `수신 결과`에 `방금 도착`으로 올라간다.

## 4. 주요 기능

### 4.1 STEP 0 배경 브리핑 → 한 문항씩

스튜디오는 바로 질문하지 않는다. AI 인터뷰어가 마주 앉아 **배경·취지, 미리 읽은 맥락 2~3개, 오늘 여쭐 핵심 3가지와 소요 시간**을 먼저 브리핑하고, 응답자가 `첫 질문 시작`을 누를 때 Q.01이 열린다. 배경·자료 질문은 같은 검증 자료 안에서만 답하고, 자료 밖으로 나가면 `확인`이라고 말한다.

- 문항마다 **사실 → 쟁점 → 왜 지금 이 질문인지**를 2~3문장으로 붙이고, 검증 가능한 **AI 가설**을 한 줄 단다.
- 참고자료 서랍은 평소 닫혀 있고, 응답자가 원문을 요청할 때만 연다.
- 실제 심사자 페르소나로 **세션당 두 번까지 반박**한다. “더 자세히”는 반박이 아니다.
- 출처는 `[발언]` · `[문헌]` · `[법령]` · `[AI 보완]`으로 나눈다. 숫자와 고유명사는 확인 없이 만들지 않는다.
- 인터뷰어는 **서진**(차분한 진행자) · **하은**(명쾌한 분석가) · **도윤**(친근한 대담자) 중 고른다. 캐릭터는 `idle`(호흡·눈 깜박임) · `speaking`(입 모양·음성 웨이브) · `listening`(끄덕임) · `thinking`(시선·점)으로 움직이고, 목소리·속도를 캐릭터별로 저장한다(`localStorage`).

### 4.2 네 개 국어 화면·음성, 그 밖의 13개 언어는 실시간 번역

- 화면과 음성은 **한국어 KO · English EN · 日本語 JA · 中文 ZH** 네 언어로 1:1 대응한다(`data-i18n`). 상단 언어를 누르면 지금 화면이 즉시 그 언어로 바뀌고, 인터뷰 중에 바꿔도 말풍선·질문·다음 음성부터 적용된다.
- 모바일 크롬(안드로이드)에는 `en-US`·`ja-JP`·`zh-CN` 시스템 음성이 없는 경우가 많다. 그래서 데모의 고정 대사는 **`edge-tts`로 미리 만든 원어민 MP3 432개(약 14MB, `docs/audio/`)**를 문장 해시로 찾아 먼저 재생하고, 대본에 없는 문장만 `speechSynthesis`로 넘긴다.
- 캐릭터 옆 `목소리 · 속도`는 **언어 / 음성 / 속도** 세 칸이다. 언어 목록은 ① 추천(현재 페이지 언어 + 나머지 인터뷰 언어 3개) ② **주요국 언어 13종**(Bahasa Indonesia · Bahasa Melayu · Tiếng Việt · ไทย · Español · Français · Deutsch · Italiano · Português · Русский · العربية · हिन्दी · Türkçe)뿐이다. 기기에 콘카니·웨일스어 같은 마이너 음성이 수십 개 깔려 있어도 목록에 나오지 않는다(언어 코드 화이트리스트, `kok-IN`을 `ko`로 오인하지 않도록 언어 서브태그 전체를 비교).
- 주요국 언어를 고르면 그 언어로 **즉석 번역**해 말풍선에 띄우고 그 언어 음성으로 읽는다. 번역 경로는 ① `translate.googleapis.com/translate_a/single` → ② `clients5.google.com/translate_a/t` → ③ `api.mymemory.translated.net` 순서이고, 첫 성공 응답을 문장 단위 `Map` 캐시에 담는다. 모두 실패하면 원문을 그대로 표시하고 토스트로 알린다.
- 번역은 **그 대사만** 외부 무료 번역 API로 보낸다. 답변 내용·이름·PIN은 보내지 않는다. 네 언어만 쓰면 이 호출이 아예 없다.
- 영어·일본어·중국어로 인터뷰를 마쳐도 **회신서는 요청서 원문 언어로 조립**된다. 회신서 화면에는 `한국어 회신서 + English 인터뷰` 배지와 **원문 대조 미리보기**(요청서가 던진 질문 ↔ 응답자가 말한 원문)가 붙는다.

### 4.3 결과물 — 회신서와 인터뷰 정리본

- 회신서는 브라우저에서 **실제 Word 파일**로 만든다. OOXML 패키지(`[Content_Types].xml` · `word/document.xml` · `word/styles.xml`)를 직접 조립하고 ZIP(무압축)으로 묶는다. CDN·외부 라이브러리 없이 오프라인에서도 만들어지고, 다시 열어 `python-docx`로 읽히는 것을 검수했다.
- `.md` · `.txt`도 같은 내용으로 함께 내려받는다. `인쇄 / PDF`는 브라우저 인쇄를 그대로 쓴다.
- **인터뷰 정리본**은 문항별 발언·보완 답변·논지를 담는다. 회신서 문장의 근거가 여기에 남고, 의뢰자는 `수신 결과`에서 두 문서를 함께 본다.
- 붙임(경력요약서 · 수당지급명세서 · 서명란)은 화면 오른쪽 토글로 켜고 끈다. 주민등록번호·주소·계좌·실제 서명 이미지는 넣지 않는다.

### 4.4 개인정보 룰 베이스 마스킹

요청서를 넣으면 **AI보다 먼저, 브라우저 안에서** 개인정보를 가린다.

| 지금 자동으로 가려지는 것 (정형 4종) | 예 |
|---|---|
| 휴대전화·유선전화 | `010-1234-5678` → `010-****-5678` |
| 이메일 | `hong@example.kr` → `h***@example.kr` |
| 주민등록번호 | `900101-1234567` → `900101-1******` |
| 카드번호 | `1234-5678-9012-3456` → `**** **** **** 3456` |

- 방식은 **정규표현식 기반 룰 베이스**다. 마스킹을 위해 원문을 외부 서버나 AI로 보냈다가 돌려받는 과정이 없다. `detectPII()`가 4개 규칙으로 찾고, 겹치는 구간은 한 번만 처리한다.
- 가린 본문만 AI로 보낸다. 원문은 이 브라우저 밖으로 나가지 않는다.
- **한계** — 계좌번호, 상세주소, 본문 속 이름, 여권·외국인등록번호, 사업자번호처럼 **비정형이거나 형식이 다양한 정보는 아직 걸러지지 않는다.** 20,000자까지만 읽고, 붙여넣은 본문도 같은 규칙을 적용한다. 비정형 개인정보 탐지(사전·형태소·모델 보조)와 사용자 지정 규칙은 추후 개선 항목이다.
- `.pdf`(텍스트 레이어가 있는 PDF)와 바이너리 `.hwp`, 스캔 PDF는 서로 다르다. 텍스트 PDF는 아래 4.8처럼 브라우저에서 바로 읽고, **스캔 PDF·바이너리 `.hwp`는 본문을 붙여넣으면** 같은 규칙이 실제로 돈다. 스캔 PDF를 넣으면 데모 본문으로 넘기지 않고 "스캔 PDF(텍스트 레이어 없음)라 본문을 직접 붙여넣어 주세요"라고 안내한다.

### 4.5 AI 연결(BYOK) — 무엇이 어디로 가는가

상단 `AI 연결`에서 **제공자 · 모델 · API 키**를 넣으면 실제 모델이 붙는다. 키를 비우면 지금까지처럼 샘플 데모로 돈다.

| 제공자 | 호출 | 비고 |
|---|---|---|
| Gemini · Google AI Studio | `generativelanguage.googleapis.com` | 요청 본문에 `store=false`를 넣어 대화 저장을 끈다 |
| OpenAI | `api.openai.com` | 사용한 만큼 내 계정에 과금 |
| Anthropic · Claude | `api.anthropic.com` | `anthropic-dangerous-direct-browser-access` 헤더를 함께 보낸다 |
| **커스텀 · OpenAI 호환** | 내가 지정한 `baseUrl` (기본 `http://localhost:11434/v1`) | Ollama·vLLM·LM Studio 등. 키 없이 `baseUrl`+`model`만으로 동작 |

- **전송 구조** — 브라우저가 고른 제공자의 엔드포인트로 **직접** POST한다. voxconsult 중계 서버는 애초에 없다. 나가는 것은 **가린 본문, 질문, 답변, 문항별 지시문**뿐이고, 받는 것은 JSON(브리핑·질문·가설 / 후속 확인 / 회신서 초안)이다.
- **키 보관** — 기본은 `sessionStorage`(탭을 닫으면 사라짐). `이 기기에 저장`을 켜면 `localStorage`에 남는다. 키는 그 브라우저 밖으로 나가지 않는다.
- **모델 이름은 상수로 박지 않았다.** 제공자가 모델을 단종시키면 입력란에서 바꾸면 된다. 연결 실패는 이유(401 키 거부 · 404 모델명 · 429 한도 · CORS/네트워크)와 함께 보여 주고 `다시 시도 / 데모로 계속`을 고르게 한다.
- **기밀 자문이라면 로컬 LLM을 권한다.** `커스텀(OpenAI 호환)`에 Ollama 주소를 넣으면 내 PC 안에서만 처리된다.
  - Ollama가 이 사이트 주소를 허용해야 한다: `OLLAMA_ORIGINS=https://beanalogue.github.io ollama serve` (로컬 파일로 열었다면 `file://` 출처도 함께).
  - https 페이지에서 `http://localhost` 호출은 브라우저가 막는다(혼합 콘텐츠). 그때는 **https 터널 주소**(예: Tailscale/Cloudflare 터널)를 `baseUrl`에 넣거나, 파일을 내려받아 로컬에서 연다.
  - 외부 API를 쓰는 순간 그 본문은 제공자에게 간다. 대외비·개인정보가 섞인 자문은 로컬 LLM이나 클로드 스킬(자료가 세션 안에 머문다) 쪽이 맞다.

### 4.6 무서버 초대 링크와 응답 취합

- `이 질문으로 초대 링크 발급`은 **`https://beanalogue.github.io/voxconsult/#invite=<deflate+base64url>`** 를 만든다. `#` 뒤 프래그먼트는 서버로 전송되지 않는다. 링크에는 `title · org · docNo · lang · persona · briefing · questions · hypotheses · 가린 요청문(1,600자) · PIN 검증 해시(솔트+SHA-256) · 72시간 만료`가 들어간다(데모 기준 약 4.3KB).
- 저장소가 빈 다른 브라우저/기기에서 그 링크를 열면 PIN 입력 화면이 뜨고, 6자리가 맞아야 인터뷰가 열린다. 틀리면 남은 횟수를 알려 주고 화면에서는 5회에서 잠근다. 링크를 연 것만으로는 아무것도 저장되지 않는다.
- **PIN의 성격을 분명히 해 둔다.** PIN은 링크 안에 솔트+SHA-256 해시로만 실리고 화면에서 5회로 제한되지만, 6자리 숫자이고 해시 계산에 필요한 솔트가 링크에 함께 있으므로 **링크를 가진 사람이 직접 계산하면 알아낼 수 있다.** 암호학적 보호가 아니라, 실수로 열거나 어깨너머로 보는 일을 줄이는 잠금장치다. 기밀 자료는 링크와 PIN을 다른 경로로 보내고, 더 확실해야 하면 클로드 스킬처럼 파일을 직접 주고받는 쪽이 맞다.
- 인터뷰를 마치면 **응답 패키지**(`.voxconsult.json`)를 내려받거나 **응답 코드**로 복사해 보낸다. 자동으로 오가지는 않는다 — 메일·메신저로 건네고, 의뢰자가 `수신 결과`에서 **직접 불러온다**(중복은 무시).
- 불러온 응답은 의뢰자 브라우저의 `localStorage`에 남고 `불러온 응답 지우기`로 삭제한다. 응답자의 답변은 그 기기 밖으로 나가지 않는다.

### 4.7 패널 취합

한 기관이 5~10명에게 같은 요청서를 돌릴 때, 문항별로 응답을 모아 **2명 이상이 모두 답했고 답변이 실제로 겹칠 때(단어 겹침 0.4 이상)만 합의**로 표시하고, 1명뿐이면 `단일 응답`으로 둔다. 평균으로 뭉개지 않고, 이견은 **발언자 귀속 인용**으로 남긴다. 무응답과 반대를 구분하고, 2차 라운드가 필요한 항목을 표시한다.

### 4.8 PDF는 텍스트 레이어를 브라우저에서 직접 읽는다

- `pdf.js` 3.11.174(Apache-2.0)를 `web/vendor/pdfjs/`에 번들해 `docs/`와 스킬 사본에 함께 넣는다. 본체(`pdf.min.js`)와 워커(`pdf.worker.min.js`) 모두 **같은 출처**에서 받으므로 CDN도, PDF 업로드도 없다. 렌더링·평가는 쓰지 않고 `disableEval` 성격의 `isEvalSupported: false`로 텍스트만 뽑는다.
- 드롭한 PDF는 `getTextContent()`로 페이지별 텍스트를 모아 y좌표로 줄을 묶고, 항목 사이 간격이 글자 높이의 14%를 넘을 때만 띄어쓴다. 한국어 PDF에서 음절마다 띄어쓰기가 생기는 일 없이 `임상시험 계획 승인`처럼 붙어 나온다.
- 한도는 **앞 30페이지 · 20,000자**다. 문서 절단 여부는 화면에 따로 알리지 않는다.
- **스캔 PDF(텍스트 레이어 없음, `text.trim().length < 20`)는 읽은 척하지 않는다.** 데모 요청서로 넘기지 않고 드롭존 아래에 "스캔 PDF(텍스트 레이어 없음)입니다 — 본문을 직접 붙여넣어 주세요"를 띄우고, 붙여넣기 칸으로 안내한다(브라우저 내 OCR 없음). 암호가 걸렸거나 손상된 PDF도 같은 자리에 "PDF 본문을 읽지 못했습니다"로 안내한다.
- 추출한 본문은 기존과 똑같이 **4종 PII 마스킹 → 가린 본문만 AI로** 흘러간다. 검수는 `qa/pdf_e2e.py`가 한국어·영어 PDF, 스캔 PDF, 암호 PDF, 4개 국어 문구를 로컬과 라이브에서 확인한다.

## 5. 개인정보와 보안

**데이터 흐름 3단계 — 화면에서 그대로 보여 준다**

1. **브라우저 로컬 파싱** — `.hwpx`/`.docx`는 압축 안의 문서 XML(`word/document.xml`, `Contents/section*.xml`)을 `DecompressionStream`으로 직접 풀어 텍스트만 읽고, `.pdf`는 pdf.js로 텍스트 레이어만 뽑고, `.txt`/`.md`/`.eml`/`.csv`는 그대로 읽는다. 파일은 업로드하지 않는다.
2. **민감정보 비식별** — 위 4종 규칙으로 가린 뒤 질문을 만든다.
3. **AI · 세션 종료** — BYOK로 가린 본문만 제공자에게 가거나, 키가 없으면 데모로 돈다. 답변은 서버에 저장하지 않고, 탭을 닫으면 세션이 사라진다.

| 저장되는 것 | 남지 않는 것 |
|---|---|
| BYOK 키(선택 시 `localStorage`, 기본 `sessionStorage`) | 요청서 원문 (서버 없음) |
| 언어·캐릭터·목소리 설정 | 초대 링크를 열었을 때의 대화·답변 (탭을 닫으면 사라짐) |
| 의뢰자가 **불러온** 응답 목록 (지우기 버튼으로 삭제) | PIN 원문 (링크에는 솔트+SHA-256 해시만) |

**알아 둘 한계**

- **음성 인식**은 브라우저의 Web Speech API를 쓴다. Chrome 등 일부 브라우저는 마이크 오디오를 **제공자 서버에서** 처리할 수 있다. 오디오가 기기 밖으로 나가면 안 되는 자문이라면 마이크 대신 **타이핑**으로 답한다(두 경로 모두 같은 답변 칸에 들어간다).
- 주요국 언어 실시간 번역은 그 대사만 무료 번역 API로 보낸다. 네 언어(KO·EN·JA·ZH)만 쓰면 외부 호출이 없다.
- 데모의 기관·인물·법령 인용은 **모두 가상의 샘플**이다.
- 전문가에게 **계정을 만들게 하지 않는다.** 6자리 PIN, 72시간 만료, 5회 시도 제한.
- 주민등록번호·계좌·주소 같은 민감 정보는 **모델이 채우지 않는다.** 최종 양식에서 전문가가 직접 넣는다.

## 6. 클로드 코드 스킬 (`/voxconsult`)

원본 양식에 그대로 채워야 할 때 쓴다.

### 설치

```bash
# 1) 플러그인 (권장)
/plugin marketplace add beanalogue/voxconsult
/plugin install voxconsult@voxconsult

# 2) 수동
git clone https://github.com/beanalogue/voxconsult.git
cp -r voxconsult/skills/voxconsult ~/.claude/skills/voxconsult
```

### 사용

```bash
# 응답자(답하는 사람) — 받은 요청서로 회신서까지
/voxconsult ~/Downloads/자문요청서.hwpx --role responder
/voxconsult ~/Downloads/개정안_검토요청.pdf --role responder --out 회신서.docx
/voxconsult "아래 요청으로 자문 회신서를 만들어 줘: …" --role responder

# 의뢰자(묻는 사람) — 요청서 해부, 인터뷰 확인, 초대, 수신·취합
/voxconsult ~/Downloads/자문요청서.hwpx --role requester
/voxconsult panel ./03_answers/ --out 04_output/
```

스킬은 먼저 네 가지만 확인한다 — **역할**(의뢰자/응답자) · **출력**(원본 양식에 기입/독립 회신서) · **초대**(응답자 수·PIN·만료) · **서명·소속**.

### 파이프라인

```
① 파싱      5종 입력 → consultation_schema.json (01_parsed.json)
② 리서치    법령·지침·선례 확인 → 브리핑 + Q + GUESS 시나리오 (02_scenario.json)
③ 확인·인터뷰  의뢰자: 브리핑·질문 검수 → 초대 (03_invite/)
             응답자: STEP 0 브리핑 → Q.01~Q.N (03_session/, 03_answers.json)
④ 조립      톤 변환 → 원본 양식 기입 → 회신서 + 인터뷰 정리본 (04_output/)
⑤ 수신·취합  의뢰자: 회신서·정리본 수신함 → 패널 합의/이견 (panel_compare.md)
```

### 지원 입력 (스킬)

| 형식 | 읽기 | 쓰기(회신) |
|---|---|---|
| `.hwpx` | 표·문단·빈칸·각주 | **원본 칸에 기입** + PDF 미리보기 |
| `.hwp` | `hwp5txt`(pyhwp) 또는 한글/LibreOffice 변환 | `.hwpx` 변환본에 기입 |
| `.docx` / `.doc` | 문단·표·콘텐츠 컨트롤 | **원본 칸에 기입** |
| `.pdf` | 텍스트·레이아웃 (스캔본은 OCR) | 독립 `회신서.docx` + `.pdf` |
| 텍스트 / 메일 | 번호·요청 문형으로 구조화 | `회신서.docx` + 붙여넣기용 텍스트 |

`.hwp` 바이너리는 표준 라이브러리로 읽을 수 없다. `hwp5txt`가 없으면 조용히 빈 문서를 만들지 않고 변환본을 요청한다. 스캔 PDF는 `ocrmypdf` + `tesseract -l kor`가 필요하다.

### 전달 전 품질 게이트

1. **Coverage** — 모든 필수 칸이 답변 또는 `해당 없음`으로 채워졌는가
2. **설문 대독 금지** — 요청서 문장을 그대로 묻지 않았는가
3. **가설 반증 가능** — 각 가설이 한 문장으로 반박될 수 있는가
4. **출처 분리** — 모든 주장에 `[발언]`·`[문헌]`·`[법령]`·`[AI 보완]`이 붙었는가
5. **양식 보존** — 원본 서체·표 너비·페이지 설정·칸 위치가 살아 있는가
6. **서명·식별자** — 저장된 서명만 넣고, 주민번호·계좌는 비워 두었는가
7. **두 문서** — 의뢰자에게 회신서와 인터뷰 정리본, 응답자에게 회신서. 한쪽에만 있는 주장이 없는가
8. **언어 무결성** — EN/JA/ZH 세션에 한국어 문장이 새지 않았는가

자세한 규칙은 [`skills/voxconsult/references/interview-design.md`](skills/voxconsult/references/interview-design.md), 파싱·기입은 [`skills/voxconsult/references/schema-and-parsers.md`](skills/voxconsult/references/schema-and-parsers.md).

## 7. 다국어 정리

| | 요청서 · 회신서 | 인터뷰 |
|---|---|---|
| **언어** | 요청서 **원문 언어** | 응답자가 고른 언어 — KO · EN · JA · ZH + 주요국 언어 13종 |
| **바뀌는 것** | 문서 양식·문항 번호·내용 | 첫 화면, STEP 0, `Q.01~`, 가설, 참고자료 카드, 말풍선, 음성, 음성 인식 언어 |
| **유지되는 것** | — | 캐릭터 톤(피치·속도), 근거 구분 체계, 무로그인 PIN |

의뢰자가 미리보기에서 고친 인사말·질문은 언어를 바꿔도 **고친 문장이 그대로** 쓰인다(자동 번역본으로 덮어쓰지 않는다).

## 8. 저장소 구조

```
voxconsult/
├── .claude-plugin/
│   ├── plugin.json               # 플러그인 매니페스트 (v1.0.0)
│   └── marketplace.json          # 마켓플레이스 정의
├── skills/voxconsult/
│   ├── SKILL.md                  # /voxconsult 본체 (4단계 파이프라인)
│   ├── references/
│   │   ├── schema-and-parsers.md # 5종 파싱 · 양식 기입 · 출력
│   │   └── interview-design.md   # 브리핑 · Q+GUESS · 반박 · 톤 · 패널
│   ├── assets/
│   │   ├── consultation_schema.json
│   │   └── session/              # 무로그인 음성 인터뷰 웹앱 (코드만, 음성은 빈 manifest)
│   └── scripts/
│       ├── ingest.py
│       ├── build_session.py
│       ├── assemble.py
│       └── sync_session_assets.sh
├── web/                          # 웹앱 개발 원본
│   └── vendor/pdfjs/             # pdf.js 3.11.174 (Apache-2.0) — PDF 텍스트 추출
├── docs/                         # GitHub Pages 빌드 (web/ + audio)
├── qa/                           # 검수 스크립트와 스크린샷
└── tools/build_voice_audio.py    # edge-tts 음성 재생성
```

`web/`을 고치면 `bash skills/voxconsult/scripts/sync_session_assets.sh`로 `docs/`와 `skills/.../assets/session/`에 반영한다(스킬 사본은 음성 없이 빈 manifest를 둔다).

## 9. 검수

```bash
# 첫 화면 4개 국어 + 390px 오버플로 + 콘솔 에러
python3 qa/landing_check.py
# 사전 키 누락 (ko·en·ja·zh 1:1)
python3 qa/i18n_key_check.py
# 화면 전 구간 + 회신서 .docx 실물 확인
python3 qa/v100_check.py          # --live 로 라이브 검수
# 음성·번역 (Chromium + 가짜 음성 기기)
python3 qa/voice_check.py
# BYOK 어댑터 단위 검사 (키 없이)
python3 qa/byok_unit.py
# 두 브라우저 초대 E2E
python3 qa/invite_e2e.py
# PDF 텍스트 추출 → PII 마스킹 → 질문 생성 (스캔 PDF·암호 PDF 분기 포함)
python3 qa/pdf_samples.py && python3 qa/pdf_e2e.py   # --live 로 라이브 검수
```

음성 재생성: `python3 tools/build_voice_audio.py --langs ko,en,ja,zh` (edge-tts + ffmpeg, 24 kbps mono).

## 10. 요구 사항

- **웹 앱** — 최신 Chromium/Safari. 음성은 Web Speech API(있으면)와 타이핑을 함께 제공한다. `DecompressionStream`이 없는 브라우저에서는 `.docx`/`.hwpx` 본문을 읽지 못하므로 붙여넣기로 안내한다. PDF 텍스트 추출은 페이지에 번들된 pdf.js가 하므로 별도 설치가 필요 없다.
- **스킬** — Python 3.10+, `python-docx`, `pymupdf`(`pip install python-docx pymupdf`). `.hwp`는 `pyhwp` 또는 한글/LibreOffice, 스캔 PDF는 `ocrmypdf` + `tesseract -kor`.

## 11. 로드맵

- [ ] 비정형 개인정보(계좌·주소·이름) 탐지 보강과 사용자 지정 마스킹 규칙
- [ ] HWPX 표 셀 자동 좌표 인식률 개선 (병합 셀)
- [ ] 세션 답변의 서버 없는 P2P 전달 (의뢰자 취합 자동화)
- [ ] 수당명세서 세무 서식 프리셋 (기관별)
- [ ] 영문 자문서(consulting letter) 톤
- [ ] 패널 2차 라운드 자동 생성

## 12. 라이선스

MIT. 기여는 이슈와 PR로. 새 입력 형식은 `ingest.py`의 `READERS`에 추가하고, 스키마를 바꿀 때는 `consultation_schema.json`과 두 참고문서를 함께 고친다.
