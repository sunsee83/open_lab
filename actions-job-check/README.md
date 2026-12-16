# Actions 실행 진단

Node.js 22에서 GitHub Actions 작업 목록 JSON을 로컬로 읽어 실패 시점을 집계합니다. 추가 패키지나 네트워크 연결이 필요 없습니다.

```sh
node actions-job-check/check.mjs < jobs.json
node --test actions-job-check/check.test.mjs
```

입력은 한 실행의 `jobs` 배열을 담은 객체입니다. 출력은 건수만 포함합니다. 실행기 번호가 0이고 단계가 없는 실패는 실행 전 오류로 분류합니다. 실패 단계가 명시된 경우에는 단계 실패로 집계합니다. 정보가 부족하면 원인 미확인으로 남깁니다. 한도나 결제 문제의 확정에는 실행 화면의 오류 주석이 필요합니다.

공개 CI에서는 가상 데이터로만 검사합니다. 실제 작업 목록은 저장소에 올리지 마세요.
