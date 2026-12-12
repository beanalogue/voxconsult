# voxconsult — QA 검수 기록

## v0.5.1 — 실제 BYOK · 무서버 초대 링크 · 응답 취합 (2026-12-12)

- **대상**: `web/` = `docs/`(GitHub Pages)
- **라이브**: https://beanalogue.github.io/voxconsult/?v=0.5.1
- **재현**:
  - `python3 qa/invite_e2e.py --live --shots` — 의뢰자 발급 → 시크릿 브라우저 입장 → 회신서 `.docx` → 응답 패키지 → 의뢰자 불러오기·패널 취합 → 390px
  - `python3 qa/byok_unit.py` — 제공자 4종 요청 빌더/파서, 오류 문구, JSON 추출, 프롬프트 언어·PII 마스킹, 저장소, 스텁 LLM으로 실제 UI 통과
  - `python3 qa/lang_v051.py --live --shots` — 새 화면 4개 국어 + 390px 넘침
  - `python3 qa/v05_check.py --live --shots` — v0.5 기존 여정 회귀
- **결과**: **전부 통과** (아래 표)

| 항목 | 기준 | 결과 |
|---|---|---|
| 초대 링크 | `#invite=` 해시, 다른 브라우저에서 열림 | **통과** — 데모 기준 4.2KB, `z.`(deflate) 토큰 |
| PIN | 6자리, 틀리면 거부·5회 잠금 | **통과** — 틀린 PIN에 `4회 남음` 안내, 맞으면 세션 열림 |
| 새 코드 | 새 PIN + 새 링크 | **통과** — PIN·링크 모두 바뀌고 새 링크로 입장 |
| 응답 패키지 | `.voxconsult.json` + 응답 코드 | **통과** — 6문항·회신서 6섹션 담김, 코드 1.8KB |
| 의뢰자 불러오기 | 파일·코드 모두, 중복 무시 | **통과** — `응답 1건을 불러왔습니다` / `이미 불러온 응답입니다` |
| 패널 취합 | 문항별 응답·합의/이견 | **통과** — 1명이면 `단일 응답`, 2명 이상이면 겹침 0.4 이상만 합의 |
| BYOK 제공자 4종 | URL·헤더·본문 형태 | **통과** — Gemini `store:false`, OpenAI Bearer, Anthropic 브라우저 헤더, 커스텀 `/v1/chat/completions` |
| BYOK 실패 안내 | 401·404·429·5xx·CORS 한국어 안내 + 데모 폴백 | **통과** — 401 카드 → `다시 시도`(네트워크 안내) → `데모로 계속`(데모 6문항) |
| 개인정보 | 모델에 가린 값만 전달 | **통과** — 프롬프트에 `010-****-5678`, 원문 전화·이메일 미포함 |
| AI 생성 | 브리핑·질문·가설·후속 확인·회신서(문체별) | **통과** — 스텁 LLM으로 `review_questions 3`, `hypo 2`, `reflect`, `letter.source=ai`, 문체를 바꾸면 학술체 초안을 모델이 다시 씀(`tone=academic`, `-한다`) |
| 빈 키 | 네트워크 호출 0, 데모 동작 | **통과** — `__calls 0`·데모 6문항 |
| 4개 국어 | 새 화면에 한국어 UI 0건 | **통과** — BYOK 모달·초대 카드·불러오기·패키지 카드·게이트 |
| 390px | 가로 넘침 0px | **통과** — 초대 카드·게이트·수신함·패널(표는 카드 안에서 스크롤) |
| v0.5 회귀 | 기존 8회 주행 | **통과** — 실패 0건, `.docx` 재개봉 확인 |

증거: `qa/v051-live-*.png`, `qa/v051-local-*.png`, `qa/invite_report_live.json`, `qa/byok_report_live.json`, `qa/lang_report_v051_live.json`

**남은 한계**
- 브라우저에서 읽는 요청서는 `.txt`·`.md`·`.docx`·`.hwpx`·붙여넣기다. 이진 `.hwp`와 `.pdf`는 텍스트 추출이 없어 샘플 본문으로 폴백한다(데모 안내 문구로 표시).
- 회신서 `.docx`는 앱의 표준 서신 서식으로 조립된다. 요청서 원본 표·서체를 그대로 채우는 것은 클로드 스킬(`/voxconsult`)의 몫이다.
- 초대 링크는 72시간 만료·5회 PIN 제한이지만, 링크 자체가 유일한 열쇠다(전달 경로의 보안은 사용자 몫).

## v0.5.0 — 상용 SaaS급 사용성·디자인·보안 (2026-12-12)

- **대상**: `web/` = `docs/`(GitHub Pages) = `skills/voxconsult/assets/session/` (md5 일치)
- **라이브**: https://beanalogue.github.io/voxconsult/?v=0.5.0
- **재현**: `LD_LIBRARY_PATH=/workspace/.chromelibs/root/usr/lib/x86_64-linux-gnu python3 qa/v05_check.py --live --shots` (로컬은 `--live` 없이)
- **결과**: **통과** — 4개 언어 × (1440×900, 390×844) = 8회 주행, 실패 0건, 콘솔 에러 0건, 가로 넘침 0px
- **기록**: `qa/v05_report_live.json` · 스크린샷 `qa/v05-live-*.png`

| 항목 | 기준 | 결과 |
|---|---|---|
| 콘솔·페이지 에러 | 0건 | **0건** (4개 언어 × 2 폭) |
| 가로 넘침 | 0px | **0px** (진입·인테이크 후·03 스텝·수신함·패널) |
| 첫 진입 단계 집중 | 01만 펼침, 02·03 접힘 | **통과** (8/8) |
| 샘플 선택 → 인테이크 3단계 | 체크리스트 3단계 진행 후 02 열림 | **통과** |
| PII 배너 | 감지 3건 · 비식별 값 표시 | **통과** (`02-****-1234` · `s***@example.kr` · `880312-1******`) |
| 보안 모달 | 상단·배지·푸터에서 열림, Esc 닫힘 | **통과** |
| 실제 다운로드 | `.docx`(ZIP + word/document.xml) · `.md` · `.txt` | **통과** — 회신서 8.6KB, 인터뷰 정리본 11.3KB, 수신함 회신서 8.2KB. 라이브에서 받은 `.docx`를 `python-docx`로 다시 열어 문단 17개·표 1개·`Title` 스타일·서명란까지 확인 |
| 03 스텝 접근 | 레일에서 열림, 데모 응답 4건 | **통과** |
| 혼용 언어 | EN·JA·ZH 의뢰자 화면에 한국어 UI 0건 | **통과** (문서 본문·인명·파일명은 요청서 원문 언어로 유지) |

스크린샷(리포지토리 보관 21장 — 검증 시에는 4개 언어 × 2폭 50장을 모두 캡처해 확인):
`v05-live-pii-{ko,en,ja,zh}-1440.png`, `v05-live-security-{ko,en,ja,zh}-1440.png`,
`v05-live-intake-{ko,en,ja,zh}-390.png`, `v05-live-step3-ko-1440.png`, `v05-live-step3-en-390.png`,
`v05-live-inbox-{ko,en,ja,zh}-{1440|390}.png`, `v05-live-panel-ko-1440.png`,
`v05-live-output.png`, `v05-live-inbox-doc.png`.


- **일자**: 2026-12-11
- **대상**: `web/` (개발 원본) = `docs/` (GitHub Pages 배포본)
- **방법**: 로컬 HTTP 서버 + Playwright Chromium, 실제 클릭·입력으로 전 화면 통과
- **재현**: `python3 qa/two_track_check.py` (로컬) · `python3 qa/live_two_track_check.py` (라이브) — Chromium 라이브러리 경로가 필요한 환경은 `LD_LIBRARY_PATH` 지정. 2026-12-11 이전 기록은 그 시점의 `qa/run_qa.py`·`qa/run_opening_qa.py`로 재현한다.

## 1. 검수 항목과 결과

| 항목 | 기준 | 결과 |
|---|---|---|
| 콘솔 에러 | 0건 | **0건** |
| 실패한 네트워크 요청 | 0건 | **0건** (Pretendard·Noto Serif KR CDN 포함) |
| 데스크톱 1440×900 | 시작·스튜디오·서랍·분석·회신서·패널 렌더 | **통과** |
| 모바일 390×844 | 시작·스튜디오·서랍·회신서 렌더 | **통과** |
| 가로 스크롤 | 0px | **0px** |
| 폰트 적용 | 질문=Noto Serif KR, UI=Pretendard | 확인 (`hero font` = Noto Serif KR …) |
| 역할 전환 | 의뢰자 ↔ 전문가 패널 전환 | 통과 |
| 5종 입력 UI | HWP·HWPX·DOCX·PDF·TEXT 안내 + 드래그&드롭 | 통과 |
| 샘플 1클릭 | 3개 프리셋 → 스튜디오 진입 | 통과 |
| 음성 읽기(🔊) | Web Speech API, 미지원 시 무해 | 통과 (무음 환경에서 예외 없음) |
| 음성 입력 시뮬레이션 | 녹음 상태 → 전사 → 텍스트 입력 | 통과 |
| 꼬리질문/반박 | 답변 제출 후 프로브 표시 | 통과 (2차 반박 · 페르소나 표기) |
| Coverage Map | 문항별 진행·퍼센트 갱신 | 통과 (1/6 → 17% → …) |
| 참고자료 서랍 | 닫힘 기본, 열기·탭·하이라이트·인용 삽입 | 통과 |
| 톤 전환 | 공문/학술/개조식 3종 | 통과 (의미 유지, 문장만 변경) |
| 묶음 토글 | 경력·수당·서명 3종 표시 | 통과 (표 2개 + 서명란) |
| 복사/내려받기/인쇄 | 클립보드·HTML 저장·`window.print()` | 통과 (데모 한계는 화면에 명시) |
| 패널 취합 | 합의/이견·응답률·귀속 인용 | 통과 (4개 쟁점) |

