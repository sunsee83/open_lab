"""Build a staged daily snapshot; never overwrite live data implicitly."""
import datetime as dt
import hashlib
import html
import unicodedata
import json
import pathlib
import re
import sys
from urllib.parse import parse_qsl, unquote, urlsplit
from validate_rss import ROOT, canonical_url

KST=dt.timezone(dt.timedelta(hours=9))
RULES={
"스포츠":r"축구|야구|농구|배구|올림픽|football|soccer|basketball|baseball|tennis|sports",
"연예":r"배우|아이돌|가수|연예|celebrity|hollywood|entertainment",
"과학기술":r"반도체|인공지능|우주|과학|technology|science|space|\bAI\b",
"경제":r"증시|주가|금리|환율|경제|기업|매출|실적|market|economy|stocks|inflation",
"정치":r"국회|대통령|정당|선거|정치|election|parliament|president",
"문화":r"전시|공연|문학|박물관|문화|museum|culture|literature",
"국제":r"외교|정상회담|국제|외신|diplomacy|international|foreign affairs",
"사회":r"사건|사고|경찰|법원|교육|복지|재난|police|court|education|health"}
ALIASES={
"정치":r"정치|politics|government",
"사회":r"사회|society|crime|education|health",
"경제":r"경제|business|economy|finance|markets",
"국제":r"국제|world|international|global",
"과학기술":r"과학|기술|science|technology|tech|it",
"문화":r"문화|culture|arts|books|travel|life",
"연예":r"연예|entertainment|celebrity|showbiz",
"스포츠":r"스포츠|sports|sport|football|baseball"}
# A domestic tab shows Korean-language reporting only. This is the safety net; the feed list
# itself is kept on Korean-only editions (see domestic_media.json).
KANA=re.compile(r"[\u3040-\u309F\u30A0-\u30FF]")
HANGUL=re.compile(r"[가-힣]")
NON_KOREAN_EDITION_HOSTS={"chosunonline.com","jp.chosun.com","english.chosun.com","jp.yna.co.kr","cn.yna.co.kr","english.donga.com","koreatimes.co.kr","koreaherald.com","koreajoongangdaily.joins.com"}
NON_KOREAN_EDITION_HOST_PREFIXES=("jp.","ja.","en.","eng.","cn.","zh.")
NON_KOREAN_EDITION_SEGMENTS={"jp","ja","en","eng","jpn","cn","zh","en-us","en_us"}
# Section names used by publisher feeds and article URLs, so an entertainment or life story
# served by one of a sports paper's section feeds is not filed as sports.
SECTION_CATEGORY={
"entertainment":"연예","entertainments":"연예","entertain":"연예","entertainment_tv":"연예","entertainment_photo":"연예",
"entertainment_music":"연예","entertainment_movie":"연예","k-culture":"연예","kpop":"연예","showbiz":"연예","star":"연예","celebrity":"연예",
"sports":"스포츠","sports-all":"스포츠","sport":"스포츠","sports_general":"스포츠","baseball":"스포츠","baseball_korea-baseball":"스포츠",
"baseball_world-baseball":"스포츠","soccer":"스포츠","soccer_korea-soccer":"스포츠","soccer_world-soccer":"스포츠","football":"스포츠",
"basketball":"스포츠","volleyball":"스포츠","golf":"스포츠","e-sports":"스포츠","mma":"스포츠","world-baseball":"스포츠",
"life":"문화","culture":"문화","culture-life":"문화","arts":"문화","books":"문화","travel":"문화","museum":"문화",
"politics":"정치","political":"정치","national":"사회","society":"사회","crime":"사회","education":"사회","health":"사회","medical":"사회",
"economy":"경제","business":"경제","industry":"경제","finance":"경제","market":"경제","markets":"경제",
"international":"국제","world":"국제","global":"국제",
"science":"과학기술","tech":"과학기술","technology":"과학기술","it":"과학기술","ai":"과학기술"}
TOPICAL_CATEGORIES={"연예","스포츠"}

def clean_title(value):
    return " ".join(unicodedata.normalize("NFKC",html.unescape(value)).split())

def non_korean_edition(url):
    parts=urlsplit(url)
    host=(parts.hostname or "").lower()
    if host in NON_KOREAN_EDITION_HOSTS or host.startswith(NON_KOREAN_EDITION_HOST_PREFIXES):
        return True
    segments=[s for s in unquote(parts.path).split("/") if s]
    return bool(segments) and segments[0].lower() in NON_KOREAN_EDITION_SEGMENTS

