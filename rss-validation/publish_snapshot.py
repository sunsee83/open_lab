"""공개 RSS를 모아 오늘 스냅샷을 게시한다(7일 보관·자동 정리).

`collect_rss.run()`으로 기사를 모으고 `build_rss_snapshot.build()`로 화면용 목록을 만든 뒤,
`output/`에 다음 셋을 쓴다.

  current.json        오늘 목록(화면이 기본으로 읽는 파일)
  YYYY-MM-DD.json     그 날짜의 목록(지난 날짜 선택용)
  available-dates.json  조회 가능한 날짜(최신 먼저, 최대 7일)

7일이 지난 날짜 파일은 같은 실행에서 지운다. GitHub Actions나 Pickle 예약 작업이 이 명령 하나를
실행하면 오늘 갱신과 만료 정리가 함께 끝난다.

실행(저장소 루트에서):
    python3 rss-validation/publish_snapshot.py
"""
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))

import build_rss_snapshot  # noqa: E402
import collect_rss  # noqa: E402

OUT = pathlib.Path(__file__).resolve().parent / "output"


def main():
    payload = collect_rss.run()
    snapshot = build_rss_snapshot.build(payload)
    published = build_rss_snapshot.publish(snapshot, OUT)
    rows = sum(len(cat) for feed in snapshot["groups"].values() for cat in feed.values())
    print(json.dumps({
        "status": "ok",
        "snapshot": published,
        "feedCount": payload["feed_count"],
        "articleCount": len(payload["articles"]),
        "displayCount": rows,
        "errors": [e["media"] for e in payload["errors"]],
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