## 2. 스크린샷

| 파일 | 화면 |
|---|---|
| `qa/desktop-01-start.png` | 시작 · 의뢰자 (1440) |
| `qa/desktop-01b-expert.png` | 시작 · 전문가 PIN 입장 (1440) |
| `qa/desktop-02-studio.png` | 인터뷰 스튜디오 (1440) |
| `qa/desktop-03-drawer.png` | 참고자료 서랍 펼침 (1440) |
| `qa/desktop-04-analysis.png` | 답변 제출 · 논지 추출 · 꼬리질문 (1440) |
| `qa/desktop-05-output.png` | 회신서 · 공문체 (1440) |
| `qa/desktop-06-output-bundle.png` | 회신서 · 개조식 + 경력·수당·서명 묶음 (1440) |
| `qa/desktop-07-panel.png` | 패널 취합 (1440) |
| `qa/mobile-01-start.png` | 시작 (390) |
| `qa/mobile-02-studio.png` | 스튜디오 (390) |
| `qa/mobile-03-drawer.png` | 서랍 (390) |
| `qa/mobile-04-output.png` | 회신서 (390) |

배포본 README용 이미지: `docs/assets/landing-desktop.png`, `studio-desktop.png`, `output-desktop.png`, `landing-mobile.png`, `studio-mobile.png`.

## 3. 스킬 스크립트 검증

| 스크립트 | 입력 | 결과 |
|---|---|---|
| `ingest.py` | `.txt` · `.docx` · `.hwpx` · `.pdf` 4종 동시 | 4/4 판독 (PDF `partial`), 기한·자문료 추출, 문항 5개 구조화, `confirm_required` 3건 |
| `build_session.py` | `02_scenario.json` + `03_answers.json` | `data.js` 생성, 6문항, PIN 135790 반영 |
| 세션 앱 | 생성된 `data.js`로 `web/` 실행 | 스튜디오 자동 진입, 제목·PIN·질문 일치, 콘솔 에러 0 |
| `assemble.py` | 공문체·개조식, `--bundle` | `회신서.md` + `회신서.docx` (+ 붙임 표 2개) |
| `assemble.py --form` | `{{f1}}` 토큰이 든 `.hwpx` | 토큰 0개 잔존, ZIP 구조 유지 |
| `assemble.py --panel` | 응답 3건 | 쟁점별 합의/이견 + 귀속 인용 표 |

테스트 산출물은 저장소 밖(`scratch/voxconsult-test/`)에서 만들었으며 저장소에는 포함하지 않았다.

## 4. 알려진 한계 (데모)

- 웹 데모는 **실제 파일을 파싱하지 않는다.** 업로드 UI는 예시 시나리오로 이어지며, 화면에 그 사실을 표시한다. 실제 파싱은 스킬의 `ingest.py`가 담당한다.
- 음성은 **브라우저 Web Speech API**에 의존한다. 음성이 없는 환경에서는 텍스트 입력으로 동일하게 진행된다.
- 복사/내려받기는 데모에서 HTML·텍스트로 동작한다. 실제 `.hwpx`/`.docx` 생성은 `assemble.py`가 수행한다.
- 법령 발췌는 **데모용 요약**이며, 스킬은 실행 시 원문을 확인해 `verified` 표시를 남긴다.
- 인물·기관은 모두 가상이다.

## 5. 결론

- 데스크톱·모바일에서 레이아웃 깨짐 없음, 콘솔 에러 0건, 실패 요청 0건.
- 시작 → 인터뷰 → 서랍 → 분석 → 회신서 → 패널까지 **한 흐름으로 실제 조작 검수 완료**.
- GitHub Pages 배포본(`docs/`)은 `web/`과 동일 파일이며, 배포 후 라이브 URL에서 재확인한다.

## 6. 라이브 배포 검증 (GitHub Pages)

- **URL**: https://beanalogue.github.io/voxconsult/ — **HTTP 200**
- **저장소**: https://github.com/beanalogue/voxconsult (public, `main` / `docs`)
- **Pages**: Deploy from a branch · `main` · `/docs` · HTTPS 적용
- **배포본 재검수** (Playwright, 실제 네트워크):
  - 1440×900: 시작 → 샘플 프리셋 → 스튜디오 → 답변 제출 → 회신서
  - 390×844: 시작 → 스튜디오
  - 콘솔 에러 **0건**, 실패 요청 **0건**, 가로 스크롤 0px
  - 폰트 확인: `Noto Serif KR` ✓, `Pretendard Variable` ✓ (CDN 로드)
- **증거**: `qa/live-desktop-start.png`, `qa/live-desktop-studio.png`, `qa/live-desktop-analysis.png`, `qa/live-desktop-output.png`, `qa/live-mobile-start.png`, `qa/live-mobile-studio.png`

## 7. Step 0 배경 브리핑 추가 검수 (2026-12-11)

전문가 피드백: "들어가자마자 Q.01로 들어간다. 원래는 자문지를 읽고 배경·취지를 먼저 설명하며 인터뷰처럼 진행하는 것."

- **변경**: 스튜디오 진입 시 `STEP 0 · 배경 브리핑` — ① 자문이 요청된 배경과 취지 ② AI가 미리 읽은 맥락 2~3개 ③ 오늘 여쭐 핵심 세 가지와 소요 시간. `네, 이해했습니다 · 첫 질문 시작 →`을 눌러야 Q.01이 열린다.
- **상호작용**: `배경 설명 듣기`(Web Speech API, 다시 누르면 정지) · `배경·자료 더 물어보기`(추천 질문 칩 + 텍스트 + 음성 입력, 읽어 둔 자료 범위에서만 답변).
- **샘플 3종 + 붙여넣기**: 공공정책·학술/연구·산업/규제 각각 고유 브리핑과 후속 Q&A 은행, 자료가 없는 붙여넣기 요청은 그 사실을 먼저 밝히는 브리핑.
- **검수**: `python3 qa/run_opening_qa.py` — 데스크톱 1440 / 모바일 390에서 ① 진입 시 Q.01·답변창 비노출 ② 칩·텍스트 질문 응답 ③ 시작 후 Q.01 전환 ④ 3종 프리셋 ⑤ 콘솔 에러 0 · 가로 스크롤 0px. **전 항목 통과, 콘솔 에러 0건.**
- **라이브 재확인** (배포 후 실제 URL): 동일 항목 통과, 브리핑·후속 답변·Q.01 전환 확인. 증거: `qa/live-desktop-opening.png`, `qa/live-desktop-opening-ask.png`, `qa/live-desktop-q01.png`, `qa/live-desktop-opening-research.png`, `qa/live-desktop-opening-industry.png`, `qa/live-mobile-opening.png`, `qa/live-mobile-opening-ask.png`, `qa/live-mobile-q01.png`.

## 8. 호칭·문구 범용성 전수 점검 (2026-12-11)

사용자 피드백: "교수님이라고 하니까 좀 그렇다, 범용성이 떨어지잖아. 꼭 교수님만 자문을 받는 것도 아니잖아."