def korean_only(a):
    """Reason a domestic item is not Korean reporting, or None when it is."""
    if KANA.search(a["title"]):
        return "language"
    if not HANGUL.search(a["title"]):
        return "language"
    for url in [a.get("url","")]+list(a.get("feed_urls") or [a.get("feed_url","")]):
        if url and non_korean_edition(url):
            return "edition"
    return None

def section_category(a):
    """(topical, other) category from the article path, its utm_campaign and the feeds that served it."""
    tokens=[]
    parts=urlsplit(a.get("url",""))
    segments=[s for s in unquote(parts.path).split("/") if s]
    if segments:
        tokens.append(segments[0])
    tokens += [v for k,v in parse_qsl(parts.query) if k.lower()=="utm_campaign"]
    for feed in a.get("feed_urls") or [a.get("feed_url","")]:
        feed_segments=[s for s in unquote(urlsplit(feed).path).split("/") if s]
        if feed_segments:
            tokens.append(feed_segments[-1])
    topical=other=None
    for token in tokens:
        name=token.strip().lower()
        for suffix in (".xml",".rss",".atom"):
            name=name.removesuffix(suffix)
        category=SECTION_CATEGORY.get(name)
        if not category:
            continue
        if category in TOPICAL_CATEGORIES:
            topical=topical or category
        else:
            other=other or category
    return topical,other

def classify(a):
    title=clean_title(a["title"])
    entertainment=bool(re.search(r"배우|아이돌|가수|드라마|예능|celebrity|hollywood",title,re.I))
    promotion=bool(re.search(r"할인|판촉|특가|신제품|출시|프로모션|discount|promotion",title,re.I))
    if entertainment: return "연예","title_subject_override"
    if promotion: return "경제","title_subject_override"
    topical,other=section_category(a)
    if topical: return topical,"publisher_section"
    for label in a.get("categories",[]):
        for c,p in ALIASES.items():
            if re.fullmatch(p,label.strip(),re.I): return c,"publisher_category"
    for segment in re.split(r"[/_.-]",unquote(urlsplit(a.get("url","")).path)):
        for c,p in ALIASES.items():
            if re.fullmatch(p,segment,re.I): return c,"publisher_url_provisional"
    specialist={"BBC Sport":"스포츠","ESPN":"스포츠","Sky Sports":"스포츠","스포츠경향":"스포츠","스포츠조선":"스포츠","TechCrunch":"과학기술","The Verge":"과학기술","Nature":"과학기술","Science":"과학기술","MIT Technology Review":"과학기술","Variety":"연예","Deadline":"연예","Billboard":"연예","The Hollywood Reporter":"연예","텐아시아":"연예","Financial Times":"경제","Bloomberg":"경제"}
    c=next((c for c,p in RULES.items() if re.search(p,title,re.I)),None)
    if c: return c,"title_keyword_provisional"
    if other: return other,"publisher_section_provisional"
    return specialist.get(a["media"]),"publisher_specialty_provisional"

