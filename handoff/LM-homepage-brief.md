# 요청: 루카모티브 홈페이지에 무료 도구 "Premiere 프로젝트 다운그레이드" 넣기 (로컬에서만)

보낸 곳: 세션 "lucamotive-ba" (Orca session id 29ddaa92-5265-4c58-b27a-83f53ceff441, Mac mini, 작업공간 87fdb50d-cf60-4c2c-be14-01d481742bdf::/Users/macmini_jw2025/Documents/lucamotive). 결과와 질문은 이 세션으로 보내 주세요:
`orca orchestration send --to orca_session_id:29ddaa92-5265-4c58-b27a-83f53ceff441 --subject "..." --body "..."`

## 대표 지시 원문 (2026-11-28)
> 보안 문제 신경 쓰고 루카모티브 홈페이지에서 헤더에 제품 누르게 되면 나오는 곳에 무료 도구 카테고리를 하나 만들어서 그 아래에 두도록 하자. 이거 LM 홈페이지 세션에 넘겨서 보안신경써서 작업하게 해줘. 로컬에만 우선 보이게 해달라고해.

범위: 로컬 개발 서버에서만 보이게. 스테이징 push, 운영 배포는 하지 않습니다(대표 별도 지시 전까지). 운영 규칙(대표 최종 확인 후 운영)은 그대로.

## 무엇을
- 공용 헤더 '제품' 메뉴(PC 드롭다운, 모바일 펼침)에 "무료 도구" 카테고리를 새로 만들고, 그 아래 "Premiere 프로젝트 다운그레이드" 항목 추가.
- 도구 페이지 1개. 사이트 스타일(lucamotive-web-style)에 맞추되 기능은 아래 원본을 그대로 씁니다.
- 사이트 언어 전체 번역. 다른 언어 페이지에 한국어가 남지 않게(global-language 규칙).

## 원본 (이 세션이 만든 것)
- 코드: `~/Documents/premiere-project-downgrader` (GitHub jwvid/premiere-project-downgrader, 현재 판: https://jwvid.github.io/premiere-project-downgrader/)
- 핵심: `src/downgrader.js`(순수 함수, DOM 없음), `src/version-tables.js`(버전표, 생성물), `src/app.js`(화면 동작 참고용), `test/`.
- 원리, 검증 결과: 같은 폴더 README.md.
- **지금 이 세션이 계속 고치는 중입니다**: 2026을 26.4 이상과 26.0~26.3으로 나누고, 2025(25.6) 대상 추가(Premiere 25.6.6에서 실제로 열어 본 뒤), 원본 파일 버전 자동 감지와 대상 선택. 끝나면 메시지로 알립니다. downgrader.js와 version-tables.js는 복사해서 고치지 말고 그대로 가져가 주세요(나중에 다시 덮어쓸 수 있게).

## 보안 요구 (대표가 특히 강조)
1. 파일은 브라우저 안에서만 처리. 서버, Worker, 분석 도구로 파일 내용과 파일 이름을 절대 보내지 않습니다. 분석 이벤트를 넣는다면 "변환 1회", "대상 버전" 정도만.
2. 파일에서 나온 글자(파일 이름, 태그 이름, 빌드 문자열)는 `textContent`로만 넣습니다. innerHTML, 템플릿 문자열 HTML 삽입 금지. 사이트 도메인이라 XSS가 로그인 쿠키를 노릴 수 있습니다.
3. 이 페이지에 CSP: 외부 스크립트 없음(script-src 'self'), connect-src 최소, object-src 'none'. 원본에는 외부 라이브러리가 없습니다(gzip은 브라우저 내장 DecompressionStream/CompressionStream).
4. 큰 파일 안내와 제한(예: 압축 해제 후 크기 상한, 넘으면 안내 후 중단). 탭이 멈추지 않게.
5. 페이지에서 계정 API, 세션 정보를 부르지 않습니다(헤더 공용 스크립트가 부르는 것은 기존대로).
6. 위험 경고와 동의 체크(원본에 있음), "Adobe 비공식 도구" 문구 유지, Adobe 로고 사용 금지.

## 끝나면
로컬 주소, 스크린샷(PC와 390px, 메뉴 열린 상태 포함), 변경 파일 목록, 보안 점검 결과를 위 세션으로 보내 주세요. 커밋은 해도 되지만 스테이징 push는 하지 않습니다.