- **문제 위치**: STEP 0 배경 브리핑의 첫 줄 `greet`가 세 샘플 모두 "교수님, 안녕하십니까"로 고정돼 있었다. 자문위원의 직군이 학계로 전제된 문구.
- **수정**: `web/data.js` · `docs/data.js` · `skills/voxconsult/assets/session/data.js`의 3개 프리셋(공공정책·학술/연구·산업/규제) 인사를 **"자문위원님, 안녕하십니까"**로 교체. 호칭이 없던 붙여넣기(자료 없음) 시나리오도 "자문위원님, 안녕하십니까"로 맞췄다. `sync_session_assets.sh`로 스킬 자산 동기화.
- **규칙 명문화**: 자문위원의 직군(학계·의료·법조·산업·공공)이 다양하므로 '교수님' 등 특정 직군 호칭을 기본값으로 쓰지 않는다. 요청서·전문가 프로필에 지정된 호칭이 있으면 그것을, 없으면 '자문위원님' 또는 '선생님'을 쓴다. — `SKILL.md`(Stage 2 `briefing` · 품질 게이트 8), `references/interview-design.md` §2, `README.md`(인터뷰 설계 원칙)에 반영.
- **전수 검색**: `교수님` 잔존 0건. 남은 "교수"는 샘플 인물의 직위(이하준 교수·경력요약서)와 예시 본문(학회지·한의약)으로, 예시 사례로서 유지.
- **라이브 확인** (https://beanalogue.github.io/voxconsult/, 배포 커밋 `7d5d09c` → 최종 `66b49b1`): 세 프리셋과 붙여넣기(자료 없음) 경로 모두 STEP 0 인사가 "자문위원님, 안녕하십니까"로 표시됨 — 캐시 없는 새 브라우저 컨텍스트로 실측, 페이지 에러 0건. 증거: `qa/live-greeting-honorific.png`(공공정책), `qa/live-greeting-industry.png`(산업/규제), `qa/universal-desktop-01-opening.png`(로컬 1440 전체 화면).
- **검수**: `qa/run_opening_qa.py`를 로컬 Chromium(`LD_LIBRARY_PATH=/workspace/work/chromedeps/root/usr/lib/x86_64-linux-gnu`)으로 재실행 — 데스크톱 1440·모바일 390에서 STEP 0 진입 시 Q.01 비노출, 후속 질문·Q.01 전환·프리셋 3종 모두 통과. 콘솔 에러 **0건**, 실패 요청 **0건**, 모바일 가로 스크롤 **0px**. 증거: `qa/universal-desktop-01-opening.png`(인사 "자문위원님, 안녕하십니까"), `qa/universal-mobile-01-opening.png`, `qa/universal-desktop-opening-{research,industry}.png`.
- **data.js 문법**: esprima 파싱 통과(3개 사본 동일). 붙여넣기 경로는 로컬 Playwright로 `#btn-paste` → `#btn-start-interview` 실조작 후 인사 문구 확인(에러 0).

## 9. 의뢰자·응답자 독립 워크플로우 개편 검수 (2026-12-11)

사용자 피드백: "지금은 사용성이 떨어지는 것 같아. 전문가 모드면 뭘 해야 하는지, 뭘 얻을 수 있는지… 의뢰자용 기능과 응답자용 기능을 구분하되 모두 제공해야지."

### 9.1 바뀐 구조

| 구분 | 의뢰자 모드 `#/send` | 응답자 모드 `#/reply` |
|---|---|---|
| 첫 화면 | 두 모드 카드에 `1 무엇을 넣는지 → 2 무엇을 하는지 → 3 무엇을 얻는지` + 결과물 미리보기 | 동일 |
| 1단계 | 요청서 업로드/붙여넣기 + 샘플 3종 | 6자리 PIN 입장(`482913`) **또는** 요청서 직접 업로드/붙여넣기 (동등한 두 진입점) |
| 2단계 | STEP 0 브리핑 미리보기(첫 인사말 편집) + 질문 6개 편집·삭제·추가 → `이 질문으로 초대 링크 발급` | STEP 0 배경 브리핑(🔊 듣기·추가 질문) → Q.01~ 인터뷰 |
| 3단계 | `#/inbox` — 응답자별 **회신서(원본 양식) + 인터뷰 정리본**, 복사·내려받기, 미응답 표시, 패널 취합 연결 | 회신서 조립 → 3종 톤·묶음 → 검수·인쇄/PDF·내려받기 |

- 의뢰자가 고친 인사말·질문이 응답자 STEP 0과 Q.01, 최종 회신서 문항에 그대로 반영된다(검수에서 인사말 문장·Q.01 문구 일치 확인).
- 인터뷰를 마치면 같은 브라우저 세션에서 `방금 도착` 회신서가 의뢰자 수신함·수신 결과 목록에 올라온다.

### 9.2 검수 결과 (라이브 `https://beanalogue.github.io/voxconsult/`, 커밋 `cbe6539`)

로컬(`file://`)+라이브 양쪽에서 같은 스크립트로 클릭 검수.

| 항목 | 결과 |
|---|---|
| 콘솔 에러 | **0건** (데스크톱·모바일) |
| 실패한 네트워크 요청 | **0건** (Pretendard·Noto Serif KR CDN 포함) |
| 가로 스크롤 | **0px** — 문서 `scrollWidth == clientWidth` (1440/1440, 390/390), 넘침 요소 0 |
| 의뢰자: 요청서 → 검수 | 리뷰 노출, 질문 6→7개(추가 1), 인사말 96자 + 편집 문장 |
| 의뢰자: 초대 발급 | 링크 `vox.consult/i/GBQ-947`, PIN `482913`, 72시간 표기 |
| 의뢰자: 응답자 미리보기 | STEP 0으로 이동, 편집한 인사말 그대로 표시, `← 의뢰자 모드`로 복귀 시 질문 7개 유지 |
| 의뢰자: 수신 결과 | `4 / 5` 응답, 회신서 4부, `방금 도착` 1건, 회신서·정리본 펼침, 패널 이동 |
| 내려받기 | `voxconsult_자문요청서_지역보건계획_이하준.html`, `voxconsult_인터뷰정리본_이하준.txt` |
| 응답자: PIN 입장 | `#/studio` STEP 0, 세션 PIN 482913, `← 응답자 모드` |
| 응답자: 직접 업로드 | 파일 선택 → `인터뷰 준비` 활성 → `#/studio`, 레일에 파일 정보 |
| 응답자: 붙여넣기 | 요청문 20자 이상 → `#/studio`, 제목이 첫 줄로 설정 |
| 응답자: 회신서 | 답변 제출 → 조립 → 공문/학술/개조식·경력·수당·서명·내려받기 |
| 폰트 | 질문·제목 `Noto Serif KR`, UI `Pretendard Variable` |

### 9.3 증거 파일

- 라이브 데스크톱(1440×900): `qa/live-two-desktop-01-start.png`, `…-02-send.png`, `…-03-review.png`, `…-04-review-edited.png`, `…-05-invite.png`, `…-06-opening.png`, `…-07-ask.png`, `…-08-q1.png`, `…-09-output.png`, `…-10-inbox.png`, `…-11-panel.png`, `…-12-reply.png`, `…-13-output-from-pin.png`, `…-14-reply-upload.png`
- 라이브 모바일(390×844): `qa/live-two-mobile-01-start.png` ~ `…-09-panel.png`
- 로컬 동일 세트: `qa/two-desktop-*.png`, `qa/two-mobile-*.png`
- 재현 스크립트: `qa/two_track_check.py`(로컬), `qa/live_two_track_check.py`(라이브), `qa/nav_check.py`(탭 이동·상태 유지)

## 10. 인터뷰어 캐릭터 · 음성 프리셋 · 말풍선 검수 (2026-12-11)

### 10.1 만든 것 (v0.2.1)

| 요소 | 내용 |
|---|---|
| 캐릭터 3종 | **서진** 차분한 진행자(보브 컷·네이비) · **하은** 명쾌한 분석가(묶은 머리·안경·브론즈) · **도윤** 친근한 대담자(숏컷·세이지). 손으로 그린 에디토리얼 SVG(120×120), 스튜디오 상단에서 전환 |
| 동적 상태 | `idle` 호흡·눈 깜빡임 / `speaking` 입 모양·음성 웨이브·고개 움직임·헤일로 / `listening` 끄덕임·눈썹 올림·입 모양 / `thinking` 시선 이동·머리 기울임·점 3개. CSS 키프레임 + `data-state` 전환 |
| 말풍선 | 캐릭터 위 큰 `“ … ”` 에디토리얼 말풍선. STEP 0 첫 인사, `Q.01~` 본 질문, 배경·자료 추가 질문 답변, 논지·반박 피드백이 대사로 표시. 타이핑 애니메이션 + 하단 진행 하이라이트(재생 중 강조) |
| 음성 매핑 | 캐릭터별 `pitch`·`rate`·선호 음성 후보(예: 도윤 `InJoon`/`민수`, 서진 `SunHi`/`유나`, 하은 `서연`/`지민`)를 Web Speech API에 매칭. 스튜디오 안 `목소리 · 속도` 패널에서 음성·속도 선택, `미리듣기`, `localStorage`(`voxconsult.host.v1`) 저장 |
| 폴백 | `speechSynthesis`가 없거나 음성이 시작되지 않는 브라우저에서도 말풍선 타이핑·진행 하이라이트·`speaking` 모션이 같은 속도로 동작하고 상태가 `idle`로 돌아옴 |
| 기존 흐름 | 의뢰자/응답자 2트랙, `자문위원님` 호칭, 0px 가로 스크롤 유지. STEP 0 카드의 인사 문장은 말풍선과 중복되지 않도록 화면에서만 숨기고(스크린리더·인쇄용으로 DOM 유지) |

### 10.2 검수 결과 — 로컬(`file://`) + 라이브(`https://beanalogue.github.io/voxconsult/`, 커밋 `5270679`)

재현: `python3 qa/character_check.py` (로컬) · `python3 qa/character_check.py --live` (라이브)

| 항목 | 결과 |
|---|---|
| 콘솔 에러 / 실패 요청 | **0건 / 0건** (데스크톱·모바일, 로컬·라이브) |
| 가로 스크롤 | **0px** (1440/1440, 390/390), 넘침 요소 0 |
| 캐릭터 전환 | 3종 모두 이름·역할·SVG·`aria-pressed` 전환, `localStorage`에 `{"id":"…"}` 저장, 새로고침 후 유지 |
| `speaking` | 미리듣기·질문·피드백에서 `data-state="speaking"`, 입 모양 opacity 1, 음성 웨이브 애니메이션, 말풍선 진행 바 |
| `listening` | 마이크 시작 시 `듣는 중`, 말풍선 "네, 말씀하세요. 듣고 있습니다.", 종료 후 `idle` |
| `thinking` | 답변 제출 직후 `생각 중` + "논지를 정리해 보겠습니다", 1초 뒤 피드백 대사로 전환 |
| 말풍선 대사 | STEP 0 인사 = `briefing.greet`, Q.01 대사 = `#q-text`와 일치, 다음 문항·추가 질문 답변·논지 피드백 모두 대사로 표시 |
| 음성 프리셋 | 가짜 `speechSynthesis`(한국어 음성 3종)로 검증 — 서진 `SunHi`·pitch 0.95·rate 0.95 / 하은 `Google 한국의`·1.12·1.05 / 도윤 `InJoon`·0.82·1.00. 음성·속도 수동 변경(1.15×)도 발화 파라미터에 반영 |
| 음성 API 없음 | `delete speechSynthesis` 환경에서 `speaking` → 자동 `idle`, 말풍선에 질문 전문 표시, 에러 0 |
| 2트랙 회귀 | `qa/two_track_check.py`·`qa/live_two_track_check.py` 전 항목 통과(의뢰자 검수·초대·응답자 미리보기·수신함·패널·PIN·업로드) |
| 폰트 | 말풍선 `Noto Serif KR`, 컨트롤 `Pretendard Variable` |

### 10.3 증거 파일

- 라이브: `qa/live-char-desktop-01-opening.png`, `live-char-desktop-02-speaking.png`, `live-char-desktop-03-voice-panel.png`, `live-char-desktop-04-brief-speaking.png`, `live-char-desktop-05-question.png`, `live-char-desktop-06-listening.png`, `live-char-desktop-07-thinking.png`, `live-char-desktop-08-feedback.png`, `live-char-desktop-09-analysis.png`, `live-char-desktop-10-no-tts.png`, `live-char-desktop-11-voice-preset.png`, `live-char-desktop-figure-{seojin,haeun,doyun}.png`, `live-char-mobile-01-opening.png` ~ `live-char-mobile-03-question.png`, `live-char-12-edited-greeting.png`(의뢰자가 고친 인사말이 말풍선으로 전달)
- 로컬 동일 세트: `qa/char-*.png` + `qa/character_report.json`
- 재현 스크립트: `qa/character_check.py` (`--live`로 라이브)

### 10.4 남은 확인

- 헤드리스 Chromium에는 시스템 한국어 음성이 없어 **실제 음성 출력**은 들을 수 없었다. 캐릭터별 음성·피치·속도 매핑은 가짜 엔진으로 파라미터까지 검증했고, 실제 소리는 사용자의 Chrome/Android에 설치된 음성에 따라 달라진다(첫 진입 시 `voiceschanged`로 목록 갱신).
- 캐릭터를 바꾸면 그 캐릭터의 기본 음성·속도로 돌아간다(사용자가 고른 음성은 캐릭터별이 아니라 현재 캐릭터에만 적용).

---

## 11. 다국어 인터뷰 언어 전환 (v0.2.2 · KO · EN · JA)

- **일자**: 2026-12-11
- **대상**: 라이브 배포본 `https://beanalogue.github.io/voxconsult/` (v0.2.2, 커밋 `c433f7d` 이후 `v=0.2.2.5` 에셋)
- **방법**: ① 원격 브라우저(Chrome, 뷰포트 **384×189**)로 실제 클릭·입력하며 KO→EN→JA 전환 검수, ② 로컬 Chromium 라이브러리(`libnspr4`·`libnss3`)가 없어 Playwright를 실행할 수 없어, `qa/lang_logic_check.py`(quickjs + 최소 DOM)로 번역 오버레이·누락·키 패리티를 별도 검증.
- **재현**: `python3 qa/lang_logic_check.py` (브라우저 불필요) · `python3 qa/lang_check.py [--live]` (Playwright 환경에서)

### 11.1 실측 결과 (라이브)

| 항목 | KO | EN | JA |
|---|---|---|---|
| `STEP 0` 단계 칩 | `STEP 0 · 배경 브리핑` | `STEP 0 · Background briefing` | `STEP 0 · 背景説明` |
| 브리핑 인사말 · 배경 2문단 | 한국어 | 영어 (동일 사실·기한 12/19) | 일본어 (동일 사실·기한 12/19) |
| 맥락 카드 종류 라벨 | 법령·원문·선례 | Statute·Draft·Precedent | 法令·原文·先例 |
| 어젠다 3항 | 한국어 | 영어 | 일본어 |
| 인터뷰어 이름/역할/소개 | 서진 · 차분한 진행자 | Seojin · Calm host | ソジン · 穏やかな進行役 |
| 캐릭터 선택 버튼 | 서·하·도 | S Seojin · H Haeun · D Doyun | ソ·ハ·ド |
| `“ … ”` 말풍선 (인사·질문·피드백) | 한국어 | 영어 | 일본어 |
| `Q.01` 필드·본문·AI 가설 | 한국어 | `1. Background and core issues` / `Where do you expect the sharpest disagreement over this amendment?` | `1. 諮問の背景と核心論点` / `今回の改正案で、最も見解が分かれるのはどこだとお考えですか。` |
| 꼬리질문·2차 반박·칩·플레이스홀더 | 한국어 | 영어 | 일본어 |
| 참고자료 서랍 요약(종류·제목·본문·강조) | 한국어 | 영어 | 일본어 |
| **TTS `utterance.lang`** | `ko-KR` | **`en-US`** | **`ja-JP`** |
| **음성 인식 `recognition.lang`** | `ko-KR` | (동일 코드 경로) | **`ja-JP`** |
| 캐릭터 상태·속도 프리셋 | 대기 / 0.85× · 아주 차분 … | Idle / 0.85× · very calm … | 待機 / 0.85× · とても穏やか … |
| 조립 오버레이 4단계 | 답변 정리 · 6개 문항 … | Answers organised · 6 questions … | 回答の整理 · 6件 … |
| 가로 스크롤 | 381/381 = **0px** | 381/381 = **0px** | 381/381 = **0px** |
| 콘솔 에러 | 0 | 0 | 0 |

- **언어 전환 즉시성**: 상단 `KO·EN·JA` 클릭 직후 같은 화면에서 단계 칩·말풍선·브리핑·어젠다·버튼·캐릭터 이름/역할/상태·속도 셀렉트가 함께 바뀐다(국문 복귀도 동일).
- **`?lang=en` / `?lang=ja`**: 초대 링크 파라미터로 첫 진입 언어를 고정할 수 있다.
- **회신서(요청서 원문 언어 원칙)**: EN으로 답한 뒤 회신서 화면에서 `Korean reply letter` + `English interview` 배지, 안내문, `Show the comparison` → **요청서가 던진 한국어 질문 ↔ 응답자가 말한 영어 원문**이 문항별로 나란히 표시됨. JA UI에서는 `韓国語の回答書` + `日本語インタビュー`로 같은 구조가 표시된다.
- **요청서·회신서 본문**: 회신서(paper)는 언어를 바꿔도 한국어 원문 양식 그대로다(의뢰자 언어). 문서 제목·기관명도 원문 유지.
- **요청자 수정 보호**: 의뢰자가 미리보기에서 고친 인사말·질문은 `briefing.greetEdited`·`q._edited`로 표시되어 어떤 언어에서도 고친 문장이 우선한다(`qa/lang_logic_report.json` → `editGuard`).

### 11.2 번역·키 전수 검사 (`qa/lang_logic_check.py`)

| 항목 | 결과 |
|---|---|
| 시나리오 번역 누락 (4개 프리셋 × EN·JA × briefing·questions·refs) | **0건** (`missing: []`) |
| UI 사전 EN/JA 키 수 | 각 238개, 한쪽에만 있는 키 **0** |
| index.html이 참조하는 키(115개) | EN·JA 모두 존재 |
| app.js가 참조하는 키(71개) + 동적 키(상태·속도·조립 4단계) | KO·EN·JA 모두 존재 |
| 회신서 언어(원문) 유지 | `doc`는 번역 오버레이 대상에서 제외 |

### 11.3 검수 중 발견해 고친 결함

| # | 증상 | 원인 | 수정 |
|---|---|---|---|
| 1 | EN/JA에서 캐릭터 선택 버튼이 `서 서진` 그대로 | 선택 버튼을 부팅 시 한국어 이름으로 1회 생성 | `renderHostPicker()`로 언어별 재생성 |
| 2 | JA에서 `Koreanの回答書` | 언어 이름을 영어 이름으로 고정 전달 | `LANGS[*].name{ko,en,ja}`로 화면 언어에 맞춰 표기 |
| 3 | 답변 후 JA로 바꾸면 `日本語インタビュー`로 잘못 표기 | 표시 언어를 현재 UI 언어로 계산 | 답변마다 `lang`을 저장하고 실제 응답 언어로 배지·라벨 계산 |
| 4 | 답변 박스 마이크 라벨이 `말로 답하기` | `#mic-label`을 렌더 시 갱신하지 않음 | `renderQuestion()`에서 언어별 라벨 설정 |
| 5 | KO 화면에 `studio.stateIdle`·`studio.rate085`·`studio.assemble1` 문자열 노출 | 동적 키가 한국어 사전에 없음 | KO 사전 보강 + QA 검사에 동적 키 규칙 추가 |
| 6 | JA 스튜디오에서 말풍선이 뷰포트를 11px 넘어 가로 스크롤 발생 | 전역 `word-break: keep-all`이 일본어 줄바꿈을 막음 | `html[lang="ja"]`·`html[lang="en"]`에 `word-break: normal` + `overflow-wrap: anywhere` |
| 7 | `speechSynthesis.lang`을 외부에서 확인할 수 없음 | 측정 수단 부재 | 앱이 마지막 요청 언어를 `__vox.lastSpeech`·`lastRecLang`로 노출(검수·진단용) |

### 11.4 증거 파일

- `qa/lang-live-en-step0-384.png` — 라이브 EN 스튜디오(상단)
- `qa/lang-live-ja-step0-384.png` — 라이브 JA 스튜디오(상단)
- `qa/lang-live-en-output-384.png` — 라이브 EN 회신서 화면
- `qa/lang-live-en-reply-letter.pdf` — EN 인터뷰 후 조립된 **한국어 회신서**(인쇄 레이아웃 A4)
- `qa/lang_logic_report.json` — KO/EN/JA 오버레이 실측값·번역 누락·키 패리티·수정 보호

### 11.5 남은 확인 (한계)

- 이 실행 환경의 원격 브라우저 뷰포트가 **384×189**로 고정되어 있어(Chromium 로컬 실행은 `libnspr4` 부재로 불가) **1440px 데스크톱 전체 화면 스크린샷은 새로 만들지 못했다.** 가로 스크롤은 위 표처럼 384px 폭에서 실측했고, 1440px 레이아웃은 새 요소가 모두 `minmax(0,1fr)`·flex-wrap 기반이라 넘침 요인이 없으나 **실측은 아니다.**
- 헤드리스/원격 브라우저에 한국어·일본어 음성이 설치되어 있지 않아 **실제 소리**는 확인하지 못했다. 검증한 것은 발화 요청의 `lang`(en-US/ja-JP/ko-KR)과 캐릭터 피치·속도 유지 여부다.
- 라이브 KO 화면에서 `샘플 자문` 4종(공공정책·학술연구·산업규제·붙여넣은 요청문)의 EN/JA 번역은 데이터·렌더 경로로 검증했고, 개별 프리셋을 라이브에서 클릭해 확인하지는 않았다.

## 12. 첫 화면(랜딩) 전면 다국어화 (v0.2.3)

### 12.1 원인

상단 `KO · EN · JA` 스위치는 `data-i18n` 속성이 붙은 노드만 바꾼다. 첫 화면(`#view-start`)의 히어로·모드 카드·HOW IT WORKS·패널 안내는 **`data-i18n`이 하나도 없어** 어떤 언어에서도 `index.html`의 한국어 원문이 그대로 남았다(히어로 헤드라인 "서면자문을, 10분의 인터뷰로." 포함). 번역 사전에도 `start.*` 키가 없었다.

### 12.2 수정

- `web/index.html` — 첫 화면 텍스트 68곳에 `data-i18n` / `data-i18n-html`(강조·`<br>` 포함 문장) / `data-i18n-aria`(지원 형식·다이어그램 설명) 부여. 아이콘(`<svg>`)이 든 버튼은 라벨을 `<span>`으로 감싸 `textContent` 교체가 아이콘을 지우지 않게 했다.
- `web/i18n.js` — EN·JA 완역 62키(`start.*` 61 + `foot.line`) 추가(UI 사전 238 → 300키). KO는 원문 유지(키가 없으면 원문으로 복원). KO `doc.title`도 추가해 EN/JA에서 KO로 돌아올 때 탭 제목이 영어로 남던 문제를 없앴다.
- `web/styles.css` — 언어별 타이포그래피: EN 헤드라인 `clamp(30px,3vw,43px)`, JA `clamp(31px,3.86vw,50px)`로 한국어와 같은 2줄에 앉게 했고, 모바일(≤860px)은 별도 값. HOW IT WORKS 소제목 열을 EN·JA에서 `48px 128px 1fr`로 넓혀 `Intervi ew`처럼 단어 중간이 끊기던 문제를 고쳤다. JA 소제목은 33px 상한으로 줄여 `ません` 한 글자만 다음 줄로 떨어지던 현상을 없앴다.
- 버전 `v0.2.3`, 에셋 캐시버스터 `?v=0.2.3.1`(`docs/`, `skills/voxconsult/assets/session/` 동기화).

### 12.3 실측 결과 (로컬 HTTP 없이 `file://` + Playwright Chromium 1440×900 / 390×844)

| 항목 | KO | EN | JA |
|---|---|---|---|
| 헤드라인 | 서면자문을, / 10분의 인터뷰로. | A written consultation, / in a ten-minute interview. | 書面諮問を、 / 10分のインタビューへ。 |
| 모드 카드 1 | 자문 보내기 · 취합 | Send · collect | 諮問を送る・集約 |
| 모드 카드 2 | 자문 답하기 · 회신 | Answer · reply | 諮問に答える・返信 |
| HOW IT WORKS | 묻는 사람도, 답하는 사람도 / 빈칸을 보지 않습니다 | Neither the asker nor the answerer / ever faces a blank | 尋ねる人も、答える人も、/ 空欄を見ることはありません |
| 패널 안내 | 한 기관이 5~10명에게 보낼 때 | When one institution asks five to ten people | 一つの機関が5〜10人に送るとき |
| 랜딩에 남은 한국어 | (원문) | **0자** (이름 아바타 이·박·정·최 제외) | **0자** |
| `<html lang>` / 활성 버튼 | ko / KO | en / EN | ja / JA |
| 가로 스크롤 (1440·390) | 0 | 0 | 0 |
| 콘솔 에러·실패 요청 | 0 | 0 | 0 |

- 번역·키 전수 검사(`qa/lang_logic_check.py`): 번역 누락 0, EN/JA 패리티 100%(각 300키), HTML 184키·JS 76키 전부 존재.
- 재현: `python3 qa/landing_check.py` (로컬) · `python3 qa/landing_check.py --live` (라이브). 리포트 `qa/landing_report.json`.
- 이 환경은 Playwright Chromium이 `libnspr4`/`libnss3` 부재로 실행되지 않아, Debian trixie `main`의 의존 라이브러리를 `/workspace/.chromelibs/root`에 풀어 `LD_LIBRARY_PATH`로 실행했다(저장소 밖 작업, 커밋 대상 아님).

### 12.4 증거 파일

- `qa/landing-ko-desktop.png` · `qa/landing-en-desktop.png` · `qa/landing-ja-desktop.png` (1440 전체 페이지)
- `qa/landing-ko-mobile.png` · `qa/landing-en-mobile.png` · `qa/landing-ja-mobile.png` (390 전체 페이지)
- `qa/landing_report.json` — 언어별 렌더 텍스트·남은 한글 수·가로 스크롤·콘솔 에러

### 12.5 라이브 클릭 검증 (사용자 동작 그대로)

`https://beanalogue.github.io/voxconsult/` 에서 `?lang=ko`로 연 뒤 상단 `EN` → `JA`를 **실제 클릭**해 확인(`qa/landing_click_check.py --live`).

| 클릭 | html lang | 헤드라인 | 모드 카드 1 | 랜딩 잔여 한글 | 결과 |
|---|---|---|---|---|---|
| (시작) KO | ko | 서면자문을, / 10분의 인터뷰로. | 자문 보내기 · 취합 | 885자(원문) | 기준 |
| EN 클릭 | en | A written consultation, / in a ten-minute interview. | Send · collect | **0자** | 통과 |
| JA 클릭 | ja | 書面諮問を、 / 10分のインタビューへ。 | 諮問を送る・集約 | **0자** | 통과 |
| 다시 KO | ko | 서면자문을, / 10분의 인터뷰로. | 자문 보내기 · 취합 | — | 복귀 정상(탭 제목까지 한국어 복원) |

- 콘솔 에러 0 · 실패 요청 0 · 가로 스크롤 0(1440·390) · 라이브 에셋 `?v=0.2.3.1`.
- 증거: `qa/landing-click-live-ko.png` · `qa/landing-click-live-en.png` · `qa/landing-click-live-ja.png`, `qa/landing_report_live.json`.

### 12.6 함께 고친 옆자리 누수 (같은 다국어 결함)

첫 화면을 고치며 EN/JA 스튜디오에서 한국어가 새던 두 곳을 같이 잡았다(사전에는 키가 있는데 화면이 그 키를 쓰지 않던 곳).

| 위치 | 증상 | 수정 |
|---|---|---|
| 응답자 PIN 입장 토스트 2종 (`#btn-pin`) | EN/JA에서도 `초대 코드 확인 · 응답자 화면을 엽니다.` | `tt("reply.pinToast6"·"reply.pinToastOk")`로 사전 사용, KO 문구도 사전에 명시 |
| 오른쪽 `이 답변에서 잡힌 논지` 빈 상태 | EN/JA에서 `답변을 제출하면 정리됩니다.` | `#claims .claims-empty`에 `data-i18n="studio.claimsEmpty"` + 렌더 경로도 `tt()` 사용 |

- 실측: KO/EN/JA 각각 PIN 미입력·입장 토스트와 빈 논지 문구가 해당 언어로 표시, 콘솔 에러 0.

## 13. 다국어 음성 엔진 · 음성 선택 · 4개 언어 UI · 텍스트 다이어트 (v0.3.0)

사용자 피드백(2026-12-11): ① "언어 선택 바꿔도 바뀐 나라 말로 번역되어 읽어지지는 않네" ② "스튜디오 캐릭터 옆 음성 선택 드롭다운에서 골라도 전혀 달라지지 않는다(모든 시스템 보이스가 다 뜬다)" ③ "페이지는 한국/영어/일본어/중국어만 제공해도 되지만, 자문을 위한 인터뷰 시스템은 여러 언어로 가능해야지" ④ "너무 글이 많아서 사용성이 떨어진다. 어디를 봐야 할지 모르겠다."

### 13.1 원인 (실측으로 확인)

| # | 증상 | 원인 | 수정 |
|---|---|---|---|
| 1 | EN/JA로 바꿔도 한국어 발음으로 읽힘 | 안드로이드 크롬 등에 `en-US`·`ja-JP` 시스템 음성이 없으면 `speechSynthesis`가 기본(한국어) 음성으로 번역문을 읽는다. 기존 코드는 같은 언어 음성이 없을 때 **모든 음성 풀**에서 골라 오히려 한국어 음성을 `u.voice`로 지정했다. | 데모 고정 대사를 `edge-tts` 원어민 음성 MP3로 미리 생성(`web/audio/`, 432문장 13 MB)하고 문장 해시로 찾아 먼저 재생. 없으면 같은 언어 음성만 허용하고, 없으면 음성을 지정하지 않고 `u.lang`만 넘긴다(엉뚱한 음성 강제 지정 제거). |
| 2 | 드롭다운에서 음성을 골라도 아무 변화 없음 | `resolveHostVoice()`가 저장된 음성의 `lang`이 현재 인터뷰 언어와 같을 때만 채택했다. 인도네시아어·영어 음성을 골라도 한국어 화면에서는 조용히 무시되고 한국어 음성으로 폴백. | 선택한 음성은 **언어와 무관하게 즉시 채택**. `u.voice = v`, `u.lang = v.lang`(음성 자신의 태그)으로 발화. 내장 MP3는 사용자가 음성을 고른 뒤에는 재생하지 않는다(선택 우선). |
| 3 | 드롭다운에 무관한 시스템 음성이 수십 개 | 필터 없이 전체 목록 출력 | `<optgroup>` 2단: ① 현재 인터뷰 언어 음성(위) ② 다른 언어 음성 전체(아래). 라벨에 개수 표시. |
| 4 | 다국가 전문가가 자기 언어로 말할 수 없음 | 음성 인식이 항상 페이지 언어(`langMeta().speech`) | 인식 언어를 **선택한 음성의 `lang`**으로 설정(`recLang()`). 예: `Google Bahasa Indonesia` 선택 시 `id-ID`. |
| 5 | ZH가 없음 | 언어 사전·시나리오 3개 언어 | `zh` 추가: UI 325키, 4개 시나리오 번역, 인터뷰어 이름(素真·河恩·道允), 전용 edge-tts 음성(`zh-CN-XiaoxiaoNeural`). |

### 13.2 음성 엔진 검수 — `python3 qa/voice_check.py`

> v0.3.1에서 드롭다운 구조가 언어/음성/속도 3칸으로 바뀌었고 주요국 언어 실시간 번역이 붙었다. 아래 13.2의 드롭다운 그룹 서술은 v0.3.0 시점 기록이며, 현재 기준은 **14장**이다.

실제 Chromium + 가짜 음성 기기(ko-KR 2 · en-US 2 · ja-JP 1 · id-ID 1 · zh-CN 1). 로컬 `file://`에서 **16/16 통과**, 콘솔 에러 0.

| 항목 | 결과 |
|---|---|
| STEP 0 인사말에 내장 음성 매칭 | `audio/ko/0367ffd3.mp3` |
| `배경 설명 듣기` → 내장 음성 재생 | `engine=native`, `currentTime > 0` |
| 드롭다운 1그룹 = 현재 언어, 2그룹 = 다른 언어 전체 | `한국어 음성 2개` / `다른 언어 음성 5개` |
| 인도네시아어 음성 선택 → 즉시 적용 | `u.voice=id-google`, `u.lang=id-ID`, MP3 미재생(`engine=browser`) |
| 음성 인식 언어 | `id-ID` |
| 페이지 언어 전환 시 다른 언어 음성 초기화 | `hostVoice=""`, 드롭다운 1그룹이 영어 음성으로 |
| EN/JA/ZH 인사말 + 내장 음성 | 각 언어 문장·`audio/en|ja|zh` 매칭 |
| 가로 스크롤 | 0 |

### 13.3 언어·키 전수 검사 — `python3 qa/lang_logic_check.py`

| 항목 | 결과 |
|---|---|
| 시나리오 번역 누락(4 프리셋 × EN·JA·ZH × briefing·questions·refs·qa) | **0건** |
| UI 사전 EN / JA / ZH | 각 **325키**, 누락 0 |
| index.html 참조 키 177개 · app.js 참조 키 85개 | EN·JA·ZH 모두 존재 |
| 요청자 수정 보호(고친 질문·인사말) | 3개 언어에서 유지 |

### 13.4 디자인·사용성 (텍스트 다이어트)

| 화면 | 바꾼 것 |
|---|---|
| 첫 화면 | 히어로 리드 1~2줄로 축약. 모드 카드 2종(각 3단계 장문 + 결과물 박스 + 중복 CTA)을 **3행 비교표**(넣기/하기/얻기 × 의뢰자/응답자) + CTA 행으로 교체. HOW IT WORKS·PANEL 설명 1줄씩으로 축약. |
| 스튜디오 | 캐릭터 말풍선·`내장 음성` 칩·듣기/말하기가 첫 화면에 오도록 배치. 배경 브리핑의 '미리 읽은 맥락'은 접이식(`details`), 질문의 배경·의도는 '왜 이 질문인가' 하나로 접음. |
| 모바일(390) | 하단 고정 **썸네일 독**(배경 듣기 / 첫 질문 시작 / 말로 답하기 / 답변 제출)으로 스크롤 없이 핵심 조작. 세션 헤더·캐릭터 축소로 질문 카드가 첫 화면에 걸치도록. |
| 회신서·수신함 | 원문 대조 토글(배지 + `Show the comparison`), 카드 가독성 유지. |

### 13.5 실측 (로컬 `file://`, Chromium 1440×900 / 390×844)

| 언어 | 가로 스크롤(시작·스튜디오·질문) | 콘솔 에러 | 비고 |
|---|---|---|---|
| KO | 0 / 0 / 0 (1440·390) | 0 | 비교표·독·접이식 정상 |
| EN | 0 / 0 / 0 | 0 | `References` 등 긴 라벨 wrap 수정 |
| JA | 0 / 0 / 0 | 0 | |
| ZH | 0 / 0 / 0 | 0 | 중문 줄바꿈·헤드라인 크기 별도 |

- 2트랙 회귀(`qa/two_track_check.py`) 전 항목 통과: 의뢰자 검수·초대·응답자 미리보기·수신함 5건·패널·PIN 입장·업로드·붙여넣기·내려받기, 콘솔 에러 0 · 실패 요청 0.
- 증거: `qa/ward-{ko,en,ja,zh}-{desktop,mobile}-{start,entry,studio,q1}.png`.

### 13.6 남은 한계

- 내장 음성은 **데모 시나리오의 고정 대사**만 커버한다. 응답자가 직접 쓴 문장, 의뢰자가 새로 추가한 질문은 `speechSynthesis`로 읽으며, 그 언어의 시스템 음성이 없는 기기에서는 여전히 기본 음성으로 읽힐 수 있다(음성 패널의 `이 기기에는 {언어} 음성이 없습니다` 안내로 노출).
- 내장 음성은 언어별 내레이터 1명(ko SunHi · en Aria · ja Nanami · zh Xiaoxiao)이고, 캐릭터별 음높이는 재생 속도(`playbackRate`, `preservesPitch=false`)로 근사한다. 캐릭터별 별도 녹음은 아니다.
- 실제 소리 크기·억양은 헤드리스 환경에서 들을 수 없어, 검증은 발화 요청의 `voice`/`lang`·재생 시작·파일 매칭까지다.

## 14. 보이스 드롭다운 정제 · 주요국 언어 실시간 번역 (v0.3.1)

사용자 피드백(2026-12-11): ① "콘카니(인도) 같은 난해한 마이너 방언이 수십 개 노출되지 않게 주요국 언어만 깔끔하게" ② "캐릭터 옆 드롭다운에서 다른 언어를 고르면 글자도 실제로 번역되고, 그 언어 목소리로 읽혀야 한다" ③ "KO·EN·JA·ZH 전환은 기존의 완벽한 사전 번역 + 원어민 MP3 그대로".

### 14.1 바꾼 것

| # | 이전 (v0.3.0) | 이후 (v0.3.1) |
|---|---|---|
| 1 | 드롭다운 2그룹: 현재 언어 음성 / **다른 언어 음성 전체**(기기에 깔린 Konkani·Welsh 등 수십 개) | 패널 3칸: **언어 / 음성 / 속도**. 언어 = `추천`(ko·en·ja·zh, 현재 페이지 언어 먼저) + `기타 주요 언어` 13종(id·ms·vi·th·es·fr·de·it·pt·ru·ar·hi·tr)만. 음성 = 고른 언어의 보이스만 |
| 2 | 음성을 고르면 `u.voice`만 바뀌고 **글자는 그대로** | 다른 언어를 고르면 대사·질문을 **실시간 번역**해 말풍선에 번역문(원문 병기), 질문 카드에 번역문, TTS는 번역문을 그 언어 보이스로 |
| 3 | `kok-IN`이 `ko`(한국어)로 오인되어 한국어 그룹에 섞임 | 언어 서브태그 전체 비교(`kok` ≠ `ko`) — Konkani가 한국어 보이스로 잡히지 않음 |
| 4 | — | 번역 캐시(`Map`, 문장 키)·3중 폴백(Google gtx → Google clients5 → MyMemory)·전부 실패 시 원문 + 토스트 |
| 5 | — | 상단 KO·EN·JA·ZH 전환 시 음성 언어도 그 언어로 복귀 → 사전 번역 + 내장 MP3 유지 |

### 14.2 음성 검수 — `python3 qa/voice_check.py` (실제 Chromium, 가짜 음성 9종: ko 2·en 2·ja 1·id 1·zh 1·**kok 1**·es 1)

**로컬 26/26 · 라이브(`--live`, https://beanalogue.github.io/voxconsult/) 26/26 통과**, 콘솔 에러 0 · 페이지 에러 0 · 실패 요청 0, 가로 스크롤 0. 라이브에서도 인도네시아어 선택 시 `engine=google` 실번역 응답을 받아 `Halo, ini Seojin. Hari ini saya akan mengajukan pertanyaan satu per satu kepada Anda, jadi silakan bertanya.`가 말풍선에 표시되고 `원문: 안녕하십니까, 서진입니다. …`가 아래에 남았다.

| 항목 | 실측 결과 |
|---|---|
| 언어 목록 1그룹 `추천` | `["ko","en","ja","zh"]` |
| 2그룹 `기타 주요 언어` | `id, ms, vi, th, es, fr, de, it, pt, ru, ar, hi, tr` |
| 마이너 방언 차단 | `kok-lekha`가 목록에 **없음** |
| 음성 칸(한국어) | `자동 — 내장 한국어 음성`, `ko-google`, `ko-heami`만 |
| 인도네시아어 선택 → 실제 번역 | engine=`google`, 원문 `안녕하십니까, 서진입니다. 오늘은 제가 질문을 하나씩 여쭐 테니 편하게 말씀해 주세요.` → `Halo, ini Seojin. Hari ini saya akan mengajukan pertanyaan satu per satu kepada Anda, jadi silakan bertanya.` |
| 말풍선 | 번역문 표시 + `원문: …` 병기 |
| TTS | `u.text` = 번역문, `u.lang` = `id-ID`, `u.voice` = `id-google`, MP3 미재생(`engine=browser`) |
| 인식 언어 | `id-ID` |
| 질문 카드 | `이번 개정안에서 …` → `Menurut Anda, apa yang menjadi poin di mana pendapat paling berbeda mengenai amandemen ini?` |
| 보이스 없는 언어(ar) | 번역 성공(`مرحبًا، هذا سيوجين…`), `u.lang=ar-SA`, `u.voice` 없음, 안내 문구 "이 기기에 아랍어 보이스가 없어…" |
| 페이지 언어 복귀 | `engine=native`, `audio/ko/…mp3`, 원문 병기 숨김 |
| KO→EN 전환 | 음성 언어 `en` 복귀, EN 인사말 + `audio/en/…mp3`, JA·ZH도 각 언어 MP3 |
| KO `배경 설명 듣기` | `engine=native`, `currentTime > 0`, 원문 병기 없음 |

### 14.3 회귀

| 스크립트 | 결과 |
|---|---|
| `qa/character_check.py` | 3캐릭터 보이스 프리셋(SunHi/Google/InJoon)·피치·속도·수동 음성·속도 모두 이전과 동일. 콘솔 0 · 실패 요청 0 |
| `qa/two_track_check.py` | 의뢰자·응답자 2트랙·수신함·패널 전 항목 통과, 데스크톱·모바일 콘솔 0 · 실패 0 |
| `qa/lang_check.py` | KO·EN·JA 스튜디오·질문·회신서·배지 전부 해당 언어, 콘솔 0 · 실패 0 (해시 이동 후 `reload()`로 STEP 0 복귀하도록 스크립트 보정) |

### 14.4 증거 화면

| 파일 | 화면 |
|---|---|
| `qa/voice-01-panel-ko.png` | 한국어 · 패널 3칸(언어/음성/속도), `내장 한국어 음성` |
| `qa/voice-02-indonesian.png` | Bahasa Indonesia 선택 → 번역 말풍선 + 원문 병기 + `실시간 번역` 칩 |
| `qa/voice-03-question-id.png` | 질문 카드: 인도네시아어 번역문이 앞서고 한국어 원문은 기록용으로 축소 |
| `qa/voice-04-panel-mobile.png` | 390px · 패널 세로 배치 |
| `qa/voice-05-spanish-mobile.png` | 390px · Español 번역 말풍선, 가로 스크롤 0 |
| `qa/live-voice-id-desktop.png` | **라이브**(GitHub Pages)에서 Bahasa Indonesia 선택 · 실번역 말풍선 + 원문 병기 |

### 14.5 남은 한계

- 주요국 언어 모드는 **외부 무료 번역 API에 의존**한다. 이 검수 환경에서 gtx가 429를 준 사례가 있어 clients5를 중간 폴백으로 두었고, 세 경로가 모두 막히면 원문 + 토스트로 끝난다. 번역문 품질(고유명사 음차 등)은 그 서비스 수준이다.
- 보이스가 없는 언어는 `u.lang`만 넘긴다. 기기의 기본 음성으로 읽히므로 발음이 부정확할 수 있고, 패널 안내 문구로 이를 알린다.
- 화면 UI 문구·답변 칸·회신서는 페이지 언어(KO·EN·JA·ZH) 그대로다. 번역되는 것은 인터뷰어가 말하는 대사와 질문 카드의 번역본이다.

## 15. 외국어 전환 로딩·진행 표시 (2026-12-11)

대상은 `web/`(개발 원본) = `docs/`(GitHub Pages 배포본) = `skills/voxconsult/assets/session/`이며, 바뀐 5개 파일(`app.js`·`index.html`·`styles.css`·`i18n.js`·`i18n-zh.js`)은 세 트리에서 md5가 같다.

재현: `python3 qa/voice_loading_check.py` (로컬) · `python3 qa/voice_loading_check.py --live` (라이브, https://beanalogue.github.io/voxconsult/) · `python3 qa/i18n_key_check.py [--live]`

### 15.1 동작

`목소리 · 속도` 드롭다운에서 다른 언어를 고르면 **네트워크 요청이 나가기 전에** 다음이 한 프레임 안에 그려진다.

| 자리 | 표시 |
|---|---|
| 말풍선 상단 | 회전 스피너 + `인도네시아어 번역 준비 중… (0/7)` + 얇은 진행 바(0%는 좌→우로 흐르는 indeterminate) |
| 보이스 패널 안 상태 배지 | 같은 스피너·문구·진행 바(패널을 연 채로 확인) |
| 캐릭터 옆 엔진 칩 | `준비 중…` (스피너) |
| `미리듣기` | 인사말 번역이 도착할 때까지 `준비 중…` |
| `배경 설명 듣기`(카드·모바일 독) | 배치가 도는 동안 `준비 중…` |

진행 개수는 **실제로 끝난 번역 수**다. 배치는 인터뷰어 인사말 1 + 문항 6 = 7건이고, 동시 3건·항목당 7초 상한·전체 15초 예산으로 돈다. 완료되면 스피너가 사라지고 번역문이 말풍선에 서며 `원문: …`이 아래에 남고, TTS가 그 문장을 읽는다. 엔진 칩은 `실시간 번역 · 인도네시아어`, 두 버튼은 `미리듣기`/`배경 설명 듣기`로 돌아온다. 브리핑 문단처럼 그때그때 번역되는 줄은 220 ms 넘게 걸릴 때만 같은 띠를 띄우고 420 ms 머물러, 빠른 번역이 깜빡이지 않는다.

### 15.2 실측 (라이브)

| 항목 | 결과 |
|---|---|
| 전환 직후 상태 | `{state: loading, done: 0, total: 7}`, 문구 `인도네시아어 번역 준비 중… (0/7)`, 말풍선·패널 배지 동시 표시, 스피너 존재 |
| 준비 중 버튼 | `미리듣기`→`준비 중…`(is-loading), `배경 설명 듣기`→`준비 중…` |
| 엔진 칩 | `준비 중…` |
| 완료 후 | 띠 숨김, `Halo, ini Seojin. …` + `원문: 안녕하십니까, 서진입니다. …`, 칩 `실시간 번역 · 인도네시아어`, 버튼 복귀 |
| 문항 카드 | `Menurut Anda, apa yang menjadi poin …` (pending 아님, 원문 축소 유지) |
| 느린 회선(요청당 1.0초 지연) | 완료 개수 `0 → 3 → 6 → 7`, 진행 바 0% → 43% → 86% → 100% → `번역 준비 완료` |
| 데스크톱 1440 / 모바일 390 | 두 화면 모두 위 항목 전부 통과 |
| 콘솔 에러 | **0**, 페이지 에러 0, 번역 요청 실패 0 |
| 가로 스크롤 | 데스크톱 1440/1440, 모바일 390/390, 넘치는 요소 0 |

### 15.3 i18n (`qa/i18n_key_check.py`, `qa/i18n_key_report.json`·`_live.json`)

| 항목 | 결과 |
|---|---|
| 새 문구 4키(`studio.trPrep`·`trPreparing`·`trLoading`·`trReady`) | ko·en·ja·zh **4/4 존재** |
| en·ja·zh 사전 키 집합 | 343개로 **완전 동일(누락 0)** |
| index.html 인라인 키 → en·ja·zh | 누락 **0** |
| ko 사전 | JS가 쓰는 문구만 담는 구조. 이번 변경으로 생긴 신규 누락 **0** (기존 46건은 HEAD `c489957`과 동일) |
| 화면 문구 확인 | EN `Preparing the Tiếng Việt translation… (0/7)` / JA `Tiếng Việtの翻訳を準備中… (0/7)` / ZH `Tiếng Việt译文准备中… (0/7)`, 버튼 `Preparing…`·`準備中…`·`准备中…` |

### 15.4 증거 화면

| 파일 | 화면 |
|---|---|
| `qa/voice-loading-desktop.png` | **라이브** 전환 직후 · 말풍선 띠 `(0/7)` · 엔진 칩·미리듣기 `준비 중…` · 패널 배지 |
| `qa/voice-loading-mobile.png` | **라이브** 390px 전환 직후 · 띠 `(0/7)` · 독 `준비 중…` |
| `qa/voice-loading-done-desktop.png` / `-done-mobile.png` | 준비 완료 뒤 번역문 · 원문 병기 · `실시간 번역` 칩 |
| `qa/voice-loading-progress-slownet.png` | 느린 회선에서 `(3/7)` · 진행 바 43% (요청당 1.0초 지연을 준 상태) |

### 15.5 남은 한계

- 배치에 들어가는 것은 인사말과 문항이다. 배경 브리핑 본문(문단 6~8개)은 `배경 설명 듣기`를 누른 뒤 문단마다 번역하며, 그때도 같은 띠가 뜨지만 전체 진행률을 미리 세어 보여 주지는 않는다.
- 번역은 기존과 같은 무료·키 없는 엔드포인트(gtx → clients5 → MyMemory)에 의존한다. 동시 3건은 이 검수에서 429 없이 통과했지만, 세 경로가 모두 막히면 항목은 실패로 계산되고 원문으로 넘어간다.
- 빠른 회선에서는 배치가 1초 안에 끝나 중간 개수를 화면에서 보기 어렵다. 그 경우를 위해 느린 회선 검수(`slow_network`)를 따로 두었다.

## 16. 타이포 위계 · 이미지 크기 전면 개선 (v0.4.0 · 2026-12-12)

지적: "글씨가 큰 거는 크게 보여야 하고, 참고로만 할 건 작게 보여도 되는데, 지금은 큰 게 크게 보이지 않아서 글씨가 작은 게 많게 분산되는 느낌" + "그 이미지는 지금처럼 작은 것보다 좀 더 크게".

대상은 `web/`(개발 원본) = `docs/`(GitHub Pages 배포본) = `skills/voxconsult/assets/session/`(스킬 동봉 세션 앱)이며, 세 트리의 `styles.css`·`index.html`·`app.js`는 md5가 같다. 에셋 캐시 버스터는 `?v=0.3.1` → `?v=0.4.0`, 푸터도 `v0.4.0`.

재현: `python3 qa/hierarchy_check.py [--live]` · `python3 qa/overflow_sweep.py` · `python3 qa/promo_shots.py`

### 16.1 네 단으로 정리한 위계

v0.3 텍스트 다이어트가 거의 모든 글자를 줄여, 페이지 제목·단계 제목·초대 PIN·인터뷰 질문이 각주와 몇 pt 차이 안에 놓여 있었다. 이제 층은 넷뿐이다.

| 층 | 크기 | 쓰이는 곳 |
|---|---|---|
| 표시(display) | **40px / 600** | 의뢰자·응답자 페이지 제목(`.mode-head h2`) |
| 질문(question) | **36px / 600** | 인터뷰 문항(`.q-text`), 세션 제목, STEP 0 제목 30px |
| 섹션(section) | **25px / 600** | 작업 패널 제목(`.work-head h3`), 카드 제목 19px |
| 본문(body) | **13~15px** | 브리핑 문단 14, 트랙 14.5, 안내 13~13.5 |
| 각주(note) | **10~10.5px · `--faint`** | 힌트·메타·출처·하단 주석 (`eyebrow`는 9.5px) |

### 16.2 의뢰자 화면 (1440)

| 요소 | 전 | 후 |
|---|---|---|
| 페이지 제목 | 32px | **40px** |
| 단계 패널 제목 | 21px | **25px** |
| 단계 번호 원 | 32px | 38px |
| 업로드 드롭존 높이 | 248px | **320px** |
| 업로드 아이콘 | 30px 낱개 | **90×90px 원형 판**(36 + 여백 26, 그라데이션·그림자) |
| 드롭존 문구 | 15.5px | **19px** |
| 샘플 카드 제목 | 16px | **19px** (카드 높이 168 → 190) |
| 초대 PIN `482913` | 13px | **30px / 700** (세리프, 흰 판 + 테두리) |
| 초대 링크 | 12px | 13.5px (알약 배경) |
| 기본 버튼 | 44px·14.5px | 46px·15px, primary는 700 |

작은 글씨는 오히려 더 물러났다: `eyebrow` 10.5 → 9.5px, 드롭존 각주 11 → 10.5px, 샘플 메타 11 → 10.5px.

### 16.3 응답자 화면 (1440 / 390)

| 요소 | 전 | 후 |
|---|---|---|
| 인터뷰어 아바타 | 118px (모바일 64) | **132px** (모바일 **88px**) |
| 말풍선 대사 | 17.5px | **21px** (모바일 16px) |
| 캐릭터 이름 | 15.5px | 18px |
| 세션 제목 | 30px | **36px** |
| STEP 0 제목 | 23px | **30px** |
| 브리핑 문단 | 13px | 14px |
| 오늘의 핵심 3항목 | 13.5px | 15px |
| **인터뷰 질문** | 28px | **36px** (모바일 25.7px) |
| 답변 입력 | 15px | 16.5px |
| PIN 입력칸 | 48px·18px | **60px·26px** |
| 진행률 숫자 | 34px | 42px |

### 16.4 줄바꿈 — 한국어 낱말이 반으로 끊기지 않게

EN·JA 화면에서 페이지 규칙(`word-break: normal`)이 한국어까지 글자 단위로 접어 **"받을 인 / 터뷰를"**, **"개정 / 안 검토"**, **"「지역보건의료계획 수 / 립 지침」"**처럼 낱말 중간이 잘렸다.

- 요청서 원문인 `#s-title`·`#q-text`·샘플 카드 제목은 앱이 이미 가진 `contentLang()`으로 `lang`을 붙이고, `[lang="ko"]`에 `keep-all`을 되돌렸다(`app.js` 3줄).
- `index.html`에 한국어로 박혀 있는 의뢰자 화면 제목·설명·드롭존·초대 문구는 전용 규칙으로 `keep-all`.
- 큰 제목은 `text-wrap: balance`. `overflow-wrap: break-word`는 비상 탈출구로 남겨 가로 넘침 0을 유지한다.

| 화면 언어 | `#s-title` | 샘플 카드 제목 | 페이지 제목 |
|---|---|---|---|
| KO · EN · JA · ZH | `keep-all`, 낱말 단위 줄바꿈 | `keep-all` | `keep-all` |

### 16.5 실측 (라이브 · https://beanalogue.github.io/voxconsult/)

`python3 qa/hierarchy_check.py --live` — 계산된 값

| 항목 | 결과 |
|---|---|
| 의뢰자 페이지 제목 / 단계 제목 / 드롭존 아이콘 / PIN / CTA | 40px·25px·**90×90**·30px·15px(700) |
| 응답자 세션 제목 / 말풍선 / 아바타 / 질문 / STEP 0 제목 | 36px·21px·**132×132**·36px·30px |
| 모바일 390 (JA) 제목 / 말풍선 / 아바타 / 질문 | 21.84px·16px·88×88·25.74px |
| 가로 스크롤 (의뢰자·STEP 0·Q1·모바일 의뢰자·모바일 STEP 0) | **0px** · 넘치는 요소 0 |
| 콘솔·페이지 에러 | **0** |

`python3 qa/overflow_sweep.py` — 4개 언어 × 3개 폭(1440·1024·390) × 7개 화면 = **84 조합**

| 항목 | 결과 |
|---|---|
| 가로 스크롤 > 0 | **0건** |
| 화면 밖으로 나간 요소 | **0건** |
| JS 에러 | **0건** |

### 16.6 증거 화면

| 파일 | 화면 |
|---|---|
| `qa/promo_requester_desktop.png` | **라이브** 의뢰자 1440 — 40px 제목·90px 업로드 판·30px PIN |
| `qa/promo_responder_desktop.png` | **라이브** 응답자 STEP 0 1440 — 132px 캐릭터·30px 브리핑 제목 |
| `qa/promo_mobile_multilingual.png` | **라이브** 390 JA — 한국어 원제목 낱말 단위 줄바꿈·88px 캐릭터 |
| `qa/local-hier-requester-mobile.png` | 로컬 390 의뢰자 전체 |
| `qa/local-hier-responder-q1-desktop.png` | 로컬 Q1 — 36px 질문 |
| `downloads/voxconsult_fb/01~03` | 위 라이브 3장과 동일 사본(홍보용) |

### 16.7 남은 한계

- `.q-text`가 외국어로 번역된 상태(`is-translated`)에서는 원문이 15.5~17.5px로 물러나고 번역문이 19~23px로 앞선다. 이 위계는 그대로 두었다(응답자가 읽는 언어가 앞선다).
- 의뢰자 검수 패널(STEP 2)의 브리핑·질문 목록은 참고 자료라 12.5~13.5px에 머문다. 응답자 화면처럼 키우지 않았다.
- 폭 1024 이하에서 아바타는 116px, 720 이하 96px, 400 이하 88px로 줄어든다. 데스크톱 지적(110~128px)은 1440에서 충족한다.
