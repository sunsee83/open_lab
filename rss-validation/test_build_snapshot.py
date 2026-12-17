"""Unit tests for the RSS snapshot builder and collector merging.

Run from any directory: python3 rss-validation/test_build_snapshot.py
"""
import datetime as dt
import json
import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))

import build_rss_snapshot as snap
from collect_rss import merge
from validate_rss import canonical_url

COLLECTED_AT = "2026-12-17T03:00:00+00:00"  # 12:00 KST
PUBLISHED_AT = "2026-12-17T02:00:00+00:00"  # 11:00 KST, inside the same day window
CHOSUN = "https://www.chosun.com/arc/outboundfeeds/rss/category/%s/?outputType=xml"


def article(media, title, url, feeds=None, categories=None, published_at=PUBLISHED_AT):
    return {"media": media, "title": title, "url": url, "published_at": published_at,
            "feed_url": feeds[0] if feeds else "", "feed_urls": list(feeds or []),
            "categories": list(categories or [])}


def snapshot(articles):
    return snap.build({"collected_at": COLLECTED_AT, "articles": articles})


def domestic_titles(snapshot):
    return [r["title"] for rows in snapshot["groups"]["domestic_media"].values() for r in rows]


def by_category(snapshot, feed="domestic_media"):
    return {c: [r["title"] for r in rows] for c, rows in snapshot["groups"][feed].items() if rows}


class DomesticLanguageTest(unittest.TestCase):
    def test_japanese_edition_with_kana_is_rejected(self):
        s = snapshot([article("조선일보", "韓米首脳、18日に会談...原潜・ウラン濃縮など協議",
                              "https://www.chosun.com/jp/politics-national-jp/2026/12/17/IR5L76KSQVHJJMJQIWUN4WUTTY/",
                              [CHOSUN % "politics"])])
        self.assertEqual(domestic_titles(s), [])
        self.assertEqual(s["rssImport"]["excluded"]["language"], 1)

    def test_kanji_only_headline_without_kana_is_rejected(self):
        s = snapshot([article("조선일보", "韓米首脳会談",
                              "https://www.chosun.com/politics/2026/12/17/ABC/",
                              [CHOSUN % "politics"])])
        self.assertEqual(domestic_titles(s), [])
        self.assertEqual(s["rssImport"]["excluded"]["language"], 1)

    def test_english_edition_of_korean_paper_is_rejected(self):
        s = snapshot([article("스포츠경향", "Moonhee shows her range in ‘Crash 2’! A performance that balances",
                              "https://sports.khan.co.kr/en/article/202612170421007/",
                              ["https://sports.khan.co.kr/rss/entertainment"])])
        self.assertEqual(domestic_titles(s), [])
        self.assertEqual(s["rssImport"]["excluded"]["language"], 1)

    def test_korean_title_on_foreign_edition_path_is_rejected(self):
        s = snapshot([article("조선일보", "이재명 대통령, 국회에서 연설",
                              "https://www.chosun.com/jp/politics-national-jp/2026/12/17/ABC/",
                              [CHOSUN % "politics"])])
        self.assertEqual(domestic_titles(s), [])
        self.assertEqual(s["rssImport"]["excluded"]["edition"], 1)

    def test_korean_category_feed_item_is_kept(self):
        s = snapshot([article("조선일보", "이재명 대통령, 국회에서 연설",
                              "https://www.chosun.com/politics/2026/12/17/ABC/",
                              [CHOSUN % "politics"])])
        self.assertEqual(domestic_titles(s), ["이재명 대통령, 국회에서 연설"])
        self.assertIn("이재명 대통령, 국회에서 연설", by_category(s)["정치"])

    def test_foreign_media_is_not_language_filtered(self):
        s = snapshot([article("BBC", "International court rules on Gaza aid delivery",
                              "https://www.bbc.co.uk/news/articles/abc",
                              ["https://feeds.bbci.co.uk/news/world/rss.xml"])])
        self.assertEqual(len(domestic_titles(s)), 0)
        self.assertEqual(len(by_category(s, "foreign_media")["국제"]), 1)


