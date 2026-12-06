(()=>{
'use strict';
const K='__RISAVE100',V='2.6.2';
const DB='ri-bookmarklet',STORE='handles',DIRKEY='instagram-download-dir',MODEKEY='riSaveMode',DATAKEY='riMetricsV1';
try{window.__RI_ACTIVE?.destroy?.()}catch{}
let sheet,uiHost,launcher,toast,obs,dirHandle=null,locked=null;
let overlay=readStorage('riOverlay')!=='off',autoLookup=readStorage('riAutoLookup')!=='off';
let saveMode=readStorage(MODEKEY)||'default',sheetView='media',lastTab='media',ensureQueued=false,routeTick='';
const cache=new Map(),metricStore=readJson(DATAKEY,{}),queue=[];
const inFlight=new Map(),failures=new Map(),controllers=new Set(),timers=new Set(),intervals=new Set();
const CACHE_MS=600000,RETRY_MS=30000;
const nativeReadAt=new Map();
const originalFetch=window.fetch||fetch;let apiBlockedUntil=0,autoPausedUntil=0;const preparedDownloads=new Map(),temporaryUrls=new Set(),folderIssues=new Map();let dirWrites=Promise.resolve();
let slideSelection=null,videoSelection=null;const screenAlbums=new Map();
let saveScope=null,commentJob=null,commentActivity=null,surfaceGeneration=0;const batchRecords=new Map();
let destroyed=false,storageWarning=false;
const researchStore=readJson('riResearchV1',{});let commentLimit=100,commentSort='latest';
const SAVE_HISTORY_KEY='riSaveHistoryV1',saveHistory=readJson(SAVE_HISTORY_KEY,{}),PREPARED_LIMIT=256*1024*1024;
const MULTI_KEY='riMultiDownload';let multiDownload=readStorage(MULTI_KEY)==='individual'?'individual':'zip';
let worker=false,surfaceFrame=null,renderTarget;
const activity={state:'idle'};
const safe=s=>String(s||'x').replace(/[^\w-]/g,'_').slice(0,40);
const POST_LINKS='a[href*="/reel/"],a[href*="/reels/"],a[href*="/p/"],a[href*="/tv/"]';
const metricDefs=[['views','조회수'],['likes','좋아요'],['comments','댓글'],['reposts','재게시'],['shares','공유'],['plays','재생수'],['er','반응률'],['growth','24시간 변화'],['multiple','기존 게시물 대비'],['date','게시일']];

const zipCrcTable=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);return i>>>0});
const [saveVideo,saveAudio,saveImage,savePhoto]=['video','audio','image','photo'].map(kind=>saveKind.bind(null,kind));

// 공통 도구와 상태
function readStorage(k){try{return localStorage.getItem(k)}catch{return null}}
function writeStorage(k,v){try{localStorage.setItem(k,v);return true}catch{if(!storageWarning){storageWarning=true;queueMicrotask(()=>notify('기록 저장 실패 · 내보내기를 이용하세요.'))}return false}}
function friendlyError(e){return e?.status===404||e?.message==='HTTP 404'?'원본 주소를 찾을 수 없습니다. 게시물 링크로 다시 열어 주세요.':e?.status===429?'요청이 제한되었습니다. 잠시 후 다시 시도하세요.':e?.status===401||e?.status===403?'원본 접근 제한 · 화면 자료를 확인하세요.':e?.message||String(e)}
function abortError(msg='작업 취소'){return new DOMException(msg,'AbortError')}
function live(){if(destroyed)throw abortError()}
function saveLive(){live();if(saveScope?.cancelled||saveScope?.code&&saveScope.signature!==surfaceSignature())throw abortError()}
function later(fn,ms){const id=setTimeout(()=>{timers.delete(id);if(!destroyed)fn()},ms);timers.add(id);return id}
function every(fn,ms){const id=setInterval(()=>{if(!destroyed)fn()},ms);intervals.add(id);return id}
function ownNode(node){const el=node?.nodeType===1?node:node?.parentElement;return !!el?.closest?.('[data-ri-owned],.ri98-card-ui,#ri98-style,#__ri_update_btn')}
function readJson(k,f){try{const x=JSON.parse(readStorage(k));return x&&typeof x==='object'&&!Array.isArray(x)?x:f}catch{return f}}

// 게시물 인식 및 화면 탐색
function parseHref(h){try{const u=new URL(h,location.origin),m=u.pathname.match(/^\/(?:[\w.]+\/)?(reels?|p|tv)\/([\w-]+)\/?$/i);return u.protocol==='https:'&&/(^|\.)instagram\.com$/i.test(u.hostname)&&m&&!Object.hasOwn(Object.prototype,m[2])?{kind:/^reels?$/i.test(m[1])?'reel':m[1].toLowerCase(),code:m[2],permalink:u.origin===location.origin?u.pathname:undefined}:null}catch{return null}}
function routeId(){return parseHref(location.pathname)}
function routeSignature(){const id=routeId();return id?id.kind+':'+id.code:location.pathname+location.search}
function surfaceSignature(id=currentId()){return routeSignature()+'|'+(id?.code||'')}
function pinnedId(){
 if(locked&&locked.path!==routeSignature())locked=null;
 return locked?.id||null
}
const discoveryView=()=>/^\/(?:explore|popular)(?:\/|$)/.test(location.pathname);
const reelStream=()=>/^\/reels\/?$/i.test(location.pathname);
function reelView(){return routeId()?.kind==='reel'||reelStream()}
function targetId(){return pinnedId()||(surfaceFrame||readSurfaceFrame()).id}
function currentId(){return renderTarget!==undefined?renderTarget:targetId()}
function uniqueIds(xs){return [...new Map(xs.map(x=>parseHref(x.href)).filter(Boolean).map(x=>[x.code,x])).values()]}
function feedPostId(a,media){const links=[...a.querySelectorAll(POST_LINKS)],timed=uniqueIds(links.filter(x=>x.querySelector('time'))),bound=parseHref(media?.closest?.('a[href]')?.href),ids=uniqueIds(links);
 if(bound)return bound;if(timed.length===1)return timed[0];if(timed.length>1)return null;if(ids.length===1)return ids[0];
 const u=screenMediaUrl(media?.currentSrc||media?.src)||screenMediaUrl(media?.poster);return u?observedId(u):null
}
function gridAnchors(){
 const discovery=discoveryView();
 return [...document.querySelectorAll(POST_LINKS)].flatMap(a=>{
  const id=parseHref(a.href),media=a.querySelector('img,video');
  if(!id||!media)return [];
  const w=a.offsetWidth||media.offsetWidth,h=a.offsetHeight||media.offsetHeight;
  if(w<70||h<70||w>innerWidth*.52&&!discovery)return [];
  return [{a,id}]
 })
}
function extraMediaCards(existing){const out=[],hosts=new Set(existing.map(f=>f.media.parentElement));for(const media of document.querySelectorAll('main img,main video,[role="main"] img,[role="main"] video')){if(ownNode(media)||!nearScreen(media)||existing.some(f=>f.article.contains(media))||media.closest(POST_LINKS))continue;const r=media.getBoundingClientRect();if(r.width<70||r.height<70)continue;const u=screenMediaUrl(media.currentSrc||media.src)||screenMediaUrl(media.poster),id=observedId(u);if(!id)continue;let host=media.parentElement;while(host?.tagName==='PICTURE')host=host.parentElement;if(!host||hosts.has(host))continue;hosts.add(host);out.push({article:host,media,id})}return out}
function mainMedia(root,tiles=null,id=null){
 const candidates=[...root.querySelectorAll('video,img')].filter(media=>{
  if(ownNode(media)||media.clientWidth<180||media.clientHeight<120)return false;
  const anchor=media.closest('a[href]'),linked=anchor&&parseHref(anchor.href);
  return !tiles?.has(anchor)&&(!id||!linked||linked.code===id.code)
 });
 let best=null,bestArea=-1;
 for(const media of candidates){
  const area=visibleArea(media,root);
  if(area>bestArea){best=media;bestArea=area}
 }
 return best
}
function feedCards(tiles){return [...document.querySelectorAll('article,[role="article"]')].flatMap(article=>{if(ownNode(article)||article.parentElement?.closest('article,[role="article"]')||!nearScreen(article))return [];const media=mainMedia(article,tiles);return media?[{article,media,id:feedPostId(article,media)}]:[]})}
function feedItems(){return feedCards(new Set(gridAnchors().map(x=>x.a))).filter(x=>x.id)}

function nearScreen(e,padding=.5){const r=e.getBoundingClientRect();return r.bottom>-innerHeight*padding&&r.top<innerHeight*(1+padding)}
function nearest(xs){return xs.map(x=>({id:x.id,r:x.article.getBoundingClientRect()})).filter(x=>x.r.bottom>0&&x.r.top<innerHeight&&x.r.right>0&&x.r.left<innerWidth).sort((a,b)=>Math.abs(a.r.top+a.r.bottom-innerHeight)-Math.abs(b.r.top+b.r.bottom-innerHeight))[0]?.id}
function visibleArea(e,stop){const r=e.getBoundingClientRect();let l=Math.max(0,r.left),t=Math.max(0,r.top),w=Math.min(innerWidth,r.right),h=Math.min(innerHeight,r.bottom);for(let p=e.parentElement;p;p=p.parentElement){const c=getComputedStyle(p),b=p.getBoundingClientRect();if(c.visibility==='hidden'||c.display==='none'||+c.opacity===0)return 0;if(/hidden|auto|scroll|clip/.test(c.overflowX)){l=Math.max(l,b.left);w=Math.min(w,b.right)}if(/hidden|auto|scroll|clip/.test(c.overflowY)){t=Math.max(t,b.top);h=Math.min(h,b.bottom)}if(p===stop)break}return Math.max(0,w-l)*Math.max(0,h-t)}
function currentReelRoot(){
 const stream=reelStream(),xs=[...document.querySelectorAll('video')].filter(x=>{const r=x.getBoundingClientRect();return !ownNode(x)&&r.width>=150&&r.height>=200&&(!stream||r.top<=innerHeight/2&&r.bottom>=innerHeight/2)}).map(v=>({v,area:visibleArea(v)})).filter(x=>x.area>=20000).sort((a,b)=>b.area-a.area);
 if(!xs.length||xs[1]?.area>=xs[0].area*.85)return null;let best=xs[0].v.parentElement;
 for(let p=best,i=0;p&&i<12&&p!==document.body&&p.querySelectorAll('video').length===1;p=p.parentElement,i++){if(streamReelId(p)||p.querySelectorAll('button,[role="button"]').length>=2)best=p}
 return best
}
function streamReelId(root){
 if(!root)return null;const links=[...root.querySelectorAll(POST_LINKS)],timed=uniqueIds(links.filter(a=>a.querySelector('time[datetime]'))).filter(x=>x.kind==='reel'),bound=parseHref(root.querySelector('video')?.closest?.('a[href]')?.href),codes=[...new Set([root,...root.querySelectorAll('[data-shortcode]')].map(e=>e.getAttribute?.('data-shortcode')).filter(x=>x&&/^[\w-]{5,}$/.test(x)))];
 const ids=uniqueIds(links).filter(x=>x.kind==='reel');if(bound?.kind==='reel')return bound;if(timed.length===1)return timed[0];if(timed.length>1)return null;if(codes.length===1&&(!ids.length||ids.every(x=>x.code===codes[0])))return {kind:'reel',code:codes[0]};if(ids.length===1)return ids[0];return embeddedReelId(root.querySelector('video'))
}
function readSurfaceFrame(feeds=routeId()||reelStream()||discoveryView()?[]:feedItems()){const route=routeId(),root=reelView()?currentReelRoot():null;const reelId=root&&streamReelId(root);return {id:pinnedId()||reelId||route||(reelStream()||discoveryView()?null:nearest(feeds)),reelRoot:root,feeds}}
function targetRoot(id=currentId()){
 if(!id?.code||pinnedId()?.code===id.code)return null;const route=routeId(),feed=(surfaceFrame?.feeds||(!route?feedItems():[])).find(x=>x.id.code===id.code);if(feed)return feed.article;
 if(id.kind==='reel'){const root=surfaceFrame?.reelRoot||currentReelRoot();if(root&&(streamReelId(root)||route)?.code===id.code)return root}
 if(route?.code===id.code){const xs=[...document.querySelectorAll('article')];return xs.find(x=>uniqueIds([...x.querySelectorAll(POST_LINKS)]).some(y=>y.code===id.code))||(xs.length===1?xs[0]:null)||(!xs.length?singlePostRoot(id):null)}return null
}
function singlePostRoot(id){const roots=document.querySelectorAll('main');if(roots.length!==1)return null;const groups=[...roots[0].children].filter(e=>!ownNode(e)&&[...(e.matches('video,img')?[e]:e.querySelectorAll('video,img'))].some(n=>{const link=parseHref(n.closest('a[href]')?.href);return (!link||link.code===id.code)&&n.clientWidth>=180&&n.clientHeight>=120}));return groups.length===1?(groups[0].matches('video,img')?roots[0]:groups[0]):null}
function screenSnapshot(id=currentId(),force=false,root=targetRoot(id)){if(root&&id){mergeNative(id.code,root,force);screenCaption(id,root)}return root}
function screenMediaUrl(raw,localVideo=false){try{const u=new URL(raw,location.href);return localVideo&&u.protocol==='blob:'&&u.origin===location.origin?u.href:raw&&u.protocol==='https:'&&/(^|\.)(cdninstagram\.com|instagram\.com|fbcdn\.net)$/i.test(u.hostname)&&u.href!==location.href&&!parseHref(u.href)?u.href:''}catch{return ''}}
function mediaPreview(media){
 if(media.tagName==='VIDEO')return screenMediaUrl(media.poster);
 return screenMediaUrl(media.currentSrc)||screenMediaUrl(media.src)
}
function cardPreview(anchor){
 let preview='',area=0;
 for(const media of anchor.querySelectorAll('img,video')){
  const {width,height}=media.getBoundingClientRect();
  if(width<70||height<70||width*height<=area)continue;
  const url=mediaPreview(media);
  if(url){preview=url;area=width*height}
 }
 return preview
}
function visibleMedia(id=currentId(),scope=null){
 if(!id?.code||pinnedId())return null;const root=scope||targetRoot(id);if(!root)return null;
 const xs=[...root.querySelectorAll('video,img')].flatMap(node=>{const r=node.getBoundingClientRect(),video=node.tagName==='VIDEO';if(ownNode(node)||r.width<180||r.height<120||!video&&!node.naturalWidth)return [];const link=parseHref(node.closest('a[href]')?.href),url=screenMediaUrl(node.currentSrc||node.src||node.querySelector('source[src]')?.src,video);if(!url||link&&link.code!==id.code)return [];const area=visibleArea(node,root);return area>=Math.max(14000,r.width*r.height*.4)?[{node,area,video,url,code:id.code}]:[]}).sort((a,b)=>b.area-a.area);
 const x=xs[0];return x&&(x.video||!xs.some(y=>y.video&&y.area>x.area*.6))?x:null
}
function carouselUrlSlot(){const n=+new URLSearchParams(location.search).get('img_index');return Number.isInteger(n)&&n>0?n:null}
function nativeCarousel(v=visibleMedia()){
 const root=v&&targetRoot(currentId());if(!root||!root.contains(v.node)||currentId()?.code!==v.code)return null;
 const labels=[/^(next(?: (slide|photo|image))?|다음( (사진|슬라이드|이미지))?)$/i,/^(go back|previous(?: (slide|photo|image))?|이전( (사진|슬라이드|이미지))?|뒤로)$/i];
 for(let span=v.node.parentElement;span&&root.contains(span);span=span.parentElement){const bs=[...span.querySelectorAll('button,[role="button"]')].filter(b=>!ownNode(b)&&!b.disabled&&b.getAttribute('aria-disabled')!=='true'&&b.getClientRects().length),[next,previous]=labels.map(re=>bs.find(b=>elementLabels(b).some(t=>re.test(t))));if(next||previous)return {span,next,previous};if(span===root)break}return null
}
async function screenAlbumModel(id=currentId()){
 let v=visibleMedia(id),pos=0,span=nativeCarousel(v)?.span;const shots=[],original=carouselUrlSlot(),expected=expectedSlides(currentModel());
 if(!span)throw Error('전체 목록 미확인');
 async function step(dir){const b=nativeCarousel(v)?.[dir];if(!b)return false;const old=v;let last,stable=0;b.click();for(let i=0;i<24;i++){live();if(currentId()?.code!==id.code||!span.isConnected||!targetRoot(id)?.contains(span))throw abortError();await new Promise(ok=>setTimeout(ok,100));const x=visibleMedia(id,span);if(x&&x.url!==old.url){if(last?.url===x.url){if(++stable>=2){v=x;pos+=dir==='next'?1:-1;return true}}else{last=x;stable=0}}else{last=null;stable=0}}throw Error('사진 전환 확인 실패')}
 try{while(await step('previous')){saveLive();if(pos<=-40)throw Error('첫 사진 미확인')}if(original&&pos!==1-original)throw Error('사진 순서 미확인');
 do{saveLive();if(shots.length>=40||carouselUrlSlot()&&carouselUrlSlot()!==shots.length+1)throw Error('사진 순서 미확인');shots.push(v)}while(await step('next'));
 if(shots.length<2||shots.length<expected||v.node.closest('li')?.nextElementSibling?.querySelector('img,video'))throw Error('전체 목록 미확인');
 const children=shots.map(x=>x.video?{video_url:x.url,is_video:true,display_url:x.node.poster||''}:{display_url:x.url});return {code:id.code,kind:id.kind,type:'carousel',screen:true,username:'unknown',children,item:{carousel_media:children}}
 }finally{try{while(pos&&currentId()?.code===id.code)if(!await step(pos>0?'previous':'next'))break}catch{}if(pos&&currentId()?.code===id.code)notify('사진 위치가 변경되었습니다. 원래 위치를 확인하세요.')}
}

