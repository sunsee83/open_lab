"""Build a staged daily snapshot; never overwrite live data implicitly."""
import datetime as dt
import hashlib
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
    for a in payload["articles"]:
        try: date=dt.datetime.fromisoformat((a.get("published_at") or "").replace("Z","+00:00"))
        except ValueError: excluded["date"]+=1; continue
        if date.tzinfo is None or not start<=date<=now: excluded["date"]+=1; continue
        feed=owners.get(a["media"])
        if not feed: excluded["source"]+=1; continue
        category=next((c for c,p in RULES.items() if re.search(p,a["title"],re.I)),None)
        if not category: excluded["category"]+=1; continue
        key=hashlib.sha256(a["url"].encode()).hexdigest()[:24]
        if key in seen: continue
        seen.add(key)
        groups[feed][category].append({"eventId":"rss-"+key,"title":a["title"],"status":"EXISTING","tags":[],"publishedAt":date.isoformat(),"outlets":[{"name":a["media"],"url":a["url"],"publishedAt":date.isoformat()}],"classificationMethod":"title_keyword_provisional","rankBasis":"recency"})
    for cats in groups.values():
        for rows in cats.values():
            rows.sort(key=lambda r:dt.datetime.fromisoformat(r["publishedAt"]),reverse=True)
            for i,r in enumerate(rows,1): r["rank"]=i
    return {"period":"today","date":None,"generatedAt":now.isoformat(),"windowStart":start.isoformat(),"windowEnd":now.isoformat(),"groups":groups,"rssImport":{"excluded":excluded,"articleCount":len(seen),"classification":"provisional","eventGrouping":"not_performed"}}
if __name__=="__main__":
    payload=json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"))
    print(json.dumps(build(payload),ensure_ascii=False,indent=2))
