(()=>{
'use strict';
const K='__RISAVE100',V='1.6.7';
const BRIDGE_URL='https://raw.githack.com/sunsee83/open_lab/403e631f2c684c9f789d266924312a0f9bd92b65/bookmarklets/instagram/bridge-stable.svg';
const OCR_SEQUENCE_URL='https://raw.githack.com/sunsee83/open_lab/5f881bf756afe51ccfcf361e98f5821e19a4b4a9/bookmarklets/instagram/bridge-stable.svg';
const DB='ri-bookmarklet',STORE='handles',DIRKEY='instagram-download-dir',MODEKEY='riSaveMode',DATAKEY='riMetricsV1';
try{window.__RI_ACTIVE?.destroy?.()}catch{}
let sheet,uiHost,launcher,toast,obs,reelMetrics,dirHandle=null,locked=null;
let overlay=readStorage('riOverlay')!=='off',autoLookup=readStorage('riAutoLookup')==='on';
let saveMode=readStorage(MODEKEY)||'default',sheetView='media',lastTab='media',ensureQueued=false,routeTick='';
const cache=new Map(),metricStore=readJson(DATAKEY,{}),queue=[];
const inFlight=new Map(),failures=new Map(),controllers=new Set(),timers=new Set(),intervals=new Set(),jobs=new Set();
const CACHE_MS=600000,RETRY_MS=30000;
const nativeReadAt=new Map();
let apiBlockedUntil=0;const preparedDownloads=new Map(),folderIssues=new Map();let dirWrites=Promise.resolve();
let slideSelection=null,ocrSelection=null,sttSelection=null,videoSelection=null;const screenAlbums=new Map();
let saveScope=null,surfaceGeneration=0;const infoActivities=Object.create(null),batchRecords=new Map();
let destroyed=false,storageWarning=false;
const researchStore=readJson('riResearchV1',{}),researchBusy=new Set(),researchCancels=new Map();let commentLimit=100,commentSort='latest',showReplies=true;
const SAVE_HISTORY_KEY='riSaveHistoryV1',saveHistory=readJson(SAVE_HISTORY_KEY,{}),PREPARED_LIMIT=256*1024*1024;
const MULTI_KEY='riMultiDownload';let multiDownload=readStorage(MULTI_KEY)==='individual'?'individual':'zip';
let workers=0,surfaceFrame=null,renderTarget;
const activity={state:'idle'};
const safe=s=>String(s||'x').replace(/[^\w-]/g,'_').slice(0,40);
const POST_LINKS='a[href*="/reel/"],a[href*="/reels/"],a[href*="/p/"],a[href*="/tv/"]';
const metricDefs=[['views','조회'],['likes','좋아요'],['comments','댓글'],['reposts','재게시'],['shares','공유'],['er','반응률'],['growth','24시간 변화'],['multiple','기존 게시물 대비'],['date','게시일']];

const zipCrcTable=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);return i>>>0});
const [saveVideo,saveAudio,saveImage,savePhoto]=['video','audio','image','photo'].map(kind=>saveKind.bind(null,kind));

// 공통 도구와 상태
function readStorage(k){try{return localStorage.getItem(k)}catch{return null}}
function writeStorage(k,v){try{localStorage.setItem(k,v);return true}catch{if(!storageWarning){storageWarning=true;queueMicrotask(()=>notify('기록 저장 실패 · 내보내기를 이용하세요.'))}return false}}
function abortError(msg='작업 취소'){return new DOMException(msg,'AbortError')}
function live(){if(destroyed)throw abortError()}
function saveLive(){live();if(saveScope?.cancelled)throw abortError()}
function later(fn,ms){const id=setTimeout(()=>{timers.delete(id);if(!destroyed)fn()},ms);timers.add(id);return id}
function every(fn,ms){const id=setInterval(()=>{if(!destroyed)fn()},ms);intervals.add(id);return id}
function ownNode(node){const el=node?.nodeType===1?node:node?.parentElement;return !!el?.closest?.('[data-ri-owned],.ri98-card-ui,#ri98-style,#__ri_update_btn')}
function readJson(k,f){try{const x=JSON.parse(readStorage(k));return x&&typeof x==='object'&&!Array.isArray(x)?x:f}catch{return f}}

