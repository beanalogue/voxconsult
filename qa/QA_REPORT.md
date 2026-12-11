# voxconsult — QA 검수 기록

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