class SectionCategoryTest(unittest.TestCase):
    def test_entertainment_section_leaves_sports(self):
        s = snapshot([article("스포츠경향", "‘키드냅 게임’ 정애연 “알아채신 분이 있으실까요?”",
                              "https://sports.khan.co.kr/article/202612170401003/",
                              ["https://sports.khan.co.kr/rss/news", "https://sports.khan.co.kr/rss/entertainment"])])
        self.assertIn("‘키드냅 게임’ 정애연 “알아채신 분이 있으실까요?”", by_category(s)["연예"])
        self.assertNotIn("스포츠", by_category(s))

    def test_entertainment_section_wins_over_sports_specialty(self):
        s = snapshot([article("스포츠경향", "엔믹스, 빌보드 연말 결산 호평",
                              "https://sports.khan.co.kr/article/202612170300003/",
                              ["https://sports.khan.co.kr/rss/news", "https://sports.khan.co.kr/rss/entertainment_music"])])
        category = next(c for c, rows in by_category(s).items() if rows)
        self.assertEqual(category, "연예")
        self.assertEqual(s["groups"]["domestic_media"]["연예"][0]["classificationMethod"], "publisher_section")

    def test_life_section_leaves_sports(self):
        s = snapshot([article("스포츠경향", "슬로우베드, ‘이브닝 모션’ 무인체험룸 오픈",
                              "https://sports.khan.co.kr/article/202612170422003/",
                              ["https://sports.khan.co.kr/rss/news", "https://sports.khan.co.kr/rss/life"])])
        self.assertIn("슬로우베드, ‘이브닝 모션’ 무인체험룸 오픈", by_category(s)["문화"])
        self.assertNotIn("스포츠", by_category(s))

    def test_title_keyword_beats_broad_life_section(self):
        s = snapshot([article("스포츠경향", "라인플러스, ‘액트엔진 AI’ SaaS 오픈 베타 시작",
                              "https://sports.khan.co.kr/article/202612170444003/",
                              ["https://sports.khan.co.kr/rss/life"])])
        self.assertIn("라인플러스, ‘액트엔진 AI’ SaaS 오픈 베타 시작", by_category(s)["과학기술"])

    def test_real_sports_section_stays_sports(self):
        s = snapshot([article("스포츠경향", "‘亞쿼터가 우리집 살림꾼입니다’",
                              "https://sports.khan.co.kr/article/202612170010006/",
                              ["https://sports.khan.co.kr/rss/news", "https://sports.khan.co.kr/rss/baseball"])])
        self.assertIn("‘亞쿼터가 우리집 살림꾼입니다’", by_category(s)["스포츠"])

    def test_publisher_category_feeds_use_their_section(self):
        s = snapshot([
            article("조선일보", "배우 김수현, 새 드라마 촬영 시작",
                  "https://www.chosun.com/entertainments/broadcast/2026/12/17/A/", [CHOSUN % "entertainments"]),
            article("조선일보", "메시, MLS 첫 3년 연속 최우수 선수",
                  "https://www.chosun.com/sports/world-football/2026/12/17/B/", [CHOSUN % "sports"]),
        ])
        self.assertIn("배우 김수현, 새 드라마 촬영 시작", by_category(s)["연예"])
        self.assertIn("메시, MLS 첫 3년 연속 최우수 선수", by_category(s)["스포츠"])


