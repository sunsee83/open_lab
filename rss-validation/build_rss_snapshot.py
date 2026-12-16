"""Build a staged daily snapshot; never overwrite live data implicitly."""
import datetime as dt
import hashlib
import html
import unicodedata
import json
import pathlib
import re
import sys
from validate_rss import ROOT

KST=dt.timezone(dt.timedelta(hours=9))
RULES={
"스포츠":r"축구|야구|농구|배구|올림픽|football|soccer|basketball|baseball|tennis|sports",
"연예":r"배우|아이돌|가수|연예|celebrity|hollywood|entertainment",
"과학기술":r"반도체|인공지능|우주|과학|technology|science|space|\bAI\b",
"경제":r"증시|주가|금리|환율|경제|기업|market|economy|stocks|inflation",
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
def clean_title(value):
    return " ".join(unicodedata.normalize("NFKC",html.unescape(value)).split())

def classify(a):
    title=clean_title(a["title"])
    entertainment=bool(re.search(r"배우|아이돌|가수|드라마|예능|celebrity|hollywood",title,re.I))
    promotion=bool(re.search(r"할인|판촉|특가|신제품|출시|프로모션|discount|promotion",title,re.I))
    if entertainment: return "연예","title_subject_override"
    if promotion: return "경제","title_subject_override"
    for label in a.get("categories",[]):
        for c,p in ALIASES.items():
            if re.fullmatch(p,label.strip(),re.I): return c,"publisher_category"
    from urllib.parse import urlsplit,unquote
    for field in ("url","feed_url"):
        path=unquote(urlsplit(a.get(field,"")).path)
        for segment in re.split(r"[/_.-]",path):
            for c,p in ALIASES.items():
                if re.fullmatch(p,segment,re.I): return c,"publisher_url_provisional"
    specialist={"BBC Sport":"스포츠","ESPN":"스포츠","Sky Sports":"스포츠","스포츠경향":"스포츠","스포츠조선":"스포츠","TechCrunch":"과학기술","The Verge":"과학기술","Nature":"과학기술","Science":"과학기술","MIT Technology Review":"과학기술","Variety":"연예","Deadline":"연예","Billboard":"연예","The Hollywood Reporter":"연예","텐아시아":"연예","Financial Times":"경제","Bloomberg":"경제"}
    c=next((c for c,p in RULES.items() if re.search(p,a["title"],re.I)),None)
    if c: return c,"title_keyword_provisional"
    return specialist.get(a["media"]),"publisher_specialty_provisional"

def build(payload):
    now=dt.datetime.fromisoformat(payload["collected_at"].replace("Z","+00:00"))
    if now.tzinfo is None: raise ValueError("timezone required")
    start=now.astimezone(KST).replace(hour=0,minute=0,second=0,microsecond=0)
    cfg=json.loads((ROOT.parent/"config/app.json").read_text(encoding="utf-8"))
    feeds=[t["id"] for t in cfg["tabs"] if t["id"].endswith(("_media","_community"))]
    groups={f:{c:[] for c in cfg["categories"]} for f in feeds}
    owners={m["name"]:f for f in ("domestic_media","foreign_media") for m in json.loads((ROOT/(f+".json")).read_text(encoding="utf-8"))}
    excluded={"date":0,"source":0,"category":0}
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
        category, method=classify(a)
        if not category: excluded["category"]+=1; continue
        key=hashlib.sha256(a["url"].encode()).hexdigest()[:24]
        if key in seen: continue
        seen.add(key)
        title_key=(feed,re.sub(r"[^\w]+","",a["title"].casefold()))
        outlet={"name":a["media"],"url":a["url"],"publishedAt":date.isoformat()}
        if title_key in titles:
            row=titles[title_key]
            if not any(o["url"]==outlet["url"] for o in row["outlets"]): row["outlets"].append(outlet)
            continue
        groups[feed][category].append({"eventId":"rss-"+key,"title":a["title"],"status":"EXISTING","tags":[],"publishedAt":date.isoformat(),"outlets":[{"name":a["media"],"url":a["url"],"publishedAt":date.isoformat()}],"classificationMethod":method,"rankBasis":"recency"})
        titles[title_key]=groups[feed][category][-1]
    for cats in groups.values():
        for rows in cats.values():
            rows.sort(key=lambda r:dt.datetime.fromisoformat(r["publishedAt"]),reverse=True)
            for i,r in enumerate(rows,1): r["rank"]=i
    return {"period":"today","date":None,"generatedAt":now.isoformat(),"windowStart":start.isoformat(),"windowEnd":now.isoformat(),"groups":groups,"rssImport":{"excluded":excluded,"articleCount":len(seen),"classification":"provisional","eventGrouping":"exact_normalized_title_within_feed","displayCount":len(titles)}}
if __name__=="__main__":
    payload=json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"))
    print(json.dumps(build(payload),ensure_ascii=False,indent=2))
