"""Collect public RSS/Atom metadata; output JSON to stdout."""
import concurrent.futures
import datetime as dt
import json
import urllib.request
import urllib.parse
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime
from validate_rss import ROOT, canonical_url, local

def collect(job):
    media, url = job
    try:
        req = urllib.request.Request(url, headers={"User-Agent":"MoaHome-RSS/1.0"})
        with urllib.request.urlopen(req, timeout=15) as response:
            data = response.read(4000001)
        if len(data)>4000000:
            raise ValueError("feed too large")
        root = ET.fromstring(data)
        if local(root.tag).lower() not in ("rss","rdf","feed"):
            raise ValueError("invalid feed")
        articles = []
        for entry in root.iter():
            if local(entry.tag) not in ("item","entry"):
                continue
            fields = {local(c.tag):c for c in entry}
            title = "".join(fields["title"].itertext()).strip() if "title" in fields else ""
            links = [c for c in entry if local(c.tag)=="link"]
            link = next((c.get("href") or c.text for c in links if c.get("rel","alternate")=="alternate" and (c.get("href") or c.text)), "")
            link = urllib.parse.urljoin(url,link.strip()) if link else ""
            if not title or urllib.parse.urlsplit(link).scheme not in ("http","https"):
                continue
            published = None
            for key in ("pubDate","published","updated","date"):
                if key not in fields or not fields[key].text:
                    continue
                try:
                    raw=fields[key].text
                    try: date=parsedate_to_datetime(raw)
                    except (ValueError,TypeError): date=dt.datetime.fromisoformat(raw.replace("Z","+00:00"))
                    if date.tzinfo: published=date.astimezone(dt.timezone.utc).isoformat(); break
                except (ValueError,TypeError,OverflowError): pass
            categories = list(dict.fromkeys((c.get("term") or "".join(c.itertext())).strip() for c in entry if local(c.tag)=="category"))
            source=fields.get("source")
            source_url=source.get("url","") if source is not None else ""
            articles.append({"publisher_source_url":source_url,"media":media,"title":title,"url":link,"published_at":published,"feed_url":url,"feed_urls":[url],"categories":[c for c in categories if c]})
        return articles, None
    except Exception as exc:
        return [], {"media":media,"url":url,"error":str(exc)}

def merge(articles, row):
    """One record per article: the same story served by several section feeds keeps every feed."""
    key = canonical_url(row["url"])
    row["url"] = key
    kept = articles.get(key)
    if kept is None:
        articles[key] = row
        return
    kept["feed_urls"] = list(dict.fromkeys((kept.get("feed_urls") or []) + row["feed_urls"]))
    kept["categories"] = list(dict.fromkeys(kept.get("categories", []) + row["categories"]))
    if not kept.get("published_at") and row.get("published_at"):
        kept["published_at"] = row["published_at"]
    if not kept.get("publisher_source_url") and row.get("publisher_source_url"):
        kept["publisher_source_url"] = row["publisher_source_url"]

def run():
    """피드를 모두 받아 스냅샷 작성기에 넘길 payload를 만든다."""
    media=sum([json.loads((ROOT / n).read_text(encoding="utf-8")) for n in ("domestic_media.json","foreign_media.json")],[])
    jobs=list(dict.fromkeys((m["name"],c["url"]) for m in media for c in m.get("rss_candidates",[]) if c.get("status")=="fresh"))
    routes=json.loads((ROOT/"collection_routes.json").read_text(encoding="utf-8"))["sources"]
    fallback_jobs=[(m["name"],m["fallback"]["url"]) for m in routes if m["fallback"]["status"]=="fresh"]
    articles={}
    discovery=[]
    errors=[]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for rows,error in pool.map(collect,jobs):
            if error: errors.append(error)
            for row in rows:
                merge(articles,row)
    covered={a["media"] for a in articles.values() if a.get("published_at") and dt.datetime.fromisoformat(a["published_at"]) >= dt.datetime.now(dt.timezone.utc)-dt.timedelta(days=1)}
    fallback_jobs=[j for j in fallback_jobs if j[0] not in covered]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for rows,error in pool.map(collect,fallback_jobs):
            if error: errors.append(error)
            for row in rows:
                row.update(source_type="google_news_discovery",original_url_verified=False, publisher_source_host=urllib.parse.urlsplit(row.get("publisher_source_url","")).hostname)
                discovery.append(row)
    return {"fallback_feed_count":len(fallback_jobs),"unverified_discovery":discovery,"collected_at":dt.datetime.now(dt.timezone.utc).isoformat(),"feed_count":len(jobs),"articles":sorted(articles.values(),key=lambda a:a["published_at"] or "",reverse=True),"errors":errors}

def main():
    print(json.dumps(run(),ensure_ascii=False,indent=2))

if __name__== "__main__":
    main()
