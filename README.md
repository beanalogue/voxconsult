# voxconsult

**서면자문을, 10분의 대면 인터뷰로.**

> Written consultation, reimagined as a voice interview. `voxconsult` reads the request and its references, briefs the expert in two or three sentences, asks one question at a time with a tentative hypothesis attached, then assembles the answers back into the requester's own form — reply letter, career summary, fee statement and signature block.

[![License: MIT](https://img.shields.io/badge/license-MIT-2B4C7E.svg)](LICENSE)
[![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-9A6B32.svg)](https://code.claude.com/docs/en/plugins)
[![Live demo](https://img.shields.io/badge/demo-GitHub%20Pages-2B4C7E.svg)](https://beanalogue.github.io/voxconsult/)

- **웹 데모** — https://beanalogue.github.io/voxconsult/
- **클로드 코드 스킬** — `/voxconsult [파일경로]`

![인터뷰 스튜디오](docs/assets/studio-desktop.png)

---

## 왜 필요한가

서면자문은 두 번 힘들다.

1. **답하는 사람** — 요청서와 참고자료를 읽고, 컴퓨터 앞에 앉아, 정해진 양식 칸마다 글로 써야 한다. 바쁜 전문가에게 이 노동은 늘 뒤로 밀린다.
2. **묻는 사람** — 답이 모호하거나 칸이 비면 메일로 다시 묻고, 다시 기다린다. 며칠이 핑퐁으로 사라진다.

`voxconsult`는 이 두 지점을 동시에 바꾼다. 요청서를 **AI가 먼저 읽고 배경을 짚어 주며 인터뷰하고**, 답변을 **원본 양식 그대로** 돌려준다. 전문가는 말만 하면 되고, 의뢰자는 빈칸 없는 회신서를 받는다.

## 기존 인터뷰 스킬과 무엇이 다른가

`interview-me` 계열 클로드 스킬은 “AI가 질문해 생각을 끌어낸다”는 점에서 훌륭하지만, 결과물이 마크다운 요약문이고 입력은 열린 프로젝트 폴더다.

| | 일반 `interview-me` 스킬 | **voxconsult** |
|---|---|---|
| 입력 | 폴더·코드·주제 | **HWP · HWPX · DOCX · PDF · 메일 본문** |
| 진행 | 터미널에서 1문 1답 타이핑 | **무로그인 웹 + 음성(TTS/STT)**, 이동 중 10분 |
| 질문 | 주제 기반 | **요청서의 기입 칸을 역산**한 Q + AI 가설 + 배경 브리핑 |
| 반박 | 개발자 관점 | **IRB 위원·평가위원·저널 리뷰어·규제 실무자** 페르소나 |
| 출구 | `SPEC.md` | **원본 양식 회신서 + 경력요약서 + 수당명세서 + 서명** |
| 여러 명 | 없음 | **패널 취합** — 공통 합의 vs 쟁점별 이견 |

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
/voxconsult ~/Downloads/자문요청서.hwpx
/voxconsult ~/Downloads/개정안_검토요청.pdf --out 회신서.docx
/voxconsult "아래 요청으로 자문 회신서를 만들어 줘: …"   # 메일 본문 붙여넣기
```

스킬은 먼저 세 가지만 확인한다.

1. **역할** — 의뢰자(요청·취합)인가, 전문가(응답)인가
2. **출력** — 원본 양식에 기입할지, 독립 회신서(DOCX/PDF)를 만들지
3. **서명·소속** — 문서에 들어갈 표기와 저장된 서명 이미지 유무

그다음 4단계로 진행한다.

```
① 파싱      5종 입력 → consultation_schema.json (01_parsed.json)
② 리서치    법령·지침·선례 확인 → Q + GUESS 시나리오 (02_scenario.json)
③ 인터뷰    무로그인 음성 세션 — Step 0 배경 브리핑 → Q.01~Q.N (03_session/, 03_answers.json)
④ 조립      톤 변환 → 원본 양식 기입 → 경력·수당·서명 (04_output/)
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
- **2단계 진입** — 스튜디오는 바로 질문하지 않는다. AI 인터뷰어가 마주 앉아 **배경·취지, 미리 읽은 맥락 2~3개, 오늘 여쭐 핵심 3가지와 소요 시간**을 먼저 브리핑하고, 전문가가 `첫 질문 시작`을 누를 때 Q.01이 열린다. 배경·자료 질문은 같은 검증 자료 안에서만 답한다.
- **2~3문장 배경 브리핑** — 문항마다 사실 → 쟁점 → 왜 지금 이 질문인지. 그 이상은 읽지 않는다.
- **Q + AI 가설** — 검증 가능한 가설을 한 줄 붙인다. 맞으면 3초에 넘어가고, 틀리면 한 문장으로 고친다.
- **참고자료 서랍** — 평소엔 닫혀 있다. 전문가가 “그 조문 원문이요” 할 때만 연다.
- **2차 반박** — 실제 심사자 페르소나로 세션당 두 번까지. “더 자세히”는 반박이 아니다.
- **출처 분리** — `[발언]` · `[문헌]` · `[법령]` · `[AI 보완]`. 숫자와 고유명사는 확인 없이 만들지 않는다.
- **톤 3종** — 공문/보고서체 · 학술/자문 의견체 · 핵심 개조식. 의미는 그대로, 문장만 바꾼다.
- **전문가 최종 검수** — 조립된 문서는 전문가가 확인한 뒤 발송한다.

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