def build(payload):
    now=dt.datetime.fromisoformat(payload["collected_at"].replace("Z","+00:00"))
    if now.tzinfo is None: raise ValueError("timezone required")
    start=now.astimezone(KST).replace(hour=0,minute=0,second=0,microsecond=0)
    cfg=json.loads((ROOT.parent/"config/app.json").read_text(encoding="utf-8"))
    feeds=[t["id"] for t in cfg["tabs"] if t["id"].endswith(("_media","_community"))]
    groups={f:{c:[] for c in cfg["categories"]} for f in feeds}
    owners={m["name"]:f for f in ("domestic_media","foreign_media") for m in json.loads((ROOT/(f+".json")).read_text(encoding="utf-8"))}
    excluded={"date":0,"source":0,"language":0,"edition":0,"category":0}
    seen=set()
    titles={}
    for a in payload["articles"]:
        try: date=dt.datetime.fromisoformat((a.get("published_at") or "").replace("Z","+00:00"))
        except ValueError: excluded["date"]+=1; continue
        if date.tzinfo is None or not start<=date<=now: excluded["date"]+=1; continue
        feed=owners.get(a["media"])
        if not feed: excluded["source"]+=1; continue
        a={**a,"title":clean_title(a["title"])}
        if not a["title"]: continue
        if feed.split("_")[0]=="domestic":
            reason=korean_only(a)
            if reason: excluded[reason]+=1; continue
        a["url"]=canonical_url(a["url"])
        category, method=classify(a)
        if not category: excluded["category"]+=1; continue
        key=hashlib.sha256(a["url"].encode()).hexdigest()[:24]
        if key in seen: continue
        seen.add(key)
        title_key=(feed,re.sub(r"[^\w]+","",a["title"].casefold()))
        outlet={"name":a["media"],"url":a["url"],"publishedAt":date.isoformat()}
        if title_key in titles:
            row=titles[title_key]
            for i,kept in enumerate(row["outlets"]):
                if kept["name"]==outlet["name"]:
                    if len(outlet["url"])<len(kept["url"]): row["outlets"][i]=outlet
                    break
            else:
                row["outlets"].append(outlet)
            continue
        groups[feed][category].append({"eventId":"rss-"+key,"title":a["title"],"status":"EXISTING","tags":[],"publishedAt":date.isoformat(),"outlets":[outlet],"classificationMethod":method,"rankBasis":"recency"})
        titles[title_key]=groups[feed][category][-1]
    for cats in groups.values():
        for rows in cats.values():
            rows.sort(key=lambda r:dt.datetime.fromisoformat(r["publishedAt"]),reverse=True)
            for i,r in enumerate(rows,1): r["rank"]=i
    return {"period":"today","date":None,"generatedAt":now.isoformat(),"windowStart":start.isoformat(),"windowEnd":now.isoformat(),"groups":groups,"rssImport":{"excluded":excluded,"articleCount":len(seen),"classification":"provisional","eventGrouping":"exact_normalized_title_within_feed","displayCount":len(titles)}}
KEEP_DAYS=7


def dated_files(out_dir):
    return sorted((p for p in pathlib.Path(out_dir).glob("????-??-??.json") if p.is_file()),
                  key=lambda p:p.stem,reverse=True)


def publish(snapshot,out_dir,keep_days=KEEP_DAYS):
    """오늘 스냅샷을 current.json과 날짜 파일로 저장하고 7일이 지난 날짜 파일을 지운다.

    - current.json  : 화면이 오늘 목록으로 읽는 파일(항상 오늘 것)
    - YYYY-MM-DD.json : 그 날짜의 목록(지난 날짜 선택용)
    - available-dates.json : 조회 가능한 날짜(최신 먼저, 최대 keep_days개)
    """
    if keep_days<1: raise ValueError("keep_days must be >= 1")
    out=pathlib.Path(out_dir)
    out.mkdir(parents=True,exist_ok=True)
    now=dt.datetime.fromisoformat(snapshot["generatedAt"].replace("Z","+00:00"))
    if now.tzinfo is None: raise ValueError("timezone required")
    day=now.astimezone(KST).date()
    window={(day-dt.timedelta(days=offset)).isoformat() for offset in range(keep_days)}
    body=snapshot if snapshot.get("date") else {**snapshot,"date":day.isoformat()}
    text=json.dumps(body,ensure_ascii=False,separators=(",",":"))+"\n"
    (out/f"{day.isoformat()}.json").write_text(text,encoding="utf-8")
    (out/"current.json").write_text(text,encoding="utf-8")
    removed=[]
    for path in dated_files(out):
        if path.stem not in window:
            path.unlink(); removed.append(path.name)
    dates=[p.stem for p in dated_files(out) if p.stem in window][:keep_days]
    (out/"available-dates.json").write_text(
        json.dumps({"dates":dates,"updatedAt":now.isoformat()},ensure_ascii=False,separators=(",",":"))+"\n",
        encoding="utf-8")
    return {"date":day.isoformat(),"dates":dates,"removed":removed,
            "currentBytes":len(text.encode("utf-8"))}


if __name__=="__main__":
    payload=json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"))
    snapshot=build(payload)
    if len(sys.argv)>2 and sys.argv[2]=="--publish":
        print(json.dumps(publish(snapshot,pathlib.Path(__file__).resolve().parent/"output"),ensure_ascii=False))
    else:
        print(json.dumps(snapshot,ensure_ascii=False,indent=2))