class DuplicateOutletTest(unittest.TestCase):
    def test_tracking_parameters_do_not_create_two_events(self):
        s = snapshot([
            article("스포츠경향", "문희, ‘크래시2’서 보여준 탄탄한 내공! 강약 조절 호연",
                    "https://sports.khan.co.kr/article/202612170420003/?utm_source=khan_rss&utm_medium=rss&utm_campaign=entertainment",
                    ["https://sports.khan.co.kr/rss/entertainment"]),
            article("스포츠경향", "문희, ‘크래시2’서 보여준 탄탄한 내공! 강약 조절 호연",
                    "https://sports.khan.co.kr/article/202612170420003/?utm_source=khan_rss&utm_medium=rss&utm_campaign=news",
                    ["https://sports.khan.co.kr/rss/news"]),
        ])
        rows = [r for cats in s["groups"]["domestic_media"].values() for r in cats]
        self.assertEqual(len(rows), 1)
        self.assertEqual([o["name"] for o in rows[0]["outlets"]], ["스포츠경향"])
        self.assertEqual(rows[0]["outlets"][0]["url"], "https://sports.khan.co.kr/article/202612170420003/")

    def test_same_publisher_is_listed_once_per_event(self):
        s = snapshot([
            article("스포츠경향", "‘키드냅 게임’ 문지인 “개인적으로도 새롭고 값진 경험”",
                    "https://sports.khan.co.kr/article/202612170226003/",
                    ["https://sports.khan.co.kr/rss/entertainment"]),
            article("스포츠경향", "‘키드냅 게임’ 문지인 “개인적으로도 새롭고 값진 경험”",
                    "https://sports.khan.co.kr/article/202612170226003/view",
                    ["https://sports.khan.co.kr/rss/entertainment_tv"]),
        ])
        rows = [r for cats in s["groups"]["domestic_media"].values() for r in cats]
        self.assertEqual(len(rows), 1)
        self.assertEqual([o["name"] for o in rows[0]["outlets"]], ["스포츠경향"])

    def test_other_publishers_still_join_the_same_event(self):
        s = snapshot([
            article("조선일보", "이재명 대통령, 국회에서 연설", "https://www.chosun.com/politics/2026/12/17/A/", [CHOSUN % "politics"]),
            article("동아일보", "이재명 대통령, 국회에서 연설", "https://www.donga.com/news/Politics/article/all/20261217/1", ["https://rss.donga.com/total.xml"]),
        ])
        rows = [r for cats in s["groups"]["domestic_media"].values() for r in cats]
        self.assertEqual(len(rows), 1)
        self.assertEqual(sorted(o["name"] for o in rows[0]["outlets"]), ["동아일보", "조선일보"])


class CollectorMergeTest(unittest.TestCase):
    def test_same_article_from_two_section_feeds_keeps_both_feeds(self):
        articles = {}
        merge(articles, {"media": "스포츠경향", "title": "문희, 호연", "url": "https://sports.khan.co.kr/article/1/?utm_campaign=news",
                         "published_at": PUBLISHED_AT, "feed_url": "https://sports.khan.co.kr/rss/news",
                         "feed_urls": ["https://sports.khan.co.kr/rss/news"], "categories": []})
        merge(articles, {"media": "스포츠경향", "title": "문희, 호연", "url": "https://sports.khan.co.kr/article/1/?utm_campaign=entertainment",
                         "published_at": None, "feed_url": "https://sports.khan.co.kr/rss/entertainment",
                         "feed_urls": ["https://sports.khan.co.kr/rss/entertainment"], "categories": ["연예"]})
        self.assertEqual(len(articles), 1)
        row = next(iter(articles.values()))
        self.assertEqual(row["url"], "https://sports.khan.co.kr/article/1/")
        self.assertEqual(row["feed_urls"], ["https://sports.khan.co.kr/rss/news", "https://sports.khan.co.kr/rss/entertainment"])
        self.assertEqual(row["categories"], ["연예"])

    def test_canonical_url_keeps_meaningful_parameters(self):
        self.assertEqual(canonical_url("https://news.sbs.co.kr/news/endPage.do?news_id=N1008896777&utm_source=x#top"),
                         "https://news.sbs.co.kr/news/endPage.do?news_id=N1008896777")


class SnapshotInvariantTest(unittest.TestCase):
    def test_domestic_snapshot_holds_no_foreign_language_and_no_entertainment_in_sports(self):
        payload = [
            article("조선일보", "韓米首脳、18日に会談", "https://www.chosun.com/jp/politics-national-jp/2026/12/17/A/", [CHOSUN % "politics"]),
            article("조선일보", "이재명 대통령, 국회에서 연설", "https://www.chosun.com/politics/2026/12/17/B/", [CHOSUN % "politics"]),
            article("스포츠경향", "Moonhee shows her range in ‘Crash 2’", "https://sports.khan.co.kr/en/article/2/", ["https://sports.khan.co.kr/rss/entertainment"]),
            article("스포츠경향", "문희, ‘크래시2’서 보여준 탄탄한 내공", "https://sports.khan.co.kr/article/3/", ["https://sports.khan.co.kr/rss/entertainment"]),
            article("스포츠경향", "슬로우베드, 무인체험룸 오픈", "https://sports.khan.co.kr/article/4/", ["https://sports.khan.co.kr/rss/life"]),
            article("스포츠경향", "이현중, NBA 도전 실기테스트", "https://sports.khan.co.kr/article/5/", ["https://sports.khan.co.kr/rss/basketball"]),
        ]
        s = snapshot(payload)
        import re
        kana = re.compile(r"[\u3040-\u309F\u30A0-\u30FF]")
        hangul = re.compile(r"[가-힣]")
        for rows in s["groups"]["domestic_media"].values():
            for row in rows:
                self.assertFalse(kana.search(row["title"]), row["title"])
                self.assertTrue(hangul.search(row["title"]), row["title"])
                for outlet in row["outlets"]:
                    self.assertFalse(snap.non_korean_edition(outlet["url"]), outlet["url"])
        sports = s["groups"]["domestic_media"]["스포츠"]
        self.assertEqual([r["title"] for r in sports], ["이현중, NBA 도전 실기테스트"])
        for cats in s["groups"].values():
            for rows in cats.values():
                for row in rows:
                    names = [o["name"] for o in row["outlets"]]
                    self.assertEqual(len(names), len(set(names)), row["title"])