// 원본 조회 및 미디어 메타데이터
function freshModel(code){const x=cache.get(code);return Date.now()-x?.fetchedAt<CACHE_MS&&usableMedia(x.item)?x:null}
function currentModel(id=currentId()){return cache.get(id?.code)||null}
function capturedModel(){const x=currentModel();if(!x)throw Error('게시물 미확인');return x}
function mediaIdentity(x){const code=x?.code||x?.shortcode||x?.short_code||x?.media_code;if(code)return typeof code==='string'&&/^[\w-]+$/.test(code)&&!Object.hasOwn(Object.prototype,code)?code:'';if(!x||![1,2,8].includes(+x.media_type)||!(x.image_versions2||x.video_versions||x.carousel_media||x.display_url||x.video_url||hasCounts(x)))return '';const raw=[x.pk,x.id].find(v=>typeof v==='string'&&/^[1-9]\d*(?:_\d+)?$/.test(v))??x.pk??x.id;if(typeof raw==='number'&&!Number.isSafeInteger(raw))return '';const pk=String(raw??'').match(/^([1-9]\d{0,24})(?:_\d+)?$/)?.[1];if(!pk)return '';let n=BigInt(pk),out='',alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';while(n){out=alphabet[Number(n%64n)]+out;n/=64n}return out}
function usernameOf(x){return x?.user?.username||x?.owner?.username||x?.owner?.user?.username||x?.username||'unknown'}
function childItems(x){const a=x?.carousel_media||x?.edge_sidecar_to_children?.edges?.map(e=>e.node)||x?.children;return Array.isArray(a)?a.filter(Boolean):[]}
function expectedSlides(m){return Math.max(0,...[m?.children?.length,childItems(m?.item).length,m?.item?.carousel_media_count,m?.item?.edge_sidecar_to_children?.count].map(Number).filter(Number.isSafeInteger))}
function candidates(...xs){return xs.flatMap(x=>Array.isArray(x)?x:[]).map(x=>({url:x?.url||x?.src,area:(x?.width||x?.config_width||0)*(x?.height||x?.config_height||0)})).filter(x=>x.url).sort((a,b)=>b.area-a.area)}
function videoVersions(x){return candidates(x?.video_versions,x?.video_resources)}
function videoUrl(x){return videoVersions(x)[0]?.url||x?.video_url||''}
function imageCandidates(x){return candidates(x?.image_versions2?.candidates,x?.display_resources,[{url:x?.display_url,...x?.dimensions}])}
function imageUrl(x){return imageCandidates(x)[0]?.url||''}
function explicitCover(x){return x?.cover_frame_url||x?.cover_url||x?.clips_metadata?.cover_frame_url||x?.clips_metadata?.cover_media?.image_versions2?.candidates?.[0]?.url||''}
function isVideo(x){return !!(videoUrl(x)||x?.is_video||+x?.media_type===2||/video|clips|reel/i.test(x?.product_type||x?.__typename||''))}
function mediaType(x){return childItems(x).length>1||+x?.media_type===8||/sidecar/i.test(x?.__typename||'')?'carousel':isVideo(x)?'video':'photo'}
function dash(x){return x?.video_dash_manifest||x?.dash_info?.video_dash_manifest||''}
function dashAudio(xml){try{return [...new DOMParser().parseFromString(xml,'application/xml').querySelectorAll('Representation')].filter(x=>/audio/i.test(x.getAttribute('mimeType')||x.closest('AdaptationSet')?.getAttribute('mimeType')||x.closest('AdaptationSet')?.getAttribute('contentType'))).sort((a,b)=>b.getAttribute('bandwidth')-a.getAttribute('bandwidth')).map(x=>x.querySelector('BaseURL')?.textContent.trim()).find(Boolean)||''}catch{return ''}}
function* objectWalk(x,keys,depth,arrays=false){const q=[[x,0]],seen=new Set();for(let i=0;i<q.length&&i<30000;i++){const [v,d]=q[i];if(!v||typeof v!=='object'||seen.has(v)||d>depth)continue;seen.add(v);yield v;for(const y of keys?keys.map(k=>v[k]):Object.values(v))if(y&&typeof y==='object'&&(!Array.isArray(y)||arrays)&&q.length<30000)q.push([y,d+1]);}}
const hasMedia=x=>!!(videoUrl(x)||imageUrl(x)||childItems(x).length);
function usableMedia(x){if(mediaType(x)==='carousel')return childItems(x).length>0&&childItems(x).length===expectedSlides({item:x})&&childItems(x).every(usableMedia);return isVideo(x)?!!videoUrl(x):!!imageUrl(x)}
const metricContainers=['metrics','statistics','insights','counts','clips_metadata','media_stats','engagement','video_metrics'];
const hasCounts=x=>countAliases.some(a=>a.some(k=>scalarNum(x[k])!==undefined))||metricContainers.some(k=>x[k]&&typeof x[k]==='object');
function matchedItems(j,code){return [...objectWalk(j,null,100,true)].filter(x=>mediaIdentity(x)===code)}
const embeddedAt=new WeakMap();
const documentAt=Math.min(Date.now(),(performance.timeOrigin||Date.now())+(performance.getEntriesByType?.('navigation')[0]?.responseStart||0));
const embeddedIndex=new WeakMap(),pageMedia=new Map(),pageComments=new Map(),diag={embedded:0,responses:0,parsed:0,parseFailed:0,matched:0,fetch:0,xhr:0,requests:0,linkedReads:0,linkedMatched:0,status:{},cards:0,feed:0,identified:0,shown:0};let stopObserve=()=>{},metricWriteTimer=null,observedUrls=null;
function flushMetrics(){if(metricWriteTimer!==null){clearTimeout(metricWriteTimer);timers.delete(metricWriteTimer);metricWriteTimer=null}writeStorage(DATAKEY,JSON.stringify(metricStore))}
function scheduleMetricWrite(){if(metricWriteTimer===null)metricWriteTimer=later(()=>{metricWriteTimer=null;writeStorage(DATAKEY,JSON.stringify(metricStore))},500)}
function embeddedObjects(code=null){const items=[];for(const e of document.querySelectorAll('script[type="application/json"],script[data-sjs]')){let c=embeddedIndex.get(e);if(!c){const t=e.textContent;let found=[];c=new Map();if(t.length<=12000000)try{found=pageItems(JSON.parse(t.replace(/^\s*for\s*\(;;\);\s*/,'')))}catch{}for(const x of found){const id=mediaIdentity(x);if(!c.has(id))c.set(id,[]);c.get(id).push(x)}embeddedIndex.set(e,c);diag.embedded++;ingestItems(found,'embedded',embeddedAt.get(e)||documentAt)}if(code)for(const x of c.get(code)||[])items.push(x)}return items}
function pageItems(payload){
 const items=[],children=new Set();
 for(const x of objectWalk(payload,null,100,true)){
  if(!mediaIdentity(x)||!hasMedia(x)&&!hasCounts(x)&&!x.comments_connection?.edges)continue;
  items.push(x);for(const child of childItems(x))children.add(child)
 }
 return items.filter(x=>!children.has(x))
}
// Read existing page responses only; this observer makes no requests.
function isFeedResponse(raw){try{const u=new URL(raw,location.origin);return u.origin===location.origin&&(/^\/(?:graphql\/query|api\/graphql)\/?$/.test(u.pathname)||/^\/api\/v1\/(?:feed|clips|media|explore|profile)(?:\/|$)/.test(u.pathname)&&!/(?:\/comments|\/likers|\/followers|\/following|\/direct|\/inbox)(?:\/|$)/.test(u.pathname))}catch{return false}}
function ingestItems(items,source='page',at=Date.now()){
 let changed=false;
 for(const x of items){const code=mediaIdentity(x);if(!code)continue;
 const edges=x.comments_connection?.edges||x.edge_media_to_parent_comment?.edges;
 const previews=Array.isArray(edges)?edges.map(e=>e?.node):x.preview_comments;
 if(Array.isArray(previews)&&previews.length){
  const rows=mergeComments(pageComments.get(code),previews.map(c=>commentRow(c)));
  pageComments.delete(code);pageComments.set(code,rows.slice(-200));if(pageComments.size>40)pageComments.delete(pageComments.keys().next().value)
 }
 if(!hasMedia(x)&&!hasCounts(x))continue;
 const kind=hasMedia(x)?(isVideo(x)?'reel':'p'):pageMedia.get(code)?.kind||metricStore[code]?.kind,r=metricFromItem(x,code,kind);r.source=source;if(source==='embedded'){delete r.apiAt;r.observedAt=r.updatedAt=at}
 if(countKeys.some(k=>r[k]!==undefined)||r.postedAt){diag.matched++;persistMetric(r,true);changed=true}
 if(hasMedia(x)){const urls=[...new Set([x,...childItems(x)].flatMap(c=>[...imageCandidates(c),...videoVersions(c)].map(y=>y.url).concat(videoUrl(c),explicitCover(c))).filter(Boolean))];if(urls.length){const old=pageMedia.get(code);
 const item=old&&Date.now()-old.at<CACHE_MS&&usableMedia(old.item)&&!usableMedia(x)?old.item:x;
 pageMedia.delete(code);pageMedia.set(code,{code,kind,urls:[...new Set([...urls,...(old?.urls||[])])].slice(0,240),item,at:item===x?Date.now():old.at});if(pageMedia.size>300)pageMedia.delete(pageMedia.keys().next().value);observedUrls=null;changed=true}}
 }
 if(changed){scheduleMetricWrite();scheduleEnsure()}
}
function observedId(u,kind){if(!u)return null;if(!observedUrls){observedUrls=new Map();for(const {code,kind,urls} of pageMedia.values())for(const url of urls){let ids=observedUrls.get(url);if(!ids)observedUrls.set(url,ids=[]);ids.push({code,kind})}}const ids=(observedUrls.get(u)||[]).filter(x=>!kind||x.kind===kind);return ids.length===1?ids[0]:null}
function observePayload(payload){if(destroyed||!payload||typeof payload!=='object')return;diag.parsed++;ingestItems(pageItems(payload))}
function observeText(raw){if(typeof raw!=='string'||raw.length>12000000){diag.parseFailed++;return}const t=raw.replace(/^\s*for\s*\(;;\);\s*/,'').trim(),before=diag.parsed;try{observePayload(JSON.parse(t));return}catch{}for(const line of t.split('\n')){const v=line.trim();if(v.startsWith('{')||v.startsWith('['))try{observePayload(JSON.parse(v))}catch{}}if(diag.parsed===before)diag.parseFailed++}
function startObserve(){
 const f=window.fetch,X=window.XMLHttpRequest?.prototype,send=X?.send;let wf,ws;
 if(typeof f==='function'){wf=function(...args){const p=Reflect.apply(f,this,args);p.then(r=>{try{if(destroyed||!isFeedResponse(r.url))return;diag.responses++;diag.fetch++;if(!r.ok){diag.status[r.status]=(diag.status[r.status]||0)+1;return}const mime=r.headers.get('content-type')||'',size=Number(r.headers.get('content-length')||0);if(mime&&!/json|javascript|text\/plain|octet-stream/i.test(mime)||size>12000000)return;r.clone().text().then(observeText,()=>{})}catch{}},()=>{});return p};window.fetch=wf}
 if(typeof send==='function'){ws=function(...args){this.addEventListener('load',()=>{try{if(destroyed||!isFeedResponse(this.responseURL))return;diag.responses++;diag.xhr++;if(this.status<200||this.status>=300){diag.status[this.status]=(diag.status[this.status]||0)+1;return}if(this.responseType==='json')observePayload(this.response);else if(!this.responseType||this.responseType==='text')observeText(this.responseText)}catch{}},{once:true});return Reflect.apply(send,this,args)};X.send=ws}
 diag.hooksInstalled=!!(wf||ws);return ()=>{if(wf&&window.fetch===wf)window.fetch=f;if(ws&&X.send===ws)X.send=send}
}
function embeddedReelId(v){const u=v&&(screenMediaUrl(v.currentSrc||v.src)||screenMediaUrl(v.poster));return u?observedId(u,'reel'):null}
async function request(url,opt,read,ms,scope=null){live();if(scope?.cancelled)throw abortError();const c=new AbortController();let timeout=false;const t=setTimeout(()=>{timeout=true;c.abort()},ms);controllers.add(c);scope?.requests.add(c);try{const r=await originalFetch.call(window,url,{...opt,signal:c.signal});if(!r.ok)throw Object.assign(Error('HTTP '+r.status),{status:r.status});const x=await read(r);live();return x}catch(e){if(timeout&&!destroyed&&!scope?.cancelled)throw Error('요청 시간 초과');throw e}finally{clearTimeout(t);controllers.delete(c);scope?.requests.delete(c)}}
let apiChain=Promise.resolve();
function queuedPageRead(read){
 return apiChain=apiChain.catch(()=>{}).then(async()=>{
  live();
  if(Date.now()<apiBlockedUntil)throw Object.assign(Error('요청 제한'),{status:429});
  try{return await read()}catch(e){
   if(e.status===401||e.status===403){autoPausedUntil=Date.now()+CACHE_MS;queue.length=0}
   if(e.status===429){apiBlockedUntil=Date.now()+120000;queue.length=0}
   throw e
  }
 })
}
function sameOriginJson(url,scope=null){
 return queuedPageRead(()=>request(url,{credentials:'include',headers:{'X-IG-App-ID':'936619743392459',Accept:'application/json'}},r=>r.json(),20000,scope))
}
async function documentHead(response){
 const reader=response.body?.getReader();
 if(!reader)return (await response.text()).slice(0,1048576);
 let html='',bytes=0;
 const decoder=new TextDecoder();
 try{
  while(bytes<1048576){
   const {done,value}=await reader.read();if(done)break;
   const start=Math.max(0,html.length-16);
   html+=decoder.decode(value.subarray(0,1048576-bytes),{stream:true});bytes+=value.length;
   const end=html.slice(start).search(/<\/head\s*>/i);
   if(end>=0)return html.slice(0,start+end)
  }
  return html+decoder.decode()
 }finally{reader.cancel().catch(()=>{});reader.releaseLock()}
}
function descriptionMetrics(text){
 const parts=(text||'').split(/\s+[-–—]\s+/,2),counts={};
 // Instagram's summary precedes the author and caption. Abbreviated counts are omitted.
 if(parts.length!==2)return counts;
 for(const token of parts[0].split(/,\s+|\s*[·•]\s*/)){
  const a=token.trim().match(/^([\d,]+)\s+(likes?|comments?)$/i);
  const b=token.trim().match(/^(좋아요|댓글)\s*([\d,]+)\s*개?$/);
  if(!a&&!b)continue;
  const number=a?a[1]:b[2],label=a?a[2]:b[1];
  if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(number))continue;
  const n=Number(number.replace(/,/g,''));if(Number.isSafeInteger(n))counts[/like|좋아요/i.test(label)?'likes':'comments']=n
 }
 const date=parts[1].match(/^[\w.]+ on ([A-Za-z]+ \d{1,2}, \d{4})(?=\s*[:.])/);
 if(date){const t=Date.parse(date[1]+' 00:00:00 GMT');if(Number.isFinite(t))counts.postedAt=new Date(t).toISOString().slice(0,10)}
 return counts
}
function postHead(head,code){
  const ids=[head.querySelector('link[rel="canonical"]')?.getAttribute('href'),head.querySelector('meta[property="og:url"]')?.content].filter(Boolean);
  if(!ids.length||!ids.every(url=>parseHref(url)?.code===code))return null;
  const record={shortcode:code,source:'permalink',updatedAt:Date.now(),fields:{}};
  for(const [selector,field] of [['meta[name="description"]','description'],['meta[property="og:description"]','og:description']]){
   const values=descriptionMetrics(head.querySelector(selector)?.content);
   for(const [k,v] of Object.entries(values))if(record[k]===undefined){record[k]=v;record.fields[k]=field+'.'+k}
  }
  return {code,record:record.likes===undefined&&record.comments===undefined?null:record,thumbnail:screenMediaUrl(head.querySelector('meta[property="og:image"]')?.content)}
}
let directHead=null;
function readCurrentHead(id){
 if(!id){directHead=null;return}
 const data=postHead(document.head,id.code);
 if(!data)return;
 const r=data.record,key=JSON.stringify([id.code,r?.likes,r?.comments,r?.postedAt,data.thumbnail]);
 if(directHead?.key===key)return;
 if(r){
  r.observedAt=r.updatedAt=directHead?.code===id.code||initialPath!==location.pathname?Date.now():documentAt;
  persistMetric(r,true);scheduleMetricWrite()
 }
 directHead={code:id.code,key,thumbnail:data.thumbnail}
}
const initialPath=location.pathname;
function linkedSummary(path,code){
 return queuedPageRead(()=>request(path,{mode:'same-origin',credentials:'same-origin',headers:{Accept:'text/html'}},async response=>{
  const final=new URL(response.url);
  if(/^\/(?:accounts\/login|challenge|checkpoint)(?:\/|$)/.test(final.pathname))throw Object.assign(Error('로그인 필요'),{status:401});
  if(final.origin!==location.origin||parseHref(final.href)?.code!==code||!/^text\/html\b/i.test(response.headers.get('content-type')||''))return null;
  const head=new DOMParser().parseFromString(await documentHead(response),'text/html').head;
  return postHead(head,code)?.record||null
 },15000))
}
function rememberMedia(code,kind,item){
 const model={code,kind,item,username:usernameOf(item),type:mediaType(item),children:childItems(item),fetchedAt:Date.now()};
 cache.delete(code);cache.set(code,model);if(cache.size>80)cache.delete(cache.keys().next().value);
 return model
}
async function resolve(code,kind='p',force=false,stats=false,permalink=null){
 live();if(!/^[\w-]+$/.test(code)||Object.hasOwn(Object.prototype,code))throw Error('주소 오류');
 const cached=freshModel(code),failure=failures.get(code);
 if(!force&&cached&&!stats)return cached;
 if(inFlight.has(code))return inFlight.get(code).task;
 if(!force&&failure&&Date.now()-failure.at<RETRY_MS&&!stats)throw failure.error;
 const task=(async()=>{
  const embedded=embeddedObjects(code),page=pageMedia.get(code);
  let item=(!force||stats)?(page&&Date.now()-page.at<CACHE_MS?page.item:null)||embedded.find(hasMedia):null,last;
  let model=item?rememberMedia(code,kind,item):cached;
  const finish=()=>{if(model&&currentId()?.code===code)captureCaption(model);refreshVisibleMetrics(code);return model||null};
  const link=permalink&&parseHref(permalink);
  if(stats&&!force&&(model&&link?.code===code||directHead?.code===code)&&freshReactions(code))return finish();
  if(stats&&link?.permalink&&link.code===code&&routeId()?.code!==code&&!freshReactions(code)){
   try{
    diag.linkedReads++;const summary=await linkedSummary(link.permalink,code);live();
    if(summary){
     diag.linkedMatched++;persistMetric(summary,true);scheduleMetricWrite();
     if(!force){failures.delete(code);return finish()}
    }else if(!force&&(model||/^\/popular\//.test(location.pathname)))return finish();
   }catch(e){
    if(e.name==='AbortError')throw e;
    last=e;diag.status[e.status||'read_error']=(diag.status[e.status||'read_error']||0)+1;
    // A denied or unreadable document ends this lookup; retain what the tab already supplied.
    return finish()
   }
  }
  const v=encodeURIComponent(JSON.stringify({shortcode:code}));
  let queried=false;
  for(const url of ['/graphql/query/?query_id=9496392173716084&variables='+v,'/graphql/query/?query_hash=2c4c2e343a8f64c625ba02b2aa12c7f8&variables='+v,'/'+(kind==='reel'?'reel':'p')+'/'+code+'/?__a=1&__d=dis']){
   if(stats?freshStats(code)&&(!force||queried):item&&usableMedia(item))break;
   queried=true;
   try{
    diag.requests++;const xs=matchedItems(await sameOriginJson(url),code);live();
    for(const x of xs){const r=metricFromItem(x,code,kind);if(countKeys.some(k=>r[k]!==undefined)||hasMedia(x))persistMetric(r,true)}
    if(xs.length)scheduleMetricWrite();
    const next=xs.find(usableMedia)||xs.find(hasMedia);
    if(next&&(!item||usableMedia(next)||!usableMedia(item))){item=next;model=rememberMedia(code,kind,item)}
   }catch(e){
    if(e.name==='AbortError')throw e;last=e;
    const k=e.status||'read_error';diag.status[k]=(diag.status[k]||0)+1;if([401,403,429].includes(e.status))break
   }
  }
  live();
  if(!item&&!(stats&&countKeys.some(k=>scalarNum(metricStore[code]?.[k])!==undefined)))throw last||Error('원본 정보 없음');
  failures.delete(code);return finish()
 })();
 inFlight.set(code,{task,stats});
 try{return await task}catch(error){
  if(error.name!=='AbortError'&&!destroyed){failures.set(code,{error,at:Date.now()});if(failures.size>100)failures.delete(failures.keys().next().value)}
  throw error
 }finally{inFlight.delete(code)}
}
async function resolveCurrent(force=false,stats=false){
 const id=currentId(),generation=surfaceGeneration;if(!id)throw Error('게시물 링크를 먼저 확인하세요.');
 const check=()=>{live();if(generation!==surfaceGeneration||currentId()?.code!==id.code)throw abortError()};
 screenSnapshot(id,true);
 const pending=inFlight.get(id.code);
 if(!stats&&pending?.stats){
  await pending.task;check();
  if(Date.now()<Math.max(apiBlockedUntil,autoPausedUntil)){renderSheet();return currentModel(id)}
 }
 const m=await resolve(id.code,id.kind,force,stats,id.permalink);check();renderSheet();return m
}
async function fetchMedia(url){if(!url||!/^https:\/\//i.test(url)&&!(url.startsWith('blob:')&&new URL(url).origin===location.origin))throw Error('미디어 주소 오류');return request(url,{credentials:'omit',mode:'cors'},async r=>{if(+r.headers.get('content-length')>PREPARED_LIMIT)throw Error('파일 용량 초과');const blob=await r.blob();if(!blob.size||blob.size>PREPARED_LIMIT)throw Error('파일 크기 오류');return {blob,type:blob.type,url}},60000,saveScope)}
function enoughStats(has){return (has('views')||has('plays'))&&['likes','comments','reposts','shares'].every(has)}
function freshReactions(code){
 const r=metricStore[code];
 return ['likes','comments'].every(k=>{const s=r?.sources?.[k];return s&&s.source!=='native'&&scalarNum(r[k])!==undefined&&Date.now()-s.at<CACHE_MS})
}
function freshStats(code){const r=metricStore[code];return enoughStats(k=>scalarNum(r?.[k])!==undefined&&Date.now()-(r.sources?.[k]?.at||0)<CACHE_MS)}
function queueResolve(id,priority=false,stats=false){
 if(stats&&freshStats(id?.code))return;
 if(!autoLookup||destroyed||document.hidden||!id?.code||Date.now()<Math.max(apiBlockedUntil,autoPausedUntil)||(stats?Date.now()-(statsAttempt.get(id.code)||0)<CACHE_MS:freshModel(id.code))||inFlight.has(id.code)||queue.some(x=>x.code===id.code)||Date.now()-(failures.get(id.code)?.at||0)<RETRY_MS||queue.length>=40)return;
 const work={...id,stats};priority?queue.unshift(work):queue.push(work);pump()
}
function pump(){if(destroyed||document.hidden||!autoLookup||saveScope||commentJob||worker||!queue.length||Date.now()<Math.max(apiBlockedUntil,autoPausedUntil))return;const id=queue.shift();worker=true;if(id.stats&&freshStats(id.code)){worker=false;return pump()}if(id.stats){statsAttempt.set(id.code,Date.now());if(statsAttempt.size>100)statsAttempt.delete(statsAttempt.keys().next().value)}resolve(id.code,id.kind,false,id.stats,id.permalink).catch(()=>{}).finally(()=>{later(()=>{worker=false;pump()},450)})}


// 게시물 통계
function observedTime(v){if(!v)return 0;const n=Number(v),t=Number.isFinite(n)?n*(n<1e12?1000:1):Date.parse(v);return Number.isFinite(t)&&t>0?t:0}
function scalarNum(x){if(x&&typeof x==='object')x=x.count??x.value;return x==null||typeof x==='boolean'||typeof x==='object'||!String(x).trim()||!Number.isFinite(+x)||+x<0?undefined:+x}
const countKeys=['views','likes','comments','reposts','shares','plays'];
const countAliases=['video_view_count view_count reel_view_count media_view_count viewCount videoViewCount views','like_count likes_count likes likeCount edge_media_preview_like edge_liked_by','comment_count comments_count comments commentCount edge_media_to_comment edge_media_to_parent_comment','repost_count reposts_count reposts repostCount','share_count shares_count shareCount shares share_total_count','play_count ig_play_count video_play_count clips_play_count playCount videoPlayCount plays'].map(x=>x.split(' '));
function metricFromItem(item,code,kind){
 const values={},fields={},now=Date.now(),nodes=[[item,'',0]],seen=new Set();
 for(const [x,path,d] of nodes){if(!x||typeof x!=='object'||Array.isArray(x)||seen.has(x)||mediaIdentity(x)&&mediaIdentity(x)!==code)continue;seen.add(x);
 countKeys.forEach((k,i)=>{if(values[k]!==undefined)return;for(const n of countAliases[i]){const v=scalarNum(x[n]);if(v!==undefined){values[k]=v;fields[k]=path+n;break}}});
 if(d<4)for(const k of [...metricContainers,'media','node'])if(x[k])nodes.push([x[k],path+k+'.',d+1])
 }
 const t=observedTime(item.taken_at??item.taken_at_timestamp??item.date??item.created_at);return {shortcode:code,username:usernameOf(item),type:hasMedia(item)?mediaType(item):undefined,kind,postedAt:t?new Date(t).toISOString().slice(0,10):'',postedAtMs:t,apiAt:now,updatedAt:now,source:'api',fields,...values}
}
// Preserve ambiguous legacy values for backup. Only named source fields can be reclassified.
for(const r of Object.values(metricStore)){
 if(r?.schema!==2||r.splitCounts)continue;
 r.sources||={};
 if(r.views!=null){
  const source=r.sources.views,field=source?.field?.split('.').pop();
  if(!countAliases[0].includes(field)){
   if(countAliases[5].includes(field)){r.plays=r.views;r.sources.plays=source}
   else r.legacyExposure={value:r.views,source};
   delete r.views;delete r.sources.views
  }
 }
 const shareField=r.sources.shares?.field?.split('.').pop();
 if(r.shares!=null&&(!countAliases[4].includes(shareField))){
  r.legacyShares={value:r.shares,source:r.sources.shares};delete r.shares;delete r.sources.shares
 }
 r.splitCounts=true
}
const sourceRank={native:1,permalink:2,embedded:3,api:3,page:3};
const observedSource=s=>['api','page','embedded'].includes(s);
const snapshotValid=x=>observedSource(x?.source)&&Number.isFinite(x.t)&&Number.isFinite(x.v)&&x.v>=0;
function persistMetric(r,defer=false){
 if(!r?.shortcode||destroyed)return;const old=metricStore[r.shortcode]||{},x=old.schema===2?old:{shortcode:r.shortcode,schema:2,sources:{}};
 if(r.source==='permalink'&&x.postedAtMs)delete r.postedAt;
 const at=r.observedAt||r.apiAt||r.nativeAt||r.updatedAt||Date.now();
 x.splitCounts=true;x.sources||={};
 for(const k of ['username','type','kind','postedAt','postedAtMs'])if(r[k]&&r[k]!=='unknown')x[k]=r[k];
 for(const k of ['updatedAt','apiAt','nativeAt'])if(r[k])x[k]=Math.max(x[k]||0,r[k]);
 for(const k of countKeys){
  const n=scalarNum(r[k]),prior=x.sources[k];
  if(n===undefined||prior?.at>at)continue;
  if(prior&&(sourceRank[r.source]||0)<(sourceRank[prior.source]||0)&&(r.source==='native'||at-prior.at<CACHE_MS))continue;
  x[k]=n;x.sources[k]={source:r.source,at,...(r.fields?.[k]?{field:r.fields[k]}:{}),...(r.formatted?.[k]?{approximate:true,display:r.formatted[k]}:{})}
 }
 x.history=(old.history||[]).filter(y=>snapshotValid(y)&&Date.now()-y.t<=14*86400000);
 if(observedSource(r.source))for(const metric of ['views','plays']){
  if(scalarNum(r[metric])===undefined||x.sources[metric]?.source!==r.source||x.sources[metric].at!==at)continue;
  const last=x.history.findLast(y=>y.metric===metric);
  if((!last||at>last.t&&(at-last.t>=1800000||last.v!==r[metric]))&&Date.now()-at<=14*86400000)x.history.push({t:at,v:r[metric],metric,source:r.source})
 }
 x.history=x.history.slice(-700);metricStore[r.shortcode]=x;if(!defer)flushMetrics();return x
}
function deriveMetric(r){
 if(!r)return {};
 const now=Date.now(),metric=scalarNum(r.views)!==undefined?'views':'plays',v=scalarNum(r[metric]);
 const keys=[metric,'likes','comments','reposts'],sources=keys.map(k=>r.sources?.[k]),times=sources.map(x=>x?.at);
 const inputs=v>0&&keys.every(k=>scalarNum(r[k])!==undefined)&&times.every(t=>t>0&&t<=now)&&Math.max(...times)-Math.min(...times)<=CACHE_MS?Object.fromEntries(keys.map(k=>[k,r[k]])):null;
 const er=inputs?(r.likes+r.comments+r.reposts)/v*100:undefined;
 const at=r.sources?.[metric]?.at,age=x=>(at-x.t)/3600000;
 const best=observedSource(sources[0]?.source)&&v>0&&now-at>=0&&now-at<CACHE_MS?(r.history||[]).filter(x=>x.metric===metric&&snapshotValid(x)&&x.v>0&&age(x)>=23&&age(x)<=25).sort((a,b)=>Math.abs(age(a)-24)-Math.abs(age(b)-24))[0]:null;
 const growth=best&&v>=best.v?(v-best.v)/best.v*100:undefined;
 const posted=x=>Number(x.postedAtMs)||Date.parse(x.postedAt)||0,owner=x=>String(x.username||'').toLowerCase();
 const peers=v>0&&!r.sources?.[metric]?.approximate&&posted(r)&&r.type&&owner(r)&&owner(r)!=='unknown'?Object.values(metricStore).filter(x=>x.schema===2&&x.shortcode!==r.shortcode&&owner(x)===owner(r)&&x.type===r.type&&posted(x)>0&&posted(x)<posted(r)&&!x.sources?.[metric]?.approximate&&scalarNum(x[metric])!==undefined).sort((a,b)=>posted(b)-posted(a)).slice(0,20).map(x=>x[metric]).sort((a,b)=>a-b):[];
 const n=peers.length,median=n>=5?(peers[Math.floor((n-1)/2)]+peers[Math.floor(n/2)])/2:null;
 return {er,inputs,denominator:metric,erApprox:sources.some(x=>x?.source==='native'),growth,multiple:median>0?v/median:undefined,baseline:{count:n,median,type:r.type},growthBaseline:growth===undefined?null:{value:best.v,at:best.t,hours:age(best)}}
}

function elementLabels(e){return [e.getAttribute('aria-label'),e.getAttribute('title'),...[...e.querySelectorAll('svg')].flatMap(x=>[x.getAttribute('aria-label'),x.querySelector('title')?.textContent])].filter(Boolean).map(x=>x.trim())}
function cleanCount(t){const m=String(t||'').replace(/,/g,'').trim().match(/^(\d+(?:\.\d+)?)\s*(억|만|천|[kKmM])?$/);return m?Math.round(+m[1]*({억:1e8,만:1e4,천:1e3,k:1e3,m:1e6}[m[2]?.toLowerCase()]||1)):undefined}
const metricWords=['(?:동영상\\s*)?(?:조회수?|views?|video views?)','(?:좋아요|likes?|unlike)','(?:댓글|comments?)','(?:재게시|reposts?)','(?:공유|shares?)','(?:재생수?|plays?)'];
function labeledCount(t,k){const word=metricWords[countKeys.indexOf(k)],num='([0-9][0-9,.]*(?:\\s*[억만천kKmM])?)',s=String(t||'').trim();if(!word)return;const m=s.match(new RegExp('^(?:'+word+')\\s*[:：]?\\s*'+num+'\\s*(?:회|개|번)?$','i'))||s.match(new RegExp('^'+num+'\\s*(?:회|개|번)?\\s*(?:'+word+')$','i'));return m?cleanCount(m[1]):undefined}
function nativeMetrics(code,root){
 const r={shortcode:code,nativeAt:Date.now(),source:'native',fields:{},formatted:{}},counts=new Map();
 const add=(k,n,text)=>{
  if(n===undefined)return;
  if(!counts.has(k))counts.set(k,new Map());
  const representations=counts.get(k),short=String(text||'').match(/\d[\d,.]*\s*[억만천kKmM](?=\s*(?:회|개|번)?(?:\s|$))/)?.[0];
  if(!representations.has(n)||!short)representations.set(n,short||null)
 };
 const keys=t=>countKeys.filter((k,i)=>new RegExp('^(?:'+metricWords[i]+')(?:\\s|$|[:：])','i').test(t)||labeledCount(t,k)!==undefined);
 for(const b of root.querySelectorAll('button,[role="button"]')){if(ownNode(b)||b.closest?.('[data-testid="comment"],[data-comment-id]'))continue;const labels=elementLabels(b),ks=[...new Set(labels.flatMap(keys))];if(ks.length!==1)continue;const k=ks[0],texts=[b.textContent,...labels],p=b.parentElement,n=b.nextElementSibling;
 if(n&&!n.matches('button,[role="button"]')&&!n.querySelector('button,[role="button"],svg'))texts.push(n.textContent);
 if(p&&p.querySelectorAll('button,[role="button"]').length===1)texts.push(p.textContent);
 const parsed=texts.map(t=>[labeledCount(t,k)??cleanCount(t),t]).filter(([n])=>n!==undefined);if(new Set(parsed.map(([n])=>n)).size===1)for(const [n,t] of parsed)add(k,n,t)
 }
 for(const e of root.querySelectorAll('[aria-label],[title],[data-testid],header span,footer span')){if(ownNode(e)||e.closest?.('[data-testid="comment"],[data-comment-id]'))continue;
 for(const k of countKeys){for(const t of [e.getAttribute('aria-label'),e.getAttribute('title'),e.matches?.('header span,footer span')&&!e.children?.length?e.textContent:''])add(k,labeledCount(t,k),t);const test=e.getAttribute('data-testid')||'';if(new RegExp('^(?:reel-|video-|post-|media-)?(?:'+({views:'view',plays:'play',likes:'like',comments:'comment',reposts:'repost',shares:'share'}[k])+')-count$','i').test(test))add(k,labeledCount(e.textContent,k)??cleanCount(e.textContent),e.textContent)}
 }
 for(const [k,v] of counts)if(v.size===1){const [[n,raw]]=v;r[k]=n;r.fields[k]='화면 표시';if(raw)r.formatted[k]=raw}
 const t=Date.parse(root.querySelector('time[datetime]')?.getAttribute('datetime'));if(Number.isFinite(t))Object.assign(r,{postedAt:new Date(t).toISOString().slice(0,10),postedAtMs:t});
 const names=[...new Set([...root.querySelectorAll('header a[href]')].map(a=>a.getAttribute('href')?.match(/^\/([\w.]+)\/$/)?.[1]).filter(Boolean))];if(names.length===1)r.username=names[0];return r
}
function mergeNative(code,root,force=false){if(!code||!root||destroyed||ownNode(root))return;const now=Date.now();if(!force&&now-(nativeReadAt.get(code)||0)<3000)return;nativeReadAt.set(code,now);if(nativeReadAt.size>300)nativeReadAt.delete(nativeReadAt.keys().next().value);const r=nativeMetrics(code,root),old=metricStore[code]||{};if(Object.keys(r).some(k=>[...countKeys,'postedAt','username'].includes(k)&&(r[k]!==old[k]||r.formatted[k]!==old.sources?.[k]?.display||countKeys.includes(k)&&now-(old.sources?.[k]?.at||0)>CACHE_MS)&&(!old.sources?.[k]||old.sources[k].source==='native'))){persistMetric(r);renderSheet()}
}
function metricValues(r){if(r?.schema!==2)r={};const d=deriveMetric(r),fmt=n=>{n=scalarNum(n);return n===undefined?'':String(Math.round(n))},pct=(v,plus=false)=>Number.isFinite(v)?(plus&&v>0?'+':'')+ +v.toFixed(Math.abs(v)>=10?1:2)+'%':'';return {...Object.fromEntries(countKeys.map(k=>[k,fmt(r[k])])),er:Number.isFinite(d.er)?(d.erApprox?'≈':'')+pct(d.er):'',growth:pct(d.growth,true),multiple:d.multiple>0?'×'+ +d.multiple.toFixed(2):'',date:r.postedAt||''}}
function currentRecord(){const id=currentId();if(id)return metricStore[id.code]||null;const root=reelStream()?(surfaceFrame?.reelRoot||currentReelRoot()):null;return root?{...nativeMetrics('',root),schema:2}:null}

// 본문·댓글
const record=code=>researchStore[code]||(researchStore[code]={});
let researchWrites=Promise.resolve();
function saveResearch(){const data=JSON.stringify(researchStore);try{localStorage.setItem('riResearchV1',data);return}catch{}researchWrites=researchWrites.then(()=>localRecord('research-overflow',data)).catch(()=>{storageWarning=true;notify('자료 저장 공간 부족 · TXT/JSON으로 저장하세요.')})}
async function restoreResearch(){try{const data=JSON.parse(await localRecord('research-overflow')||'{}');if(destroyed)return;for(const [code,r] of Object.entries(data)){const p=researchStore[code];if(!p){researchStore[code]=r;continue}if((r.updatedAt||0)>(p.updatedAt||0))Object.assign(p,{caption:r.caption,captionSource:r.captionSource,hashtags:r.hashtags,mentions:r.mentions,updatedAt:r.updatedAt});if((r.comments?.lastAttempt?.at||r.comments?.fetchedAt||0)>(p.comments?.lastAttempt?.at||p.comments?.fetchedAt||0)){p.comments=r.comments;p.commentArchive=r.commentArchive}}renderSheet()}catch{}}
function researchRecord(){return researchStore[currentId()?.code]||{}}
function setCaption(code,text,source){if(typeof text!=='string')return;const r=record(code);if(r.caption===text&&r.captionSource===source||source==='screen'&&typeof r.caption==='string'&&r.captionSource==='original')return;Object.assign(r,{caption:text,captionSource:source,hashtags:[...new Set(text.match(/#[\p{L}\p{N}_]+/gu)||[])],mentions:[...new Set(text.match(/@[\w.]+/g)||[])],updatedAt:Date.now()});saveResearch();renderSheet()}
function captureCaption(m){const c=m.item.caption,e=m.item.edge_media_to_caption?.edges;setCaption(m.code,typeof c==='string'?c:c?.text??e?.[0]?.node?.text??(e?.length===0?'':null),'original')}
function screenCaption(id,root){if(!root||!id)return;const hs=[...root.querySelectorAll('h1')].filter(x=>!ownNode(x)&&!x.closest('button,a')),n=root.querySelector('[data-testid="post-caption"],[data-testid="caption"],[data-testid="post-caption-text"],[data-testid="reel-caption"],[data-caption-text]')||((root.tagName==='ARTICLE'||id.kind==='reel')&&hs.length===1?hs[0]:null);if(n&&!ownNode(n)&&n.textContent.trim())setCaption(id.code,n.textContent.trim(),'screen')}
function commentErrorLabel(error){
 return ({'HTTP 401':'댓글 접근 제한 (401)','HTTP 403':'댓글 접근 제한 (403)','HTTP 429':'댓글 요청 한도 도달 (429)'})[error]||error
}
function commentStatus(code,state,message='',detail=''){if(!destroyed&&currentId()?.code===code){const ongoing=commentActivity?.code===code&&commentActivity.state==='running';commentActivity=state==='idle'?null:{code,state,message,detail};if(state==='running'&&ongoing)updateNotice();else renderSheet()}}
function commentRow(x,reply=false){
 if(!x?.text)return;const row={id:String(x.pk||x.id||''),username:String(x.user?.username||x.owner?.username||''),text:String(x.text),createdAt:observedTime(x.created_at),likes:scalarNum(x.comment_like_count??x.like_count??x.edge_liked_by?.count)};
 return reply?row:{...row,replyCount:scalarNum(x.child_comment_count??x.edge_threaded_comments?.count),replies:mergeComments((x.preview_child_comments||[]).map(y=>commentRow(y,true)),(x.child_comments||x.edge_threaded_comments?.edges?.map(e=>e.node)||[]).map(y=>commentRow(y,true)))}
}
function screenComments(id,add){for(const e of targetRoot(id)?.querySelectorAll('[data-testid="comment"],[data-testid="comment-row"],[data-comment-id]')||[]){
 if(ownNode(e))continue;const text=e.querySelector('[data-testid="comment-text"],[data-comment-text]')?.textContent?.trim(),username=e.querySelector('a[href]')?.getAttribute('href')?.match(/^\/([\w.]+)\/$/)?.[1];
 if(text&&username)add({id:e.getAttribute('data-comment-id')||'',username,text,replies:[]})
}}
const commentTextKey=x=>JSON.stringify([x.username||'',x.text]),commentKey=x=>x.id?'id:'+x.id:'text:'+commentTextKey(x);
function mergeComments(old=[],fresh=[]){const rows=new Map(),ids=new Map(),all=[...old,...fresh].filter(x=>x?.text);for(const x of all)if(x.id){const t=commentTextKey(x),a=ids.get(t)||new Set();a.add(x.id);ids.set(t,a)}for(const x of all){const a=ids.get(commentTextKey(x)),k=!x.id&&x.username&&a?.size===1?'id:'+[...a][0]:commentKey(x),p=rows.get(k)||{},y={...p,...Object.fromEntries(Object.entries(x).filter(([,v])=>v!==undefined&&v!==null&&v!==''))};if(p.replies||x.replies)y.replies=mergeComments(p.replies,x.replies);rows.set(k,y)}return [...rows.values()]}
function missingReplies(rows){return rows.some(x=>x.replyCount==null||x.replyCount>(x.replies?.length||0))}
function sortedComments(rows,sort){const k=sort==='likes'?'likes':'createdAt';return [...rows].sort((a,b)=>(b[k]??-1)-(a[k]??-1))}
async function collectComments(){
 const id=currentId(),code=id?.code,limit=commentLimit,sort=commentSort;
 const mediaPk=m=>{const v=m?.item?.pk??m?.item?.id;return typeof v==='number'&&!Number.isSafeInteger(v)?'':String(v??'').split('_')[0]};let pk=mediaPk(currentModel());
 if(!code||saveScope||commentJob)return;if(sheet)delete sheet.dataset.message;const job=commentJob={code,cancelled:false,requests:new Set()};
 const seen=new Map();const add=x=>{if(!x)return;const k=commentKey(x);seen.set(k,seen.has(k)?mergeComments([seen.get(k)],[x])[0]:x)};
 for(const row of pageComments.get(code)||[])add(row);
 let cursor='',more=true,error='',source=seen.size?'page':'screen';
 commentStatus(code,'running','댓글 확인 중');
 try{
 if(!/^\d+$/.test(pk)&&!job.cancelled){try{pk=mediaPk(await resolve(code,id.kind))}catch(e){if(e.name==='AbortError')throw e;error=e.name==='SyntaxError'?'인스타그램이 댓글 데이터를 제공하지 않았습니다.':e.message||String(e)}}
 if(job.cancelled||currentId()?.code!==code)job.cancelled=true;
 if(!job.cancelled&&/^\d+$/.test(pk)){source=seen.size?'mixed':'api';error='';const cursors=new Set();let stagnant=0;while(more&&!job.cancelled){const before=seen.size;
 const j=await sameOriginJson('/api/v1/media/'+pk+'/comments/?can_support_threading=true&permalink_enabled=false&count=50'+(cursor?'&min_id='+encodeURIComponent(cursor):''),job);
 if(job.cancelled||currentId()?.code!==code){job.cancelled=true;break}if(!Array.isArray(j.comments))throw Error('댓글 응답 오류');for(const x of j.comments)add(commentRow(x));
 more=!!(j.has_more_comments||j.has_more_headload_comments||j.next_min_id);if(!more&&typeof j.has_more_comments!=='boolean'&&typeof j.has_more_headload_comments!=='boolean'){more=true;throw Error('댓글 마지막 페이지 미확인')}commentStatus(code,'running',seen.size+'개 확인 중');if(!more)break;if(seen.size===before){if(++stagnant>=3)throw Error('새 댓글 없는 페이지 반복')}else stagnant=0;cursor=String(j.next_min_id||'');if(!cursor||cursors.has(cursor))throw Error('다음 페이지 없음');cursors.add(cursor)
 }}else if(!job.cancelled)screenComments(id,add)
 }catch(e){if(e.name==='AbortError'&&!job.cancelled){commentStatus(code,'idle');throw e}error=e.name==='SyntaxError'?'인스타그램이 댓글 데이터를 제공하지 않았습니다.':e.message||String(e);if(currentId()?.code===code&&!job.cancelled){const before=seen.size;screenComments(id,add);if(seen.size>before)source=before?'mixed':'screen'}}finally{if(commentJob===job)commentJob=null;pump()}
 if(destroyed)return;
 if(!job.cancelled)for(const row of pageComments.get(code)||[])add(row);
 const r=record(code),old=r.comments,ranked=sortedComments(mergeComments([], [...seen.values()]),sort),received=ranked.length,partial=!!(more||error||job.cancelled||scalarNum(metricStore[code]?.comments)>received),known=mergeComments(r.commentArchive,old?.rows),merged=mergeComments(known,ranked),keys=new Set(ranked.map(commentKey)),current=sortedComments(partial?merged:merged.filter(x=>keys.has(commentKey(x))),sort),rows=limit?current.slice(0,limit):current,limited=!!(limit&&current.length>limit),selected=new Set(rows.map(commentKey));
 const archived=known.filter(x=>!selected.has(commentKey(x)));if(archived.length)r.commentArchive=archived;else delete r.commentArchive;
 if(!received&&old?.rows?.length&&partial){r.comments={...old,rows,sort,limit,limited,hasMore:true,scanComplete:false,replyPartial:missingReplies(rows),replyCoverage:missingReplies(rows)?'답글 일부 또는 범위 미확인':'확보된 답글',lastAttempt:{received,error,cancelled:job.cancelled,at:Date.now()}}}
 else r.comments={rows,hasMore:partial||limited,error,received,limited,scanComplete:!partial,replyPartial:missingReplies(rows),source:old?.rows?.length&&old.source!==source?'mixed':source,sort,limit,replyCoverage:!rows.length&&partial?'답글 미확인':missingReplies(rows)?'답글 일부 또는 범위 미확인':'확보된 답글',fetchedAt:Date.now(),...(old?.rows?.length?{previousCount:old.rows.length}:{})};
 saveResearch();commentStatus(code,job.cancelled?'cancelled':(partial||missingReplies(rows))&&rows.length?'partial':error||!received&&partial?'error':'success',job.cancelled?'댓글 수집 취소':rows.length+'개 확보'+(received!==rows.length?' · 이번 '+received+'개':''),commentErrorLabel(error)||(!received&&partial?'댓글을 펼친 뒤 다시 확인하세요.':partial?'확보된 범위 기준 정렬':limited?'조회한 댓글 중 상위 '+limit+'개':missingReplies(rows)?'댓글 페이지 끝 · 답글 일부':'댓글 페이지 끝'))
}
function visibleModel(v=visibleMedia()){return v?{code:v.code,kind:currentId()?.kind,screen:true,type:v.video?'video':'photo',item:v.video?{video_url:v.url,is_video:true}:{display_url:v.url}}:null}

// 미디어 파일 검사 및 다운로드 대상
function boxHeader(v,p,end){if(p+8>v.byteLength)throw Error('MP4 헤더 오류');let size=v.getUint32(p),head=8;if(size===1){if(p+16>v.byteLength)throw Error('MP4 헤더 오류');size=v.getUint32(p+8)*4294967296+v.getUint32(p+12);head=16}else if(!size)size=end-p;if(size<head||p+size>end||!Number.isSafeInteger(size))throw Error('MP4 크기 오류');return {size,head,type:String.fromCharCode(...new Uint8Array(v.buffer,v.byteOffset+p+4,4))}}
async function inspectMp4(blob){
 const tracks=new Set(),types=new Set();for(let p=0;p<blob.size;){const {type,size,head}=boxHeader(new DataView(await blob.slice(p,p+16).arrayBuffer()),0,blob.size-p);
 if(type==='ftyp'&&size>=16||type==='mdat'&&size>head)types.add(type);
 if(type==='moov'){if(size>8*1024*1024)throw Error('MP4 메타데이터 초과');const v=new DataView(await blob.slice(p+head,p+size).arrayBuffer());function walk(a,b,path=''){for(let i=a;i<b;){const x=boxHeader(v,i,b);if(x.type==='hdlr'&&path==='trak/mdia'&&x.size>=x.head+12)tracks.add(String.fromCharCode(...new Uint8Array(v.buffer,i+x.head+8,4)));else if(['trak','mdia'].includes(x.type))walk(i+x.head,i+x.size,path?path+'/'+x.type:x.type);i+=x.size}}walk(0,v.byteLength)}
 p+=size}
 if(types.size!==2||!tracks.size)throw Error('MP4 구조 오류');return {video:tracks.has('vide'),audio:tracks.has('soun')}
}
async function imageType(blob){const b=new Uint8Array(await blob.slice(0,32).arrayBuffer()),t=String.fromCharCode(...b);if(b[0]===255&&b[1]===216&&b[2]===255)return 'jpg';if(b[0]===137&&t.slice(1,4)==='PNG')return 'png';if(t.startsWith('RIFF')&&t.slice(8,12)==='WEBP')return 'webp';if(t.slice(4,8)==='ftyp'&&/avif|avis/.test(t.slice(8)))return 'avif';throw Error('이미지 형식 오류')}
const verifiedCache=new Map();
function mediaCacheKey(m,x,video,cover,index){return JSON.stringify([m.code,m.screen||false,index,index==null?null:slideFingerprint(x),video,cover,index==null?(cover?explicitCover(x):video?videoUrl(x):imageUrl(x)):null])}
async function verifiedMedia(m,video=false,cover=false,index=null){
 const item=()=>index==null?m.item:m.children?.[index]||childItems(m.item)[index],identity=index==null?null:slideFingerprint(item());
 if(index!=null&&!identity)throw Error('항목 없음');
 const key=mediaCacheKey(m,item(),video,cover,index),hit=verifiedCache.get(key);if(hit){verifiedCache.delete(key);verifiedCache.set(key,hit);return hit}
 let last=Error('원본 주소 없음'),silent;
 const keep=result=>{if(m.code&&result.blob.size<=64*1024*1024){verifiedCache.set(key,result);while(verifiedCache.size>24||[...verifiedCache.values()].reduce((n,x)=>n+x.blob.size,0)>64*1024*1024)verifiedCache.delete(verifiedCache.keys().next().value)}return result};
 for(let pass=0;pass<2;pass++){
 const x=item();if(index!=null&&slideFingerprint(x)!==identity)throw Error('사진 순서 변경');
 const urls=cover?[explicitCover(x)]:video?[...videoVersions(x).map(x=>x.url),x?.video_url]:imageCandidates(x).map(x=>x.url);let expired=false;
 for(const u of [...new Set(urls.filter(Boolean))].slice(0,video?4:3))try{const r=await fetchMedia(u);const tracks=video?await inspectMp4(r.blob):null;if(video&&!tracks.video)throw Error('영상 트랙 없음');const result={...r,suffix:video?'mp4':await imageType(r.blob),audio:tracks?.audio};if(video&&!tracks.audio){silent||=result;continue}return keep(result)}catch(e){if(e.name==='AbortError')throw e;last=e;expired||=[401,403,404].includes(e.status)}
 if(pass||!expired||!m.code||m.screen)break;m=await resolve(m.code,m.kind,true)
 }if(silent)return keep(silent);throw last
}

function base(m){return 'IG_'+safe(m?.code)+(m?.screen?'_screen':'')}
function ext(type,url=''){return /png|webp|avif/i.exec(type||url.match(/\.(png|webp|avif)(?:[?#]|$)/i)?.[1]||'')?.[0].toLowerCase()||'jpg'}
async function firstFrame(blob){
 const u=URL.createObjectURL(blob),v=document.createElement('video');v.setAttribute('data-ri-owned','');Object.assign(v,{muted:true,playsInline:true,preload:'auto',style:'position:fixed;left:-9999px;width:2px;height:2px'});document.body.append(v);
 try{await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('프레임 시간 초과')),12000);v.onloadeddata=()=>{clearTimeout(t);ok()};v.onerror=()=>{clearTimeout(t);no(Error('프레임 로드 실패'))};v.src=u;v.load()});live();v.pause();const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;if(!c.width||!c.height)throw Error('프레임 크기 오류');c.getContext('2d').drawImage(v,0,0);return await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error('JPG 생성 실패')),'image/jpeg',.95))}finally{v.removeAttribute('src');v.load();v.remove();URL.revokeObjectURL(u)}
}
// Rebuild a progressive AAC-in-MP4 file using only its audio chunks. Sample data is never re-encoded.
async function audioTrackFile(blob){
 if(blob.size>64*1024*1024)throw Error('기기 내 음원 분리 용량 초과');
 const bytes=new Uint8Array(await blob.arrayBuffer()),view=new DataView(bytes.buffer);
 const fail=()=>{throw Error('이 영상의 음원 분리 형식을 지원하지 않습니다.')};
 function boxes(start,end){
  const out=[];
  for(let p=start;p<end;){const {size,head,type}=boxHeader(view,p,end);if(out.length>=100000)fail();out.push({p,type,start:p+head,end:p+size});p+=size}
  return out
 }
 const children=b=>boxes(b.start,b.end),find=(bs,type)=>bs.find(b=>b.type===type);
 const four=p=>String.fromCharCode(...bytes.subarray(p,p+4)),part=b=>bytes.subarray(b.p,b.end);
 const header=(size,type)=>{const h=new Uint8Array(8);new DataView(h.buffer).setUint32(0,size);for(let i=0;i<4;i++)h[4+i]=type.charCodeAt(i);return h};
 const top=boxes(0,bytes.length),ftyp=find(top,'ftyp'),moov=find(top,'moov'),data=top.filter(b=>b.type==='mdat');
 if(!moov||!ftyp||!data.length||find(top,'moof'))fail();
 const movie=children(moov),mvhd=find(movie,'mvhd');if(!mvhd||find(movie,'mvex'))fail();
 for(const track of movie.filter(b=>b.type==='trak')){
  const mdia=find(children(track),'mdia');if(!mdia)continue;
  const media=children(mdia),handler=find(media,'hdlr');if(!handler||four(handler.start+8)!=='soun')continue;
  const minf=find(media,'minf'),stbl=minf&&find(children(minf),'stbl');if(!stbl)fail();
  const table=children(stbl),desc=find(table,'stsd'),sz=find(table,'stsz'),sc=find(table,'stsc'),co=find(table,'stco')||find(table,'co64');
  if(!desc||!sz||!sc||!co||view.getUint32(desc.start+4)!==1||four(desc.start+12)!=='mp4a')fail();
  const stride=co.type==='co64'?8:4,count=view.getUint32(co.start+4),runs=view.getUint32(sc.start+4),samples=view.getUint32(sz.start+8),fixed=view.getUint32(sz.start+4);
  if(!count||!runs||!samples||count>100000||samples>5000000||co.start+8+count*stride>co.end||sc.start+8+runs*12>sc.end||!fixed&&sz.start+12+samples*4>sz.end)fail();
  const chunks=[];let used=0,length=0,entry=0;
  for(let i=0;i<count;i++){
   const pos=co.start+8+i*stride,offset=stride===4?view.getUint32(pos):Number(view.getBigUint64(pos));
   if(entry+1<runs&&view.getUint32(sc.start+8+(entry+1)*12)===i+1)entry++;
   const run=sc.start+8+entry*12,n=view.getUint32(run+4);
   if(view.getUint32(run)>i+1||!n||view.getUint32(run+8)!==1||used+n>samples)fail();
   let size=n*fixed;if(!fixed)for(let j=0;j<n;j++)size+=view.getUint32(sz.start+12+(used+j)*4);
   if(!size||!data.some(b=>offset>=b.start&&offset+size<=b.end))fail();
   const target=ftyp.end-ftyp.p+8+length;
   if(stride===4)view.setUint32(pos,target);else view.setBigUint64(pos,BigInt(target));
   chunks.push(blob.slice(offset,offset+size));length+=size;used+=n
  }
  if(used!==samples||entry!==runs-1)fail();
  return new Blob([part(ftyp),header(8+length,'mdat'),...chunks,header(8+mvhd.end-mvhd.p+track.end-track.p,'moov'),part(mvhd),part(track)],{type:'audio/mp4'})
 }
 throw Error('음성 트랙 없음')
}
function mediaFile(m,k){
 const cover=k==='image'&&explicitCover(m.item),stem=base(m)+(k==='audio'?'_a':k==='image'?cover?'_c':'_f':''),suffix=k==='video'?'mp4':k==='audio'?'m4a':k==='image'&&!cover?'jpg':ext('',cover||imageUrl(m.item));
 return {name:stem+'.'+suffix,label:({video:'영상',audio:'오디오',image:cover?'대표 이미지':'첫 장면',photo:'사진'})[k],async get(){
 if(k==='audio'){const u=dashAudio(dash(m.item)),blob=u?(await fetchMedia(u)).blob:await audioTrackFile((await verifiedMedia(m,true)).blob),t=await inspectMp4(blob);if(!t.audio||t.video)throw Error('분리 오디오 없음');return {blob}}
 if(k==='image'&&!cover)return {blob:await firstFrame((await verifiedMedia(m,true)).blob),note:'첫 장면'};
 const {blob,suffix,audio}=await verifiedMedia(m,k==='video',!!cover);return {blob,name:stem+'.'+suffix,partial:k==='video'&&!audio,note:k==='video'?(audio?'오디오 포함':'오디오 트랙 없음'):cover?'대표 이미지':''}
 }}
}
function saveThumbnail(id,url){
 const stem='IG_'+safe(id.code)+'_thumb',m={code:id.code,screen:true,item:{display_url:url}};
 return saveOne(m,null,'thumbnail',{name:stem+'.'+ext('',url),label:'썸네일',async get(){
  const {blob,suffix}=await verifiedMedia(m);return {blob,name:stem+'.'+suffix,note:'미리보기 품질'}
 }})
}
function saveKind(k,m,d){m=m||capturedModel();return saveOne(m,d,k,mediaFile(m,k))}
function slideFingerprint(c){const id=c?.pk||c?.id||mediaIdentity(c);if(id)return 'id:'+id;const u=videoUrl(c)||imageUrl(c);return u?'url:'+u.split(/[?#]/)[0]:''}
function carouselIndexes(n,selection){const xs=selection==null?Array.from({length:n},(_,i)=>i):[...new Set(selection)];if(!xs.length||xs.some(i=>!Number.isInteger(i)||i<0||i>=n))throw Error('사진 선택 오류');return xs.sort((a,b)=>a-b)}
function carouselMedia(m,i){return verifiedMedia(m,isVideo(m.children?.[i]||childItems(m.item)[i]),false,i)}
async function saveCarousel(m,selection=null,onSaved,retry=null,chosen=null){
 m=m||capturedModel();const children=m.children||childItems(m.item);if(children.length<expectedSlides(m))throw Error('전체 목록 미확인');
 const keys=carouselIndexes(children.length,selection),stem=i=>base(m)+'_'+String(i+1).padStart(2,'0'),first=children[keys[0]],single=keys.length===1&&(!retry||retry.transport==='file');
 return saveBatch(m,'carousel',keys,chosen||destination(stem(keys[0])+'.'+(isVideo(first)?'mp4':ext('',imageUrl(first))),!single),retry,e=>({async get(){if(selection!=null&&currentId()?.code!==m.code)throw abortError();const x=await carouselMedia(m,e.key);if(selection!=null&&currentId()?.code!==m.code)throw abortError();return {blob:x.blob,name:stem(e.key)+'.'+x.suffix,partial:isVideo(children[e.key])&&!x.audio}}}),onSaved,keys.length<children.length)
}
function saveSelectedVideo(m=capturedModel()){const keys=[...videoChoices(m).selected];return keys.length===1?saveKind(keys[0],m):saveVideoSet(m,null,keys)}
async function saveVideoSet(m,retry=null,keys=['video','audio','image'],chosen=null){m=m||capturedModel();if(!keys.length||keys.some(k=>!['video','audio','image'].includes(k)))throw Error('파일 선택 오류');return saveBatch(m,'all3',keys,chosen||destination(mediaFile(m,keys[0]).name,keys.length>1||!!retry&&retry.transport!=='file'),retry,e=>mediaFile(m,e.key),null,keys.length<3)}
async function saveVisible(){const v=visibleMedia();if(!v)throw Error('현재 파일 주소 없음');const slot=routeId()?.code===v.code?carouselUrlSlot():null,stem='IG_'+safe(v.code)+'_screen_'+(slot||zipCrc32(new TextEncoder().encode(v.url.split('?')[0])).toString(16));return saveOne(v,null,'visible',{name:stem+'.'+(v.video?'mp4':ext('',v.url)),label:v.video?'영상':'사진',async get(){const {blob,suffix,audio}=await verifiedMedia(visibleModel(v),v.video);return {blob,name:stem+'.'+suffix,partial:v.video&&!audio,note:'원본 품질 미확인'+(v.video&&!audio?' · 오디오 트랙 없음':'')}}})}
function openMediaUrl(url){if(!/^https:\/\//i.test(url||'')&&!screenMediaUrl(url,true))throw Error('파일 주소 없음');const a=document.createElement('a');Object.assign(a,{href:url,target:'_blank',rel:'noopener noreferrer'});a.click()}

// 다운로드·파일 관리
function setMode(v){saveMode=v;writeStorage(MODEKEY,v);renderSheet()}
function setMultiDownload(v){if(!saveScope){multiDownload=v;writeStorage(MULTI_KEY,v)}}
async function localRecord(key,value){
 const db=await new Promise((ok,no)=>{const q=indexedDB.open(DB,1);q.onupgradeneeded=()=>q.result.createObjectStore(STORE);q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
 try{return await new Promise((ok,no)=>{const t=db.transaction(STORE,value!==undefined?'readwrite':'readonly'),s=t.objectStore(STORE),q=value!==undefined?s.put(value,key):s.get(key);t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>no(t.error)})}finally{db.close()}
}
async function restoreDir(){try{const h=await localRecord(DIRKEY);if(!destroyed&&!dirHandle){dirHandle=h;renderSheet()}}catch{}}
async function chooseDir(){dirHandle=await showDirectoryPicker({mode:'readwrite'});live();setMode('folder');const h=dirHandle;dirWrites=dirWrites.then(()=>localRecord(DIRKEY,h)).catch(()=>notify('폴더 기록 실패'));return h}
async function changeSaveMode(v){if(!saveScope)return v==='folder'?chooseDir():setMode(v)}
async function destination(name,multiple=false){
 if(saveMode==='default')return {kind:multiple&&multiDownload==='zip'?'archive':'default'};
 if(saveMode==='prompt')return multiple?{kind:'folder',handle:await showDirectoryPicker({mode:'readwrite'})}:{kind:'file',handle:await showSaveFilePicker({suggestedName:name})};
 const h=dirHandle;try{if(!h||h.queryPermission&&await h.queryPermission({mode:'readwrite'})!=='granted'&&await h.requestPermission({mode:'readwrite'})!=='granted'||h!==dirHandle)throw Error('폴더 연결 필요');return {kind:'folder',handle:h}}catch(error){if(error.name==='AbortError')throw error;return {kind:'folder',error}}
}
function preparedFiles(code,held=false){return [...preparedDownloads].filter(([,x])=>x.code===code&&(!held||x.folderRetry))}
function preparedCodes(){return [...new Set([...folderIssues.keys(),...Array.from(preparedDownloads.values(),x=>x.code)])]}
function removePrepared(name){const x=preparedDownloads.get(name);if(!x)return;preparedDownloads.delete(name);URL.revokeObjectURL(x.url);for(const [n,y] of preparedDownloads)if(y.names?.includes(name))removePrepared(n)}
function clearPreparedDownloads(code){for(const [n,x] of preparedDownloads)if(!code||x.code===code)removePrepared(n);if(code)folderIssues.delete(code);else folderIssues.clear()}
function cacheFile(blob,name,code,folderRetry=false,awaiting=false){
 const old=preparedDownloads.get(name);if(old&&old.code!==code)return;
 const size=()=>blob.size-(preparedDownloads.get(name)?.blob.size||0)+Array.from(preparedDownloads.values()).reduce((n,x)=>n+x.blob.size,0);
 for(const [n,x] of preparedDownloads)if(size()>PREPARED_LIMIT&&x.code!==code&&!x.folderRetry&&!x.awaiting)removePrepared(n);
 if(size()>PREPARED_LIMIT)return;removePrepared(name);const x={blob,code,url:URL.createObjectURL(blob),folderRetry,awaiting};preparedDownloads.set(name,x);return x
}
function recordSave(code,name,state,size,destination){
 if(!code)return;const k='p:'+code,at=Date.now(),files=saveHistory[k]?.files||[],item={...files.find(x=>x.name===name),name,state,size,at,destination,[state+'At']:at};delete saveHistory[k];saveHistory[k]={code,at,files:[item,...files.filter(x=>x.name!==name)].slice(0,80)};const keys=Object.keys(saveHistory);if(keys.length>100)delete saveHistory[keys[0]];writeStorage(SAVE_HISTORY_KEY,JSON.stringify(saveHistory))
}
function finishPrepared(code,name,written=false){const f=preparedDownloads.get(name);if(f?.code===code){if(written&&f.folderRetry)removePrepared(name);else f.awaiting=f.folderRetry=false;}const e=batchRecords.get(code)?.items.find(x=>x.name===name);if(e){e.state='done';delete e.error}}
function markPreparedRequested(name,x,label){recordSave(x.code,name,'requested',x.blob.size,label);for(const n of [name,...(x.names||[])])finishPrepared(x.code,n);if(!preparedFiles(x.code,true).length)folderIssues.delete(x.code)}
function fileLink(name,url){return Object.assign(h('a',name),{href:url,download:name})}
function download(blob,name,code,names){
 const x=code&&cacheFile(blob,name,code);if(x)x.names=names;
 const url=x?.url||URL.createObjectURL(blob),a=fileLink(name,url);
 if(!x){temporaryUrls.add(url);later(()=>{temporaryUrls.delete(url);URL.revokeObjectURL(url)},60000)}
 a.setAttribute('data-ri-owned','');document.body.append(a);
 try{a.click();markPreparedRequested(name,x||{code,blob,names},'브라우저 다운로드')}finally{a.remove()}
}
async function saveBlob(blob,name,d,code=''){
 saveLive();if(code&&saveScope?.code&&code!==saveScope.code)throw Error('저장 대상 변경');d=d||await destination(name);saveLive();
 if(d.kind==='archive'){if(!cacheFile(blob,name,code,false,true))throw Error('임시 공간 부족');return}
 if(d.kind==='default')return download(blob,name,code);
 let w;try{
  if(d.error)throw d.error;const f=d.kind==='file'?d.handle:await d.handle.getFileHandle(name,{create:true});
  const ext=n=>n.split('.').pop().toLowerCase().replace(/^jpeg$/,'jpg');if(d.kind==='file'&&f.name&&ext(f.name)!==ext(name))throw Error('파일 확장자 불일치');
  saveLive();w=await f.createWritable();saveLive();await w.write(blob);saveLive();await w.close();recordSave(code,name,'written',blob.size,d.kind);
  finishPrepared(code,name,true);if(!preparedFiles(code,true).length)folderIssues.delete(code)
 }catch(e){if(w)try{await w.abort()}catch{}if(e.name!=='AbortError'&&code){const folder=d.kind==='folder';if(folder)folderIssues.set(code,true);if(!cacheFile(blob,name,code,folder,!folder))throw Error((e.message||String(e))+' · 임시 공간 부족')}throw e}
}
function zipCrc32(bytes){let c=-1;for(const b of bytes)c=(c>>>8)^zipCrcTable[(c^b)&255];return (c^-1)>>>0}
async function makeStoredZip(files){
 const local=[],central=[],enc=new TextEncoder();let offset=0,size=0;
 function header(n,fields){const a=new Uint8Array(n),d=new DataView(a.buffer);for(const [p,v,w=2] of fields)d[w===4?'setUint32':'setUint16'](p,v,true);return a}
 for(const {name,blob} of files){saveLive();const n=enc.encode(name),z=blob.size,c=zipCrc32(new Uint8Array(await blob.arrayBuffer()));
 local.push(header(30,[[0,0x04034b50,4],[4,20],[6,0x800],[12,33],[14,c,4],[18,z,4],[22,z,4],[26,n.length]]),n,blob);
 central.push(header(46,[[0,0x02014b50,4],[4,20],[6,20],[8,0x800],[14,33],[16,c,4],[20,z,4],[24,z,4],[28,n.length],[42,offset,4]]),n);offset+=30+n.length+z;size+=46+n.length}
 return new Blob([...local,...central,header(22,[[0,0x06054b50,4],[8,files.length],[10,files.length],[12,size,4],[16,offset,4]])],{type:'application/zip'})
}
function activitySet(kind,state,message,detail=''){if(!destroyed&&(!saveScope||saveScope.code===currentId()?.code&&saveScope.generation===surfaceGeneration&&saveScope.signature===surfaceSignature())){Object.assign(activity,{kind,state,message,detail,view:saveScope?.view||sheetView});if(state==='running')updateNotice();else renderSheet()}}
async function withSave(fn,code=currentId()?.code){if(saveScope||commentJob)return;if(sheetView==='content')commentActivity=null;if(sheet)delete sheet.dataset.message;saveScope={code,view:sheetView,generation:surfaceGeneration,signature:surfaceSignature(),requests:new Set(),cancelled:false};renderSheet();try{return await fn()}finally{saveScope=null;pump();renderSheet()}}
function cancelSave(){if(saveScope){saveScope.cancelled=true;for(const c of saveScope.requests)c.abort();activitySet(activity.kind,'running','취소 중')}}
async function saveTask(kind,label,fn){activitySet(kind,'running',label+' 저장 중');try{return await fn()}catch(e){if(e.name==='AbortError')activitySet(kind,'cancelled','작업 취소','이미 확보한 파일은 유지됩니다.');else activitySet(kind,'error',label+' 저장 실패',friendlyError(e));throw e}}
const resultLabel=d=>d.kind==='archive'?'다운로드 준비 완료':d.kind==='default'?'다운로드 요청':'저장 완료';
async function writeEntry(m,file,d,entry={}){saveLive();if(saveScope&&m.code!==saveScope.code)throw abortError();const held=preparedDownloads.get(entry.name),{blob,name=file.name,note,partial}=held?.code===m.code&&(held.awaiting||held.folderRetry)?{blob:held.blob,name:entry.name,partial:entry.partial}:await file.get(d);entry.name=name;entry.partial=!!partial;saveLive();await saveBlob(blob,name,d,m.code);entry.state='done';return {name,note,partial}}
async function saveOne(m,d,kind,file){return saveTask(kind,file.label,async()=>{const dest=await(d||destination(file.name)),x=await writeEntry(m,file,dest);activitySet(kind,x.partial?'partial':'success',(x.partial?'일부 ':'')+file.label+' '+resultLabel(dest),x.note);return x.name})}
function cachedEntry(r,e){const f=preparedDownloads.get(e.name);return f?.code===r.code?f:null}
function pendingBatchItems(r){return (r?.items||[]).filter(e=>!cachedEntry(r,e)?.folderRetry&&(e.state!=='done'||r.transport==='archive'&&!cachedEntry(r,e)))}
async function retryBatch(){
 const r=batchRecords.get(currentId()?.code),m=r?.model?.screen?r.model:currentModel()||r?.model;if(!r||!m||r.code!==m.code||m.type!==r.model.type)throw Error('같은 게시물을 열어주세요.');
 if(r.kind==='carousel'&&(m.children.length!==r.model.children.length||r.items.some(x=>{const k=slideFingerprint(m.children[x.key]);return !k||k!==slideFingerprint(r.model.children[x.key])})))throw Error('사진 목록 변경');
 const keys=pendingBatchItems(r).map(x=>x.key);if(!keys.length)throw Error('재시도 대상 없음');
 const chosen=r.transport==='archive'||r.transport==='default'?{kind:r.transport}:null;
 return r.kind==='carousel'?saveCarousel(m,keys,null,r,chosen):saveVideoSet(m,r,keys,chosen)
}
async function saveBatch(m,kind,keys,chosen,retry,makeFile,onSaved,selected=false){return saveTask(kind,'파일',async()=>{
 const d=await chosen,r=retry||{code:m.code,kind,model:m,selected,items:keys.map(key=>({key}))};batchRecords.set(m.code,r);if(batchRecords.size>12)batchRecords.delete(batchRecords.keys().next().value);r.transport=d.kind;
 let firstError='';const pending=pendingBatchItems(r).filter(x=>keys.includes(x.key)),count=()=>r.items.filter(x=>x.state==='done'&&(d.kind!=='archive'||cachedEntry(r,x))).length,total=r.items.length;
 for(const e of pending)try{
 activitySet(kind,'running',count()+'/'+total+'개 처리');await writeEntry(m,makeFile(e),d,e);delete e.error;onSaved?.(e.key)
 }catch(x){if(x.name==='AbortError')throw x;e.state='failed';e.error=x.message||String(x);firstError||=friendlyError(x)}
 const done=count(),failed=total-done,silent=r.items.filter(x=>x.state==='done'&&x.partial).length;
 if(d.kind==='archive'&&!failed){
 const files=r.items.map(x=>({name:x.name,blob:cachedEntry(r,x)?.blob}));
 if(!files.every(x=>x.blob)||files.reduce((n,x)=>n+x.blob.size+1024,0)>72*1024*1024){activitySet(kind,'partial','ZIP 생성 불가','확보한 개별 파일을 다운로드하세요.');return kind==='carousel'?{done,failed,archive:false}:r.items.filter(x=>x.state==='done').map(x=>x.name)}
 const zip=await makeStoredZip(files);saveLive();download(zip,base(m)+(r.selected?'_선택.zip':'_전체.zip'),m.code,files.map(x=>x.name));r.transport='zip-requested'
 }
 if(failed)activitySet(kind,done?'partial':'error',done+'/'+total+'개 '+(d.kind==='archive'?'준비':'처리')+' · '+failed+'개 미완료',firstError||'재시도 또는 임시 파일을 확인하세요.');
 else activitySet(kind,silent?'partial':'success',total+'개 '+(r.transport==='zip-requested'?'ZIP 다운로드 요청':resultLabel(d)),silent?'오디오 없는 영상 '+silent+'개':'');
 return kind==='carousel'?{done,failed}:r.items.filter(x=>x.state==='done').map(x=>x.name)
})}
async function repairFolder(code=currentId()?.code){const h=await chooseDir();return saveTask('folder-repair','폴더',async()=>{let count=0;for(const [n,x] of preparedFiles(code,true))if(preparedDownloads.get(n)===x){await saveBlob(x.blob,n,{kind:'folder',handle:h},code);count++}folderIssues.delete(code);activitySet('folder-repair',count?'success':'partial',count?count+'개 파일 저장 완료':'폴더 연결 완료 · 복구할 임시 파일 없음')})}

// 자료 복사 및 출력
const metricKeys=[...countKeys,'postedAt'];
const bundleText=(name,x,json=false)=>({name,blob:new Blob([!json&&/\.txt$/i.test(name)?'\uFEFF':'',json?JSON.stringify(x,null,2):String(x??'')],{type:json?'application/json':'text/plain;charset=utf-8'})});
function postMaterial(id=currentId()){
 if(!id?.code)throw Error('게시물 없음');const code=id.code,r=metricStore[code],original=currentModel(id),m=pickerModel(id)||(id.code===currentId()?.code?visibleModel():null),media=m?{type:m.type,source:m.screen?'screen':'original',complete:!m.screen&&usableMedia(m.item),expected:m.type==='carousel'?expectedSlides(m):1,items:(m.type==='carousel'?m.children:[m.item]).map((x,i)=>({index:i+1,type:isVideo(x)?'video':'photo',identity:slideFingerprint(x)}))}:null;
 const {caption,captionSource,hashtags,mentions,comments,updatedAt}=researchStore[code]||{};return {caption,captionSource,hashtags,mentions,comments,updatedAt,code,url:'https://www.instagram.com/'+id.kind+'/'+code+'/',username:[original?.username,r?.username,m?.username].find(x=>x&&x!=='unknown'),metrics:r?Object.fromEntries(metricKeys.filter(k=>r[k]!=null).map(k=>[k,r[k]])):null,metricSources:r?.sources,analysis:r?deriveMetric(r):null,media}
}
function commentMaterial(c){const head=x=>[x.username?'@'+x.username:'',x.likes!=null?'좋아요 '+x.likes:'',x.createdAt?new Date(x.createdAt).toLocaleString():''].filter(Boolean).join(' · ');return (c?.rows||[]).map(x=>[head(x),x.text,...(x.replies||[]).map(y=>'↳ '+head(y)+'\n'+y.text)].filter(Boolean).join('\n')).join('\n\n')}
function metricMaterial(p){const v=p.metrics||{},a=p.analysis||{};return [...metricDefs.filter(([k])=>countKeys.includes(k)&&v[k]!=null).map(([k,t])=>t+' '+(p.metricSources?.[k]?.display||v[k])+(p.metricSources?.[k]?.source?' ('+p.metricSources[k].source+')':'')),v.postedAt?'게시일 '+v.postedAt:'',Number.isFinite(a.er)?'반응률 (좋아요 + 댓글 + 재게시) ÷ '+(a.denominator==='plays'?'재생수':'조회수')+' × 100 = '+(a.erApprox?'≈':'')+a.er.toFixed(2)+'%':'',Number.isFinite(a.growth)?'24시간 변화 '+a.growth.toFixed(2)+'%':'',Number.isFinite(a.multiple)?'기록된 게시물 대비 '+a.multiple.toFixed(2)+'배':''].filter(Boolean).join('\n')}
function materialPart(p,k){return k==='source'?p.url:k==='caption'?p.caption:k==='comments'?commentMaterial(p.comments)||(p.comments?.hasMore===false&&p.comments?.received===0?'댓글 없음 (조회 완료)':''):k==='metrics'?metricMaterial(p):''}
function postMaterialText(p,k='all'){
 if(k!=='all')return materialPart(p,k)||'';
 const labels={caption:'본문'+(p.captionSource==='screen'?' · 화면':''),comments:'댓글'+(p.comments?.hasMore||p.comments?.error||p.comments&&missingReplies(p.comments.rows||[])?' · 일부':'')+' · '+(p.comments?.replyCoverage||'답글 범위 미확인'),metrics:'게시물 정보'};
 return [p.url,p.username?'@'+p.username:'',p.media?'미디어 '+p.media.items.length+'/'+p.media.expected+'개 · '+(p.media.source==='screen'?'화면 확보 · 원본 미확인':p.media.complete?'목록 확인':'일부 목록'):'',...Object.entries(labels).map(([k,t])=>{const x=materialPart(p,k);return x?'['+t+']\n'+x:''})].filter(Boolean).join('\n\n')
}
async function copyPostMaterial(k){return copyText(postMaterialText(postMaterial(),k))}
async function copyText(t){if(!t)throw Error('복사할 내용 없음');try{await navigator.clipboard.writeText(t)}catch{const e=document.createElement('textarea');e.value=t;e.style='position:fixed;opacity:0';e.setAttribute('data-ri-owned','');document.body.append(e);try{e.select();if(!document.execCommand('copy'))throw Error('복사 실패')}finally{e.remove()}}notify('복사 완료')}
async function exportPostMaterial(k){const p=postMaterial(),f=bundleText(base(p)+'_자료.'+k,k==='json'?p:postMaterialText(p),k==='json');return saveOne(p,null,'material',{...f,label:'텍스트',get:()=>f})}
async function exportData(k){
 const name='RI_'+new Date().toISOString().slice(0,10)+'.'+k,d=destination(name),cols=['shortcode','username',...metricKeys,'er','growth','multiple'];let data={version:V,metrics:metricStore,research:researchStore,saveHistory};
 if(k==='csv'){const cell=x=>'"'+String(x??'').replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"';data='\uFEFF'+[cols,...Object.values(metricStore).map(r=>{const x={...r,...deriveMetric(r)};return cols.map(k=>x[k])})].map(r=>r.map(cell).join(',')).join('\r\n')}
 const dest=await d;await saveBlob(bundleText(name,data,k==='json').blob,name,dest);notify('백업 '+resultLabel(dest))
}
function materialSections(p){return Object.fromEntries(['caption','metrics','comments'].map(k=>[k,p[k]==null||k==='metrics'&&!Object.keys(p.metrics||{}).length?'missing':k==='caption'&&p.captionSource==='screen'||k==='comments'&&(p.comments.hasMore||p.comments.error||missingReplies(p.comments.rows||[]))||k==='metrics'&&!enoughStats(k=>p.metrics?.[k]!=null)?'partial':'included']))}
function exportBundle(){
 const p=postMaterial(),m=pickerModel()||visibleModel(),stem=base(p)+'_자료',limit=72*1024*1024;
 return saveOne(p,null,'bundle',{name:stem+'.zip',label:'자료 ZIP',async get(dest){
 const files=[bundleText('자료.txt',postMaterialText(p)),bundleText('자료.json',p,true)],media=[],n=m?.code===p.code?(m.type==='carousel'?expectedSlides(m):1):0;
 for(let i=0;i<n;i++)try{saveLive();const x=m.type==='carousel'?await carouselMedia(m,i):await verifiedMedia(m,m.type==='video'),name=(m.screen?'screen_':'')+(i+1)+'.'+x.suffix;if(files.reduce((n,f)=>n+f.blob.size,0)+x.blob.size>limit-262144)throw Error('용량 초과');files.push({name,blob:x.blob});media.push({index:i+1,name,state:x.suffix==='mp4'&&!x.audio?'partial':'included',...(x.suffix==='mp4'?{audio:!!x.audio}:{}),source:m.screen?'screen':'original'})}catch(e){if(e.name==='AbortError')throw e;media.push({index:i+1,state:'failed',error:e.message})}
 const sections=materialSections(p),partial=!n||!!m?.screen||p.media?.complete===false||media.some(x=>x.state!=='included')||Object.values(sections).some(x=>x!=='included');
 files.push(bundleText('포함목록.json',{code:p.code,partial,sections,media},true));const blob=await makeStoredZip(files);if(blob.size>limit)throw Error('용량 초과');return {blob,name:stem+(partial&&dest.kind!=='file'?'_일부':'')+'.zip',partial}
 }})
}

// 화면 구성 및 상호작용
function h(tag,...xs){const e=document.createElement(tag);e.append(...xs.flat(Infinity).filter(x=>x!=null&&x!==false));return e}
const box=(c,...xs)=>Object.assign(h('div',xs),{className:c}),row=(...xs)=>box('row',xs),p=x=>h('p',x??'');
async function act(f){try{await f()}catch(e){if(e.name!=='AbortError'&&!(activity.state==='error'&&activity.detail===e.message))notify(friendlyError(e))}finally{renderSheet()}}
function btn(t,f,d=false,on=null){const b=h('button',t);b.type='button';b.disabled=!!d;b.onclick=e=>{e.preventDefault();e.stopPropagation();act(f)};if(on!=null)b.setAttribute('aria-pressed',on);return b}
const dl=(t,f,d,code)=>Object.assign(btn(t,()=>withSave(f,code),d||saveScope||commentJob),{className:'primary'});
function fold(t,f,key=t){const e=h('details',h('summary',t),h('div'));e.dataset.key=key;e.ontoggle=()=>{if(e.open&&!e.lastChild.hasChildNodes())e.lastChild.append(f())};return e}
const toggle=(s,k)=>s.has(k)?s.delete(k):s.add(k);
function fullCarousel(m){return m?.type==='carousel'&&m.children?.length>1&&m.children.length===expectedSlides(m)&&m.children.every(usableMedia)}
function pickerModel(id=currentId()){const m=currentModel(id);return fullCarousel(m)?m:screenAlbums.get(id?.code)||m}
function selectItems(state,m,signature,defaults){return state?.code===m.code&&state.signature===signature?state:{code:m.code,signature,indexes:new Set(defaults)}}
function albumSelection(m){return (slideSelection=selectItems(slideSelection,m,m.children.map(slideFingerprint).join('|'),[])).indexes}
function videoChoices(m){
 const v=videoUrl(m.item),c=explicitCover(m.item),available=[['video','영상',v],['audio','오디오',dashAudio(dash(m.item))||m.item.has_audio!==false&&v],['image',c?'대표 이미지':'첫 장면',c||v]].filter(x=>x[2]),keys=available.map(x=>x[0]);
 videoSelection=selectItems(videoSelection,m,keys.join('|'),keys.slice(0,1));return {available,selected:videoSelection.indexes}
}
function resetChoice(){slideSelection=videoSelection=null}
function currentSlide(m,v=visibleMedia()){
 if(!v||v.code!==m.code)return -1;const path=u=>String(u||'').split(/[?#]/)[0],u=path(v.url),matches=m.children.map((c,i)=>[i,[imageUrl(c),videoUrl(c),explicitCover(c),...imageCandidates(c).map(x=>x.url),...videoVersions(c).map(x=>x.url)].some(x=>x&&path(x)===u)]).filter(x=>x[1]);if(matches.length===1)return matches[0][0];const slot=routeId()?.code===m.code?carouselUrlSlot():null;return slot&&slot<=m.children.length?slot-1:-1
}
function thumbnails(m,selected,click,disabled){
 const active=currentSlide(m),history=saveHistory['p:'+m.code]?.files||[],batch=batchRecords.get(m.code);
 return box('strip',m.children.map((c,i)=>{const video=isVideo(c),stem=base(m)+'_'+String(i+1).padStart(2,'0')+'.',saved=history.find(x=>x.name.startsWith(stem)),failed=batch?.kind==='carousel'&&batch.items.some(x=>x.key===i&&x.state==='failed'),verified=verifiedCache.has(mediaCacheKey(m,c,video,false,i)),flag=failed?'!':saved?.state==='written'?'저장':saved?.state==='requested'?'↓':verified?'•':'',b=btn(box('tile-label',String(i+1)+(video?' ▶':'')+(flag?' '+flag:'')),()=>click(i),disabled,selected.has(i)),u=screenMediaUrl(explicitCover(c)||imageUrl(c));b.className='tile'+(i===active?' active':'');b.setAttribute('aria-label',(i+1)+'번 '+(video?'영상':'사진')+(failed?' 실패':saved?.state==='written'?' 저장 확인':saved?.state==='requested'?' 다운로드 요청':verified?' 파일 확인':'')+(i===active?' 현재':''));
 if(u){const img=Object.assign(h('img'),{src:u,loading:'lazy',alt:'',referrerPolicy:'no-referrer'});img.onerror=()=>{img.hidden=true;b.classList.add('missing')};b.prepend(img)}else b.classList.add('missing');if(selected.has(i))b.append(h('span','✓'));return b}))
}
function recovery(code=currentId()?.code,footerAction=false){
 if(saveScope||!code)return;const files=preparedFiles(code),r=batchRecords.get(code),n=r&&pendingBatchItems(r).length;
 const held=files.filter(([,x])=>x.awaiting||x.folderRetry),links=()=>h('div',files.map(([name,x])=>{const a=fileLink(name,x.url);a.onclick=e=>{if(preparedDownloads.get(name)!==x)e.preventDefault();else markPreparedRequested(name,x,'직접 다운로드')};return a}));
 return h('div',row(folderIssues.has(code)&&!footerAction?dl('폴더 복구',()=>repairFolder(code),!window.showDirectoryPicker,code):null,n&&code===currentId()?.code&&(!footerAction||folderIssues.has(code))?dl(n+'개 재시도',retryBatch):null,held.length?h('small',held.length+'개 임시 보관'):null),files.length||r?.items.some(e=>e.error)?fold((held.length?'확보 파일·실패 원인':'다시 다운로드')+(files.length?' ('+files.length+')':''),()=>h('div',files.length?links():null,r?.items.filter(e=>e.error).map(e=>p((r.kind==='carousel'?e.key+1+'번':e.key)+' · '+friendlyError({message:e.error}))),folderIssues.has(code)?btn('기본 다운로드',()=>{setMode('default');folderIssues.delete(code);for(const [,x] of preparedFiles(code,true)){x.folderRetry=false;x.awaiting=true}}):null)):null)
}
async function checkAlbum(){
 const id=currentId();return saveTask('carousel','목록 확인',async()=>{const m=await screenAlbumModel(id);screenAlbums.set(id.code,m);if(screenAlbums.size>20)screenAlbums.delete(screenAlbums.keys().next().value);activitySet('','idle','');return m})
}
const formatChoice=()=>saveMode==='default'?box('format',...['zip','individual'].map((k,i)=>btn(['ZIP','개별'][i],()=>setMultiDownload(k),!!saveScope||!!commentJob,multiDownload===k))):h('small',saveMode==='folder'?'폴더 저장':'매번 선택');
const actionPair=(a,b)=>[a,b];
function openPostLink(){const value=prompt('인스타그램 게시물·릴스 링크를 붙여넣으세요.');if(value==null)return;const id=parseHref(value.trim());if(!id)throw Error('게시물 또는 릴스 링크가 아닙니다.');openSheet({id,manual:true,path:routeSignature()})}
function media(){
 const id=currentId(),m=pickerModel(),v=visibleMedia(),preview=id&&(locked?.id.code===id.code?locked.preview:directHead?.code===id.code?directHead.thumbnail:null),fallback=v?dl('현재 '+(v.video?'영상':'사진')+' 다운로드',saveVisible):null,off=!!saveScope||!!commentJob;let body,foot;
 const more=()=>btn('대상·파일',()=>{mediaDetail=true;renderSheet()},off||!id);
 if(fullCarousel(m)){const selected=albumSelection(m);body=box('workbody',box('album-tools',formatChoice(),btn(selected.size===m.children.length?'선택 해제':'전체 선택',()=>{if(selected.size===m.children.length)selected.clear();else m.children.forEach((_,i)=>selected.add(i))},off),more()),thumbnails(m,selected,i=>{toggle(selected,i);renderSheet()},off));foot=actionPair(dl('선택 '+selected.size+'개 저장',()=>saveCarousel(m,[...selected]),!selected.size),dl('전체 다운로드',()=>saveCarousel(m)))}
 else if(m?.type==='video'&&videoUrl(m.item)){const {available,selected}=videoChoices(m);body=box('workbody',box('choices', ['video','audio','image'].map(k=>{const a=available.find(x=>x[0]===k);return btn(k==='audio'?'음원':a?.[1]||({video:'영상',image:'대표 이미지'})[k],()=>toggle(selected,k),off||!a,selected.has(k))})),box('album-tools video-tools',formatChoice(),more()));foot=actionPair(dl(selected.size===1&&selected.has('video')?'영상 다운로드':selected.size+'개 다운로드',()=>saveSelectedVideo(m),!selected.size),dl('모두 다운로드',()=>saveVideoSet(m,null,available.map(x=>x[0])),!available.length))}
 else if(m?.type==='photo'&&imageUrl(m.item)){const img=Object.assign(h('img'),{src:screenMediaUrl(imageUrl(m.item)),alt:'',referrerPolicy:'no-referrer'});img.onerror=()=>img.hidden=true;body=box('photo-preview',img,h('div',h('strong','사진 1장'),h('small','원본 목록 확보'),more()));foot=actionPair(btn('링크 복사',()=>copyPostMaterial('source'),off),dl('사진 다운로드',savePhoto))}
 else if(v){body=h('div',p(m?.type==='carousel'?'전체 목록 미확인':'화면 파일 · 원본 품질 미확인'),v.video&&v.url.startsWith('blob:')?h('small','재생 중인 파일만 확인 가능 · 원본 영상 여부는 저장 시 검사'):null);foot=actionPair(btn('다시 확인',()=>resolveCurrent(true),off||inFlight.has(id.code)),fallback);if(nativeCarousel(v)){body=h('div',box('mediahead',h('small','전체 목록 미확인'),formatChoice()),fallback);foot=actionPair(dl('목록 확인',checkAlbum),dl('전체 다운로드',async()=>saveCarousel(await checkAlbum())))}}
 else if(!id){body=h('div',p(reelStream()?'현재 릴스의 게시물 주소를 확인하지 못했습니다.':'저장할 게시물을 선택하세요.'),h('small',reelStream()?'인스타그램 공유 메뉴에서 링크 복사 후 링크로 열기':'썸네일의 ↓ 버튼 또는 게시물 자체를 누르세요.'));foot=[btn('링크로 열기',openPostLink),btn('카드 통계 확인',rescanStats,off)]}
 else{body=h('div',p(inFlight.has(id.code)?'원본 확인 중…':'원본 미확보'),h('small',failures.has(id.code)?friendlyError(failures.get(id.code).error):'게시물에서 확인 가능한 파일을 찾는 중입니다.'));foot=[btn('다시 확인',()=>resolveCurrent(true),off||inFlight.has(id.code)),btn('게시물 열기',()=>window.open('/'+id.kind+'/'+id.code+'/','_blank','noopener'),off)]}
 const error=['partial','error'].includes(activity.state)&&!pendingBatchItems(batchRecords.get(id?.code)).length?row(v&&m?fallback:null,v||m&&!fullCarousel(m)?btn('파일 열기',()=>openMediaUrl(v?.url||(m.type==='video'?videoUrl(m.item):imageUrl(m.item))),off):null):null;
 const thumbnail=preview?dl('썸네일 저장',()=>saveThumbnail(id,preview)):null;
 if(thumbnail)thumbnail.ariaLabel=locked?.anchor?'카드 썸네일 저장':'게시물 썸네일 저장';
 if(mediaDetail&&id)return [box('workbody',box('detailhead',btn('← 돌아가기',()=>{mediaDetail=false;renderSheet()}),h('small','게시물 '+id.code)),box('choices',locked?btn('현재 화면',()=>openSheet(),off):btn('링크 복사',()=>copyPostMaterial('source'),off),thumbnail||btn('썸네일 없음',()=>{},true)),recovery(id.code),error),foot];
 return [box('workbody',body,id&&!fullCarousel(m)&&!(m?.type==='video'&&videoUrl(m.item))&&!(m?.type==='photo'&&imageUrl(m.item))?more():null),foot]
}
function commentOptions(off){const opts=(items,value,change)=>{const e=h('select',items.map(([k,t])=>Object.assign(h('option',t),{value:k,selected:String(value)===String(k)})));e.disabled=off;e.onchange=()=>act(()=>change(e.value));return e},standard=[0,100].includes(commentLimit);return [opts([[100,'100개'],[0,'전체'],['custom',standard?'직접 지정':commentLimit+'개']],standard?commentLimit:'custom',v=>{if(v==='custom'){const n=Number(prompt('수집 수량',String(commentLimit||100)));if(Number.isSafeInteger(n)&&n>0)commentLimit=n}else commentLimit=+v}),opts([['likes','좋아요순'],['latest','최신순']],commentSort,v=>{commentSort=v;const r=researchRecord();if(r.comments){r.comments.rows=sortedComments(r.comments.rows,v);r.comments.sort=v;saveResearch()}})]}
function outputActions(){return [btn('전체 복사',()=>copyPostMaterial('all')),['txt','json'].map(k=>dl(k.toUpperCase(),()=>exportPostMaterial(k))),dl('자료 ZIP',exportBundle)]}
function textPanel(){
 const r=researchRecord(),id=currentId(),off=!!saveScope||!!commentJob,has=!!id;
 const footer=has?outputActions():[btn('링크로 열기',openPostLink)];
 const detail=k=>{textDetail=k;renderSheet()};
 const getCaption=async()=>{screenSnapshot(id,true);if(researchRecord().caption==null)try{await resolveCurrent(true)}catch(e){if(e.name!=='AbortError')notify('본문을 펼친 뒤 다시 시도하세요.')}};
 const coverage=r.comments?(r.comments.rows?.length||0)+'/'+(currentRecord()?.comments??'?')+'개'+(r.comments.hasMore?' 일부':''):'댓글 미확보';
 const commentError=textDetail==='comments'&&commentErrorLabel(r.comments?.lastAttempt?r.comments.lastAttempt.error:r.comments?.error);
 if(textDetail)return [box('workbody',box('detailhead',btn('← 돌아가기',()=>detail('')),h('small',textDetail==='caption'?'본문 원문':coverage+' · '+(r.comments?.replyCoverage||'답글 범위 미확인'))),commentError?p(commentError):null,p(textDetail==='caption'?r.caption||'확보한 본문 없음':commentMaterial(r.comments)||'확보한 댓글 없음')),footer];
 return [box('workbody',box('choices textactions',btn('본문 보기',()=>detail('caption'),off||r.caption==null),r.caption!=null?btn('본문 복사',()=>copyPostMaterial('caption'),off||!r.caption):btn('본문 가져오기',getCaption,off||!has),btn('댓글 보기',()=>detail('comments'),off||!r.comments),btn('댓글 복사',()=>copyPostMaterial('comments'),off||!r.comments?.rows?.length)),box('choices',commentOptions(off),Object.assign(btn(r.comments?'다시 수집':'댓글 수집',collectComments,off||!has),{className:'primary'}))),footer]
}
const sourceLabel=s=>({native:'화면',permalink:'게시물 링크',embedded:'내장',api:'원본 응답',page:'페이지 로딩'}[s]||'미확보');
const statsAttempt=new Map();
function diagnostic(){const records=Object.values(metricStore),fields=Object.fromEntries(countKeys.map(k=>[k,records.filter(r=>scalarNum(r[k])!==undefined).length]));return {version:V,screen:reelView()?'reels':routeId()?'post':/^\/(explore|popular)(\/|$)/.test(location.pathname)?'explore':location.pathname==='/'?'home':/^\/[\w.]+\/(?:reels\/)?$/.test(location.pathname)?'profile':'other',overlay,autoLookup,blocked:Date.now()<apiBlockedUntil,autoPaused:Date.now()<autoPausedUntil,...diag,fields}}
function rescanStats(){if(saveScope||commentJob)return;overlay=autoLookup=true;writeStorage('riOverlay','on');writeStorage('riAutoLookup','on');statsAttempt.clear();embeddedObjects();scheduleEnsure();if(Date.now()<Math.max(autoPausedUntil,apiBlockedUntil))notify('자동 조회 대기 중 · 페이지에서 받은 통계 표시');else notify('보이는 카드 통계 다시 확인')}
async function refreshStats(force=false){const id=currentId();if(!id)return;const code=id.code;if(saveScope||commentJob)return;if(!force&&(Date.now()-(statsAttempt.get(code)||0)<CACHE_MS||freshStats(code)))return;
 statsAttempt.set(code,Date.now());if(statsAttempt.size>100)statsAttempt.delete(statsAttempt.keys().next().value);screenSnapshot(id,true);if(inFlight.has(code))try{await inFlight.get(code).task}catch{}if(currentId()?.code!==code||saveScope||commentJob)return;
 try{await resolveCurrent(true,true)}catch(e){if(e.name==='AbortError')return}finally{if(currentId()?.code===code)renderSheet()}
}
function compactCount(n){n=scalarNum(n);if(n===undefined)return '—';for(const [unit,label] of [[1e8,'억'],[1e4,'만'],[1e3,'천']])if(n>=unit)return (Math.round(n/unit*10)/10)+label;return String(n)}
// The card, launcher and panel use the same 20-unit stroke icons.
const iconPaths={
 views:'M1.5 10s3-6 8.5-6 8.5 6 8.5 6-3 6-8.5 6-8.5-6-8.5-6z M12.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
 likes:'M10 17l-6.6-6.4C-.9 6 5.5 0 10 5.7 14.5 0 20.9 6 16.6 10.6z',
 comments:'M17.5 9.5a7.5 7.5 0 0 1-10.6 6.9L2.5 18l1-4.5A7.5 7.5 0 1 1 17.5 9.5z',
 reposts:'M3 10V8a3 3 0 0 1 3-3h9m-3-3 3 3-3 3 M17 10v2a3 3 0 0 1-3 3H5m3-3-3 3 3 3',
 shares:'M2 8.2 18 2l-5.2 16-3.1-6-7.7-3.8z M9.7 12 18 2',
 plays:'M5.5 3.2v13.6L16.5 10z',download:'M10 2v10m-4-4 4 4 4-4 M3 13v3a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3',
 refresh:'M16.5 8a7 7 0 1 0-.7 6.5 M16.5 3.5V8H12',cancel:'M5 5l10 10 M15 5 5 15',
 settings:'M3 5h3m3 0h8 M3 14h8m3 0h3 M9 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0z M15 14a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',fold:'m4 7 6 6 6-6'
};
function icon(name){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 20 20');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.setAttribute('class','ri98-icon');
 for(const [a,v] of Object.entries({d:iconPaths[name],fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round'}))path.setAttribute(a,v);
 svg.append(path);return svg
}
function cardStats(e,code,screenRecord=null){
 const r=code?metricStore[code]:screenRecord,v=metricValues(r),labels=['조회','♥','댓글','↻','공유','▶'],values=countKeys.map((k,i)=>labels[i]+' '+(r?.sources?.[k]?.display||r?.formatted?.[k]||compactCount(r?.[k]))),derived=[v.er?'ER '+v.er:'',v.growth?'≈24h '+v.growth:'',v.multiple||'',v.date||''].filter(Boolean),detail=countKeys.map((k,i)=>metricDefs[i][1]+': '+(v[k]!==''?(r?.sources?.[k]?.display||r?.formatted?.[k]||Number(v[k]).toLocaleString('ko-KR'))+' ('+(r?.sources?.[k]?.approximate||r?.formatted?.[k]?'화면 축약':sourceLabel(r?.sources?.[k]?.source||r?.source))+')':'미확보')).concat(derived,v.er?'ER = (좋아요 + 댓글 + 재게시) ÷ '+(r.views!=null?'조회수':'재생수')+' × 100':[]).join('\n'),key=JSON.stringify([code,values,derived,detail]);
 e.hidden=!overlay;if(e.dataset.key===key)return;e.dataset.key=key;e.title=detail;e.setAttribute('aria-label',detail);e.replaceChildren(...(!countKeys.some(k=>scalarNum(r?.[k])!==undefined)&&!derived.length&&code?[Object.assign(h('small','통계 미확보'),{className:'ri98-reader'})]:[]),...[0,5,1,2,4,3].flatMap(i=>{const t=values[i];if(scalarNum(r?.[countKeys[i]])===undefined)return [];const label=h('i',labels[i]+' ');label.className='ri98-reader';const n=h('span',icon(countKeys[i]),label,t.slice(labels[i].length+1));n.dataset.metric=countKeys[i];return [n]}),...derived.map(t=>Object.assign(h('small',t),{className:'ri98-extra'})),...(!code?[Object.assign(h('small','게시물 주소 미확인'),{className:'ri98-extra ri98-reader'})]:[]))
}
function settings(){
 const off=!!saveScope||!!commentJob,choice=(t,v,xs,f)=>Object.assign(box('choices',xs.map(([k,l,d])=>btn(l,()=>f(k),d||off,k===v))),{ariaLabel:t}),pref=(t,k,v,f)=>Object.assign(btn(t+(v?' ON':' OFF'),()=>{f(!v);writeStorage(k,v?'off':'on');scheduleEnsure()},off,v),{className:'switch'});
 const go=k=>{settingsDetail=k;renderSheet()},back=k=>btn('← 돌아가기',()=>go(k)),foot=[btn('종료',destroy,off),Object.assign(btn('업데이트 '+V,()=>{if(typeof window.__RI_LOADER_REFRESH!=='function')throw Error('기존 북마크를 다시 실행하세요.');return window.__RI_LOADER_REFRESH()},off),{className:'primary'})];
 let content;
 if(settingsDetail==='manage')content=box('workbody',box('choices',back(''),btn('진단 복사',()=>copyText(JSON.stringify(diagnostic(),null,2))),btn('게시물 확인',()=>currentId()?refreshStats(true):rescanStats(),off)),box('choices',btn('임시 파일',()=>go('files')),btn('저장 기록',()=>go('history')),btn('기록 백업',()=>go('backup'))));
 else if(settingsDetail==='files')content=box('workbody',box('detailhead',back('manage'),h('small','임시 파일 '+preparedDownloads.size+'개')),preparedCodes().map(c=>h('section',c,recovery(c),btn('비우기',()=>{if(confirm('임시 파일을 비울까요?'))clearPreparedDownloads(c)},off))),!preparedDownloads.size?p('보관 중인 임시 파일 없음'):null);
 else if(settingsDetail==='history')content=box('workbody',box('detailhead',back('manage'),h('small','저장 기록 '+Object.keys(saveHistory).length+'개 게시물')),p(Object.values(saveHistory).flatMap(x=>x.files||[]).map(f=>f.name+' · '+(f.state==='written'?'저장 확인':'다운로드 요청')).join('\n')||'저장 기록 없음'));
 else if(settingsDetail==='backup')content=box('workbody',box('detailhead',back('manage'),h('small','기록 백업')),box('choices',dl('전체 JSON',()=>exportData('json'),false,null),dl('통계 CSV',()=>exportData('csv'),false,null)));
 else content=box('workbody',choice('저장 위치',saveMode,[['default','브라우저'],['folder',dirHandle?.name||'폴더',!window.showDirectoryPicker],['prompt','매번 선택',!window.showSaveFilePicker]],changeSaveMode),box('choices settings-tools',pref('통계','riOverlay',overlay,v=>overlay=v),pref('자동조회','riAutoLookup',autoLookup,v=>autoLookup=v),btn('다시 확인',rescanStats,off),btn('관리',()=>go('manage'))));
 if(storageWarning)content.append(p('기록 저장 실패'));return [content,foot]
}
const tabs=[['media','미디어'],['content','텍스트'],['global','설정']];
let textDetail='',mediaDetail=false,settingsDetail='';
let renderQueued=false;
function renderSheet(){if(!destroyed&&sheet&&!sheet.hidden&&!renderQueued){renderQueued=true;queueMicrotask(drawSheet)}}
function cancelComment(){if(commentJob){commentJob.cancelled=true;for(const c of commentJob.requests)c.abort();commentStatus(commentJob.code,'running','댓글 수집 취소 중')}}
function noticeModel(){const comment=commentActivity?.code===currentId()?.code?commentActivity:null,running=comment?.state==='running';
 const a=running?comment:saveScope?activity:sheetView==='content'&&comment?comment:activity.view===sheetView?activity:null;
 const t=[a?.message,a?.detail].filter(Boolean).join(' · ');return {state:running||saveScope&&!saveScope.cancelled?'running':a?.state||'idle',text:(saveScope||running?t:'')||sheet.dataset.message||t,cancel:saveScope&&!saveScope.cancelled?cancelSave:running&&commentJob&&!commentJob.cancelled?cancelComment:null}}
function idleStatus(){if(sheetView==='global')return 'v'+V+(settingsDetail==='manage'?' · 확보 '+diag.shown+'카드 · 응답 '+diag.responses:settingsDetail?' · 관리':' · 저장 위치 / 통계 설정');if(sheetView==='content'){const r=researchRecord();return '본문 '+(r.caption!=null?r.captionSource==='original'?'원문':'화면':'미확보')+' · 댓글 '+(r.comments?.rows?.length||0)+'/'+(currentRecord()?.comments??'?')+'개'+(r.comments?.hasMore?' 일부':'')}const m=pickerModel(),prefix=locked&&currentId()?'선택 '+currentId().code+' · ':'';return prefix+(m?.type==='carousel'?m.children.length+'개 · '+(slideSelection?.indexes.size||0)+'개 선택'+(m.screen?' · 화면 목록':''):m?.type==='video'?'영상 · '+(videoSelection?.indexes.size||0)+'개 선택':currentId()?'게시물 '+currentId().code:'게시물을 선택하세요')}
function noticeNode(){const {text,state}=noticeModel(),label=text||idleStatus(),e=box('notice',h('span',label));e.dataset.state=text?state:'idle';e.title=label;e.setAttribute('role','status');return e}
function updateNotice(){if(!sheet||sheet.hidden)return;const {text,cancel,state}=noticeModel(),old=sheet.querySelector('.notice span'),label=text||idleStatus();if(old){old.textContent=label;old.parentElement.title=label;old.parentElement.dataset.state=text?state:'idle'}if(!!sheet.querySelector('footer .cancel')!==!!cancel)renderSheet()}
function drawSheet(){
 renderQueued=false;if(destroyed||!sheet||sheet.hidden)return;const prev=renderTarget;renderTarget=currentId();
 try{
 const v=sheetView,key=[currentId()?.code,v,v==='content'?textDetail:v==='media'?String(mediaDetail):settingsDetail].join(':'),same=sheet.dataset.key===key,main=sheet.querySelector('main'),top=same?main?.scrollTop||0:0,left=same?main?.querySelector('.strip')?.scrollLeft||0:0,opened=same?[...main?.querySelectorAll('details[open]')||[]].map(e=>e.dataset.key):[];let body,foot;
 if(v==='media')[body,foot]=media();else if(v==='content')[body,foot]=textPanel();else if(v==='global')[body,foot]=settings();
 const {cancel}=noticeModel(),header=box('header',tabs.map(([k,t])=>btn(t,()=>navigateSheet(k),false,k===v)),Object.assign(btn(icon('fold'),closeSheet,!!saveScope),{ariaLabel:'접기'}));
 if(cancel){foot=[...(foot||[])];const b=Object.assign(btn('취소',cancel),{className:'cancel'});if(foot.length)foot[foot.length-1]=b;else foot=[b]}
 else if(v==='media'&&!saveScope&&!commentJob&&currentId()){const code=currentId().code,n=pendingBatchItems(batchRecords.get(code)).length;if(!mediaDetail&&(folderIssues.has(code)||n)){foot=[...(foot||[])];const b=folderIssues.has(code)?dl('폴더 복구',()=>repairFolder(code),!window.showDirectoryPicker,code):dl(n+'개 재시도',retryBatch);b.classList.add('retry');foot[foot.length-1]=b}}
 const footer=h('footer',foot||[]);sheet.dataset.view=v;sheet.replaceChildren(header,h('main',body),noticeNode(),footer);
 sheet.dataset.key=key;for(const e of sheet.querySelectorAll('details'))if(opened.includes(e.dataset.key))e.open=true;sheet.querySelector('main').scrollTop=top;const strip=sheet.querySelector('.strip');if(strip)strip.scrollLeft=left
 }finally{renderTarget=prev}
}

function navigateSheet(v){if(sheetView!==v){textDetail='';mediaDetail=false;settingsDetail='';if(sheet)delete sheet.dataset.message}else if(v==='media'&&mediaDetail)mediaDetail=false;else if(v==='global'&&settingsDetail)settingsDetail='';if(v!=='global')lastTab=v;sheetView=v;renderSheet()}
function openSheet(target=null){if(saveScope||commentJob)return;resetChoice();textDetail='';mediaDetail=false;settingsDetail='';locked=target?.anchor||target?.manual?target:null;const id=targetId();sheetView=lastTab='media';sheet.hidden=false;delete sheet.dataset.message;launcher.hidden=toast.hidden=true;screenSnapshot(id,true);syncSurface(true);scheduleEnsure()}
function closeSheet(){if(saveScope)return;if(commentJob)cancelComment();locked=null;resetChoice();sheet.hidden=true;delete sheet.dataset.message;launcher.hidden=false;if(!autoLookup)queue.length=0;scheduleEnsure()}
let lastUnknownVideo=null,lastUnknownSrc='',lastSlide='';
function syncSurface(opening=false){
 const id=currentId(),sig=surfaceSignature(id),unknown=!id&&reelStream()?(surfaceFrame?.reelRoot||currentReelRoot())?.querySelector('video'):null;
 if(unknown!==lastUnknownVideo||(unknown?.currentSrc||'')!==lastUnknownSrc){lastUnknownVideo=unknown;lastUnknownSrc=unknown?.currentSrc||'';opening=true}
 if(sig!==routeTick){routeTick=sig;textDetail='';mediaDetail=false;surfaceGeneration++;if(saveScope?.code&&saveScope.signature!==sig){saveScope.cancelled=true;for(const c of saveScope.requests)c.abort()}resetChoice();commentActivity=null;if(commentJob&&commentJob.code!==id?.code)cancelComment();activity.kind=activity.message=activity.detail='';activity.state='idle';opening=true}
 if(!sheet.hidden){const v=id&&!pinnedId()?visibleMedia(id):null,slide=v?JSON.stringify([id.code,v.url,carouselUrlSlot()]):'';if(slide!==lastSlide){lastSlide=slide;opening=true}if(id){const m=freshModel(id.code);if(m&&opening)captureCaption(m);if(!m&&opening)resolveCurrent().catch(e=>{if(e.name!=='AbortError')renderSheet()})}if(opening)renderSheet()}else if(autoLookup&&overlay&&id)queueResolve(id,true,true)
}
function refreshVisibleMetrics(code){if(currentId()?.code===code)renderSheet();scheduleEnsure()}
function show(e,t){if(e.textContent!==t)e.textContent=t;e.hidden=!t}
function fitCardControls(anchor,ui){
 const r=anchor.getBoundingClientRect();if(!r.width||!r.height)return;
 let top=3,bottom=1;
 for(const n of anchor.querySelectorAll('img,svg,span,[dir="auto"]')){
  if(ownNode(n)||ui.contains(n))continue;
  const b=n.getBoundingClientRect();
  if(!b.width||!b.height||b.height>Math.min(54,r.height*.30))continue;
  if(b.left<r.right-24&&b.top>=r.top-1&&b.top-r.top<Math.min(40,r.height*.2))top=Math.max(top,b.bottom-r.top+3);
  if(b.right>r.right-47&&b.top>r.top+r.height*.52&&b.bottom<=r.bottom+1)bottom=Math.max(bottom,r.bottom-b.top+2)
 }
 ui.style.setProperty('--ri-card-top',Math.ceil(top)+'px');ui.style.setProperty('--ri-save-bottom',Math.ceil(bottom)+'px')
}
function ensureCards(){
 ensureQueued=false;if(destroyed||document.hidden)return;if(overlay)embeddedObjects();
 // Keep the server-rendered tree intact while Instagram is attaching its own controls.
 if(document.readyState!=='complete'&&document.querySelector('[id^="mount_"]'))return;
 const direct=routeId();if(overlay||!sheet.hidden)readCurrentHead(direct);
 const grids=direct||reelStream()?[]:gridAnchors().filter(x=>nearScreen(x.a));
 const cards=direct||reelView()||discoveryView()?[]:feedCards(new Set(grids.map(x=>x.a)));surfaceFrame=readSurfaceFrame(cards.filter(x=>x.id));
 try{diag.cards=grids.length;const valid=new Set(grids.map(x=>x.a)),visible=new Set(grids.filter(x=>nearScreen(x.a,0)).map(x=>x.id.code));for(const f of surfaceFrame.feeds)visible.add(f.id.code);visible.add(currentId()?.code);for(let i=queue.length-1;i>=0;i--)if(!visible.has(queue[i].code))queue.splice(i,1);
 for(const a of document.querySelectorAll('.ri98-host'))if(!valid.has(a)){a.querySelector('.ri98-card-ui')?.remove();a.classList.remove('ri98-host')}
 for(const {a,id} of grids){a.classList.add('ri98-host');let e=a.querySelector(':scope > .ri98-card-ui');if(!e){const save=Object.assign(h('button',icon('download')),{type:'button',ariaLabel:'이 게시물 다운로드'});e=box('ri98-card-ui',save,box('ri98-metrics'));a.append(e)}e.dataset.code=id.code;fitCardControls(a,e);e.firstChild.hidden=!sheet.hidden;if(overlay)mergeNative(id.code,a);cardStats(e.lastChild,id.code);if(autoLookup&&overlay&&nearScreen(a,0))queueResolve(id,false,true)}
 const id=currentId();if(id){const root=targetRoot(id);if(sheet.hidden)mergeNative(id.code,root);else screenSnapshot(id,false,root)}updateInlineStats(direct,cards);const nearby=[...document.querySelectorAll('.ri98-metrics')].filter(e=>!e.hidden&&nearScreen(e));diag.shown=nearby.filter(e=>e.querySelector('[data-metric]')).length;diag.empty=nearby.length-diag.shown;diag.pending=queue.length+inFlight.size;launcher.classList.toggle('reel',reelView());fitNavigation();syncSurface()
 }finally{surfaceFrame=null}
}
const inlineTargets=new WeakMap();
function updateInlineStats(direct,cards){
 const targets=new Map();
 if(overlay||!direct&&!reelView()){
 if(reelView()){const article=surfaceFrame?.reelRoot||currentReelRoot(),media=article?.querySelector('video'),id=streamReelId(article)||direct;if(media)targets.set(article,{article,media,id})}
 else{for(const f of [...cards,...(direct?[]:extraMediaCards(cards))])targets.set(f.article,f);if(direct){const article=targetRoot(direct),media=article&&mainMedia(article,null,direct);if(media)targets.set(article,{article,media,id:direct})}}
 }
 diag.feed=targets.size;diag.identified=diag.cards+[...targets.values()].filter(f=>f.id).length;const hosts=new Set();
 for(const {article:a,media,id} of targets.values()){
 let host=media.parentElement;while(host?.tagName==='PICTURE')host=host.parentElement;if(!host||host===a||!a.contains(host))host=a;
 hosts.add(host);host.classList.add('ri98-feed-host');let e=host.querySelector(':scope > .ri98-inline');if(!e){e=box('ri98-inline ri98-metrics');e.setAttribute('data-ri-owned','');host.append(e)}
 const mr=media.getBoundingClientRect(),hr=host.getBoundingClientRect();let save=host.querySelector(':scope > .ri98-inline-save');if(!direct&&!reelView()&&id&&mr.width>=180&&mr.height>=120){if(!save){save=Object.assign(h('button',icon('download')),{type:'button',ariaLabel:'이 게시물 다운로드',className:'ri98-inline-save'});save.setAttribute('data-ri-owned','');host.append(save)}inlineTargets.set(save,{id,article:a,media});save.hidden=!sheet.hidden;save.style.left=Math.max(0,mr.right-hr.left+host.scrollLeft-48)+'px';let y=Math.max(0,mr.bottom-hr.top+host.scrollTop-48);save.style.top=y+'px';if(!save.hidden){const overlaps=()=>{const r=save.getBoundingClientRect();return [...host.querySelectorAll('button,[role="button"]')].some(n=>{if(ownNode(n))return false;const b=n.getBoundingClientRect();return b.width>0&&b.height>0&&r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top})};if(overlaps()){save.style.top=Math.max(0,y-48)+'px';if(overlaps())save.hidden=true}}}else save?.remove();e.style.top=Math.max(0,mr.top-hr.top+host.scrollTop)+4+'px';e.style.left=Math.max(0,mr.left-hr.left+host.scrollLeft)+4+'px';if(overlay&&id){mergeNative(id.code,a);if(autoLookup)queueResolve(id,false,true)}cardStats(e,id?.code,id?null:{...nativeMetrics('',a),schema:2})
 }
 for(const e of document.querySelectorAll('.ri98-inline,.ri98-inline-save'))if(!hosts.has(e.parentElement)){e.parentElement.classList.remove('ri98-feed-host');e.remove()}
}
function fitNavigation(){const v=window.visualViewport,bottom=v?v.offsetTop+v.height:innerHeight;let gap=58;for(const n of document.querySelectorAll('nav,[role="navigation"]')){if(ownNode(n))continue;const r=n.getBoundingClientRect();if(r.width>=innerWidth*.65&&r.height>=32&&r.height<=120&&r.bottom>=bottom-12&&r.top<bottom)gap=Math.max(gap,Math.ceil(bottom-r.top+4))}uiHost?.style.setProperty('--ri-nav',gap+'px')}
function scheduleEnsure(){if(!destroyed&&!ensureQueued&&!document.hidden){ensureQueued=true;later(ensureCards,150)}}
function notify(t){if(destroyed)return;if(sheet&&!sheet.hidden){sheet.dataset.message=t;renderSheet();later(()=>{if(sheet.dataset.message===t){delete sheet.dataset.message;renderSheet()}},4000)}else if(toast){show(toast,t);later(()=>{if(toast.textContent===t)toast.hidden=true},4000)}}
const listeners=new AbortController();
function ui(){
 if(readStorage('riStatsSetup')!=='1'){overlay=autoLookup=true;writeStorage('riOverlay','on');writeStorage('riAutoLookup','on');writeStorage('riStatsSetup','1')}
 const style=h('style',`
.ri98-host,.ri98-feed-host{position:relative!important}
.ri98-card-ui{position:absolute;inset:0;pointer-events:none;overflow:hidden;container-type:size;z-index:1}
.ri98-card-ui [hidden],.ri98-metrics[hidden],.ri98-inline-save[hidden]{display:none!important}
.ri98-card-ui button,.ri98-inline-save{position:absolute;right:1px;bottom:var(--ri-save-bottom,1px);display:grid;place-items:center;width:44px;height:44px;cursor:pointer;pointer-events:auto;touch-action:manipulation;border:0;padding:0;color:white;background:radial-gradient(circle,#152029e8 0 13px,#ffffff7a 13px 14px,transparent 14.5px)}
.ri98-inline-save{right:auto;bottom:auto;z-index:2}
.ri98-icon{display:block;width:13px;height:13px;flex:none}
.ri98-card-ui button .ri98-icon,.ri98-inline-save .ri98-icon{width:18px;height:18px}
.ri98-card-ui button:focus-visible{outline:2px solid white;outline-offset:-3px;border-radius:50%}
.ri98-metrics{position:absolute;left:3px;top:var(--ri-card-top,3px);display:flex;flex-wrap:wrap;align-content:start;gap:1px 5px;width:max-content;max-width:calc(100% - 28px);padding:3px 4px;border-radius:6px;background:#111820d9;color:white;box-sizing:border-box;pointer-events:none;font:600 11px/14px system-ui;font-variant-numeric:tabular-nums}
.ri98-metrics>[data-metric]{display:inline-flex;align-items:center;gap:2px;white-space:nowrap;min-width:0;font:inherit;color:inherit}
.ri98-metrics .ri98-reader{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.ri98-metrics>.ri98-extra,.ri98-metrics>small{font:500 10px/13px system-ui;color:#eef3fa;white-space:nowrap}
.ri98-inline{display:flex;max-width:min(calc(100% - 64px),320px);gap:1px 8px;font-size:13px;line-height:17px}.ri98-inline .ri98-icon{width:15px;height:15px}.ri98-inline>.ri98-extra:not(.ri98-reader){font-size:11px;line-height:15px}.ri98-metrics:not(:has([data-metric],.ri98-extra:not(.ri98-reader))){background:transparent;padding:0;width:0;height:0;overflow:hidden}
@container (max-width:100px){.ri98-metrics{top:max(var(--ri-card-top,3px),22px);max-width:calc(100% - 6px);font-size:10px;gap:0 3px;padding:2px 3px}.ri98-icon{width:11px;height:11px}}
`);style.id='ri98-style';document.documentElement.append(style);
 uiHost=h('div');uiHost.setAttribute('data-ri-owned','');uiHost.setAttribute('data-ri-root','');uiHost.style.display='contents';document.documentElement.append(uiHost);const root=uiHost.attachShadow({mode:'open'});
 sheet=h('div');sheet.id='sheet';launcher=btn('RI',()=>openSheet());launcher.id='launch';launcher.title='RI '+V;toast=h('div');toast.id='toast';sheet.hidden=toast.hidden=true;
 root.append(h('style',`:host{all:initial}
*{box-sizing:border-box}
[hidden]{display:none!important}
#sheet,#launch,#toast{position:fixed;background:#1c1e22;color:#fff;font:13px/1.25 system-ui;z-index:2147483646}
#sheet{inset:auto 8px calc(max(var(--ri-nav,58px),env(safe-area-inset-bottom)) + var(--ri-inset,0px));margin:auto;max-width:520px;height:224px;max-height:calc(var(--ri-height,100dvh) - 80px);display:grid;grid-template-rows:44px minmax(0,1fr) 18px 44px;padding:5px;gap:3px;border-radius:10px;background:#18212c;border:1px solid #354250;box-shadow:0 2px 10px #08152544;border-radius:12px}
#launch{right:12px;bottom:calc(var(--ri-nav,58px) + 42px + var(--ri-inset,0px));border-radius:50%;width:44px;height:44px;background:#213449;border:1px solid #b2cee0;box-shadow:0 2px 8px #0a172a55;font:700 14px system-ui}
#launch.reel{right:66px}
#toast{top:8px;left:10px;right:70px;pointer-events:none}
button,select{font:inherit;color:inherit;background:#303238;border:0;padding:0 5px;height:44px;min-width:0;border-radius:7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;touch-action:manipulation}
button[aria-pressed=true]{background:#dce5ff;color:#182442}
button:disabled,select:disabled{background:#34383d;color:#9ca3ad;opacity:1}
.header,footer,.choices,.format,.mediahead{display:grid;gap:4px;align-items:center}
.header{grid-template-columns:repeat(3,minmax(0,1fr)) 44px;touch-action:none;background:#111a24;border-radius:7px}
.header button{width:100%;font-weight:600;background:transparent;color:#d9e4f1;display:grid;place-items:center}
.header button:last-child{padding:0;font-size:16px}
.row{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
.row>span:first-child{flex:1;min-width:0}
.row button{min-width:68px}
.choices{grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}
.choices button,.choices select{width:100%}
.mediahead{grid-template-columns:minmax(0,1fr) auto auto;height:44px}
.videoformat{grid-template-columns:minmax(0,1fr) auto}
.format{grid-template-columns:repeat(2,44px);gap:4px}
.mediahead>button{width:76px;font-size:13px}
.mediahead>small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
main{overflow-y:auto;overflow-x:hidden;min-height:0;overscroll-behavior:contain;scrollbar-width:none}
footer{grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}
footer>button{width:100%;height:44px;font-size:13px}
button.primary{background:#e9edff;color:#171a25}
.notice{height:18px;min-width:0;color:#bdc7e5;font-size:12px;line-height:18px;overflow:hidden}
.notice span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.strip{display:flex;gap:3px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;padding:1px 0}
.tile{position:relative;flex:0 0 max(52px,calc((100% - 20px)/5.4));height:48px;padding:0;font-size:12px;line-height:15px;background:#343a43}.tile-label{position:absolute;bottom:0;left:0;right:0;background:#111a24db;color:white;text-align:center}.tile.missing{background:#3c454f}
.tile img{display:block;width:100%;height:48px;object-fit:cover;background:#23252b}
.tile.active{outline:2px solid #f4bf71;outline-offset:-2px}
.tile span{position:absolute;right:2px;top:2px;background:#172d53;color:#fff;border-radius:50%;width:15px;line-height:15px;text-align:center}
.tile:not(:has(img)) span{top:auto;bottom:0;right:0}
p,details{white-space:pre-wrap;overflow-wrap:anywhere;margin:2px 0}
section{padding:2px 0;border-bottom:1px solid #444}
a{display:block;color:inherit;overflow-wrap:anywhere}
small{font-size:11px;color:#d9dce5}
.taskrow{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) 68px;align-items:center;gap:4px;min-height:32px;border-bottom:1px solid #383a40}
.taskrow>span{font-weight:600}
.taskrow small{text-align:right;overflow-wrap:anywhere}
.taskrow button{width:100%;font-size:12px}
.workbody{display:grid;gap:4px;align-content:start;min-width:0}.album-tools{display:grid;grid-template-columns:auto minmax(0,1fr) minmax(72px,1fr);align-items:center;gap:4px}.album-tools.video-tools{grid-template-columns:auto minmax(0,1fr)}.album-tools>button{width:100%;font-size:13px}.settings-tools button{font-size:12px;padding:0 3px}.photo-preview>div{flex:1;min-width:0}.photo-preview button{margin-top:4px;width:100%}.workbody>div{min-width:0}.workbody summary{min-height:44px;display:list-item;padding:12px 4px;font-size:13px}.textactions button{font-size:12px}.detailhead{display:grid;grid-template-columns:100px minmax(0,1fr);align-items:center;gap:6px}.photo-preview{display:flex;align-items:center;gap:10px;min-height:94px}.photo-preview img{width:72px;height:72px;object-fit:cover;border-radius:7px}.photo-preview small{display:block;margin-top:2px}.picked{display:flex;align-items:center;gap:4px;min-height:44px}.picked small{min-width:0;flex:1;overflow-wrap:anywhere}.picked button{font-size:12px;flex:none}
.header button[aria-pressed=true]{background:#c8e3ff;color:#11283e}
.header .ri98-icon{width:17px;height:17px}
#sheet button:focus-visible,#sheet select:focus-visible{outline:2px solid #b1daff;outline-offset:-2px}
.tile[aria-pressed=true]{box-shadow:inset 0 0 0 2px #b6daff;background:#284763;color:white}
.tile[aria-pressed=true] span{background:#c8e3ff;color:#0c233a;font-size:12px}
footer button.primary{background:#c8e3ff;color:#12273b;font-weight:650}
footer button.primary:not(:last-child){background:#344454;color:#f0f6ff}footer button.primary:last-child{background:#c8e3ff;color:#12273b}#sheet[data-view=content] footer button.primary{background:#344454;color:#f0f6ff}#sheet footer .cancel{background:#6d3036;color:#fff}#sheet footer .retry{background:#664c31;color:#fff4db}#sheet .switch[aria-pressed=true]{background:#294b40;color:#c2efda}#sheet button:disabled{background:#34383d;color:#9ca3ad}
.notice{display:flex;align-items:center;gap:5px;color:#d7e2f1}
.notice:is([data-state=running],[data-state=success],[data-state=partial],[data-state=error],[data-state=cancelled])::before{display:grid;place-items:center;flex:none;width:13px;height:13px;line-height:13px;font-weight:800;border-radius:50%}
.notice[data-state=running]::before{content:"…";background:#bcdfff;color:#16344d}
.notice[data-state=success]::before{content:"✓";background:#a2e5c7;color:#103d33}
.notice[data-state=error]::before{content:"×";background:#ffc2b9;color:#592019}
.notice[data-state=partial]::before{content:"!";background:#ffcf96;color:#482902}
.notice[data-state=cancelled]::before{content:"−";background:#d4dce6;color:#243040}
`),sheet,launcher,toast);
 let swipe=null;sheet.addEventListener('pointerdown',e=>{if(e.target.closest('.header'))swipe=e.clientY});sheet.addEventListener('pointerup',e=>{if(swipe!=null&&e.clientY-swipe>45)closeSheet();swipe=null});sheet.addEventListener('pointercancel',()=>swipe=null);
 const on=(e,n,f,capture=false)=>e.addEventListener(n,f,{signal:listeners.signal,capture});
 // Instagram handles a press on the enclosing link before the child's click listener.
 function cardAction(e){
  const button=e.target?.closest?.('.ri98-card-ui > button,.ri98-inline-save');
  if(!button||button.hidden)return;
  if(button.classList.contains('ri98-inline-save')){e.stopPropagation();if(e.type==='click'){e.preventDefault();const t=inlineTargets.get(button),id=t&&feedPostId(t.article,t.media);if(!t||!t.media.isConnected||id?.code!==t.id.code){scheduleEnsure();notify('카드 변경 · 다시 선택하세요.');return}act(()=>openSheet({id,anchor:true,preview:mediaPreview(t.media),path:routeSignature()}))}return}
  const anchor=button.closest('a.ri98-host'),id=anchor&&parseHref(anchor.href);
  if(!id)return;
  e.stopPropagation();
  if(e.type==='click'){
   e.preventDefault();
   if(button.parentElement.dataset.code!==id.code){scheduleEnsure();notify('카드 변경 · 다시 선택하세요.');return}
   const preview=cardPreview(anchor);
   act(()=>openSheet({id,anchor,preview,path:routeSignature()}))
  }
 }
 for(const name of ['pointerdown','pointerup','touchstart','touchend','mousedown','mouseup','click'])on(window,name,cardAction,true);
 on(window,'scroll',e=>{if(!e.composedPath().includes(uiHost))scheduleEnsure()},true);const viewport=window.visualViewport;
 if(viewport){const fit=()=>{uiHost.style.setProperty('--ri-inset',Math.max(0,innerHeight-viewport.height-viewport.offsetTop)+'px');uiHost.style.setProperty('--ri-height',viewport.height+'px')};on(viewport,'resize',()=>{fit();scheduleEnsure()});on(viewport,'scroll',()=>{fit();scheduleEnsure()});fit()}
 on(window,'resize',scheduleEnsure);on(window,'popstate',scheduleEnsure);on(window,'load',scheduleEnsure);on(document,'load',e=>{if(!ownNode(e.target)&&e.target?.matches?.('img,video,source'))scheduleEnsure()},true);on(document,'loadedmetadata',e=>{if(!ownNode(e.target))scheduleEnsure()},true);on(document,'transitionend',e=>{if(!ownNode(e.target)&&/^(transform|translate|opacity|width|height)$/.test(e.propertyName)&&e.target?.closest?.('main,article,[role="article"]'))scheduleEnsure()},true);on(document,'visibilitychange',()=>{scheduleEnsure();pump()});
 obs=new MutationObserver(rs=>{for(const r of rs){const el=r.target.nodeType===1?r.target:r.target.parentElement;if(el?.tagName==='SCRIPT'){embeddedAt.set(el,Date.now());embeddedIndex.delete(el)}if(r.type==='childList')for(const n of r.addedNodes)if(n.nodeName==='SCRIPT')embeddedAt.set(n,Date.now())}if(rs.some(r=>!ownNode(r.target)&&(r.type!=='childList'||[...r.addedNodes,...r.removedNodes].some(n=>!ownNode(n)))))scheduleEnsure()});obs.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['href','datetime','src','srcset','poster','aria-label','data-shortcode']});let route=routeSignature();every(()=>{const n=routeSignature();if(n!==route){route=n;scheduleEnsure()}},700);every(()=>{if(autoLookup||!sheet.hidden)scheduleEnsure()},30000);stopObserve=startObserve();restoreDir();restoreResearch();ensureCards()
}
function destroy(){if(destroyed)return;if(metricWriteTimer!==null)flushMetrics();destroyed=true;stopObserve();observedUrls=null;pageMedia.clear();pageComments.clear();listeners.abort();obs?.disconnect();for(const c of controllers)c.abort();for(const t of timers)clearTimeout(t);for(const t of intervals)clearInterval(t);queue.length=0;if(commentJob)commentJob.cancelled=true;batchRecords.clear();screenAlbums.clear();verifiedCache.clear();clearPreparedDownloads();for(const url of temporaryUrls)URL.revokeObjectURL(url);temporaryUrls.clear();uiHost?.remove();document.getElementById('ri98-style')?.remove();document.querySelectorAll('.ri98-inline,.ri98-inline-save,.ri98-card-ui').forEach(e=>{e.parentElement.classList.remove('ri98-host','ri98-feed-host');e.remove()});if(window[K]===runtime)delete window[K];if(window.__RI_ACTIVE===runtime)delete window.__RI_ACTIVE}
const runtime={version:V,ready:false,diagnostic,scan:resolveCurrent,open:()=>openSheet(),close:closeSheet,destroy,saveVideo,saveAudio,saveImage,savePhoto,saveCarousel,saveVideoSet,metrics:()=>metricStore};
window[K]=runtime;window.__RI_ACTIVE=runtime;
try{ui();runtime.ready=true;document.getElementById('__ri_update_btn')?.style.setProperty('display','none','important')}catch(e){destroy();throw e}
})();
