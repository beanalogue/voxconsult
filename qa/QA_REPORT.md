# voxconsult — QA 검수 기록

- **일자**: 2026-12-11
- **대상**: `web/` (개발 원본) = `docs/` (GitHub Pages 배포본)
- **방법**: 로컬 HTTP 서버 + Playwright Chromium, 실제 클릭·입력으로 전 화면 통과
- **재현**: `python3 qa/run_qa.py` (Chromium 라이브러리 경로가 필요한 환경은 `LD_LIBRARY_PATH` 지정)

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