class PublishTest(unittest.TestCase):
    """오늘·날짜별 스냅샷 게시와 7일 만료 삭제."""

    def setUp(self):
        import tempfile
        self._tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self._tmp.cleanup)
        self.out = pathlib.Path(self._tmp.name)

    def publish_at(self, when, articles=None):
        payload = {"collected_at": when,
                   "articles": articles if articles is not None else [
                       article("조선일보", "이재명 대통령, 국회에서 연설", "https://www.chosun.com/politics/2026/12/17/%s/" % when[:10],
                               [CHOSUN % "politics"])]}
        return snap.publish(snap.build(payload), self.out)

    def test_writes_current_dated_and_available_dates(self):
        result = self.publish_at("2026-12-17T05:38:27+00:00")
        self.assertTrue((self.out / "current.json").is_file())
        self.assertTrue((self.out / "2026-12-17.json").is_file())
        dates = json.loads((self.out / "available-dates.json").read_text(encoding="utf-8"))
        self.assertEqual(dates["dates"], ["2026-12-17"])
        self.assertEqual(result["date"], "2026-12-17")
        current = json.loads((self.out / "current.json").read_text(encoding="utf-8"))
        self.assertEqual(current["date"], "2026-12-17")
        self.assertEqual(current["generatedAt"], "2026-12-17T05:38:27+00:00")
        self.assertGreater(len(current["groups"]["domestic_media"]["정치"]), 0)

    def test_kst_date_decides_the_file_name(self):
        # 2026-12-17T16:30Z = 2026-12-18 01:30 KST
        result = self.publish_at("2026-12-17T16:30:00+00:00")
        self.assertEqual(result["date"], "2026-12-18")
        self.assertTrue((self.out / "2026-12-18.json").is_file())

    def test_prunes_only_dates_older_than_seven_days(self):
        head = self.publish_at("2026-12-10T00:10:00+00:00")  # 12-10 09:10 KST
        self.assertTrue((self.out / "2026-12-10.json").is_file())
        for day in (11, 12, 13, 14, 15, 16):
            self.publish_at("2026-12-%02dT00:10:00+00:00" % day)
        # 12-17 06:00 KST 기준 보관일은 12-11 ~ 12-17 → 12-10만 지운다.
        result = self.publish_at("2026-12-16T21:00:00+00:00")
        self.assertEqual(result["date"], "2026-12-17")
        self.assertEqual(result["removed"], ["2026-12-10.json"])
        self.assertFalse((self.out / "2026-12-10.json").exists())
        self.assertTrue((self.out / "2026-12-11.json").is_file())
        dates = json.loads((self.out / "available-dates.json").read_text(encoding="utf-8"))["dates"]
        self.assertEqual(dates, ["2026-12-%02d" % d for d in range(17, 10, -1)])
        self.assertEqual(len(dates), 7)
        self.assertEqual(head["removed"], [])

    def test_available_dates_are_latest_first_and_capped(self):
        for offset in range(9):
            day = dt.date(2026, 12, 1) + dt.timedelta(days=offset)
            (self.out / (day.isoformat() + ".json")).write_text("{}", encoding="utf-8")
        result = self.publish_at("2026-12-09T03:00:00+00:00")
        dates = json.loads((self.out / "available-dates.json").read_text(encoding="utf-8"))["dates"]
        self.assertEqual(dates, ["2026-12-09", "2026-12-08", "2026-12-07", "2026-12-06",
                                 "2026-12-05", "2026-12-04", "2026-12-03"])
        self.assertEqual(len(result["removed"]), 2)  # 12-01, 12-02


if __name__ == "__main__":
    unittest.main(verbosity=2)
