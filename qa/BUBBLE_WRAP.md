# 말풍선 텍스트 넘침 — 응답자 모드 번역 대사 (2026-12-12)

## 신고

모바일 스크린샷(12/12, 갤럭시): 화면 언어 한국어 · 인터뷰어 언어 일본어일 때
말풍선 대사 `こんにちは、ソジンです。 今日は私が質問を一つずつとって楽に教えてくだ...`가
흰 카드 오른쪽 경계를 넘어 화면 끝에서 잘렸다. 원문(한국어) 줄은 정상.

## 원인

- `styles.css` 최상단의 `h1…p, .q-text { word-break: keep-all }`이 한국어 기준이다.
  `keep-all`은 CJK 글자 사이에서 줄을 바꾸지 않으므로, 낱말 사이 빈칸이 거의 없는
  일본어·중국어 문장은 접히지 않고 한 줄로 뻗어 카드 밖으로 나갔다.
- 기존 예외 규칙은 `html[lang="ja"] … .host-line`처럼 **화면(UI) 언어**를 기준으로
  걸려 있었다. 응답자 모드에서는 화면이 한국어인 채 말풍선만 번역어가 되므로
  이 규칙이 적용되지 않았다.

## 수정

| 파일 | 변경 |
|---|---|
| `web/app.js`, `docs/app.js` | `contentLang()` — 글자 종류(가나/한글/한자/아랍/타이/데바나가리)로 대사의 언어를 읽어 `#host-line`·`#host-orig`·`#q-translated`에 `lang`을 붙인다. |
| `web/styles.css`, `docs/styles.css` | 말풍선·질문 번역 영역은 `min-width:0; max-width:100%; box-sizing:border-box; overflow-wrap:anywhere; line-break:strict`를 항상 적용하고, `word-break`만 `lang="ko"`일 때 `keep-all`, 나머지는 `normal`. |
| `web/index.html`, `docs/index.html` | 에셋 캐시 버스터 `?v=0.3.0` → `?v=0.3.1` (GitHub Pages가 옛 CSS·JS를 10분간 캐시해 배포 후에도 옛 화면이 떴다). |

커밋: `bab53d6` (fix), `4f82840` (cache-buster bump)

## 라이브 검증

`https://beanalogue.github.io/voxconsult/index.html?v=20261212b#/studio`
(배포 후, 응답자 모드 · PIN 482913 · 언어를 패널에서 바꿔 가며 측정.
 390×844 뷰포트는 같은 페이지를 390×844 iframe으로 띄워 그 안에서 측정·캡처)

| 상태 | 대사 lang | word-break | 박스 폭 | 글자 폭 | 결과 |
|---|---|---|---|---|---|
| 일본어 번역 (신고 화면) | ja | normal | 291 | 291 | 카드 안에서 5줄로 접힘 |
| 중국어 번역 | zh | normal | 291 | 291 | 4줄 |
| 영어 번역 | en | normal | 291 | 291 | 5줄 |
| 아랍어 번역 | ar | normal | 291 | 291 | 4줄 |
| 한국어 원문(원문 줄) | ko | keep-all | 291 | 291 | 3줄, 낱말 단위 유지 |
| 데스크톱 1920 · 일본어 | ja | normal | 698 | 698 | 카드 안 |
| `#q-translated` (질문 번역) | ja | normal | 692 | 690 | 카드 안 |

모든 상태에서 `document.scrollingElement.scrollWidth == clientWidth` (가로 스크롤 없음).

스크린샷:

- `live-bubble-mobile390-ja.png` — 신고와 같은 일본어 대사 (390×845)
- `live-bubble-mobile390-zh.png`
- `live-bubble-mobile390-en.png`
- `live-bubble-mobile390-ko.png`
- `live-bubble-mobile390-ar.png`

## 다시 확인하는 법

응답자 모드로 들어가 PIN `482913` → `목소리 · 속도` → 언어를 일본어/중국어로.
말풍선 대사가 카드 안에서 접히고, 아래 `원문:` 줄이 한국어 낱말 단위로 남으면 정상.
