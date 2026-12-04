# Instagram RI — v0.9.40

## 사용
1. bookmarklet-url.txt 전체를 북마크 주소에 넣고 Instagram 모바일 웹에서 실행한다.
2. 기존 설치는 저장 도구 → 설정 → 업데이트. 북마크 주소와 고정 bridge는 유지한다.
3. 사진은 전체 저장/골라 저장, 릴스는 영상 저장/음원·표지로 처리한다. 저장 위치와 일괄 다운로드 방식은 설정에서 선택한다.
4. 게시물 정보의 요약·본문·댓글·분석·저장 탭에서 지표, 원문, 인식 결과와 파일을 확인한다. 요약에서 자료 복사·TXT/JSON·ZIP 저장이 가능하다.
5. 설정의 받아둔 파일에서 이전 게시물의 임시 파일도 받을 수 있다. 새로고침·탭 종료 시 임시 파일은 사라진다. 파일 저장 이력은 실제 쓰기와 다운로드 요청을 구분한다.

## 개발
- current.js가 본체다. 로더·bridge 호환성 및 데이터 형식을 유지한다. 세부 계약은 SPEC.md, 과거 수정 내역은 Git history를 참조한다.
- 기존 기능을 먼저 확인하고, 사용자에게 의미 있는 개선 여러 건을 묶어 반영한다. 사소한 변경마다 테스트를 추가하지 않는다.
- 핵심 Node 검사: `node --test tests/instagram-bookmarklet.test.cjs`. 큰 개발 묶음 완료 또는 저장·데이터·업데이트 구조 변경 시 한 번 실행한다.
- 모바일 검사는 UI/다운로드 흐름에 중요한 변경이 있을 때만 실행한다. Node 22+, `npm install --no-save playwright-core@1.65.2 @sparticuz/chromium@158.0.0`, `node tests/instagram-bookmarklet-mobile-qa.mjs`. IG_QA_CHROMIUM으로 시스템 Chrome 지정 가능.
- Actions: 수동 실행 또는 커밋 메시지 [qa] (핵심), [mobile-qa] (핵심+모바일). 일반 수정에는 검사 작업을 실행하지 않는다.
- 테스트 통과는 모의 환경의 결과다. 실제 Instagram·갤럭시 웨일 실기기 결과와 구분한다.
- reels-inspector/**는 읽기 전용.

- 공통 화면 규격, 미디어 동작 정의, 파일 검증·갱신 엔진, 인식 창 통신을 재사용한다. 같은 기능을 별도 화면에 반복 구현하지 않는다.