// 게시물 인식 및 화면 탐색
function parseHref(h){try{const u=new URL(h,location.origin),m=u.pathname.match(/^\/(?:[\w.]+\/)?(reels?|p|tv)\/([\w-]+)\/?$/i);return /(^|\.)instagram\.com$/i.test(u.hostname)&&m?{kind:/^reels?$/i.test(m[1])?'reel':m[1].toLowerCase(),code:m[2]}:null}catch{return null}}
function routeId(){return parseHref(location.pathname)}
function routeSignature(){const id=routeId();return id?id.kind+':'+id.code:location.pathname+location.search}
function surfaceSignature(id=currentId()){return routeSignature()+'|'+(id?.code||'')}
function pinnedId(){if(locked?.anchor&&(locked.path!==routeSignature()||!locked.anchor.isConnected||parseHref(locked.anchor.href)?.code!==locked.id.code))locked=null;return locked?.anchor?locked.id:null}
const reelStream=()=>/^\/reels\/?$/i.test(location.pathname);
function reelView(){return routeId()?.kind==='reel'||reelStream()}
function targetId(){return pinnedId()||routeId()||(surfaceFrame||readSurfaceFrame()).id}
function currentId(){if(renderTarget!==undefined)return renderTarget;if(locked&&locked.path!==routeSignature())locked=null;pinnedId();return locked?.id||targetId()}
function uniqueIds(xs){return [...new Map(xs.map(x=>parseHref(x.href)).filter(Boolean).map(x=>[x.code,x])).values()]}
function feedPostId(a,media){const links=[...a.querySelectorAll(POST_LINKS)],timed=uniqueIds(links.filter(x=>x.querySelector('time[datetime]')));if(timed.length)return timed.length===1?timed[0]:null;const ids=uniqueIds(links),bound=parseHref(media?.closest('a[href]')?.href);return bound&&ids.some(x=>x.code===bound.code)?bound:ids.length===1?ids[0]:null}
function gridAnchors(){return [...document.querySelectorAll(POST_LINKS)].flatMap(a=>{const id=parseHref(a.href),img=a.querySelector('img'),w=a.offsetWidth||img?.offsetWidth,h=a.offsetHeight||img?.offsetHeight;return id&&img&&w>=70&&h>=70&&w<=innerWidth*.52&&h<=w*1.7?[{a,id}]:[]})}
function feedItems(){return [...document.querySelectorAll('article')].flatMap(article=>{if(ownNode(article))return [];const media=[...article.querySelectorAll('video,img')].filter(x=>!ownNode(x)&&x.clientWidth>=180).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0],id=media&&feedPostId(article,media);return id?[{article,id,media}]:[]})}
function nearScreen(e){const r=e.getBoundingClientRect();return r.bottom>-innerHeight*.5&&r.top<innerHeight*1.5}
function nearest(xs){return xs.map(x=>({id:x.id,r:(x.a||x.article).getBoundingClientRect()})).filter(x=>x.r.bottom>0&&x.r.top<innerHeight&&x.r.right>0&&x.r.left<innerWidth).sort((a,b)=>Math.abs(a.r.top+a.r.bottom-innerHeight)-Math.abs(b.r.top+b.r.bottom-innerHeight))[0]?.id}
function visibleArea(e,stop){const r=e.getBoundingClientRect();let l=Math.max(0,r.left),t=Math.max(0,r.top),w=Math.min(innerWidth,r.right),h=Math.min(innerHeight,r.bottom);for(let p=e.parentElement;p;p=p.parentElement){const c=getComputedStyle(p),b=p.getBoundingClientRect();if(c.visibility==='hidden'||c.display==='none'||+c.opacity===0)return 0;if(/hidden|auto|scroll|clip/.test(c.overflowX)){l=Math.max(l,b.left);w=Math.min(w,b.right)}if(/hidden|auto|scroll|clip/.test(c.overflowY)){t=Math.max(t,b.top);h=Math.min(h,b.bottom)}if(p===stop)break}return Math.max(0,w-l)*Math.max(0,h-t)}
function currentReelRoot(){const stream=reelStream(),xs=[...document.querySelectorAll('video')].filter(x=>{const r=x.getBoundingClientRect();return !ownNode(x)&&r.width>=150&&r.height>=200&&visibleArea(x)>=r.width*r.height*.35&&(!stream||r.top<=innerHeight/2&&r.bottom>=innerHeight/2)});if(!xs.length||stream&&xs.length!==1)return null;const v=xs.sort((a,b)=>visibleArea(b)-visibleArea(a))[0];for(let p=v.parentElement,i=0;p&&i<6&&p.querySelectorAll('video').length===1;p=p.parentElement,i++)if(stream?uniqueIds([...p.querySelectorAll(POST_LINKS)]).some(x=>x.kind==='reel'):p.querySelectorAll('button,[role="button"]').length>=3)return p;return v.parentElement}
function streamReelId(root=currentReelRoot()){const ids=root?uniqueIds([...root.querySelectorAll(POST_LINKS)]).filter(x=>x.kind==='reel'):[];return ids.length===1?ids[0]:null}
function readSurfaceFrame(grids=gridAnchors(),feeds=feedItems()){const route=routeId(),root=reelView()?currentReelRoot():null;return {id:pinnedId()||route||(reelStream()?streamReelId(root):nearest(feeds)||nearest(grids)),reelRoot:root,feeds}}
function targetRoot(id=currentId()){
 if(!id?.code||pinnedId()?.code===id.code)return null;const route=routeId(),feed=(surfaceFrame?.feeds||feedItems()).find(x=>x.id.code===id.code);if(feed)return feed.article;
 if(id.kind==='reel'){const root=surfaceFrame?.reelRoot||currentReelRoot();if(route?.code===id.code||streamReelId(root)?.code===id.code)return root}
 if(route?.code===id.code){const xs=[...document.querySelectorAll('article')];return xs.find(x=>uniqueIds([...x.querySelectorAll(POST_LINKS)]).some(y=>y.code===id.code))||(xs.length===1?xs[0]:null)}return null
}
function screenSnapshot(id=currentId(),force=false,root=targetRoot(id)){if(root&&id){mergeNative(id.code,root,force);screenCaption(id,root)}return root}
function screenMediaUrl(raw){try{const u=new URL(raw,location.href);return raw&&u.protocol==='https:'&&/(^|\.)(cdninstagram\.com|instagram\.com|fbcdn\.net)$/i.test(u.hostname)&&u.href!==location.href&&!parseHref(u.href)?u.href:''}catch{return ''}}
function visibleMedia(id=currentId(),scope=null){
 if(!id?.code||pinnedId())return null;const root=scope||targetRoot(id);if(!root)return null;
 const xs=[...root.querySelectorAll('video,img')].flatMap(node=>{const r=node.getBoundingClientRect(),video=node.tagName==='VIDEO';if(ownNode(node)||r.width<180||r.height<120||!video&&!node.naturalWidth)return [];const link=parseHref(node.closest('a[href]')?.href),url=screenMediaUrl(node.currentSrc||node.src);if(!url||link&&link.code!==id.code)return [];const area=visibleArea(node,root);return area>=Math.max(14000,r.width*r.height*.4)?[{node,area,video,url,code:id.code}]:[]}).sort((a,b)=>b.area-a.area);
 const x=xs[0];return x&&!(!x.video&&xs.some(y=>y.video&&y.area>x.area*.6))?x:null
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
function freshModel(code){const x=cache.get(code);return Date.now()-x?.fetchedAt<CACHE_MS?x:null}
function currentModel(id=currentId()){return cache.get(id?.code)||null}
function capturedModel(){const x=currentModel();if(!x)throw Error('게시물 미확인');return x}
function mediaIdentity(x){return String(x?.code||x?.shortcode||x?.short_code||'')}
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
function* objectWalk(x,keys,depth,arrays=false){const q=[[x,0]],seen=new Set();for(let i=0;i<q.length&&i<30000;i++){const [v,d]=q[i];if(!v||typeof v!=='object'||seen.has(v)||d>depth)continue;seen.add(v);yield v;for(const y of keys?keys.map(k=>v[k]):Object.values(v))if(y&&typeof y==='object'&&(!Array.isArray(y)||arrays)&&q.length<30000)q.push([y,d+1]);if(arrays&&Array.isArray(v))for(const y of v.slice(0,keys?30:30000))if(q.length<30000)q.push([y,d])}}
function findItem(j,code){for(const x of objectWalk(j,null,100,true))if(mediaIdentity(x)===code&&(videoUrl(x)||imageUrl(x)||childItems(x).length))return x}
async function request(url,opt,read,ms,scope=null){live();if(scope?.cancelled)throw abortError();const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);controllers.add(c);scope?.requests.add(c);try{const r=await fetch(url,{...opt,signal:c.signal});if(!r.ok)throw Object.assign(Error('HTTP '+r.status),{status:r.status});const x=await read(r);live();return x}finally{clearTimeout(t);controllers.delete(c);scope?.requests.delete(c)}}
let apiChain=Promise.resolve();
function sameOriginJson(url){return apiChain=apiChain.catch(()=>{}).then(async()=>{if(Date.now()<apiBlockedUntil)throw Object.assign(Error('요청 제한'),{status:429});try{return await request(url,{credentials:'include',headers:{'X-IG-App-ID':'936619743392459',Accept:'application/json'}},r=>r.json(),20000)}catch(e){if(e.status===429){apiBlockedUntil=Date.now()+120000;queue.length=0}throw e}})}
async function resolve(code,kind='p',force=false){
 live();if(!/^[\w-]+$/.test(code))throw Error('주소 오류');const cached=freshModel(code),f=failures.get(code);if(!force&&cached)return cached;if(inFlight.has(code))return inFlight.get(code);if(!force&&f&&Date.now()-f.at<RETRY_MS)throw f.error;
 const task=(async()=>{let item,last,budget=2500000;if(!force||!cached)for(const e of document.querySelectorAll('script[type="application/json"]')){const t=e.textContent;if(t.length>budget||!t.includes('"'+code+'"'))continue;budget-=t.length;try{item=findItem(JSON.parse(t),code);if(item)break}catch{}}
 const embedded=!!item,v=encodeURIComponent(JSON.stringify({shortcode:code}));
 for(const u of ['/graphql/query/?query_id=9496392173716084&variables='+v,'/graphql/query/?query_hash=2c4c2e343a8f64c625ba02b2aa12c7f8&variables='+v,'/'+(kind==='reel'?'reel':'p')+'/'+code+'/?__a=1&__d=dis']){if(item)break;try{item=findItem(await sameOriginJson(u),code)}catch(e){if(e.name==='AbortError')throw e;last=e;if([401,403,429].includes(e.status))break}}
 live();if(!item)throw last||Error('원본 정보 없음');const m={code,kind,item,username:usernameOf(item),type:mediaType(item),children:childItems(item),fetchedAt:Date.now()};cache.delete(code);cache.set(code,m);if(cache.size>80)cache.delete(cache.keys().next().value);failures.delete(code);const r=metricFromItem(item,code,kind);if(embedded){r.source='embedded';delete r.apiAt}persistMetric(r);captureCaption(m);refreshVisibleMetrics(code);return m})();
 inFlight.set(code,task);try{return await task}catch(error){if(error.name!=='AbortError'&&!destroyed){failures.set(code,{error,at:Date.now()});if(failures.size>100)failures.delete(failures.keys().next().value)}throw error}finally{inFlight.delete(code)}
}
async function resolveCurrent(force=false){const id=currentId(),generation=surfaceGeneration;if(!id)throw Error('게시물 없음');const m=await resolve(id.code,id.kind,force);live();if(generation!==surfaceGeneration||currentId()?.code!==id.code)throw abortError();renderSheet();return m}
async function fetchMedia(url){if(!url||!/^https:\/\//i.test(url))throw Error('미디어 주소 오류');return request(url,{credentials:'omit',mode:'cors'},async r=>{if(+r.headers.get('content-length')>PREPARED_LIMIT)throw Error('파일 용량 초과');const blob=await r.blob();if(!blob.size||blob.size>PREPARED_LIMIT)throw Error('파일 크기 오류');return {blob,type:blob.type,url}},60000,saveScope)}
function queueResolve(id,priority=false){
 if(!autoLookup||destroyed||document.hidden||!id?.code||Date.now()<apiBlockedUntil||freshModel(id.code)||inFlight.has(id.code)||queue.some(x=>x.code===id.code)||Date.now()-(failures.get(id.code)?.at||0)<RETRY_MS||queue.length>=40)return;
 priority?queue.unshift(id):queue.push(id);pump()
}
function pump(){if(destroyed||document.hidden||!autoLookup||saveScope||workers||!queue.length||Date.now()<apiBlockedUntil)return;const id=queue.shift();workers++;resolve(id.code,id.kind).catch(()=>{}).finally(()=>{workers--;pump()})}


// 게시물 통계
function observedTime(v){if(!v)return 0;const n=Number(v),t=Number.isFinite(n)?n*(n<1e12?1000:1):Date.parse(v);return Number.isFinite(t)&&t>0?t:0}
function scalarNum(x){if(x&&typeof x==='object')x=x.count??x.value;return x==null||typeof x==='boolean'||typeof x==='object'||!String(x).trim()||!Number.isFinite(+x)||+x<0?undefined:+x}
const countKeys=['views','likes','comments','reposts','shares'];
const countAliases=['play_count ig_play_count video_play_count video_view_count view_count clips_play_count reel_view_count media_view_count views plays','like_count likes_count likes likeCount edge_media_preview_like edge_liked_by','comment_count comments_count comments commentCount edge_media_to_comment edge_media_to_parent_comment','repost_count reshare_count reposts_count reposts repostCount','share_count shares_count shareCount send_count'].map(x=>x.split(' '));
function metricFromItem(item,code,kind){
 const values={},now=Date.now();for(const x of objectWalk(item,['metrics','statistics','insights','counts','clips_metadata','media','node'],3)){if(mediaIdentity(x)&&mediaIdentity(x)!==code)continue;countKeys.forEach((k,i)=>{if(values[k]===undefined)values[k]=countAliases[i].map(n=>scalarNum(x[n])).find(n=>n!==undefined)})}
 const t=observedTime(item.taken_at??item.taken_at_timestamp??item.date??item.created_at);return {shortcode:code,username:usernameOf(item),type:mediaType(item),kind,postedAt:t?new Date(t).toISOString().slice(0,10):'',postedAtMs:t,apiAt:now,updatedAt:now,source:'api',...values}
}
const snapshotValid=x=>x?.source==='api'&&Number.isFinite(x.t)&&Number.isFinite(x.v)&&x.v>=0;
function persistMetric(r){
 if(!r?.shortcode||destroyed)return;const old=metricStore[r.shortcode]||{},x=old.schema===2?old:{shortcode:r.shortcode,schema:2,sources:{}};
 for(const k of ['username','type','kind','postedAt','postedAtMs','updatedAt','apiAt','nativeAt'])if(r[k]&&r[k]!=='unknown')x[k]=r[k];
 for(const k of countKeys){const n=scalarNum(r[k]);if(n!==undefined&&!(x[k]!==undefined&&({native:1,embedded:2,api:3}[r.source]||0)<({native:1,embedded:2,api:3}[x.sources[k]?.source]||0))){x[k]=n;x.sources[k]={source:r.source,at:r.apiAt||r.nativeAt||Date.now()}}}
 x.history=(old.history||[]).filter(y=>snapshotValid(y)&&Date.now()-y.t<=14*86400000);if(r.source==='api'&&scalarNum(r.views)!==undefined){const t=x.viewsAt=r.apiAt||Date.now(),last=x.history.at(-1);if(!last||t-last.t>=1800000||last.v!==r.views)x.history.push({t,v:r.views,source:'api'})}
 x.history=x.history.slice(-700);metricStore[r.shortcode]=x;writeStorage(DATAKEY,JSON.stringify(metricStore));return x
}
function deriveMetric(r){
 if(!r)return {};let er,growth,multiple;const now=Date.now(),v=scalarNum(r.views),at=r.viewsAt||0,ks=countKeys.slice(0,4),obs=ks.map(k=>r.sources?.[k]),times=obs.map(x=>x?.at);
 if(v>0&&ks.every(k=>scalarNum(r[k])!==undefined)&&obs.every(x=>x&&['api','native'].includes(x.source)&&x.at>0&&x.at<=now)&&Math.max(...times)-Math.min(...times)<=CACHE_MS)er=(+r.likes+ +r.comments+ +r.reposts)/v*100;
 const age=x=>(at-x.t)/3600000,best=(r.history||[]).filter(x=>snapshotValid(x)&&x.v>0&&age(x)>=18&&age(x)<=32).sort((a,b)=>Math.abs(age(a)-24)-Math.abs(age(b)-24))[0];if(best&&at<=now&&now-at<CACHE_MS&&v>=best.v)growth=(v-best.v)/best.v*100;
 const posted=x=>Number(x.postedAtMs)||Date.parse(x.postedAt)||0,owner=x=>String(x.username||'').toLowerCase(),u=owner(r),peers=u&&u!=='unknown'&&v>0?Object.values(metricStore).filter(x=>x.schema===2&&owner(x)===u&&x.shortcode!==r.shortcode&&x.views>0&&posted(x)>0&&(!r.type||r.type==='unknown'||x.type===r.type)).sort((a,b)=>posted(b)-posted(a)).slice(0,20).map(x=>+x.views).sort((a,b)=>a-b):[],n=peers.length,median=n>=5?(peers[Math.floor((n-1)/2)]+peers[Math.floor(n/2)])/2:null;if(median>0)multiple=v/median;
 return {er,growth,multiple,erApprox:obs.some(x=>x?.source==='native'),baseline:{count:n,median,type:r.type},growthBaseline:growth===undefined?null:{views:best.v,at:best.t,hours:age(best)}}
}
function elementLabels(e){return [e.getAttribute('aria-label'),e.getAttribute('title'),...[...e.querySelectorAll('svg')].flatMap(x=>[x.getAttribute('aria-label'),x.querySelector('title')?.textContent])].filter(Boolean).map(x=>x.trim())}
function cleanCount(t){const m=String(t||'').replace(/,/g,'').trim().match(/^(\d+(?:\.\d+)?)\s*(억|만|천|[kKmM])?$/);return m?Math.round(+m[1]*({억:1e8,만:1e4,천:1e3,k:1e3,m:1e6}[m[2]?.toLowerCase()]||1)):undefined}
function mergeNative(code,root,force=false){
 if(!code||!root||destroyed||ownNode(root))return;const now=Date.now();if(!force&&now-(nativeReadAt.get(code)||0)<3000)return;nativeReadAt.set(code,now);if(nativeReadAt.size>300)nativeReadAt.delete(nativeReadAt.keys().next().value);
 const r={shortcode:code,nativeAt:now,source:'native'},counts=new Map(),terms=[/likes?|unlike|좋아요/i,/comments?|댓글/i,/reposts?|재게시/i,/shares?|send|공유|보내기/i];
 for(const b of root.querySelectorAll('button,[role="button"]')){if(ownNode(b))continue;const label=elementLabels(b).join(' '),k=countKeys[terms.findIndex(x=>x.test(label))+1];if(!k||k==='views')continue;const texts=[b.textContent,...[...label.matchAll(/(?:^|\s)([\d,.]+\s*(?:억|만|천|[kKmM])?)(?=\s|$)/g)].map(x=>x[1])],n=b.nextElementSibling;if(n&&!n.matches('button,[role="button"]')&&!n.querySelector('button,[role="button"],svg'))texts.push(n.textContent);const parent=b.parentElement;if(parent&&parent.querySelectorAll('button,[role="button"]').length===1)texts.push(parent.textContent);const a=[...new Set(texts.map(cleanCount).filter(x=>x!==undefined))];if(a.length===1){if(!counts.has(k))counts.set(k,new Set());counts.get(k).add(a[0])}}
 for(const [k,v] of counts)if(v.size===1)r[k]=[...v][0];
 const t=Date.parse(root.querySelector('time[datetime]')?.getAttribute('datetime'));if(Number.isFinite(t))Object.assign(r,{postedAt:new Date(t).toISOString().slice(0,10),postedAtMs:t});
 const old=metricStore[code]||{};if(!old.username||old.username==='unknown'){const names=[...new Set([...root.querySelectorAll('header a[href]')].map(a=>a.getAttribute('href')?.match(/^\/([\w.]+)\/$/)?.[1]).filter(Boolean))];if(names.length===1)r.username=names[0]}if(Object.keys(r).some(k=>[...countKeys,'postedAt','username'].includes(k)&&r[k]!==old[k]&&(!old.sources?.[k]||old.sources[k].source==='native'))){persistMetric(r);renderSheet()}
}
function metricValues(r){if(r?.schema!==2)r={};const d=deriveMetric(r),fmt=n=>{n=scalarNum(n);if(n===undefined)return '';for(const [a,u] of [[1e8,'억'],[1e4,'만'],[1e3,'K']])if(n>=a)return +(n/a).toFixed(n>=10*a?0:1)+u;return String(Math.round(n))},pct=(v,plus=false)=>Number.isFinite(v)?(plus&&v>0?'+':'')+ +v.toFixed(Math.abs(v)>=10?1:2)+'%':'';return {...Object.fromEntries(countKeys.map(k=>[k,fmt(r[k])])),er:Number.isFinite(d.er)?(d.erApprox?'≈':'')+pct(d.er):'',growth:pct(d.growth,true),multiple:d.multiple>0?'×'+ +d.multiple.toFixed(2):'',date:r.postedAt||''}}
function currentRecord(){return metricStore[currentId()?.code]||null}

// 본문·댓글·OCR·음성
const record=code=>researchStore[code]||(researchStore[code]={});
function saveResearch(){writeStorage('riResearchV1',JSON.stringify(researchStore))}
function researchRecord(){return researchStore[currentId()?.code]||{}}
function setCaption(code,text,source){if(typeof text!=='string')return;const r=record(code);if(r.caption===text&&r.captionSource===source||source==='screen'&&typeof r.caption==='string'&&r.captionSource==='original')return;Object.assign(r,{caption:text,captionSource:source,hashtags:[...new Set(text.match(/#[\p{L}\p{N}_]+/gu)||[])],mentions:[...new Set(text.match(/@[\w.]+/g)||[])],updatedAt:Date.now()});saveResearch();renderSheet()}
function captureCaption(m){const c=m.item.caption,e=m.item.edge_media_to_caption?.edges;setCaption(m.code,typeof c==='string'?c:c?.text??e?.[0]?.node?.text??(e?.length===0?'':null),'original')}
function screenCaption(id,root){if(!root||!id)return;const hs=[...root.querySelectorAll('h1')].filter(x=>!ownNode(x)&&!x.closest('button,a')),n=root.querySelector('[data-testid="post-caption"],[data-testid="caption"],[data-testid="post-caption-text"]')||(root.tagName==='ARTICLE'&&hs.length===1?hs[0]:null);if(n&&!ownNode(n)&&n.textContent.trim())setCaption(id.code,n.textContent.trim(),'screen')}
function researchActivity(code,kind,state,message='',detail=''){if(!destroyed&&currentId()?.code===code){const ongoing=infoActivities[kind]?.state==='running';if(state==='idle')delete infoActivities[kind];else infoActivities[kind]={kind,state,message,detail};if(state==='running'&&ongoing)updateNotice();else renderSheet()}}
function commentRow(x,reply=false){
 if(!x?.text)return;const row={id:String(x.pk||x.id||''),username:String(x.user?.username||''),text:String(x.text).slice(0,20000),createdAt:observedTime(x.created_at),likes:scalarNum(x.comment_like_count??x.like_count)};
 return reply?row:{...row,replyCount:scalarNum(x.child_comment_count),replies:(x.preview_child_comments||x.child_comments||[]).map(y=>commentRow(y,true)).filter(Boolean)}
}
function screenComments(id,add){for(const e of targetRoot(id)?.querySelectorAll('[data-testid="comment"],[data-testid="comment-row"],[data-comment-id]')||[]){
 if(ownNode(e))continue;const text=e.querySelector('[data-testid="comment-text"],[data-comment-text]')?.textContent?.trim(),username=e.querySelector('a[href]')?.getAttribute('href')?.match(/^\/([\w.]+)\/$/)?.[1];
 if(text&&username)add({id:e.getAttribute('data-comment-id')||'',username,text,replies:[]})
}}
function mergeComments(old=[],fresh=[]){const rows=new Map(),key=x=>x.id||x.username+':'+x.text;for(const x of [...old,...fresh]){if(!x?.text)continue;const k=key(x),p=rows.get(k)||{},y={...p,...Object.fromEntries(Object.entries(x).filter(([,v])=>v!==undefined&&v!==null&&v!==''))};if(p.replies||x.replies)y.replies=mergeComments(p.replies,x.replies);rows.set(k,y)}return [...rows.values()]}
function sortedComments(rows,sort){const k=sort==='likes'?'likes':'createdAt';return [...rows].sort((a,b)=>(b[k]??-1)-(a[k]??-1))}
async function collectComments(){
 const id=currentId(),code=id?.code,key=code+':comments',pk=String(currentModel()?.item?.pk||currentModel()?.item?.id||'').split('_')[0],api=/^\d+$/.test(pk),limit=commentLimit,sort=commentSort;
 if(!code||saveScope||researchBusy.size)return;researchBusy.add(key);let cancelled=false;researchCancels.set(key,()=>cancelled=true);
 const seen=new Map(),add=x=>{if(!x)return;const k=x.id||x.username+':'+x.text;if(seen.size<limit&&!seen.has(k))seen.set(k,x)};
 let cursor='',more=true,error='',source=api?'api':'screen';
 researchActivity(code,'comments','running','댓글 확인 중');
 try{
 if(api){const cursors=new Set();for(let i=0;i<10&&more&&!cancelled;i++){
 const j=await sameOriginJson('/api/v1/media/'+pk+'/comments/?can_support_threading=true&permalink_enabled=false&count=50'+(cursor?'&min_id='+encodeURIComponent(cursor):''));
 if(!Array.isArray(j.comments))throw Error('댓글 응답 오류');for(const x of j.comments)add(commentRow(x));
 more=!!(j.has_more_comments||j.has_more_headload_comments||seen.size>=limit&&j.comments.some(x=>!seen.has(String(x.pk||x.id||''))));researchActivity(code,'comments','running',seen.size+'개 확인 중');if(!more||seen.size>=limit)break;cursor=String(j.next_min_id||'');if(!cursor||cursors.has(cursor))throw Error('다음 페이지 없음');cursors.add(cursor)
 }}else screenComments(id,add)
 }catch(e){if(e.name==='AbortError'&&!cancelled){researchActivity(code,'comments','idle');throw e}error=e.message||String(e);if(currentId()?.code===code&&!cancelled){const before=seen.size;screenComments(id,add);if(seen.size>before)source=before?'mixed':'screen'}}finally{researchBusy.delete(key);researchCancels.delete(key)}
 if(destroyed)return;const r=record(code),received=seen.size,old=r.comments,partial=!!(more||error||cancelled),rows=sortedComments(mergeComments(old?.rows,[...seen.values()]),sort);
 if(!received&&old?.rows?.length){r.comments={...old,rows,sort,lastAttempt:{received,error,cancelled,at:Date.now()}}}
 else r.comments={rows,hasMore:partial,error,received,source:old?.rows?.length&&old.source!==source?'mixed':source,sort,limit,replyCoverage:source==='api'?'API 미리보기 답글':source==='mixed'?'미리보기 답글·화면 댓글':'화면 댓글만',fetchedAt:Date.now(),...(old?.rows?.length?{previousCount:old.rows.length}:{})};
 saveResearch();researchActivity(code,'comments',cancelled||partial&&rows.length?'partial':error||!received&&partial?'error':'success',cancelled?'댓글 수집 취소':rows.length+'개 확보'+(received!==rows.length?' · 이번 '+received+'개':''),error||(!received&&partial?'댓글을 펼친 뒤 다시 확인하세요.':partial?'확보된 범위 기준 정렬':'전체 조회 완료'))
}
function normalizeResearchResult(kind,x){
 if(typeof x?.text!=='string'||x.text.length>100000||JSON.stringify(x).length>1000000)throw Error('결과 형식·크기 오류');
 const out={text:x.text,source:String(x.source||'import'),at:Date.now()},num=v=>v==null||!Number.isFinite(+v)?null:Math.max(0,+v);
 if(kind==='stt')return {...out,language:String(x.language||''),chunks:(Array.isArray(x.chunks)?x.chunks:[]).slice(0,2000).map(c=>({start:num(c.timestamp?.[0]??c.start),end:num(c.timestamp?.[1]??c.end),text:String(c.text||'')}))};
 return {...out,coverage:String(x.coverage||'인식 결과'),frames:(Array.isArray(x.frames)?x.frames:[]).slice(0,60)}
}
function parseResearchFile(kind,t,name){
 if(t.length>1000000)throw Error('1MB 초과');if(/\.json$/i.test(name)){const x=JSON.parse(t);return normalizeResearchResult(kind,Array.isArray(x)?{text:x.map(y=>y.text||'').join('\n'),[kind==='ocr'?'frames':'chunks']:x}:x)}
 const time=s=>s.replace(',','.').split(':').reduce((n,v)=>n*60+ +v,0),chunks=kind==='stt'?[...t.matchAll(/(\d{1,2}:\d{2}(?::\d{2})?[.,]\d+)\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?[.,]\d+)[^\n]*\n([\s\S]*?)(?=\n\s*\n|$)/g)].map(x=>({start:time(x[1]),end:time(x[2]),text:x[3].replace(/<[^>]*>/g,'').trim()})):[];
 if(kind==='stt'&&/\.(srt|vtt)$/i.test(name)&&!chunks.length)throw Error('자막 형식 오류');return normalizeResearchResult(kind,{text:chunks.length?chunks.map(x=>x.text).join('\n'):t.trim(),chunks})
}
function importResearch(kind){const code=currentId()?.code,key=code+':'+kind;if(!code||researchBusy.has(key))return;const input=document.createElement('input');Object.assign(input,{type:'file',accept:'.txt,.srt,.vtt,.json',hidden:true});input.setAttribute('data-ri-owned','');input.onchange=async()=>{try{const f=input.files[0];if(!f)return;const x=parseResearchFile(kind,await f.text(),f.name);live();if(researchBusy.has(key)||!x.text.trim())throw Error('결과 없음 또는 인식 진행 중');const r=record(code);if(kind==='ocr'&&r.ocrBatch){r.ocrImported=x}else{if(r[kind]?.text)r[kind+'Previous']=r[kind];r[kind]=x}saveResearch();researchActivity(code,kind,'success','결과 불러오기 완료')}catch(e){notify(e.message)}finally{input.remove()}};input.oncancel=()=>input.remove();document.documentElement.append(input);input.click()}
function researchMedia(m,k){if(!m)return;const a=m.type==='carousel'?m.children:[m.item];return k==='ocr'?a[0]:a.find(x=>isVideo(x)&&(dash(x)||videoUrl(x)))}
function visibleModel(v=visibleMedia()){return v?{code:v.code,kind:currentId()?.kind,screen:true,type:v.video?'video':'photo',item:v.video?{video_url:v.url,is_video:true}:{display_url:v.url}}:null}
function researchTarget(k){const m=pickerModel(),x=researchMedia(m,k);return x&&(m.type!=='carousel'||fullCarousel(m))?m:visibleModel()}
function researchIndexes(m,k){return (m?.type==='carousel'?m.children||[]:[m?.item]).flatMap((x,i)=>x&&(k==='ocr'||isVideo(x)&&(dash(x)||videoUrl(x)))?[i]:[])}
function researchRows(m,k){const r=researchStore[m?.code]?.[k+'Batch'];return r&&m?.children&&r.total===m.children.length?r.rows.filter(x=>x.identity&&x.identity===slideFingerprint(m.children[x.index])):[]}
function mergeAnalysis(m,k,i,result,error=''){
 const r=record(m.code),rows=researchRows(m,k),old=rows.find(x=>x.index===i),field=k+'Batch',total=expectedSlides(m),at=Date.now();
 if(!rows.length&&r[k]?.text){r[k+'Legacy']=r[k];if(r[field])r[k+'PreviousBatch']=r[field]}
 const entry={index:i,identity:slideFingerprint(m.children[i]),mediaType:mediaType(m.children[i]),state:error?'failed':'done',error,result:result?.text?.trim()||!old?.result?.text?result||old?.result:old.result,previousResult:!error&&result&&!result.text?.trim()&&!!old?.result?.text,at,version:V};
 const next=rows.filter(x=>x.index!==i).concat(entry).sort((a,b)=>a.index-b.index),eligible=researchIndexes(m,k).length;
 r[field]={total,eligible,rows:next,at};r[k]={text:next.filter(x=>x.result?.text).map(x=>'['+(x.index+1)+'번'+(x.error||x.previousResult?' · 이전 결과':'')+']\n'+x.result.text).join('\n\n'),coverage:next.filter(x=>x.state==='done').length+'/'+eligible+'개 분석',source:(k==='ocr'?'tesseract':'whisper')+'-carousel-local'+(m.screen?'-screen':''),at};saveResearch()
}

function openResearchSession(kind,sequence,onProgress){
 const url=sequence?OCR_SEQUENCE_URL:BRIDGE_URL,origin=new URL(url).origin,token=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join(''),w=window.open(url+'?mode=research'+(sequence?'&sequence=1':'')+'&origin='+encodeURIComponent(location.origin)+'#'+token,'_blank','width=440,height=360');
 if(!w)throw Error('분석 창을 허용하세요.');
 let seq=0,pending,closed=false,timer,stage='분석 창 연결';
 const wait=ms=>new Promise((ok,no)=>{pending={ok,no};timer=setTimeout(()=>fail(Error(stage+' · 시간 초과')),ms)});
 const fail=e=>{if(closed)return;closed=true;clearTimeout(timer);pending?.no(e);pending=null};
 const ready=wait(30000);ready.catch(()=>{});
 const on=e=>{const d=e.data;if(closed||e.origin!==origin||e.source!==w||d?.token!==token||!pending)return;
 if(d.type==='RI_RESEARCH_PROGRESS'&&(!sequence||d.seq===seq)){stage=String(d.stage||'분석 중').slice(0,150);onProgress?.(stage);return}
 if(seq===0?d.type!=='RI_RESEARCH_READY':sequence&&d.seq!==seq||!['RI_RESEARCH_ERROR','RI_RESEARCH_RESULT'].includes(d.type)||d.type==='RI_RESEARCH_RESULT'&&d.kind!==kind)return;
 const p=pending;pending=null;clearTimeout(timer);try{if(!seq&&sequence&&d.sequence!==1||d.type==='RI_RESEARCH_ERROR')throw Error(d.error||'인식 창 오류');p.ok(seq?normalizeResearchResult(kind,d.result):null)}catch(x){p.no(x)}};
 const cancel=()=>fail(abortError()),poll=setInterval(()=>{if(w.closed)fail(Error('분석 창 닫힘'))},500);addEventListener('message',on);jobs.add(cancel);
 return {cancel,get closed(){return closed},async recognize(blob,mediaType){await ready;if(closed||w.closed)throw Error('분석 창 연결 종료');stage='파일 전달';seq++;const p=wait(600000);try{w.postMessage({type:'RI_RESEARCH_INPUT',token,kind,blob,mediaType,...(sequence?{seq}:{})},origin)}catch(e){fail(e)}return p},dispose(){if(sequence&&!closed)try{w.postMessage({type:'RI_RESEARCH_FINISH',token},origin)}catch{}cancel();clearInterval(poll);removeEventListener('message',on);jobs.delete(cancel);try{w.close()}catch{}}}
}

async function runResearch(kind,selection=null){
 if(saveScope||researchBusy.size)return;const m=researchTarget(kind),item=researchMedia(m,kind);if(!item)throw Error('분석 파일 없음');const key=m.code+':'+kind,multi=fullCarousel(m),eligible=researchIndexes(m,kind),indexes=multi?carouselIndexes(m.children.length,selection??eligible).filter(i=>eligible.includes(i)):[0];
 if(!indexes.length)throw Error('분석 대상 없음');let failed=0,cancelled=false,session,stage='분석 창 연결',current=0,details=[];
 try{session=openResearchSession(kind,true,t=>researchActivity(m.code,kind,'running',(current+1)+'/'+indexes.length+' · '+t));researchBusy.add(key);researchCancels.set(key,()=>{cancelled=true;session.cancel()});
 for(const [n,i] of indexes.entries()){
 current=n;live();if(cancelled)throw abortError();stage='파일 확인';researchActivity(m.code,kind,'running',(n+1)+'/'+indexes.length+' · '+stage);
 const x=multi?m.children[i]:item,video=isVideo(x);
 try{let blob;if(kind==='ocr'){blob=(await (multi?carouselMedia(m,i):verifiedMedia(m,video))).blob}else{const audio=dashAudio(dash(x));blob=audio?(await fetchMedia(audio)).blob:(await (multi?carouselMedia(m,i):verifiedMedia(m,true))).blob}
 if(cancelled)throw abortError();stage='분석 엔진';researchActivity(m.code,kind,'running',(n+1)+'/'+indexes.length+' · '+stage);const r=await session.recognize(blob,video?'video':'photo');live();if(cancelled)throw abortError();if(m.screen){r.coverage=(r.coverage||'')+' · 화면 파일(원본 미확인)';r.source+='-screen'}
 if(multi)mergeAnalysis(m,kind,i,r);else{const data=record(m.code);if(data[kind+'Batch'])data[kind+'Current']=r;else if(r.text?.trim()||!data[kind]?.text)data[kind]=r;else data[kind+'LastAttempt']=r;saveResearch()}
 }catch(e){if(cancelled||e.name==='AbortError')throw abortError();const msg=stage+' · '+(e.message||String(e));details.push((multi?(i+1)+'번 · ':'')+msg);failed++;if(multi)mergeAnalysis(m,kind,i,null,msg);if(!multi||session.closed)break}
 }
 const done=current+1-failed,unprocessed=indexes.length-current-1,summary=done+'개 분석'+(failed?' · '+failed+'개 실패':'')+(unprocessed?' · '+unprocessed+'개 미처리':'');record(m.code)[kind+'Attempt']={version:V,at:Date.now(),done,failed,unprocessed,details};saveResearch();researchActivity(m.code,kind,failed?'error':'success',summary,details[0]||'')
 }catch(e){const msg=e.name==='AbortError'?'확보한 결과 유지':stage+' · '+e.message;record(m.code)[kind+'Attempt']={version:V,at:Date.now(),cancelled:e.name==='AbortError',details:[msg]};saveResearch();researchActivity(m.code,kind,e.name==='AbortError'?'partial':'error',e.name==='AbortError'?'분석 취소':'분석 중단',msg)}
 finally{session?.dispose();researchCancels.delete(key);researchBusy.delete(key);renderSheet()}
}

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
async function firstFrame(url){
 const {blob}=await fetchMedia(url),u=URL.createObjectURL(blob),v=document.createElement('video');v.setAttribute('data-ri-owned','');Object.assign(v,{muted:true,playsInline:true,preload:'auto',style:'position:fixed;left:-9999px;width:2px;height:2px'});document.body.append(v);
 try{await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('프레임 시간 초과')),12000);v.onloadeddata=()=>{clearTimeout(t);ok()};v.onerror=()=>{clearTimeout(t);no(Error('프레임 로드 실패'))};v.src=u;v.load()});live();v.pause();const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;if(!c.width||!c.height)throw Error('프레임 크기 오류');c.getContext('2d').drawImage(v,0,0);return await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error('JPG 생성 실패')),'image/jpeg',.95))}finally{v.removeAttribute('src');v.load();v.remove();URL.revokeObjectURL(u)}
}
function mediaFile(m,k){
 const cover=k==='image'&&explicitCover(m.item),stem=base(m)+(k==='audio'?'_a':k==='image'?cover?'_c':'_f':''),suffix=k==='video'?'mp4':k==='audio'?'m4a':k==='image'&&!cover?'jpg':ext('',cover||imageUrl(m.item));
 return {name:stem+'.'+suffix,label:({video:'영상',audio:'오디오',image:cover?'대표 이미지':'첫 장면',photo:'사진'})[k],async get(){
 if(k==='audio'){const {blob}=await fetchMedia(dashAudio(dash(m.item))),t=await inspectMp4(blob);if(!t.audio||t.video)throw Error('분리 오디오 없음');return {blob}}
 if(k==='image'&&!cover)return {blob:await firstFrame(videoUrl(m.item)),note:'첫 장면'};
 const {blob,suffix,audio}=await verifiedMedia(m,k==='video',!!cover);return {blob,name:stem+'.'+suffix,note:k==='video'?(audio?'오디오 포함':'오디오 트랙 없음'):cover?'대표 이미지':''}
 }}
}
function saveKind(k,m,d){m=m||capturedModel();return saveOne(m,d,k,mediaFile(m,k))}
function slideFingerprint(c){const id=c?.pk||c?.id||mediaIdentity(c);if(id)return 'id:'+id;const u=videoUrl(c)||imageUrl(c);return u?'url:'+u.split(/[?#]/)[0]:''}
function carouselIndexes(n,selection){const xs=selection==null?Array.from({length:n},(_,i)=>i):[...new Set(selection)];if(!xs.length||xs.some(i=>!Number.isInteger(i)||i<0||i>=n))throw Error('사진 선택 오류');return xs.sort((a,b)=>a-b)}
function carouselMedia(m,i){return verifiedMedia(m,isVideo(m.children?.[i]||childItems(m.item)[i]),false,i)}
async function saveCarousel(m,selection=null,onSaved,retry=null,chosen=null){
 m=m||capturedModel();const children=m.children||childItems(m.item);if(children.length<expectedSlides(m))throw Error('전체 목록 미확인');
 const keys=carouselIndexes(children.length,selection),stem=i=>base(m)+'_'+String(i+1).padStart(2,'0'),first=children[keys[0]],single=keys.length===1&&retry?.transport!=='archive';
 return saveBatch(m,'carousel',keys,chosen||destination(stem(keys[0])+'.'+(isVideo(first)?'mp4':ext('',imageUrl(first))),!single),retry,e=>({async get(){if(selection!=null&&currentId()?.code!==m.code)throw abortError();const x=await carouselMedia(m,e.key);if(selection!=null&&currentId()?.code!==m.code)throw abortError();return {blob:x.blob,name:stem(e.key)+'.'+x.suffix}}}),onSaved,keys.length<children.length)
}
function saveSelectedVideo(){const m=capturedModel(),keys=[...videoChoices(m).selected];return keys.length===1?saveKind(keys[0],m):saveVideoSet(m,null,keys)}
async function saveVideoSet(m,retry=null,keys=['video','audio','image']){m=m||capturedModel();if(!keys.length||keys.some(k=>!['video','audio','image'].includes(k)))throw Error('파일 선택 오류');return saveBatch(m,'all3',keys,destination(mediaFile(m,keys[0]).name,keys.length>1||!!retry),retry,e=>mediaFile(m,e.key),null,keys.length<3)}
async function saveVisible(){const v=visibleMedia();if(!v)throw Error('현재 파일 주소 없음');const slot=routeId()?.code===v.code?carouselUrlSlot():null,stem='IG_'+safe(v.code)+'_screen_'+(slot||zipCrc32(new TextEncoder().encode(v.url.split('?')[0])).toString(16));return saveOne(v,null,'visible',{name:stem+'.'+(v.video?'mp4':ext('',v.url)),label:v.video?'영상':'사진',async get(){const {blob,suffix}=await verifiedMedia(visibleModel(v),v.video);return {blob,name:stem+'.'+suffix,note:'원본 품질 미확인'}}})}
function openMediaUrl(url){if(!/^https:\/\//i.test(url||''))throw Error('파일 주소 없음');const a=document.createElement('a');Object.assign(a,{href:url,target:'_blank',rel:'noopener noreferrer'});a.click()}
function openVisible(){openMediaUrl(visibleMedia()?.url)}
function openOriginal(){const m=capturedModel();openMediaUrl(m.type==='video'?videoUrl(m.item):imageUrl(m.item))}

// 다운로드·파일 관리
function setMode(v){saveMode=v;writeStorage(MODEKEY,v);renderSheet()}
function setMultiDownload(v){if(!saveScope){multiDownload=v;writeStorage(MULTI_KEY,v)}}
async function dirRecord(h){
 const db=await new Promise((ok,no)=>{const q=indexedDB.open(DB,1);q.onupgradeneeded=()=>q.result.createObjectStore(STORE);q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
 try{return await new Promise((ok,no)=>{const t=db.transaction(STORE,h?'readwrite':'readonly'),s=t.objectStore(STORE),q=h?s.put(h,DIRKEY):s.get(DIRKEY);t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>no(t.error)})}finally{db.close()}
}
async function restoreDir(){try{const h=await dirRecord();if(!destroyed&&!dirHandle){dirHandle=h;renderSheet()}}catch{}}
async function chooseDir(){dirHandle=await showDirectoryPicker({mode:'readwrite'});live();setMode('folder');const h=dirHandle;dirWrites=dirWrites.then(()=>dirRecord(h)).catch(()=>notify('폴더 기록 실패'));return h}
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
function markPreparedRequested(name,x,label){recordSave(x.code,name,'requested',x.blob.size,label);const held=x.folderRetry;for(const n of [name,...(x.names||[])]){const f=preparedDownloads.get(n);if(f?.code===x.code){f.awaiting=f.folderRetry=false;const entry=batchRecords.get(x.code)?.items.find(e=>e.name===n);if(entry)entry.state='done'}}if(held&&!preparedFiles(x.code,true).length)folderIssues.delete(x.code)}
function fileLink(name,url){return Object.assign(h('a',name),{href:url,download:name})}
function download(blob,name,code,names){
 const x=code&&cacheFile(blob,name,code);if(x)x.names=names;
 const url=URL.createObjectURL(blob),a=fileLink(name,url);a.setAttribute('data-ri-owned','');document.body.append(a);
 try{a.click();markPreparedRequested(name,x||{code,blob,names},'브라우저 다운로드')}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
}
async function saveBlob(blob,name,d,code=''){
 saveLive();if(code&&saveScope?.code&&code!==saveScope.code)throw Error('저장 대상 변경');d=d||await destination(name);saveLive();
 if(d.kind==='archive'){if(!cacheFile(blob,name,code,false,true))throw Error('임시 공간 부족');return}
 if(d.kind==='default')return download(blob,name,code);
 let w;try{
  if(d.error)throw d.error;const f=d.kind==='file'?d.handle:await d.handle.getFileHandle(name,{create:true});
  const ext=n=>n.split('.').pop().toLowerCase().replace(/^jpeg$/,'jpg');if(d.kind==='file'&&f.name&&ext(f.name)!==ext(name))throw Error('파일 확장자 불일치');
  saveLive();w=await f.createWritable();saveLive();await w.write(blob);saveLive();await w.close();recordSave(code,name,'written',blob.size,d.kind);
  const x=batchRecords.get(code)?.items.find(x=>x.name===name);if(x)x.state='done';if(preparedDownloads.get(name)?.folderRetry)removePrepared(name);if(!preparedFiles(code,true).length)folderIssues.delete(code)
 }catch(e){if(w)try{await w.abort()}catch{}if(e.name!=='AbortError'&&d.kind==='folder'&&code){folderIssues.set(code,true);cacheFile(blob,name,code,true)}throw e}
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
function activitySet(kind,state,message,detail=''){if(!destroyed&&(!saveScope||saveScope.code===currentId()?.code&&saveScope.generation===surfaceGeneration&&saveScope.signature===surfaceSignature())){Object.assign(activity,{kind,state,message,detail});if(state==='running')updateNotice();else renderSheet()}}
function activityClear(){activitySet('','idle','')}
async function withSave(fn,code=currentId()?.code){if(saveScope||researchBusy.size)return;saveScope={code,generation:surfaceGeneration,signature:surfaceSignature(),requests:new Set(),cancelled:false};renderSheet();try{return await fn()}finally{saveScope=null;pump();renderSheet()}}
function cancelSave(){if(saveScope){saveScope.cancelled=true;for(const c of saveScope.requests)c.abort();activitySet(activity.kind,'running','취소 중')}}
async function saveTask(kind,label,fn){activitySet(kind,'running',label+' 저장 중');try{return await fn()}catch(e){if(e.name==='AbortError')activitySet(kind,'partial','작업 취소','이미 확보한 파일은 유지됩니다.');else activitySet(kind,'error',label+' 저장 실패',e.message||String(e));throw e}}
const resultLabel=d=>d.kind==='archive'?'다운로드 준비 완료':d.kind==='default'?'다운로드 요청':'저장 완료';
async function writeEntry(m,file,d,entry={}){saveLive();if(saveScope&&m.code!==saveScope.code)throw abortError();const {blob,name=file.name,note,partial}=await file.get(d);entry.name=name;saveLive();await saveBlob(blob,name,d,m.code);entry.state='done';return {name,note,partial}}
async function saveOne(m,d,kind,file){return saveTask(kind,file.label,async()=>{const dest=await(d||destination(file.name)),x=await writeEntry(m,file,dest);activitySet(kind,x.partial?'partial':'success',(x.partial?'일부 ':'')+file.label+' '+resultLabel(dest),x.note);return x.name})}
function pendingBatchItems(r){return r.items.filter(x=>x.state!=='done'&&!(preparedDownloads.get(x.name)?.code===r.code&&preparedDownloads.get(x.name)?.folderRetry))}
async function retryBatch(){
 const r=batchRecords.get(currentId()?.code),m=r?.model?.screen?r.model:capturedModel();if(!r||r.code!==m.code||m.type!==r.model.type)throw Error('같은 게시물을 열어주세요.');
 if(r.kind==='carousel'&&(m.children.length!==r.model.children.length||r.items.some(x=>{const k=slideFingerprint(m.children[x.key]);return !k||k!==slideFingerprint(r.model.children[x.key])})))throw Error('사진 목록 변경');
 const keys=pendingBatchItems(r).map(x=>x.key);return r.kind==='carousel'?saveCarousel(m,keys,null,r):saveVideoSet(m,r,keys)
}
async function saveBatch(m,kind,keys,chosen,retry,makeFile,onSaved,selected=false){return saveTask(kind,'파일',async()=>{
 const d=await chosen,r=retry||{code:m.code,kind,model:m,selected,items:keys.map(key=>({key}))};batchRecords.set(m.code,r);if(batchRecords.size>12)batchRecords.delete(batchRecords.keys().next().value);r.transport=d.kind;
 const names=[],errors=[];for(const e of pendingBatchItems(r).filter(x=>keys.includes(x.key)))try{activitySet(kind,'running',names.length+'/'+keys.length+'개 처리');names.push((await writeEntry(m,makeFile(e),d,e)).name);onSaved?.(e.key)}catch(x){if(x.name==='AbortError')throw x;e.state='failed';errors.push(x)}
 if(d.kind==='archive'&&r.items.every(x=>x.state==='done')){const files=r.items.map(x=>({name:x.name,blob:preparedDownloads.get(x.name)?.blob}));if(!files.every(x=>x.blob)||files.reduce((n,x)=>n+x.blob.size+1024,0)>72*1024*1024){activitySet(kind,'partial','ZIP 생성 불가','아래 개별 파일을 다운로드하세요.');return kind==='carousel'?{done:names.length,failed:0,archive:false}:names}const zip=await makeStoredZip(files);saveLive();download(zip,base(m)+(r.selected?'_선택.zip':'_전체.zip'),m.code,files.map(x=>x.name));r.transport='zip-requested'}
 if(errors.length)throw Error(names.length+'개 처리 · '+errors.length+'개 실패: '+errors[0].message);
 activitySet(kind,'success',names.length+'개 '+(r.transport==='zip-requested'?'ZIP 다운로드 요청':resultLabel(d)));return kind==='carousel'?{done:names.length,failed:0}:names
})}
async function repairFolder(code=currentId()?.code){const h=await chooseDir();return saveTask('folder-repair','폴더',async()=>{for(const [n,x] of preparedFiles(code,true))if(preparedDownloads.get(n)===x)await saveBlob(x.blob,n,{kind:'folder',handle:h},code);folderIssues.delete(code);activitySet('folder-repair','success','폴더 연결 완료')})}

// 자료 복사 및 출력
const metricKeys=[...countKeys,'postedAt'];
const bundleText=(name,x,json=false)=>({name,blob:new Blob([json?JSON.stringify(x,null,2):String(x??'')],{type:json?'application/json':'text/plain;charset=utf-8'})});
function postMaterial(id=currentId()){
 if(!id?.code)throw Error('게시물 없음');const code=id.code,r=metricStore[code],original=currentModel(id),m=fullCarousel(original)?original:screenAlbums.get(code)||original||(id.code===currentId()?.code?visibleModel():null),media=m?{type:m.type,source:m.screen?'screen':'original',complete:fullCarousel(m)||m.type!=='carousel'&&!m.screen,expected:m.type==='carousel'?expectedSlides(m):1,items:(m.type==='carousel'?m.children:[m.item]).map((x,i)=>({index:i+1,type:isVideo(x)?'video':'photo',identity:slideFingerprint(x)}))}:null;
 return {...researchStore[code],code,url:'https://www.instagram.com/'+id.kind+'/'+code+'/',username:[original?.username,r?.username,m?.username].find(x=>x&&x!=='unknown'),metrics:r?Object.fromEntries(metricKeys.filter(k=>r[k]!=null).map(k=>[k,r[k]])):null,metricSources:r?.sources,analysis:r?deriveMetric(r):null,media}
}
function commentMaterial(c,replies=true){const head=x=>[x.username?'@'+x.username:'',x.likes!=null?'좋아요 '+x.likes:'',x.createdAt?new Date(x.createdAt).toLocaleString():''].filter(Boolean).join(' · ');return (c?.rows||[]).map(x=>[head(x),x.text,...(replies?x.replies||[]:[]).map(y=>'↳ '+head(y)+'\n'+y.text)].filter(Boolean).join('\n')).join('\n\n')}
function metricMaterial(p){const v=p.metrics||{},a=p.analysis||{};return [...metricDefs.filter(([k])=>countKeys.includes(k)&&v[k]!=null).map(([k,t])=>t+' '+v[k]+(p.metricSources?.[k]?.source?' ('+p.metricSources[k].source+')':'')),v.postedAt?'게시일 '+v.postedAt:'',Number.isFinite(a.er)?'반응률 '+(a.erApprox?'≈':'')+a.er.toFixed(2)+'%':'',Number.isFinite(a.growth)?'24시간 변화 '+a.growth.toFixed(2)+'%':'',Number.isFinite(a.multiple)?'기록된 게시물 대비 '+a.multiple.toFixed(2)+'배':''].filter(Boolean).join('\n')}
function materialPart(p,k){return k==='source'?p.url:k==='caption'?p.caption:k==='comments'?commentMaterial(p.comments)||(!p.comments?.hasMore&&p.comments?.received===0?'댓글 없음 (조회 완료)':''):k==='metrics'?metricMaterial(p):p[k]?.text}
function postMaterialText(p,k='all'){
 if(k!=='all')return materialPart(p,k)||'';
 const labels={caption:'본문'+(p.captionSource==='screen'?' · 화면':''),comments:'댓글'+(p.comments?.hasMore||p.comments?.error?' · 일부':'')+' · '+(p.comments?.replyCoverage||'답글 범위 미확인'),ocr:'글자'+(p.ocr?.coverage?' · '+p.ocr.coverage:''),ocrCurrent:'현재 파일 글자',ocrImported:'가져온 글자',ocrLegacy:'이전 글자',stt:'음성',sttLegacy:'이전 음성',sttCurrent:'현재 파일 음성',metrics:'게시물 정보'};
 return [p.url,p.username?'@'+p.username:'',p.media?'미디어 '+p.media.items.length+'/'+p.media.expected+'개 · '+(p.media.source==='screen'?'화면 확보 · 원본 미확인':p.media.complete?'목록 확인':'일부 목록'):'',...Object.entries(labels).map(([k,t])=>{const x=materialPart(p,k);return x?'['+t+']\n'+x:''})].filter(Boolean).join('\n\n')
}
async function copyPostMaterial(k){const t=postMaterialText(postMaterial(),k);if(!t)throw Error('복사할 내용 없음');try{await navigator.clipboard.writeText(t)}catch{const e=document.createElement('textarea');e.value=t;e.style='position:fixed;opacity:0';e.setAttribute('data-ri-owned','');document.body.append(e);try{e.select();if(!document.execCommand('copy'))throw Error('복사 실패')}finally{e.remove()}}notify('복사 완료')}
async function exportPostMaterial(k){const p=postMaterial(),f=bundleText(base(p)+'_자료.'+k,k==='json'?p:postMaterialText(p),k==='json');return saveOne(p,null,'material',{...f,label:'텍스트',get:()=>f})}
async function exportData(k){
 const name='RI_'+new Date().toISOString().slice(0,10)+'.'+k,d=destination(name),cols=['shortcode','username',...metricKeys,'er','growth','multiple'];let data={version:V,metrics:metricStore,research:researchStore,saveHistory};
 if(k==='csv'){const cell=x=>'"'+String(x??'').replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"';data='\uFEFF'+[cols,...Object.values(metricStore).map(r=>{const x={...r,...deriveMetric(r)};return cols.map(k=>x[k])})].map(r=>r.map(cell).join(',')).join('\r\n')}
 await saveBlob(bundleText(name,data,k==='json').blob,name,await d)
}
function materialSections(p){return Object.fromEntries(['caption','metrics','comments','ocr',...(p.media?.items.some(x=>x.type==='video')||p.stt?['stt']:[])].map(k=>{const b=p[k+'Batch'];return [k,p[k]==null||k==='metrics'&&!Object.keys(p.metrics||{}).length?'missing':k==='comments'&&(p.comments.hasMore||p.comments.error)||b&&(b.rows.some(x=>x.state!=='done')||b.rows.filter(x=>x.state==='done').length<(b.eligible??b.total))?'partial':'included']}))}
function exportBundle(){
 const p=postMaterial(),m=pickerModel()||visibleModel(),stem=base(p)+'_자료',limit=72*1024*1024;
 return saveOne(p,null,'bundle',{name:stem+'.zip',label:'자료 ZIP',async get(dest){
 const files=[bundleText('자료.txt',postMaterialText(p)),bundleText('자료.json',p,true)],media=[],n=m?.code===p.code?(m.type==='carousel'?expectedSlides(m):1):0;
 for(let i=0;i<n;i++)try{saveLive();const x=m.type==='carousel'?await carouselMedia(m,i):await verifiedMedia(m,m.type==='video'),name=(m.screen?'screen_':'')+(i+1)+'.'+x.suffix;if(files.reduce((n,f)=>n+f.blob.size,0)+x.blob.size>limit-262144)throw Error('용량 초과');files.push({name,blob:x.blob});media.push({index:i+1,name,state:'included',source:m.screen?'screen':'original'})}catch(e){if(e.name==='AbortError')throw e;media.push({index:i+1,state:'failed',error:e.message})}
 const sections=materialSections(p),partial=!n||!!m?.screen||p.media?.complete===false||media.some(x=>!x.name)||Object.values(sections).some(x=>x!=='included');
 files.push(bundleText('포함목록.json',{code:p.code,partial,sections,media},true));const blob=await makeStoredZip(files);if(blob.size>limit)throw Error('용량 초과');return {blob,name:stem+(partial&&dest.kind!=='file'?'_일부':'')+'.zip',partial}
 }})
}

// 화면 구성 및 상호작용
function h(tag,...xs){const e=document.createElement(tag);e.append(...xs.flat(Infinity).filter(x=>x!=null&&x!==false));return e}
const box=(c,...xs)=>Object.assign(h('div',xs),{className:c}),row=(...xs)=>box('row',xs),p=x=>h('p',x??'');
async function act(f){try{await f()}catch(e){if(e.name!=='AbortError'&&!(activity.state==='error'&&activity.detail===e.message))notify(e.message)}finally{renderSheet()}}
function btn(t,f,d=false,on=null){const b=h('button',t);b.type='button';b.disabled=!!d;b.onclick=e=>{e.preventDefault();e.stopPropagation();act(f)};if(on!=null)b.setAttribute('aria-pressed',on);return b}
const dl=(t,f,d,code)=>Object.assign(btn(t,()=>withSave(f,code),d||saveScope||researchBusy.size),{className:'primary'});
function fold(t,f,key=t){const e=h('details',h('summary',t),h('div'));e.dataset.key=key;e.ontoggle=()=>{if(e.open&&!e.lastChild.hasChildNodes())e.lastChild.append(f())};return e}
const toggle=(s,k)=>s.has(k)?s.delete(k):s.add(k);
function fullCarousel(m){return m?.type==='carousel'&&m.children?.length>1&&m.children.length===expectedSlides(m)}
function pickerModel(){const m=currentModel(),a=screenAlbums.get(currentId()?.code);return fullCarousel(m)||!a?m:a}
function selectItems(state,m,keys,signature,defaults=keys){return state?.code===m.code&&state.signature===signature?state:{code:m.code,signature,indexes:new Set(defaults)}}
function albumSelection(m){return slideSelection=selectItems(slideSelection,m,[...m.children.keys()],m.children.map(slideFingerprint).join('|'))}
function videoChoices(m){
 const v=videoUrl(m.item),c=explicitCover(m.item),available=[['video','영상',v],['audio','오디오',dashAudio(dash(m.item))],['image',c?'대표 이미지':'첫 장면',c||v]].filter(x=>x[2]),keys=available.map(x=>x[0]);
 videoSelection=selectItems(videoSelection,m,keys,keys.join('|'),keys.slice(0,1));return {available,selected:videoSelection.indexes}
}
function resetChoice(){slideSelection=ocrSelection=sttSelection=videoSelection=null;resultKey=''}
function currentSlide(m,v=visibleMedia()){
 if(!v||v.code!==m.code)return -1;const path=u=>String(u||'').split(/[?#]/)[0],u=path(v.url),matches=m.children.map((c,i)=>[i,[imageUrl(c),videoUrl(c),explicitCover(c),...imageCandidates(c).map(x=>x.url),...videoVersions(c).map(x=>x.url)].some(x=>x&&path(x)===u)]).filter(x=>x[1]);if(matches.length===1)return matches[0][0];const slot=routeId()?.code===m.code?carouselUrlSlot():null;return slot&&slot<=m.children.length?slot-1:-1
}
function thumbnails(m,selected=null,click=()=>{},disabled=false){
 const active=currentSlide(m),history=saveHistory['p:'+m.code]?.files||[],batch=batchRecords.get(m.code);
 return box('strip',m.children.map((c,i)=>{const video=isVideo(c),stem=base(m)+'_'+String(i+1).padStart(2,'0')+'.',saved=history.find(x=>x.name.startsWith(stem)),failed=batch?.kind==='carousel'&&batch.items.some(x=>x.key===i&&x.state==='failed'),verified=verifiedCache.has(mediaCacheKey(m,c,video,false,i)),flag=failed?'!':saved?.state==='written'?'✓':saved?.state==='requested'?'↓':verified?'•':'',b=btn(String(i+1)+(video?' ▶':'')+(flag?' '+flag:''),()=>click(i),disabled,selected?selected.has(i):null),u=screenMediaUrl(explicitCover(c)||imageUrl(c));b.className='tile'+(i===active?' active':'');b.setAttribute('aria-label',(i+1)+'번 '+(video?'영상':'사진')+(failed?' 실패':saved?.state==='written'?' 저장 확인':saved?.state==='requested'?' 다운로드 요청':verified?' 파일 확인':'')+(i===active?' 현재':''));
 if(u)b.prepend(Object.assign(h('img'),{src:u,loading:'lazy',alt:'',referrerPolicy:'no-referrer'}));if(selected){b.append(h('span',selected.has(i)?' ✓':' □'));b.onclick=e=>{e.preventDefault();e.stopPropagation();if(!b.disabled)click(i)}}return b}))
}
function album(m,k='media'){
 const state=k==='ocr'?ocrSelection:k==='stt'?sttSelection:albumSelection(m),s=state.indexes,items=m.children,keys=k==='media'?[...items.keys()]:researchIndexes(m,k),off=!!saveScope||researchBusy.size>0;
 const label=h('span'),all=btn('',()=>{},off),action=k==='media'?dl('',()=>saveCarousel(m,[...s]),off):btn('',()=>runResearch(k,[...s]),off);
 const strip=thumbnails(m,s,i=>{if(keys.includes(i)){toggle(s,i);update()}},off);
 function update(){label.textContent=s.size+'/'+keys.length+'개 선택';all.textContent=s.size===keys.length?'전체 해제':'전체 선택';action.textContent=s.size+'개 '+(k==='ocr'?'글자 추출':k==='stt'?'음성 변환':'다운로드');action.disabled=off||!s.size;[...strip.children].forEach((b,i)=>{b.disabled=off||!keys.includes(i);b.setAttribute('aria-pressed',s.has(i));b.lastChild.textContent=s.has(i)?' ✓':' □'})}
 all.onclick=e=>{e.preventDefault();if(!all.disabled){s.size===keys.length?s.clear():keys.forEach(i=>s.add(i));update()}};update();
 return [h('div',row(label,all,k==='media'?formatChoice():null),strip),[btn('뒤로',()=>navigateSheet(k==='media'?'media':'content')),action]]
}

function recovery(code=currentId()?.code){
 if(saveScope||!code)return;const files=preparedFiles(code),r=batchRecords.get(code),n=r&&pendingBatchItems(r).length;
 const links=()=>h('div',files.map(([name,x])=>{const a=fileLink(name,x.url);a.onclick=e=>{if(preparedDownloads.get(name)!==x)e.preventDefault();else markPreparedRequested(name,x,'직접 다운로드')};return a}));
 return h('div',folderIssues.has(code)?row(dl('폴더 복구',()=>repairFolder(code),!window.showDirectoryPicker,code),btn('기본 다운로드',()=>{setMode('default');folderIssues.delete(code)})):null,n&&code===currentId()?.code?dl(n+'개 재시도',retryBatch):null,files.length?files.some(([,x])=>x.awaiting||x.folderRetry)?links():fold('다시 다운로드',links):null)
}
async function checkAlbum(){
 const id=currentId();return saveTask('carousel','목록 확인',async()=>{const m=await screenAlbumModel(id);screenAlbums.set(id.code,m);if(screenAlbums.size>20)screenAlbums.delete(screenAlbums.keys().next().value);activityClear();return m})
}
function chooseAlbum(m,k='media',first=null){const keys=k==='media'?[...m.children.keys()]:researchIndexes(m,k),state=selectItems(null,m,keys,m.children.map(slideFingerprint).join('|'),first==null?keys:[first]);if(k==='ocr')ocrSelection=state;else if(k==='stt')sttSelection=state;else slideSelection=state;navigateSheet(k+'-pick')}
const formatChoice=()=>row(['zip','individual'].map((k,i)=>btn(['ZIP','개별'][i],()=>setMultiDownload(k),saveScope,multiDownload===k)));
function media(){
 const m=pickerModel(),v=visibleMedia(),fallback=v?dl('현재 '+(v.video?'영상':'사진')+' 다운로드',saveVisible):null;let body,foot;
 if(fullCarousel(m)){const photos=m.children.filter(c=>!isVideo(c)).length,active=currentSlide(m),checked=m.children.filter((c,i)=>verifiedCache.has(mediaCacheKey(m,c,isVideo(c),false,i))).length;body=h('div',row(h('span',(photos?'사진 '+photos+'장 ':'')+(photos<m.children.length?'영상 '+(m.children.length-photos)+'개':'')),h('small',(m.screen?'화면':'원본 목록')+' · 파일 '+checked+'/'+m.children.length+' 검증')),thumbnails(m,null,i=>chooseAlbum(m,'media',i),saveScope),row(active>=0?dl((active+1)+'번 다운로드',()=>saveCarousel(m,[active])):fallback,h('small','✓ 저장 · ↓ 요청 · • 확인 · ! 실패')));foot=[formatChoice(),dl('전체 다운로드',()=>saveCarousel(m)),btn('선택',()=>chooseAlbum(m),saveScope||researchBusy.size)]}
 else if(m?.type==='video'){const {available,selected}=videoChoices(m);body=row(available.map(([k,t])=>btn(t,()=>toggle(selected,k),saveScope,selected.has(k))));foot=[dl(selected.size===1&&selected.has('video')?'영상 다운로드':selected.size+'개 다운로드',saveSelectedVideo,!selected.size),dl('모두 다운로드',()=>saveVideoSet(m,null,available.map(x=>x[0])),!available.length)]}
 else if(m?.type==='photo'){body=p('사진 1장');foot=dl('사진 다운로드',savePhoto)}
 else if(v){body=p('원본 여부 미확인');foot=fallback;if(nativeCarousel(v)){body=h('div',p('여러 장 게시물 · 전체 목록 미확인'),fallback);foot=[formatChoice(),dl('전체 다운로드',async()=>saveCarousel(await checkAlbum())),dl('선택',async()=>chooseAlbum(await checkAlbum()))]}}
 else foot=btn(pinnedId()?'게시물 열기':'다시 확인',()=>{const id=pinnedId();return id?location.assign('/'+id.kind+'/'+id.code+'/'):resolveCurrent(true)},!currentId());
 const error=activity.state==='error'?row(v&&m?fallback:null,v||m&&!fullCarousel(m)?btn('파일 열기',v?openVisible:openOriginal):null):null;
 return [h('div',body,error,recovery()),foot]
}
function commentOptions(off){const opts=(items,value,change)=>{const e=h('select',items.map(([k,t])=>Object.assign(h('option',t),{value:k,selected:String(value)===String(k)})));e.disabled=off;e.onchange=()=>act(()=>change(e.value));return e};return row(opts([[100,'100개'],[500,'최대 500개'],['custom',commentLimit!==100&&commentLimit!==500?commentLimit+'개':'직접 지정']],commentLimit===100||commentLimit===500?commentLimit:'custom',v=>{if(v==='custom'){const n=Number(prompt('수집 수량 (1~500개)',String(commentLimit)));if(Number.isInteger(n)&&n>=1&&n<=500)commentLimit=n}else commentLimit=+v}),opts([['likes','좋아요순'],['latest','최신순']],commentSort,v=>{commentSort=v;const r=researchRecord();if(r.comments){r.comments.rows=sortedComments(r.comments.rows,v);r.comments.sort=v;saveResearch()}}),btn(showReplies?'답글 표시':'답글 숨김',()=>showReplies=!showReplies,off,showReplies))}
function outputActions(){return [btn('전체 복사',()=>copyPostMaterial('all')),['txt','json'].map(k=>dl(k.toUpperCase(),()=>exportPostMaterial(k))),btn('자료 ZIP',()=>{lastTab='content';sheetView='content';resultKey='bundle'})]}
function analysisState(m,k,r){const rows=fullCarousel(m)?researchRows(m,k):[],total=researchIndexes(m,k).length,failed=rows.filter(x=>x.state==='failed'),attempt=r[k+'Attempt'];return {total,failed,done:rows.filter(x=>x.state==='done').length,label:fullCarousel(m)?rows.filter(x=>x.state==='done').length+'/'+total+(failed.length?(failed.some(x=>x.version===V)?' · 실패 ':' · 이전 실패 ')+failed.length:''):r[k]?.text?'확보':r[k]?'글자·음성 없음':attempt?.details?.length?'실패':'미확보'}}
function textPanel(){
 const r=researchRecord(),id=currentId(),m=researchTarget('ocr'),sm=researchTarget('stt'),multi=fullCarousel(m),off=!!saveScope||researchBusy.size>0,has=!!(id&&(r.caption!=null||r.comments||r.ocr||r.stt||currentRecord()||pickerModel()||visibleModel())),ocr=analysisState(m,'ocr',r),stt=analysisState(sm,'stt',r),labels={caption:'본문',comments:'댓글',ocr:'글자 추출',stt:'음성 변환',ocrCurrent:'현재 파일 글자',ocrImported:'가져온 글자',ocrLegacy:'이전 글자',sttLegacy:'이전 음성'};
 const back=btn('뒤로',()=>resultKey='');
 if(resultKey==='bundle'){const p=postMaterial(),sections=materialSections(p),n=p.media?.items.length||0;return [h('div',p('미디어 '+n+'개 목록 · 저장 시 파일 확인'),Object.entries(sections).map(([k,v])=>p((labels[k]||'게시물 정보')+' · '+({included:'확보',partial:'일부',missing:'미확보'})[v])),p('확보하지 못한 항목은 포함목록에 기록합니다.')),[back,dl('자료 ZIP 저장',exportBundle)]]}
 if(resultKey==='comment-options')return [h('div',p('수집 수량 · 확보된 댓글의 정렬'),commentOptions(off),p('답글 표시는 결과 화면에만 적용됩니다. 수집되는 답글은 응답에 포함된 미리보기입니다.')),[back,btn('댓글 가져오기',()=>{resultKey='';return collectComments()},off)]];
 if(resultKey.endsWith('-errors')){const k=resultKey.split('-')[0],model=k==='ocr'?m:sm,rows=researchRows(model,k),a=r[k+'Attempt'],retry=researchIndexes(model,k).filter(i=>!rows.some(x=>x.index===i&&x.state==='done'));return [h('div',p((labels[k]||k)+' 오류 · '+(a?.version||'이전 기록')),a?.details?.map(p),rows.filter(x=>x.error).map(x=>p((x.index+1)+'번 · '+x.error+' ('+(x.version||'이전 버전')+')'))),[back,btn('실패·미처리 재시도',()=>{resultKey='';return runResearch(k,retry.length?retry:null)},off)]]}
 if(resultKey){const k=resultKey,x=k==='comments'?commentMaterial(r.comments,showReplies):materialPart(r,k);return [h('div',row(h('b',labels[k]||k),h('small',k==='caption'?r.captionSource==='original'?'원문':'화면 확보':r[k]?.coverage||r.comments?.replyCoverage||'')),p(x||'확보한 텍스트 없음')),[back,btn('원문 복사',()=>copyPostMaterial(k),!x)]]}
 const count=r.comments?.rows?.length||0,total=currentRecord()?.comments,commentLabel=count+'/'+(total??'?')+'개'+(r.comments?.hasMore?' 일부':'');
 const line=(title,tag,...actions)=>box('taskrow',h('span',title),h('small',tag),actions);
 const result=(k)=>btn('보기',()=>resultKey=k),copy=k=>btn('복사',()=>copyPostMaterial(k));
 const analysis=(k,model,state)=>{const batch=fullCarousel(model),a=r[k+'Attempt'];return line(labels[k]+(batch?' '+state.total+'개':''),state.label,r[k]?.text?result(k):null,btn(k==='ocr'?'추출':'변환',()=>runResearch(k),off||!state.total),batch?btn('선택',()=>chooseAlbum(model,k),off):null,state.failed.length||a?.details?.length?btn('오류',()=>resultKey=k+'-errors'):null)};
 return [h('div',line('본문',r.caption!=null?r.captionSource==='original'?'원문 확보':'화면 확보':'미확보',r.caption!=null?result('caption'):btn('가져오기',()=>{screenSnapshot(id,true);if(researchRecord().caption==null)notify('본문을 펼친 뒤 다시 시도하세요.')},off||!id),r.caption?copy('caption'):null),line('댓글',commentLabel,r.comments?result('comments'):null,btn('옵션',()=>resultKey='comment-options'),btn('가져오기',collectComments,off||!id)),analysis('ocr',m,ocr),stt.total||r.stt?analysis('stt',sm,stt):null,['ocrCurrent','ocrImported','ocrLegacy','sttLegacy'].map(k=>r[k]?.text?btn(labels[k],()=>resultKey=k):null),recovery()),has?outputActions():null]
}

function metrics(rec){if(!rec)return '';const v=metricValues(rec);return metricDefs.filter(([k])=>v[k]).map(([k,t])=>t+' '+v[k]).join(' · ')}
function info(){
 const r=currentRecord(),v=metricValues(r),m=pickerModel(),name=[m?.username,r?.username].find(x=>x&&x!=='unknown');
 return [h('div',row(h('span',name?'@'+name:'계정 미확인'),h('small',v.date||'게시일 미확인')),box('stats',metricDefs.filter(([k])=>k!=='date').map(([k,t])=>box(v[k]?'stat':'stat missing',h('small',t),h('b',v[k]||'—')))),fold('출처·미확인 지표',()=>p(countKeys.map(k=>metricDefs.find(x=>x[0]===k)[1]+' · '+(r?.sources?.[k]?.source||'미확인')).join('\n')+'\n반응률: (좋아요+댓글+재게시)/조회수×100\n24시간 변화·기존 게시물 비교: 실제 기록 기준')),r||m||visibleModel()?btn('자료 출력',()=>{navigateSheet('content');resultKey='bundle'}):null),[btn('새로고침',async()=>{screenSnapshot(currentId(),true);try{await resolveCurrent(true)}catch(e){if(e.name!=='AbortError')notify('원본 정보 미확인')}}),btn('링크 복사',()=>copyPostMaterial('source'),!currentId())]]
}
function settings(){
 const choice=(t,v,xs,f)=>row(t,xs.map(([k,l,d])=>btn(l,()=>f(k),d||saveScope,k===v))),pref=(t,k,v,f)=>btn(t+(v?' 켜짐':' 꺼짐'),()=>{f(!v);writeStorage(k,v?'off':'on');scheduleEnsure()});
 return [h('div',choice('저장 위치',saveMode,[['default','브라우저'],['folder',dirHandle?.name||'폴더',!window.showDirectoryPicker],['prompt','매번 선택',!window.showSaveFilePicker]],changeSaveMode),row(pref('화면 통계','riOverlay',overlay,v=>overlay=v),pref('자동 원본 조회','riAutoLookup',autoLookup,v=>autoLookup=v)),
 fold('임시 파일',()=>h('div',preparedCodes().map(c=>h('section',c,recovery(c),btn('비우기',()=>{if(confirm('임시 파일을 비울까요?'))clearPreparedDownloads(c)},saveScope))))),
 fold('결과 파일 불러오기',()=>row(['ocr','stt'].map((k,i)=>btn(['글자','음성'][i],()=>importResearch(k),!currentId())))),fold('다운로드 기록',()=>p(Object.values(saveHistory).flatMap(x=>x.files||[]).map(f=>f.name+' · '+(f.writtenAt?'저장 확인':'다운로드 요청')).join('\n'))),
 row(btn('전체 JSON',()=>exportData('json')),btn('통계 CSV',()=>exportData('csv'))),storageWarning?p('기록 저장 실패'):null),[btn('업데이트 '+V,()=>{if(typeof window.__RI_LOADER_REFRESH!=='function')throw Error('기존 북마크를 다시 실행하세요.');return window.__RI_LOADER_REFRESH()},!!saveScope||researchBusy.size>0),btn('종료',destroy)]]
}
const tabs=[['media','미디어'],['content','텍스트'],['summary','정보']];
let renderQueued=false;
function renderSheet(){if(!destroyed&&!sheet?.hidden&&!renderQueued){renderQueued=true;queueMicrotask(drawSheet)}}
function updateNotice(){if(!sheet||sheet.hidden)return;const running=Object.entries(infoActivities).find(([,x])=>x.state==='running'),a=running?.[1]||activity,t=[a.message,a.detail].filter(Boolean).join(' · ');let n=sheet.querySelector('.notice');if(!n){n=box('notice',h('span'));sheet.querySelector('main')?.after(n)}n.firstChild.textContent=t;const cancel=saveScope&&!saveScope.cancelled?cancelSave:running?researchCancels.get(currentId()?.code+':'+running[0]):null;const old=n.querySelector('button');if(cancel&&!old)n.append(btn('취소',cancel));else if(cancel&&old)old.onclick=e=>{e.preventDefault();act(cancel)};else old?.remove()}
function drawSheet(){
 renderQueued=false;if(destroyed||!sheet||sheet.hidden)return;const prev=renderTarget;renderTarget=currentId();
 try{
 const v=sheetView,m=pickerModel(),pick=v.endsWith('-pick'),key=[currentId()?.code,v,resultKey].join(':'),same=sheet.dataset.key===key,main=sheet.querySelector('main'),top=same?main?.scrollTop||0:0,left=same?main?.querySelector('.strip')?.scrollLeft||0:0,opened=same?[...main?.querySelectorAll('details[open]')||[]].map(e=>e.dataset.key):[];let body,foot;
 if(v==='media')[body,foot]=media();else if(v==='content')[body,foot]=textPanel();else if(v==='summary')[body,foot]=info();else if(v==='global')[body,foot]=settings();else if(pick&&fullCarousel(m)){const state=v==='ocr-pick'?ocrSelection:v==='stt-pick'?sttSelection:slideSelection;if(state?.code===m.code&&state.signature===m.children.map(slideFingerprint).join('|'))[body,foot]=album(m,v.slice(0,-5));else body=p('사진 목록 변경 · 다시 선택하세요.')}
 const header=box('header',tabs.map(([k,t])=>btn(t,()=>navigateSheet(k),false,k===v||pick&&k===(v==='media-pick'?'media':'content'))),btn('⚙',()=>navigateSheet(v==='global'?lastTab:'global'),false,v==='global'),btn('⌄',closeSheet));
 const running=Object.entries(infoActivities).find(([,x])=>x.state==='running'),state=running?.[1]||(v==='media'||v==='media-pick'||saveScope||['material','bundle'].includes(activity.kind)?activity:null),message=sheet.dataset.message,cancel=saveScope&&!saveScope.cancelled?cancelSave:running?researchCancels.get(currentId()?.code+':'+running[0]):null,notice=message||[state?.message,state?.detail].filter(Boolean).join(' · ');
 sheet.replaceChildren(...[header,h('main',body),notice||cancel?box('notice',h('span',notice),cancel?btn('취소',cancel):null):null,foot?h('footer',foot):null].filter(Boolean));
 sheet.dataset.key=key;for(const e of sheet.querySelectorAll('details'))if(opened.includes(e.dataset.key))e.open=true;sheet.querySelector('main').scrollTop=top;const strip=sheet.querySelector('.strip');if(strip)strip.scrollLeft=left
 }finally{renderTarget=prev}
}

function navigateSheet(v){resultKey='';if(tabs.some(([k])=>k===v))lastTab=v;sheetView=v;renderSheet()}
function openSheet(target=null){if(saveScope)return;resetChoice();locked=null;const id=target?.id||targetId();locked=id?(target||{id,path:routeSignature()}):null;sheetView=lastTab='media';sheet.hidden=false;delete sheet.dataset.message;launcher.hidden=reelMetrics.hidden=toast.hidden=true;screenSnapshot(id,true);syncSurface(true)}
function closeSheet(){locked=null;resetChoice();sheet.hidden=true;delete sheet.dataset.message;launcher.hidden=false;if(!autoLookup)queue.length=0;scheduleEnsure()}
function syncSurface(opening=false){
 const id=currentId(),sig=surfaceSignature(id);
 if(sig!==routeTick){routeTick=sig;surfaceGeneration++;resetChoice();for(const k in infoActivities)delete infoActivities[k];activity.kind=activity.message=activity.detail='';activity.state='idle';if(sheetView.endsWith('-pick'))sheetView=lastTab=sheetView==='media-pick'?'media':'content';opening=true}
 if(!sheet.hidden){if(id){const m=freshModel(id.code);if(!m&&opening&&!inFlight.has(id.code))resolveCurrent().catch(e=>{if(e.name!=='AbortError')renderSheet()})}if(opening)renderSheet()}else if(autoLookup&&id)queueResolve(id,true)
}
function refreshVisibleMetrics(){renderSheet();scheduleEnsure()}
function show(e,t){if(e.textContent!==t)e.textContent=t;e.hidden=!t}
function ensureCards(){
 ensureQueued=false;if(destroyed||document.hidden)return;const grids=gridAnchors();surfaceFrame=readSurfaceFrame(grids,feedItems());
 try{const valid=new Set(grids.map(x=>x.a)),visible=new Set(grids.filter(x=>nearScreen(x.a)).map(x=>x.id.code));visible.add(currentId()?.code);for(let i=queue.length-1;i>=0;i--)if(!visible.has(queue[i].code))queue.splice(i,1);
 for(const a of document.querySelectorAll('.ri98-host'))if(!valid.has(a)){a.querySelector('.ri98-card-ui')?.remove();a.classList.remove('ri98-host')}
 for(const {a,id} of grids){a.classList.add('ri98-host');let e=a.querySelector(':scope > .ri98-card-ui');if(!e){e=box('ri98-card-ui',btn('↓',()=>{const id=parseHref(a.getAttribute('href'));if(id)openSheet({id,anchor:a,path:routeSignature()})}),h('span'));a.append(e)}const near=nearScreen(a);show(e.lastChild,overlay&&near?metrics(metricStore[id.code]):'');if(autoLookup&&overlay&&near)queueResolve(id)}
 const id=currentId();if(id){const root=targetRoot(id);if(sheet.hidden)mergeNative(id.code,root);else screenSnapshot(id,false,root)}show(reelMetrics,overlay&&sheet.hidden&&reelView()?metrics(metricStore[id?.code]):'');launcher.classList.toggle('reel',reelView());syncSurface()
 }finally{surfaceFrame=null}
}
function scheduleEnsure(){if(!destroyed&&!ensureQueued&&!document.hidden){ensureQueued=true;later(ensureCards,150)}}
function notify(t){if(destroyed)return;if(sheet&&!sheet.hidden){sheet.dataset.message=t;renderSheet();later(()=>{if(sheet.dataset.message===t){delete sheet.dataset.message;renderSheet()}},4000)}else if(toast){show(toast,t);later(()=>{if(toast.textContent===t)toast.hidden=true},4000)}}
const listeners=new AbortController();
function ui(){
 const style=h('style','.ri98-host{position:relative!important}.ri98-card-ui{position:absolute;inset:0;pointer-events:none}.ri98-card-ui button{pointer-events:auto;background:#222;color:#fff;border:0;border-radius:50%;width:32px;height:32px}.ri98-card-ui span{position:absolute;bottom:0;left:0;background:#000a;color:#fff;font:10px system-ui}');style.id='ri98-style';document.documentElement.append(style);
 uiHost=h('div');uiHost.setAttribute('data-ri-owned','');uiHost.style.display='contents';document.documentElement.append(uiHost);const root=uiHost.attachShadow({mode:'open'});
 sheet=h('div');sheet.id='sheet';launcher=btn('RI',()=>openSheet());launcher.id='launch';toast=h('div');toast.id='toast';reelMetrics=h('div');reelMetrics.id='metrics';sheet.hidden=toast.hidden=reelMetrics.hidden=true;
 root.append(h('style',':host{all:initial}*{box-sizing:border-box}[hidden]{display:none!important}#sheet,#launch,#toast,#metrics{position:fixed;background:#1c1e22;color:#fff;font:13px/1.3 system-ui;z-index:2147483646}#sheet{inset:auto 8px max(58px,env(safe-area-inset-bottom));margin:auto;max-width:520px;height:224px;max-height:calc(100dvh - 80px);display:flex;flex-direction:column;padding:6px;gap:3px;border-radius:10px}#launch{right:12px;bottom:100px;border-radius:50%;width:44px;height:44px}#launch.reel{right:66px}#toast,#metrics{top:8px;left:10px;right:70px;pointer-events:none}button,a,select{font:inherit;color:inherit;background:#303238;border:0;padding:3px 6px;min-height:28px;border-radius:5px;white-space:nowrap}button[aria-pressed=true]{background:#495675}button:disabled{opacity:.4}.header,footer,.row{display:flex;align-items:center;gap:4px}.header,footer,.notice{flex:none}.header{touch-action:none}.header button{min-height:30px}.header button:nth-child(-n+3){flex:1;min-width:0}.header button:nth-child(n+4){width:30px;padding:0}.header button{font-weight:600}.row{flex-wrap:wrap;margin:1px 0}.row>span:first-child{flex:1;min-width:0}main{flex:1;overflow:auto;min-height:0;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#555 transparent}footer>button{flex:1;min-width:0;padding:3px;font-size:12px}footer>.row{flex-wrap:nowrap;margin:0}footer>.row button{padding:3px 5px}footer>button.primary{background:#e9edff;color:#171a25}footer:has(>.row)>button.primary{flex:2}footer>button.primary:disabled{opacity:.4}footer button{min-height:32px}.notice{display:flex;align-items:center;gap:4px;font-size:11px;color:#bdc7e5;min-width:0}.notice span{flex:1;min-width:0;overflow:auto;white-space:nowrap}.notice button{min-height:22px;padding:2px 8px;font-size:11px}.strip{display:flex;gap:3px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:thin;scrollbar-color:#555 transparent;padding:2px 0}.tile{flex:0 0 max(30px,calc((100% - 24px)/9));min-width:0;padding:2px;font-size:11px}.tile img{display:block;width:100%;height:70px;object-fit:contain;background:#23252b}.tile.active{outline:2px solid #a8b7e3;outline-offset:-2px}.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;font-size:12px}.stat{background:#292c32;padding:4px;min-width:0;display:flex;flex-direction:column}.stat small{white-space:normal;line-height:1.15}.stat b{white-space:nowrap}.stat.missing{color:#b6bac4;background:#25272c}p,details{white-space:pre-wrap;overflow-wrap:anywhere;margin:2px 0}section{padding:2px 0;border-bottom:1px solid #444}section .row{gap:3px}section .row button{min-height:26px}section .row>span{min-width:54px}a{display:block;white-space:normal}small{font-size:11px;color:#cfd3df}.taskrow{display:flex;align-items:center;gap:3px;min-height:30px;border-bottom:1px solid #383a40}.taskrow>span{flex:1;min-width:0;font-weight:500;font-size:12px}.taskrow small{font-size:11px;max-width:35%;overflow-wrap:anywhere;line-height:1.15}.taskrow>span{overflow-wrap:anywhere}.taskrow button{font-size:11px;padding:3px 4px;min-height:28px;flex:none}.strip{scrollbar-width:thin}.detail{font-size:11px;color:#e5bcb3;max-height:26px;overflow:auto}'),sheet,launcher,toast,reelMetrics);
 let swipe=null;sheet.addEventListener('pointerdown',e=>{if(e.target.closest('.header'))swipe=e.clientY});sheet.addEventListener('pointerup',e=>{if(swipe!=null&&e.clientY-swipe>45)closeSheet();swipe=null});sheet.addEventListener('pointercancel',()=>swipe=null);
 const on=(e,n,f,capture=false)=>e.addEventListener(n,f,{signal:listeners.signal,capture});on(window,'scroll',e=>{if(!e.composedPath().includes(uiHost))scheduleEnsure()},true);on(window,'resize',scheduleEnsure);on(window,'popstate',scheduleEnsure);on(document,'visibilitychange',()=>{scheduleEnsure();pump()});
 obs=new MutationObserver(rs=>{if(rs.some(r=>!ownNode(r.target)&&(r.type!=='childList'||[...r.addedNodes,...r.removedNodes].some(n=>!ownNode(n)))))scheduleEnsure()});obs.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['href','datetime']});let route=routeSignature();every(()=>{const n=routeSignature();if(n!==route){route=n;scheduleEnsure()}},700);every(()=>{if(autoLookup||!sheet.hidden)scheduleEnsure()},30000);restoreDir();ensureCards()
}
function destroy(){if(destroyed)return;destroyed=true;listeners.abort();obs?.disconnect();for(const c of controllers)c.abort();for(const t of timers)clearTimeout(t);for(const t of intervals)clearInterval(t);for(const j of [...jobs])j();queue.length=0;for(const f of researchCancels.values())f();researchCancels.clear();batchRecords.clear();screenAlbums.clear();verifiedCache.clear();clearPreparedDownloads();uiHost?.remove();document.getElementById('ri98-style')?.remove();document.querySelectorAll('.ri98-card-ui').forEach(e=>{e.parentElement.classList.remove('ri98-host');e.remove()});if(window[K]===runtime)delete window[K];if(window.__RI_ACTIVE===runtime)delete window.__RI_ACTIVE}
const runtime={version:V,ready:false,scan:resolveCurrent,open:()=>openSheet(),close:closeSheet,destroy,saveVideo,saveAudio,saveImage,savePhoto,saveCarousel,saveVideoSet,metrics:()=>metricStore};
window[K]=runtime;window.__RI_ACTIVE=runtime;
try{ui();runtime.ready=true;document.getElementById('__ri_update_btn')?.style.setProperty('display','none','important')}catch(e){destroy();throw e}
})();
