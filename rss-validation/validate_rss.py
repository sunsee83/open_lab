"""Read-only RSS probe. Run from any directory: python validate_rss.py."""
import concurrent.futures
import datetime as dt
import json
import pathlib
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

ROOT = pathlib.Path(__file__).resolve().parent
NOW = dt.datetime.now(dt.timezone.utc)
TRACKING_PARAMS = {"utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
                   "utm_id", "utm_name", "utm_reader", "utm_brand", "utm_social",
                   "fbclid", "gclid", "msclkid", "igshid", "smid", "oly_enc_id", "oly_anon_id"}

def local(tag):
    return tag.rsplit("}", 1)[-1]

def canonical_url(url):
    """Same article regardless of feed: drop the fragment and tracking parameters."""
    parts = urllib.parse.urlsplit(urllib.parse.urldefrag(url)[0])
    query = [(k, v) for k, v in urllib.parse.parse_qsl(parts.query, keep_blank_values=True)
             if k.lower() not in TRACKING_PARAMS]
    return urllib.parse.urlunsplit((parts.scheme, parts.netloc, parts.path, urllib.parse.urlencode(query), ""))

def probe(job):
    name, url = job
    result = {"media": name, "url": url, "checked_at": NOW.isoformat()}
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "MoaHome-RSS-Validator/1.0", "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml"})
        with urllib.request.urlopen(req, timeout=15) as response:
            result.update(http_status=response.status, final_url=response.geturl())
            data = response.read(4000001)
        if len(data) > 4000000:
            raise ValueError("response too large")
        root = ET.fromstring(data)
        if local(root.tag).lower() not in ("rss", "rdf", "feed"):
            raise ValueError("not an RSS or Atom feed")
        entries = [e for e in root.iter() if local(e.tag) in ("item", "entry")]
        dates = []
        for entry in entries:
            for child in entry:
                if local(child.tag) not in ("pubDate", "published", "updated", "date") or not child.text:
                    continue
                try:
                    try:
                        date = parsedate_to_datetime(child.text)
                    except (ValueError, TypeError):
                        date = dt.datetime.fromisoformat(child.text.replace("Z", "+00:00"))
                    if date.tzinfo is not None:
                        dates.append(date.astimezone(dt.timezone.utc))
                except (ValueError, TypeError, OverflowError):
                    pass
        latest = max(dates, default=None)
        result.update(entries=len(entries), latest=latest.isoformat() if latest else None)
        result["status"] = ("empty" if not entries else "undated" if not latest else "future_date" if latest > NOW + dt.timedelta(hours=1) else "stale" if NOW-latest > dt.timedelta(days=7) else "fresh")
    except Exception as exc:
        result.update(status="failed", error=str(exc))
    return result

def main():
    media = sum([json.loads((ROOT / filename).read_text(encoding="utf-8")) for filename in ("domestic_media.json", "foreign_media.json")], [])
    jobs = list(dict.fromkeys((m["name"], c["url"]) for m in media for c in m.get("rss_candidates", [])))
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(probe, jobs))
    print(json.dumps({"checked_at": NOW.isoformat(), "media_count": len(media), "candidate_count": len(jobs), "results": results}, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
