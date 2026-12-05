(()=>{
'use strict';
const K='__RISAVE100',V='1.1.0';
const BRIDGE_URL='https://raw.githack.com/sunsee83/open_lab/403e631f2c684c9f789d266924312a0f9bd92b65/bookmarklets/instagram/bridge-stable.svg';
const OCR_SEQUENCE_URL='https://raw.githack.com/sunsee83/open_lab/4fb197d397c41495517af46b5155212955594c6c/bookmarklets/instagram/bridge-stable.svg';
const DB='ri-bookmarklet',STORE='handles',DIRKEY='instagram-download-dir',MODEKEY='riSaveMode',DATAKEY='riMetricsV1';
try{window.__RI_ACTIVE?.destroy?.()}catch{}
// Older versions are disposed through __RI_ACTIVE above.
let sheet,uiHost,launcher,toast,obs,reelMetrics,dirHandle=null,current=null,pin=null,locked=null;
let overlay=readStorage('riOverlay')!=='off',autoLookup=readStorage('riAutoLookup')==='on';
let saveMode=readStorage(MODEKEY)||'default',sheetMode='compact',sheetView='content',detailTab='media',ensureQueued=false,routeTick='';
const cache=new Map(),metricStore=readJson(DATAKEY,{}),queue=[],pending=new Set();
const inFlight=new Map(),failures=new Map(),controllers=new Set(),timers=new Set(),intervals=new Set(),jobs=new Set(),apiTasks=[];
const CACHE_MS=600000,RETRY_MS=30000;
let accountMetricIndex=null;const nativeReadAt=new Map();
let apiBlockedUntil=0,saveJob=false;const preparedDownloads=new Map(),folderIssues=new Map();let dirRevision=0;let dirWrites=Promise.resolve();
let slideSelection=null,ocrSelection=null,screenAlbum=null,videoSelection=null;
let textFormat=readStorage('riTextFormat')==='json'?'json':'txt';
let saveScope=null,surfaceGeneration=0;const infoActivities=Object.create(null),batchRecords=new Map();
function sheetBody(){return sheet?.querySelector('.ri98-body,.ri98-pick-scroll')}
function sheetKey(){return [sheetView,detailTab,currentId()?.code||''].join(':')}
let destroyed=false,frameId=0,scanEpoch=0,apiActive=0,storageWarning=false;
const researchStore=readJson('riResearchV1',{}),researchBusy=new Set();
const SAVE_HISTORY_KEY='riSaveHistoryV1',saveHistory=readJson(SAVE_HISTORY_KEY,{}),PREPARED_LIMIT=256*1024*1024;
const MULTI_KEY='riMultiDownload';let multiDownload=readStorage(MULTI_KEY)==='individual'?'individual':'zip';
let workers=0,surfaceFrame=null,renderTarget;
const activity={kind:'',state:'idle',message:'',detail:''};
const safe=s=>String(s||'x').normalize('NFKC').replace(/[\\/:*?"<>|\s]+/g,'_').replace(/^_+|_+$/g,'').slice(0,40)||'x';
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const err=e=>`${e?.name||'Error'}: ${e?.message||e||''}`;
const dlIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11m0 0 4-4m-4 4-4-4M5 18v2h14v-2"/></svg>';
const metricDefs=[['views','조회'],['likes','좋아요'],['comments','댓글'],['reposts','재게시'],['shares','공유'],['er','반응률'],['growth','24시간 변화'],['multiple','기존 게시물 대비'],['date','게시일']];

function readStorage(key){try{return localStorage.getItem(key)}catch{return null}}
function writeStorage(key,value){try{localStorage.setItem(key,value);return true}catch(e){if(!storageWarning){storageWarning=true;queueMicrotask(()=>notify('저장공간에 기록하지 못했습니다. 데이터 내보내기를 사용하세요.'))}return false}}
function abortError(message='작업 취소'){return new DOMException(message,'AbortError')}
function live(){if(destroyed)throw abortError('저장 도구가 꺼졌어요.')}
function later(fn,ms){const id=setTimeout(()=>{timers.delete(id);if(!destroyed)fn()},ms);timers.add(id);return id}
function every(fn,ms){const id=setInterval(()=>{if(!destroyed)fn()},ms);intervals.add(id);return id}
function freshModel(code){const m=cache.get(code);return m&&Date.now()-m.fetchedAt<CACHE_MS?m:null}
function setHtml(el,html){if(el&&el.__riHtml!==html){el.innerHTML=html;el.__riHtml=html}}
function ownNode(node){const el=node?.nodeType===1?node:node?.parentElement;return !!el?.closest?.('[data-ri-owned],.ri98-card-ui,.ri98-feed,#ri98-sheet,#ri98-reel-metrics,#ri98-launcher,#ri98-toast,#ri98-style,#__ri_update_btn')}
function onMutations(records){if(destroyed)return;const relevant=records.some(r=>!ownNode(r.target)&&(r.type==='attributes'||r.type==='characterData'||[...r.addedNodes,...r.removedNodes].some(n=>!ownNode(n))));if(relevant)scheduleEnsure()}
async function request(url,options,read,timeout=20000){live();const c=new AbortController();controllers.add(c);const timer=setTimeout(()=>c.abort(new DOMException('요청 시간초과','TimeoutError')),timeout);try{const r=await fetch(url,{...options,signal:c.signal});if(!r.ok){const e=Error(`HTTP ${r.status}`);e.status=r.status;throw e}const result=await read(r);live();return result}finally{clearTimeout(timer);controllers.delete(c)}}
function apiTask(fn){live();return new Promise((ok,no)=>{apiTasks.push({fn,ok,no});pumpApi()})}
function pumpApi(){while(!destroyed&&apiActive<2&&apiTasks.length){const task=apiTasks.shift();apiActive++;Promise.resolve().then(task.fn).then(task.ok,task.no).finally(()=>{apiActive--;pumpApi()})}}
function mediaIdentity(x){return String(x?.code||x?.shortcode||x?.short_code||'')}
function validItem(x,code){if(!x||typeof x!=='object'||Array.isArray(x))return false;const id=mediaIdentity(x);if(!id||id!==code)return false;return !!(videoUrl(x)||imageUrl(x)||childItems(x).length)}
function observedTime(value){if(value==null||value==='')return 0;const n=Number(value);const t=Number.isFinite(n)?(n<1e12?n*1000:n):Date.parse(value);return Number.isFinite(t)&&t>0?t:0}
function nativeText(root){if(!root)return '';const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let text='',n;while((n=walker.nextNode()))if(!ownNode(n))text+=' '+n.textContent;return text}
function cleanCount(text){const s=String(text||'').trim().replace(/,/g,'');const m=s.match(/^(\d+(?:\.\d+)?)\s*(억|만|천|[KkMm])?$/);if(!m)return undefined;const units={억:1e8,만:1e4,천:1e3,k:1e3,m:1e6};const n=Number(m[1])*(units[(m[2]||'').toLowerCase()]||1);return Number.isFinite(n)?Math.round(n):undefined}
function capturedModel(){const id=currentId();if(!id?.code||current?.code!==id.code)throw Error('현재 콘텐츠를 확인한 뒤 다시 저장해주세요');return current}
function snapshotValid(x){return x&&x.source==='api'&&Number.isFinite(x.t)&&Number.isFinite(x.v)&&x.v>=0}
function captureCaption(m){
 const c=m.item?.caption,edges=m.item?.edge_media_to_caption?.edges;
 if(c==null&&!Array.isArray(edges))return;
 const text=typeof c==='string'?c:typeof c?.text==='string'?c.text:typeof edges?.[0]?.node?.text==='string'?edges[0].node.text:Array.isArray(edges)&&!edges.length?'':null;
 if(text===null)return;
 const r=researchStore[m.code]||{};
 if(r.caption===text&&r.captionSource!=='screen'&&Array.isArray(r.hashtags)&&Array.isArray(r.mentions))return;
 researchStore[m.code]={...r,caption:text,captionSource:'original',hashtags:[...new Set(text.match(/#[\p{L}\p{N}_]+/gu)||[])],mentions:[...new Set(text.match(/@[A-Za-z0-9_.]+/g)||[])],updatedAt:Date.now()};
 saveResearch();
}
function saveResearch(){writeStorage('riResearchV1',JSON.stringify(researchStore))}

function boxHeader(v,pos,end,available=v.byteLength){
 if(pos+8>Math.min(end,available))throw Error('잘린 MP4 box');
 let size=v.getUint32(pos),head=8;
 if(size===1){if(pos+16>Math.min(end,available))throw Error('잘린 MP4 box');size=v.getUint32(pos+8)*4294967296+v.getUint32(pos+12);head=16}else if(!size)size=end-pos;
 if(!Number.isSafeInteger(size)||size<head||pos+size>end)throw Error('잘못된 MP4 box 크기');
 return {type:String.fromCharCode(...new Uint8Array(v.buffer,v.byteOffset+pos+4,4)),size,head};
}
function moovTracks(buffer){const v=new DataView(buffer),tracks=new Set();function walk(start,end,path=[]){for(let p=start;p<end;){const b=boxHeader(v,p,end),next=[...path,b.type];if(b.type==='hdlr'&&path.join('/')==='trak/mdia'&&b.size>=b.head+12){const kind=String.fromCharCode(...new Uint8Array(buffer,p+b.head+8,4));tracks.add(kind)}else if(['trak','mdia'].includes(b.type))walk(p+b.head,p+b.size,next);p+=b.size}}walk(0,v.byteLength);return tracks}
async function inspectMp4(blob){
 let ftyp=false,mdat=false,tracks=new Set();
 for(let p=0;p<blob.size;){
  const v=new DataView(await blob.slice(p,p+16).arrayBuffer()),{type,size,head}=boxHeader(v,0,blob.size-p);
  if(type==='ftyp'&&size>=16)ftyp=true;
  if(type==='mdat'&&size>head)mdat=true;
  if(type==='moov'){if(size>8*1024*1024)throw Error('MP4 메타데이터가 너무 큽니다');tracks=moovTracks(await blob.slice(p+head,p+size).arrayBuffer())}
  p+=size;
 }
 if(!ftyp||!mdat||!tracks.size)throw Error('MP4 미디어 구조를 확인할 수 없습니다');
 return {video:tracks.has('vide'),audio:tracks.has('soun')};
}
async function imageType(blob){const b=new Uint8Array(await blob.slice(0,32).arrayBuffer());if(b[0]===255&&b[1]===216&&b[2]===255)return 'jpg';if(b[0]===137&&String.fromCharCode(...b.slice(1,4))==='PNG')return 'png';if(String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP')return 'webp';if(String.fromCharCode(...b.slice(4,8))==='ftyp'&&/avif|avis/.test(String.fromCharCode(...b.slice(8))))return 'avif';throw Error('지원되는 원본 이미지 형식이 아닙니다')}
async function verifiedMedia(m,video=false,cover=false){
 let last=Error(video?'소리 포함 원본 영상 URL 없음':'이미지 주소 없음');
 for(let pass=0;pass<2;pass++){
  const urls=video?[...videoVersions(m.item).map(x=>x.url),m.item?.video_url]:cover?[explicitCover(m.item)]:imageCandidates(m.item).map(x=>x.url);
  let expired=false;
  for(const url of [...new Set(urls.filter(Boolean))].slice(0,video?4:3)){
   try{
    const x=await fetchMedia(url);
    return {...x,suffix:await verifiedSuffix(x.blob,video)};
   }catch(e){if(e.name==='AbortError')throw e;last=e;if([401,403,404].includes(e.status))expired=true}
  }
  if(pass||!expired||!m.code)break;m=await resolve(m.code,m.kind,true);
 }
 throw last;
}
async function verifiedSuffix(blob,video){
 if(!video)return imageType(blob);
 const tracks=await inspectMp4(blob);if(!tracks.video||!tracks.audio)throw Error('영상과 오디오 트랙이 함께 있는 MP4를 찾지 못했습니다');return 'mp4';
}
function verifiedVideo(m){return verifiedMedia(m,true)}
function setMultiDownload(mode){if(!['zip','individual'].includes(mode)||saveJob)return;multiDownload=mode;writeStorage(MULTI_KEY,mode);renderSheet()}
function bufferedDestination(dest){return dest.kind==='default'||dest.kind==='archive'}
function batchVerb(dest){return dest.kind==='archive'?'준비':dest.kind==='default'?'다운로드 요청':'저장'}
function batchResultLabel(dest){return dest.kind==='archive'?'받기 준비됨':dest.kind==='default'?'다운로드 요청':'저장 완료'}
function batchDestination(name){return destination(name,true)}
function batchFailure(done,total,errors,dest){const issue=folderIssueFor(saveScope?.code||currentId()?.code);if(issue)issue.unprepared=errors.filter(x=>!x?.stage).length;const e=Error(`${total}개 중 ${done}개 ${dest?batchVerb(dest):saveMode==='default'?'다운로드 요청':'저장'}, ${total-done}개 실패${errors[0]?': '+(errors[0].message||errors[0]):''}`);e.name='PartialSaveError';e.done=done;e.failed=total-done;return e}
function researchRecord(){const code=currentId()?.code;return code?researchStore[code]||{}:{}}
function researchButton(action,label,disabled=false){return `<button data-a="${action}" ${disabled?'disabled':''}>${label}</button>`}

function normalizedComment(c){const text=String(c?.text||'').slice(0,20000);if(!text)return null;return {id:String(c.pk||c.id||''),username:String(c.user?.username||''),text,createdAt:observedTime(c.created_at),replies:(Array.isArray(c.preview_child_comments)?c.preview_child_comments:Array.isArray(c.child_comments)?c.child_comments:[]).filter(x=>x&&typeof x==='object').map(x=>({id:String(x.pk||x.id||''),username:String(x.user?.username||''),text:String(x.text||'').slice(0,20000)})).filter(x=>x.text),replyCount:scalarNum(c.child_comment_count)}}
function commentKey(row){return row.id||row.username+':'+row.text}
function researchActivity(code,kind,state,message='',detail=''){
 if(destroyed||currentId()?.code!==code)return;
 const previous=infoActivities[kind],status={kind,state,message,detail};
 if(state==='idle')delete infoActivities[kind];else infoActivities[kind]=status;
 renderProgress(status,previous?.state==='running');
}
function collectScreenComments(id){const root=targetRoot(id),rows=[];if(root)for(const el of root.querySelectorAll('[data-testid="comment"],[data-testid="comment-row"],[data-comment-id]')){if(ownNode(el))continue;const text=el.querySelector('[data-testid="comment-text"],[data-comment-text]')?.textContent?.trim(),user=el.querySelector('a[href]')?.getAttribute('href')?.match(/^\/([\w.]+)\/$/)?.[1];if(text&&user)rows.push({id:el.getAttribute('data-comment-id')||'',username:user,text,replies:[]})}if(!rows.length){researchActivity(id.code,'comments','error','화면 댓글 없음','댓글을 연 뒤 다시 수집하거나 게시물 정보를 확인하세요.');return}const rec=researchStore[id.code]||(researchStore[id.code]={}),seen=new Map((rec.comments?.rows||[]).map(x=>[commentKey(x),x]));for(const row of rows)if(!seen.has(commentKey(row)))seen.set(commentKey(row),row);rec.comments={rows:[...seen.values()],hasMore:true,source:'screen',replyCoverage:'화면에 표시된 댓글만',fetchedAt:Date.now()};saveResearch();researchActivity(id.code,'comments','success','화면 댓글 '+rows.length+'개 확인','전체 댓글 및 답글 미확인')}
async function collectComments(){
 const id0=currentId(),m=currentModel();if(!id0?.code)throw Error('게시물을 먼저 선택해주세요.');const code=id0.code,key=code+':comments';if(researchBusy.has(key))return;if(!m||!/^\d+$/.test(String(m.item?.pk||m.item?.id||'').split('_')[0]))return collectScreenComments(id0);
 researchBusy.add(key);const rec=researchStore[code]||(researchStore[code]={}),old=rec.comments;
 const seen=new Map(),cursors=new Set();let next='',hasMore=false,error='';
 try{
  const id=String(m.item.pk||m.item.id||'').split('_')[0];if(!/^\d+$/.test(id))throw Error('이 게시물에서 댓글을 가져올 수 없어요.');
  researchActivity(code,'comments','running','댓글을 가져오는 중');
  for(let page=0;page<10;page++){
   const j=await sameOriginJson('/api/v1/media/'+id+'/comments/?can_support_threading=true&permalink_enabled=false&count=50'+(next?'&min_id='+encodeURIComponent(next):''));
   if(!Array.isArray(j.comments))throw Error('댓글 응답을 확인할 수 없어요.');
   for(const item of j.comments){const row=normalizedComment(item);if(row&&!seen.has(commentKey(row)))seen.set(commentKey(row),row);if(seen.size>=500)break}
   hasMore=!!(j.has_more_comments||j.has_more_headload_comments)||seen.size>=500;next=String(j.next_min_id||'');
   if(!hasMore||seen.size>=500)break;
   if(!next||cursors.has(next)){error='다음 댓글 페이지를 가져오지 못했어요.';break}cursors.add(next);live();
  }
 }catch(e){if(e.name==='AbortError'){researchActivity(code,'comments','idle');throw e}error=e.message}
 finally{researchBusy.delete(key)}
 if(destroyed)return;
 const fresh=seen.size;
 if((error||hasMore)&&old)for(const row of old.rows||[])if(seen.size<500&&!seen.has(commentKey(row)))seen.set(commentKey(row),row);
 const rows=[...seen.values()],partial=error||hasMore;
 rec.comments={rows,hasMore:!!partial,error,received:fresh,fetchedAt:Date.now(),replyCoverage:'API 미리보기 답글'};
 saveResearch();
 researchActivity(code,'comments',error?'error':'success',error?(rows.length?'댓글 일부만 가져왔어요.':'댓글을 가져오지 못했어요.'):'댓글 '+rows.length+'개 확인',error?(old&&rows.length?'이전에 가져온 댓글은 그대로 남겨뒀어요.':'잠시 뒤 다시 시도해주세요.'):(hasMore?'아직 가져오지 않은 댓글이 있을 수 있어요.':''));
 if(currentId()?.code===code)renderSheet();
}

function parseTime(s){const parts=String(s).replace(',','.').split(':').map(Number);if(parts.some(x=>!Number.isFinite(x)))return null;return parts.reduce((n,x)=>n*60+x,0)}
function normalizeResearchResult(kind,result){if(!result||typeof result!=='object'||typeof result.text!=='string'||result.text.length>100000)throw Error('인식 결과 형식 또는 크기 오류');const text=result.text;const out={text,source:String(result.source||'import').slice(0,60),at:Date.now()};if(kind==='stt'){out.chunks=(result.chunks||[]).slice(0,2000).map(x=>{const stamp=x.timestamp||[x.start,x.end],num=v=>v==null?null:Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;return {start:num(stamp[0]),end:num(stamp[1]),text:String(x.text||'').slice(0,10000)}});out.language=String(result.language||'').slice(0,30)}else{out.frames=(result.frames||[]).slice(0,60).map(x=>({time:x.time==null?null:Math.max(0,Number(x.time)||0),text:String(x.text||'').slice(0,10000),width:Number(x.width)||0,height:Number(x.height)||0,lines:(x.lines||[]).slice(0,300).map(l=>({text:String(l.text||'').slice(0,2000),confidence:Number(l.confidence)||0,bbox:l.bbox&&['x0','y0','x1','y1'].every(k=>Number.isFinite(l.bbox[k]))?l.bbox:null}))}));out.coverage=String(result.coverage||'가져온 결과').slice(0,200)}return out}
function parseResearchFile(kind,text,name){if(text.length>1000000)throw Error('1MB 이하 결과 파일을 선택해주세요');if(/\.json$/i.test(name)){const j=JSON.parse(text);return normalizeResearchResult(kind,Array.isArray(j)?{text:j.map(x=>x.text||'').join('\n'),[kind==='stt'?'chunks':'frames']:j}:j)}if(kind==='stt'){const chunks=[];const re=/(\d{1,2}:\d{2}(?::\d{2})?[.,]\d+)\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?[.,]\d+)[^\n]*\n([\s\S]*?)(?=\n\s*\n|$)/g;let m;while((m=re.exec(text)))chunks.push({start:parseTime(m[1]),end:parseTime(m[2]),text:m[3].replace(/<[^>]*>/g,'').trim()});if(!chunks.length&&/\.(srt|vtt)$/i.test(name))throw Error('자막 시간이나 문장을 읽지 못했어요. SRT 또는 VTT 파일을 확인해주세요.');return normalizeResearchResult(kind,{text:chunks.length?chunks.map(x=>x.text).join('\n'):text.trim(),chunks})}return normalizeResearchResult(kind,{text:text.trim(),frames:[]})}
function importResearch(kind){const m=currentId();if(!m?.code)throw Error('게시물을 먼저 선택해주세요.');const key=m.code+':'+kind;if(researchBusy.has(key))throw Error('인식이 끝난 뒤 결과 파일을 가져올 수 있어요.');const input=document.createElement('input');input.type='file';input.hidden=true;input.accept='.txt,.srt,.vtt,.json';input.setAttribute('data-ri-owned','');input.onchange=async()=>{try{const f=input.files?.[0];if(!f)return;const result=parseResearchFile(kind,await f.text(),f.name);live();if(researchBusy.has(key))throw Error('인식이 끝난 뒤 다시 가져와주세요.');if(!result.text.trim())throw Error('이 파일에 가져올 글자가 없어요. 기존 결과는 그대로 남겨뒀어요.');const record=researchStore[m.code]||(researchStore[m.code]={});record[kind]=result;if(kind==='ocr'){delete record.ocrBatch;delete record.ocrLegacy}saveResearch();if(currentId()?.code===m.code)researchActivity(m.code,kind,'success','결과 파일을 가져왔어요.');}catch(e){if(e.name!=='AbortError'&&currentId()?.code===m.code)notify(e.message)}finally{input.remove()}};input.oncancel=()=>input.remove();document.documentElement.appendChild(input);input.click()}
function researchTarget(kind){const m=currentModel();if(m&&(kind!=='ocr'||m.type!=='carousel'||m.children?.length>0&&m.children.length===expectedSlides(m))&&researchMedia(m,kind))return m;return screenResearchModel()}
function screenResearchModel(){const v=visibleMedia();return v?{code:v.code,kind:currentId()?.kind,screen:true,type:v.video?'video':'photo',item:v.video?{video_url:v.url,is_video:true}:{display_url:v.url}}:null}
function researchMedia(m,kind){
 if(!m)return null;
 const items=m.type==='carousel'?(m.children||[]):[m.item];
 return kind==='ocr'?(items[0]||null):items.find(x=>isVideo(x)&&(dash(x)||videoUrl(x)))||null;
}
function ocrPlan(m,selection=null){
 if(m?.type!=='carousel'||!m.children?.length)throw Error('여러 장 게시물을 다시 확인해주세요.');
 const total=expectedSlides(m);if(m.children.length!==total||total>100)throw Error('전체 사진 목록을 확인할 수 없어요.');
 return carouselIndexes(total,selection).map(index=>{const child=m.children[index],identity=slideFingerprint(child);if(!identity)throw Error((index+1)+'번 항목을 식별할 수 없어요.');return {index,identity,child,mediaType:isVideo(child)?'video':'photo'}})
}
function matchingOcrRows(m,record){
 if(!record||record.total!==expectedSlides(m))return [];
 return (record.rows||[]).filter(row=>Number.isInteger(row.index)&&row.identity&&row.identity===slideFingerprint(m.children?.[row.index]))
}
function mergeOcrSlide(m,plan,result,error=''){
 const r=researchStore[m.code]||(researchStore[m.code]={}),rows=matchingOcrRows(m,r.ocrBatch),previous=rows.find(x=>x.index===plan.index);
 if(!r.ocrBatch&&r.ocr?.text)r.ocrLegacy=r.ocr;
 const row={index:plan.index,identity:plan.identity,mediaType:plan.mediaType,state:error?'failed':'done',error:String(error||'').slice(0,300),result:result||previous?.result||null,at:Date.now()};
 const next=rows.filter(x=>x.index!==row.index).concat(row).sort((a,b)=>a.index-b.index);
 r.ocrBatch={total:expectedSlides(m),rows:next,at:Date.now()};
 const good=next.filter(x=>x.state==='done'),failed=next.filter(x=>x.state==='failed');
 const text=next.filter(x=>x.result?.text).map(x=>'['+(x.index+1)+'번 '+(x.mediaType==='video'?'영상':'사진')+(x.state==='failed'?' · 이전 인식 결과':'')+']\n'+x.result.text).join('\n\n');
 r.ocr={text,frames:[],coverage:good.length+'/'+r.ocrBatch.total+'개 인식 · '+failed.length+'개 실패',source:'tesseract-carousel-local',at:Date.now()};
 saveResearch();return r.ocrBatch;
}
function openResearchSession(kind,sequence=false){
 const bridge=sequence?OCR_SEQUENCE_URL:BRIDGE_URL,origin=new URL(bridge).origin,token=[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');
 const w=window.open(bridge+'?mode=research'+(sequence?'&sequence=1':'')+'&origin='+encodeURIComponent(location.origin)+'#'+token,'_blank','width=440,height=360');
 if(!w)throw Error('분석 창을 허용해주세요.');
 let ready=false,seq=0,pending=null,closed=false,timer,readyOk,readyNo;
 const readiness=new Promise((ok,no)=>{readyOk=ok;readyNo=no});readiness.catch(()=>{});
 const fail=e=>{if(closed)return;closed=true;clearTimeout(timer);readyNo(e);if(pending){const p=pending;pending=null;clearTimeout(p.timer);p.no(e)}};
 const on=e=>{
  const d=e.data;if(closed||e.origin!==origin||e.source!==w||!d||d.token!==token)return;
  if(d.type==='RI_RESEARCH_READY'){if(sequence&&d.sequence!==1)return fail(Error('인식 창 업데이트 실패'));ready=true;clearTimeout(timer);readyOk();return}
  if(!pending||sequence&&d.seq!==pending.seq)return;
  if(d.type!=='RI_RESEARCH_ERROR'&&!(d.type==='RI_RESEARCH_RESULT'&&d.kind===kind))return;
  const p=pending;pending=null;clearTimeout(p.timer);
  try{if(d.type==='RI_RESEARCH_ERROR')throw Error(String(d.error||'인식 실패').slice(0,300));p.ok(normalizeResearchResult(kind,d.result))}catch(e){p.no(e)}
 };
 const cancel=()=>fail(abortError('분석 창 닫힘')),poll=setInterval(()=>{if(w.closed)cancel()},500);
 timer=setTimeout(()=>fail(Error('분석 창을 열지 못했어요.')),30000);
 addEventListener('message',on);jobs.add(cancel);
 return {async recognize(blob,mediaType){
  await readiness;if(closed||w.closed)throw abortError('분석 창 닫힘');if(pending)throw Error('인식 진행 중');
  return new Promise((ok,no)=>{const n=++seq;pending={seq:n,ok,no,timer:setTimeout(()=>fail(Error('인식 시간초과')),10*60000)};
   try{w.postMessage({type:'RI_RESEARCH_INPUT',token,kind,...(sequence?{seq:n}:{}),blob,mediaType},origin)}catch(e){fail(e)}
  });
 },isClosed:()=>closed||w.closed,dispose(){if(sequence&&!closed&&ready)try{w.postMessage({type:'RI_RESEARCH_FINISH',token},origin)}catch{}fail(abortError());clearInterval(poll);removeEventListener('message',on);jobs.delete(cancel);try{w.close()}catch{}}};
}

async function ocrSlideBlob(m,plan){
 const child=plan.child;
 if(plan.mediaType==='photo')return (await verifiedImage({item:child,code:''})).blob;
 const x=await fetchMedia(videoUrl(child));const tracks=await inspectMp4(x.blob);if(!tracks.video)throw Error('영상 트랙을 확인하지 못했어요.');return x.blob
}
function runCarouselOcr(selection=null){return runResearch('ocr',selection)}
function ocrFailedIndexes(m){return matchingOcrRows(m,researchStore[m.code]?.ocrBatch).filter(x=>x.state==='failed').map(x=>x.index)}
function openOcrPick(){const m=capturedModel();ocrPlan(m);ocrSelection={code:m.code,indexes:new Set(m.children.map((_,i)=>i))};navigateSheet('ocr-pick','panel')}
function ocrPickHtml(){return slidePickerHtml(true)}
function carouselOcrCard(m,r,busy){
 const complete=m.children?.length===expectedSlides(m)&&m.children?.length>0,failed=ocrFailedIndexes(m);
 return actionsHtml([['ocr-all','전체 글자 인식',busy||!complete],['ocr-pick','골라 인식',busy||!complete],...(failed.length?[['ocr-retry','실패 '+failed.length+'개 다시 인식',busy]]:[]),['import-ocr','가져오기',busy]])+
 (r.ocr?.coverage?panelText(r.ocr.coverage):'');
}
async function runResearch(kind,selection=null){
 const m=researchTarget(kind);if(!m||!researchMedia(m,kind))throw Error('분석할 화면 파일이 없습니다.');const key=m.code+':'+kind;if(researchBusy.has(key))return;
 const sequence=kind==='ocr'&&m.type==='carousel',plans=sequence?ocrPlan(m,selection):null;
 const item=researchMedia(m,kind),url=kind==='stt'?(dashAudio(dash(item))||videoUrl(item)):isVideo(item)?videoUrl(item):imageUrl(item);
 if(!sequence&&!url)throw Error('인식할 원본 파일 없음');
 const session=openResearchSession(kind,sequence);researchBusy.add(key);
 const label=kind==='stt'?'음성':'글자';let done=0,failed=0;
 researchActivity(m.code,kind,'running',label+' 인식 중'+(sequence?' · 0/'+plans.length:''));
 try{
  if(sequence){
   for(const plan of plans){
    live();if(session.isClosed())throw abortError('분석 창 닫힘');
    try{const result=await session.recognize(await ocrSlideBlob(m,plan),plan.mediaType);live();mergeOcrSlide(m,plan,result);done++}
    catch(e){if(e.name==='AbortError')throw e;live();mergeOcrSlide(m,plan,null,e.message||'인식 실패');failed++;if(session.isClosed())throw e}
    researchActivity(m.code,kind,'running',label+' 인식 '+(done+failed)+'/'+plans.length);
   }
  }else{
   const {blob}=await fetchMedia(url),result=await session.recognize(blob,isVideo(item)?'video':'photo');live();if(m.screen){result.coverage='현재 화면 파일 1개 · 원본 미확인';result.source=(result.source||kind)+'-screen'}
   (researchStore[m.code]||(researchStore[m.code]={}))[kind]=result;saveResearch();done=1;
  }
  researchActivity(m.code,kind,failed?'error':'success',done+'개 인식 완료'+(failed?' · '+failed+'개 실패':''));
 }catch(e){researchActivity(m.code,kind,e.name==='AbortError'?'idle':'error',label+' 인식 중단',e.message);if(e.name!=='AbortError'&&currentId()?.code===m.code)throw e}
 finally{session.dispose();researchBusy.delete(key);if(currentId()?.code===m.code)renderSheet()}
}
async function exportData(format){
 const name='RI_'+new Date().toISOString().slice(0,10)+'.'+format,chosen=destination(name);let text,type;
 if(format==='json'){text=JSON.stringify({version:V,exportedAt:new Date().toISOString(),metrics:metricStore,research:researchStore,saveHistory},null,2);type='application/json'}
 else{const cols=['shortcode','username','postedAt','views','likes','comments','reposts','shares','er','growth','multiple'];const cell=x=>{let s=String(x??'');if(/^[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};text='\uFEFF'+[cols,...Object.values(metricStore).map(r=>{const d=deriveMetric(r);return cols.map(k=>r[k]??d[k]??'')})].map(row=>row.map(cell).join(',')).join('\r\n');type='text/csv;charset=utf-8'}
 await saveBlob(new Blob([text],{type}),name,await chosen);
}

function readJson(k,f){try{const x=JSON.parse(readStorage(k)||'');return x&&typeof x==='object'&&!Array.isArray(x)?x:f}catch{return f}}
function writeMetrics(){writeStorage(DATAKEY,JSON.stringify(metricStore))}
function parseHref(h){try{const u=new URL(String(h||''),location.origin||'https://www.instagram.com');if(!/(^|\.)instagram\.com$/i.test(u.hostname))return null;const m=u.pathname.match(/^\/(?:[a-z0-9_.]+\/)?(reels?|p|tv)\/([A-Za-z0-9_-]+)\/?$/i);return m?{kind:/^reels?$/i.test(m[1])?'reel':m[1].toLowerCase(),code:m[2]}:null}catch{return null}}
function routeId(){try{return parseHref(location.pathname)}catch{return null}}
function pinnedId(){if(pin&&(pin.path!==routeSignature()||!pin.anchor?.isConnected||parseHref(pin.anchor.getAttribute('href'))?.code!==pin.id.code))pin=null;return pin?.id||null}
function targetId(){return pinnedId()||(surfaceFrame?surfaceFrame.id:routeId()||(/^\/reels\/?$/i.test(location.pathname)?streamReelId():feedTargetId()||gridTargetId()))||null}
function currentId(){if(renderTarget!==undefined)return renderTarget;if(locked&&locked.path!==routeSignature()){locked=null;pin=null}return locked?.id||targetId()}
function targetRoot(id=currentId()){if(!id?.code||pinnedId()?.code===id.code)return null;const r=routeId();if(locked?.id.code===id.code&&locked.root?.isConnected){const root=locked.root;if(root.tagName==='ARTICLE'&&(feedPostId(root,root.querySelector('video,img'))?.code===id.code||r?.code===id.code)||root.tagName!=='ARTICLE'&&(r?.code===id.code||streamReelId(root)?.code===id.code))return root}const feed=feedItems().find(x=>x.id.code===id.code);if(feed)return feed.article;if(r?.code===id.code){const articles=[...document.querySelectorAll('article')];return articles.find(a=>[...a.querySelectorAll('a[href]')].some(x=>parseHref(x.getAttribute('href'))?.code===id.code))||(id.kind==='reel'?currentReelRoot():null)||(articles.length===1?articles[0]:null)}if(id.kind==='reel'&&streamReelId()?.code===id.code)return currentReelRoot();return null}
function streamReelId(active=currentReelRoot()){if(!active)return null;const ids=[...new Map([...active.querySelectorAll('a[href]')].map(a=>parseHref(a.getAttribute('href'))).filter(id=>id?.kind==='reel').map(id=>[id.code,id])).values()];return ids.length===1?ids[0]:null}
function appId(){for(const s of document.querySelectorAll('script[type="application/json"]')){const m=(s.textContent||'').match(/"APP_ID":"?(\d+)"?/i);if(m)return m[1]}return'936619743392459'}
async function sameOriginJson(url){return apiTask(async()=>{if(Date.now()<apiBlockedUntil){const e=Error('인스타그램 요청 제한: 잠시 후 다시 확인하세요');e.status=429;throw e}try{return await request(url,{credentials:'include',cache:'no-store',headers:{'X-IG-App-ID':appId(),'Accept':'application/json'}},r=>r.json())}catch(e){if(e.status===429){apiBlockedUntil=Date.now()+120000;for(const id of queue.splice(0))pending.delete(id.code)}throw e}})}
function* objectWalk(root,keys,depth,arrays=false){
 const q=[[root,0]],seen=new Set();
 while(q.length){const [v,d]=q.shift();if(!v||typeof v!=='object'||seen.has(v)||d>depth)continue;seen.add(v);yield v;
  for(const k of keys){const child=v[k];if(!child||typeof child!=='object')continue;if(Array.isArray(child)){if(arrays)for(const x of child.slice(0,30))q.push([x,d+1])}else q.push([child,d+1])}
 }
}
function normalizeItem(x,code){for(const v of objectWalk(x,['data','graphql','xdt_api__v1__media__shortcode__web_info','xdt_shortcode_media','shortcode_media','items','node','media'],5,true))if(validItem(v,code))return v;return null}
function usernameOf(i){return i?.user?.username||i?.owner?.username||i?.owner?.user?.username||i?.username||'unknown'}
function childItems(i){if(Array.isArray(i?.carousel_media))return i.carousel_media;if(Array.isArray(i?.edge_sidecar_to_children?.edges))return i.edge_sidecar_to_children.edges.map(e=>e?.node).filter(Boolean);if(Array.isArray(i?.children))return i.children;return[]}
function expectedSlides(m){
 const item=m?.item,values=[m?.children?.length,childItems(item).length,item?.carousel_media_count,item?.edge_sidecar_to_children?.count];
 return Math.max(0,...values.map(Number).filter(n=>Number.isSafeInteger(n)&&n>0));
}
function mediaCandidates(primary,resources,extra=[]){
 const list=Array.isArray(primary)?primary:[],other=Array.isArray(resources)?resources.map(x=>({url:x.src,width:x.config_width||x.width,height:x.config_height||x.height})):[];
 return [...list,...other,...extra].filter(x=>x?.url).sort((a,b)=>(b.width||0)*(b.height||0)-(a.width||0)*(a.height||0));
}
function videoVersions(i){return mediaCandidates(i?.video_versions,i?.video_resources)}
function videoUrl(i){return videoVersions(i)[0]?.url||i?.video_url||''}
function imageCandidates(i){return mediaCandidates(i?.image_versions2?.candidates,i?.display_resources,i?.display_url?[{url:i.display_url,width:i.dimensions?.width,height:i.dimensions?.height}]:[])}
function imageUrl(i){return imageCandidates(i)[0]?.url||''}
function explicitCover(i){return i?.cover_frame_url||i?.cover_url||i?.clips_metadata?.cover_frame_url||i?.clips_metadata?.cover_media?.image_versions2?.candidates?.[0]?.url||''}
function isVideo(i){return !!(videoUrl(i)||i?.is_video||Number(i?.media_type)===2||/video|clips|reel/i.test(String(i?.product_type||i?.__typename||'')))}
function mediaType(i){const ch=childItems(i);if(ch.length>1||Number(i?.media_type)===8||/sidecar/i.test(String(i?.__typename||'')))return'carousel';return isVideo(i)?'video':'photo'}
function dash(i){return i?.video_dash_manifest||i?.dash_info?.video_dash_manifest||''}
function dashAudio(xml){if(!xml)return'';try{const doc=new DOMParser().parseFromString(xml,'application/xml'),xs=[...doc.querySelectorAll('Representation')].map(rep=>{const a=rep.closest('AdaptationSet'),mime=rep.getAttribute('mimeType')||a?.getAttribute('mimeType')||'',type=a?.getAttribute('contentType')||'',bw=+(rep.getAttribute('bandwidth')||0),url=rep.querySelector('BaseURL')?.textContent?.trim()||'';return{mime,type,bw,url}}).filter(x=>x.url&&(x.mime.startsWith('audio')||x.type==='audio'));return xs.sort((a,b)=>b.bw-a.bw)[0]?.url||''}catch{return''}}
function scalarNum(x){if(x&&typeof x==='object')x=x.count??x.value;if(x==null||typeof x==='boolean'||typeof x==='object'||String(x).trim()==='')return undefined;const n=Number(x);return Number.isFinite(n)&&n>=0?n:undefined}
function metricDeep(root,keys,code){
 const q=[[root,0]],seen=new Set(),branches=['metrics','statistics','insights','counts','clips_metadata','media','node'];
 while(q.length){const [v,d]=q.shift();if(!v||typeof v!=='object'||seen.has(v)||d>3||mediaIdentity(v)&&mediaIdentity(v)!==code)continue;seen.add(v);
  for(const k of keys){const n=scalarNum(v[k]);if(n!==undefined)return n}
  for(const k of branches)if(v[k]&&typeof v[k]==='object'&&!Array.isArray(v[k]))q.push([v[k],d+1]);
 }
}
function itemDate(item,code){const t=observedTime(item?.taken_at??item?.taken_at_timestamp??item?.date??item?.created_at??metricDeep(item,['taken_at','taken_at_timestamp','takenAt'],code));return t?new Date(t).toISOString().slice(0,10):''}
function metricFromItem(item,code,kind){const now=Date.now();return {shortcode:code,username:usernameOf(item),type:mediaType(item),kind,postedAt:itemDate(item,code),postedAtMs:observedTime(item?.taken_at??item?.taken_at_timestamp??item?.date??item?.created_at),apiAt:now,updatedAt:now,source:'api',views:metricDeep(item,['play_count','ig_play_count','video_play_count','video_view_count','view_count','clips_play_count','reel_view_count','media_view_count','views','plays'],code),likes:metricDeep(item,['like_count','likes_count','likes','likeCount','edge_media_preview_like','edge_liked_by'],code),comments:metricDeep(item,['comment_count','comments_count','comments','commentCount','edge_media_to_comment','edge_media_to_parent_comment'],code),reposts:metricDeep(item,['repost_count','reshare_count','reposts_count','reposts','repostCount'],code),shares:metricDeep(item,['share_count','shares_count','shareCount','send_count'],code)}}
function persistMetric(rec){
  if(destroyed||!rec?.shortcode)return null;
  const old=metricStore[rec.shortcode]||{shortcode:rec.shortcode},next=old.schema===2?{...old,sources:{...old.sources}}:{shortcode:rec.shortcode,schema:2,sources:{}};
  for(const k of ['username','type','kind','postedAt','postedAtMs','updatedAt','apiAt','nativeAt'])if(rec[k]!==undefined&&rec[k]!==''&&rec[k]!=='unknown'&&rec[k]!==0)next[k]=rec[k];
  for(const k of ['views','likes','comments','reposts','shares']){const n=scalarNum(rec[k]);if(n===undefined)continue;if(rec.source==='native'&&next[k]!==undefined&&next.sources[k]?.source!=='native')continue;next[k]=n;next.sources[k]={source:rec.source||'unknown',at:rec.apiAt||rec.nativeAt||Date.now()}}
  next.history=(Array.isArray(old.history)?old.history:[]).filter(snapshotValid).filter(x=>Date.now()-x.t<=14*86400000);
  if(rec.source==='api'&&scalarNum(rec.views)!==undefined){const now=Number(rec.apiAt)||Date.now(),last=next.history.at(-1);next.viewsAt=now;if(!last||now-last.t>=1800000||last.v!==rec.views)next.history.push({t:now,v:rec.views,source:'api'})}
  next.history=next.history.slice(-700);metricStore[rec.shortcode]=next;
  if(['username','type','views','postedAt','postedAtMs'].some(k=>old[k]!==next[k])||old.schema!==next.schema)accountMetricIndex=null;
  writeMetrics();return next;
}
function accountOwner(rec){const owner=String(rec?.username||'').toLowerCase();return owner==='unknown'?'':owner}
function publicationTime(rec){return Number(rec?.postedAtMs)||Date.parse(rec?.postedAt)||0}
function accountSamples(owner){
 if(!accountMetricIndex){
  accountMetricIndex=new Map();
  for(const rec of Object.values(metricStore)){
   const key=accountOwner(rec);
   if(rec?.schema!==2||!key||!(scalarNum(rec.views)>0)||!(publicationTime(rec)>0))continue;
   if(!accountMetricIndex.has(key))accountMetricIndex.set(key,[]);
   accountMetricIndex.get(key).push(rec);
  }
  for(const list of accountMetricIndex.values())list.sort((a,b)=>publicationTime(b)-publicationTime(a)||String(a.shortcode).localeCompare(String(b.shortcode)));
 }
 return accountMetricIndex.get(owner)||[];
}
function accountBaseline(rec){
 const owner=accountOwner(rec),type=rec?.type,views=scalarNum(rec?.views);
 if(!owner||!(views>0))return null;
 const peers=accountSamples(owner).filter(x=>x.shortcode!==rec.shortcode&&(!type||type==='unknown'||x.type===type)).slice(0,20);
 if(peers.length<5)return {count:peers.length,median:null,type:type||null};
 const values=peers.map(x=>Number(x.views)).sort((a,b)=>a-b),mid=Math.floor(values.length/2),median=values.length%2?values[mid]:(values[mid-1]+values[mid])/2;
 return {count:peers.length,median,type:type||null};
}
function metricObservation(rec,key){
 const x=rec?.sources?.[key],at=Number(x?.at||(key==='views'?rec?.viewsAt:0));
 return at>0&&at<=Date.now()&&['api','native'].includes(x?.source)?{at,source:x.source}:null;
}
function deriveMetric(rec){
 if(!rec)return {};const views=scalarNum(rec.views);let er,growth,multiple,erApprox=false;
 const at=Number(rec.viewsAt)||0,observations=['views','likes','comments','reposts'].map(k=>metricObservation(rec,k));
 if(views>0&&['likes','comments','reposts'].every(k=>scalarNum(rec[k])!==undefined)&&observations.every(Boolean)){
  const times=observations.map(x=>x.at);
  if(Math.max(...times)-Math.min(...times)<=CACHE_MS){er=(Number(rec.likes)+Number(rec.comments)+Number(rec.reposts))/views*100;erApprox=observations.some(x=>x.source==='native')}
 }
 let best=null,delta=Infinity;
 if(at>0&&at<=Date.now()&&Date.now()-at<CACHE_MS)for(const x of rec.history||[]){
  if(!snapshotValid(x)||x.v<=0)continue;
  const age=at-x.t;if(age<18*3600000||age>32*3600000)continue;
  const d=Math.abs(age-24*3600000);if(d<delta){delta=d;best=x}
 }
 if(best&&views>=best.v)growth=(views-best.v)/best.v*100;
 const baseline=accountBaseline(rec);
 if(baseline?.median>0)multiple=views/baseline.median;
 return {er,growth,multiple,erApprox,baseline,growthBaseline:growth===undefined?null:{views:best.v,at:best.t,hours:(at-best.t)/3600000}};
}
function fmtCount(v){if(v===undefined||v===null||v==='')return'';const n=Number(v);if(!Number.isFinite(n)||n<0)return'';if(n>=1e8)return`${(n/1e8).toFixed(n>=1e9?0:1).replace(/\.0$/,'')}억`;if(n>=1e4)return`${(n/1e4).toFixed(n>=1e5?0:1).replace(/\.0$/,'')}만`;if(n>=1e3)return`${(n/1e3).toFixed(n>=1e4?0:1).replace(/\.0$/,'')}K`;return String(Math.round(n))}
function fmtPct(v,sign=false){if(v===undefined||!Number.isFinite(Number(v)))return'';const n=Number(v),s=(sign&&n>0)?'+':'';return`${s}${(Math.abs(n)>=10?n.toFixed(1):n.toFixed(2)).replace(/0+$/,'').replace(/\.$/,'')}%`}
function fmtMul(v){return v!==undefined&&Number.isFinite(Number(v))&&Number(v)>0?`×${Number(v).toFixed(Number(v)>=10?1:2).replace(/0+$/,'').replace(/\.$/,'')}`:''}
function shortDate(v){return /^\d{4}-\d{2}-\d{2}/.test(String(v||''))?String(v).slice(5,10).replace('-','/'):''}

function elementLabels(el){return [...new Set([el.getAttribute('aria-label'),el.getAttribute('title'),...Array.from(el.querySelectorAll('svg'),x=>[x.getAttribute('aria-label'),x.querySelector('title')?.textContent]).flat()].filter(Boolean).map(x=>String(x).trim()))]}
function metricLabel(el){return elementLabels(el).join(' ')}
function actionCount(button){
 const nums=new Set(),add=t=>{const n=cleanCount(t);if(n!==undefined)nums.add(n)};
 add(nativeText(button));
 const label=metricLabel(button);for(const x of label.matchAll(/(?:^|\s)([\d,.]+\s*(?:억|만|천|[KkMm])?)(?=\s|$)/g))add(x[1]);
 let el=button;
 for(let depth=0;el&&depth<3;depth++,el=el.parentElement){
  const parent=el.parentElement;if(!parent)break;
  const controls=[...parent.querySelectorAll('button,[role="button"]')].filter(b=>!ownNode(b)&&metricLabel(b));
  if(controls.some(b=>b!==button&&!button.contains(b)&&!b.contains(button))){const next=el.nextElementSibling;if(!nums.size&&next&&!ownNode(next)&&!next.matches('button,[role="button"]')&&!next.querySelector('button,[role="button"],svg'))add(nativeText(next));break}
  add(nativeText(parent));for(const sibling of [el.nextElementSibling,el.previousElementSibling])if(sibling&&!ownNode(sibling)&&!sibling.matches('button,[role="button"]')&&!sibling.querySelector('button,[role="button"],svg'))add(nativeText(sibling));
  if(nums.size)break;
 }
 return nums.size===1?[...nums][0]:undefined
}
function buttonMetric(root,terms){if(!root)return undefined;const nums=new Set();for(const b of root.querySelectorAll('button,[role="button"]')){if(ownNode(b)||!terms.test(metricLabel(b)))continue;const n=actionCount(b);if(n!==undefined)nums.add(n)}return nums.size===1?[...nums][0]:undefined}
function nativeMetrics(root){
 if(!root)return {};const out={};
 for(const [key,terms] of [['likes',/(?:^|\s)(?:likes?|unlike|좋아요)(?:\s|$)/i],['comments',/(?:^|\s)(?:comments?|댓글)(?:\s|$)/i],['reposts',/(?:^|\s)(?:reposts?|재게시)(?:\s|$)/i],['shares',/(?:^|\s)(?:shares?|send|공유|보내기)(?:\s|$)/i]])out[key]=buttonMetric(root,terms);
 const t=Date.parse(root.querySelector('time[datetime]')?.getAttribute('datetime')||'');if(Number.isFinite(t)){out.postedAt=new Date(t).toISOString().slice(0,10);out.postedAtMs=t}
 return out;
}
function screenCaption(id,root){
 if(!root||!id?.code)return;
 const old=researchStore[id.code]||{};if(typeof old.caption==='string'&&old.captionSource!=='screen')return;
 let node=root.querySelector('[data-testid="post-caption"],[data-testid="caption"],[data-testid="post-caption-text"]');
 if(!node&&root.tagName==='ARTICLE'){const xs=[...root.querySelectorAll('h1')].filter(x=>!ownNode(x)&&!x.closest('button,a'));if(xs.length===1)node=xs[0]}
 if(!node||ownNode(node))return;const caption=node.textContent?.trim();if(!caption||caption===old.caption)return;
 researchStore[id.code]={...old,caption,captionSource:'screen',hashtags:[...new Set(caption.match(/#[\p{L}\p{N}_]+/gu)||[])],mentions:[...new Set(caption.match(/@[A-Za-z0-9_.]+/g)||[])],updatedAt:Date.now()};saveResearch()
}
function mergeNative(code,root,force=false){
 if(destroyed||!code||!root||ownNode(root))return;
 const now=Date.now(),old=metricStore[code]||{};
 if(!force&&now-(nativeReadAt.get(code)||0)<3000)return;
 nativeReadAt.delete(code);nativeReadAt.set(code,now);while(nativeReadAt.size>300)nativeReadAt.delete(nativeReadAt.keys().next().value);
 const n=nativeMetrics(root),patch={shortcode:code,nativeAt:now,source:'native'};
 for(const k of ['likes','comments','reposts','shares'])if(n[k]!==undefined&&(old[k]===undefined||old.sources?.[k]?.source==='native')&&old[k]!==n[k])patch[k]=n[k];
 if(n.postedAt&&!old.postedAt){patch.postedAt=n.postedAt;patch.postedAtMs=n.postedAtMs}
 if(Object.keys(patch).length>3)persistMetric(patch);
}
function screenSnapshot(id=currentId(),force=false){const root=targetRoot(id);if(root){mergeNative(id.code,root,force);screenCaption(id,root)}return root}
function embeddedItem(code){
 let budget=2500000,visited=0;
 for(const script of document.querySelectorAll('script[type="application/json"]')){
  const raw=script.textContent||'';if(raw.length>budget||!raw.includes('"'+code+'"'))continue;budget-=raw.length;
  let obj;try{obj=JSON.parse(raw)}catch{continue}
  const stack=[obj];while(stack.length&&visited++<30000){const x=stack.pop();if(!x||typeof x!=='object')continue;if(validItem(x,code))return x;for(const v of Object.values(x))if(v&&typeof v==='object'&&stack.length<30000)stack.push(v)}
 }
 return null
}
async function resolve(code,kind='p',force=false){
  live();if(!/^[A-Za-z0-9_-]+$/.test(code||''))throw Error('올바른 shortcode 없음');
  const cached=freshModel(code);if(!force&&cached)return cached;if(inFlight.has(code))return inFlight.get(code);
  const failed=failures.get(code);if(!force&&failed&&Date.now()-failed.at<RETRY_MS)throw failed.error;
  const task=(async()=>{let item=force&&cached?null:embeddedItem(code),last=null;const fromScreen=!!item;const vars=encodeURIComponent(JSON.stringify({shortcode:code}));const urls=[`/graphql/query/?query_id=9496392173716084&variables=${vars}`,`/graphql/query/?query_hash=2c4c2e343a8f64c625ba02b2aa12c7f8&variables=${vars}`,`/${kind==='reel'?'reel':'p'}/${encodeURIComponent(code)}/?__a=1&__d=dis`];
    for(const url of (item?[]:urls)){try{const j=await sameOriginJson(url);item=normalizeItem(j,code);if(item)break;last=Error('콘텐츠 구조 또는 shortcode 불일치')}catch(e){if(destroyed||e.name==='AbortError')throw e;last=e;if([401,403,429].includes(e.status))break}}
    live();if(!item)throw last||Error('콘텐츠 원본 정보 없음');const m={code,kind,item,username:usernameOf(item),type:mediaType(item),children:childItems(item),fetchedAt:Date.now()};cache.set(code,m);failures.delete(code);const metric=metricFromItem(item,code,kind);if(fromScreen){metric.source='embedded';delete metric.apiAt}persistMetric(metric);captureCaption(m);refreshVisibleMetrics(code);return m;
  })();inFlight.set(code,task);try{return await task}catch(error){if(!destroyed&&error.name!=='AbortError')failures.set(code,{at:Date.now(),error});throw error}finally{if(inFlight.get(code)===task)inFlight.delete(code)}
}
async function resolveCurrent(force=false){const id=currentId(),epoch=++scanEpoch;if(!id?.code){current=null;renderSheet();throw Error('현재 콘텐츠 shortcode를 찾지 못함')}if(current?.code!==id.code){current=null;renderSheet()}const m=await resolve(id.code,id.kind,force);live();if(epoch!==scanEpoch||currentId()?.code!==id.code)throw abortError('화면이 변경되었습니다');current=m;renderSheet();return m}
function base(m){return`IG_${safe(m?.code)}${m?.screen?'_screen':''}`}
function ext(type,url=''){type=String(type||'').toLowerCase();if(type.includes('png')||/\.png(?:[?#]|$)/i.test(url))return'png';if(type.includes('webp')||/\.webp(?:[?#]|$)/i.test(url))return'webp';if(type.includes('avif')||/\.avif(?:[?#]|$)/i.test(url))return'avif';return'jpg'}
function names(m){return{video:`${base(m)}.mp4`,audio:`${base(m)}_a.m4a`,frame:`${base(m)}_f.jpg`}}
async function fetchMedia(url){if(!url)throw Error('원본 URL 없음');const u=new URL(url,location.href);if(u.protocol!=='https:')throw Error('브라우저에서 열 수 있는 안전한 파일 주소가 아니에요.');return request(u.href,{credentials:'omit',mode:'cors',cache:'no-cache'},async r=>{const size=Number(r.headers.get('content-length'));if(size>256*1024*1024)throw Error('256MB 이하 파일만 저장할 수 있습니다');const blob=await r.blob();if(!blob.size||blob.size>256*1024*1024)throw Error('파일 크기를 확인해주세요');return {blob,type:blob.type||r.headers.get('content-type')||'',url}},60000)}
function openDb(){return new Promise((ok,no)=>{const q=indexedDB.open(DB,1);q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains(STORE))q.result.createObjectStore(STORE)};q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})}
async function idbPut(k,v){const db=await openDb();try{await new Promise((ok,no)=>{const tx=db.transaction(STORE,'readwrite');tx.oncomplete=ok;tx.onerror=()=>no(tx.error);tx.onabort=()=>no(tx.error||Error('폴더 저장 취소'));tx.objectStore(STORE).put(v,k)})}finally{db.close()}}
async function idbGet(k){const db=await openDb();try{return await new Promise((ok,no)=>{const q=db.transaction(STORE,'readonly').objectStore(STORE).get(k);q.onsuccess=()=>ok(q.result||null);q.onerror=()=>no(q.error)})}finally{db.close()}}
function persistDir(handle){dirWrites=dirWrites.catch(()=>{}).then(()=>idbPut(DIRKEY,handle));return dirWrites}
async function restoreDir(){const revision=dirRevision;try{const handle=await idbGet(DIRKEY);if(!destroyed&&revision===dirRevision){dirHandle=handle;renderSheet()}}catch{}}
function forgetStaleDir(handle){if(handle!==dirHandle)return;dirRevision++;dirHandle=null;persistDir(null).catch(()=>{})}
function folderIssueFor(code=currentId()?.code){return folderIssues.get(code)}
function preparedFiles(code,held=false){return [...preparedDownloads].filter(([,x])=>x.code===code&&(!held||x.folderRetry))}
function folderFailure(error,stage,{handle,blob,name,code=saveScope?.code||currentId()?.code}={}){
 if(error?.name==='AbortError')return error;
 const reason=error?.name||'Error',reset=['InvalidStateError','NotFoundError','NotAllowedError','SecurityError','NoModificationAllowedError'].includes(reason);
 if(reset&&handle)forgetStaleDir(handle);
 const held=blob&&name&&code&&rememberDownload(blob,name,code,true);
 const hint=reason==='QuotaExceededError'?'폴더 공간이 부족해요. 다른 폴더를 골라주세요.':reset?'저장 폴더를 다시 선택해주세요.':'폴더에 파일을 쓸 수 없어요. 다른 폴더를 골라주세요.';
 if(code){const prior=folderIssueFor(code);folderIssues.set(code,{code,stage,reason,unprepared:prior?.unprepared||0,detail:String(error?.message||'').slice(0,240)});if(folderIssues.size>40)for(const key of folderIssues.keys()){if(key!==code&&![...preparedDownloads.values()].some(x=>x.code===key&&x.folderRetry)){folderIssues.delete(key);break}}}
 const e=new Error(stage+': '+hint+(blob&&!held?' 파일을 미리 보관하지 못했어요.':''));e.name=reason;if(!blob||held)e.stage=stage;return e;
}
async function chooseDir(){if(typeof showDirectoryPicker!=='function')throw Error('이 브라우저는 지정 폴더 저장을 지원하지 않아요. 기본 다운로드를 사용해주세요.');const h=await showDirectoryPicker({mode:'readwrite'});live();dirRevision++;dirHandle=h;saveMode='folder';writeStorage(MODEKEY,saveMode);persistDir(h).catch(()=>notify('선택한 폴더는 지금 쓸 수 있지만 다음에도 기억하지 못할 수 있어요.'));renderSheet();return h}
function setMode(mode){if(mode==='prompt'&&typeof showSaveFilePicker!=='function')throw Error('매번 선택 저장 미지원');saveMode=mode;writeStorage(MODEKEY,mode);renderSheet()}
async function writableDir(){const h=dirHandle;try{if(!h)throw new DOMException('폴더가 선택되어 있지 않습니다.','NotFoundError');let p=typeof h.queryPermission==='function'?await h.queryPermission({mode:'readwrite'}):'granted';if(p!=='granted'&&typeof h.requestPermission==='function')p=await h.requestPermission({mode:'readwrite'});if(p!=='granted')throw new DOMException('폴더 쓰기 권한이 없습니다.','NotAllowedError');if(h!==dirHandle)throw new DOMException('저장 폴더가 바뀌었습니다.','InvalidStateError');return h}catch(error){throw folderFailure(error,'폴더 연결 확인',{handle:h})}}
async function destination(name,multiple=false){
 if(saveMode==='default')return multiple&&multiDownload==='zip'?{kind:'archive',label:'ZIP 다운로드'}:{kind:'default',label:'기본 다운로드'};
 if(saveMode==='folder'){try{const h=await writableDir();return {kind:'folder',handle:h,label:'지정 폴더/'+(h.name||'')}}catch(error){if(error.name==='AbortError')throw error;return {kind:'folder-unavailable',error}}}
 if(multiple){if(typeof showDirectoryPicker!=='function')throw Error('일괄 저장은 기본 다운로드 또는 지정 폴더를 선택해주세요');return {kind:'folder',handle:await showDirectoryPicker({mode:'readwrite'}),label:'이번 저장 폴더'}}
 return {kind:'file',handle:await showSaveFilePicker({suggestedName:name}),label:'직접 선택'};
}
async function saveBlob(blob,name,dest,sourceCode=''){
 live();if(sourceCode&&saveScope?.code&&sourceCode!==saveScope.code)throw Error('저장 대상이 달라졌어요. 다시 선택해주세요.');dest=dest||await destination(name);live();
 if(dest.kind==='archive'){if(!sourceCode||!rememberDownload(blob,name,sourceCode,false,true))throw Error('임시 보관 공간이 부족해요. 받아둔 파일을 비운 뒤 다시 시도해주세요.');return '받기 준비됨'}
 if(dest.kind==='folder-unavailable'){if(sourceCode&&rememberDownload(blob,name,sourceCode,true))throw dest.error;throw Error(dest.error.message+' 파일을 미리 보관하지 못했어요.')}
 if(dest.kind==='folder'||dest.kind==='file'){
  const pending=dest.kind==='folder'&&sourceCode?preparedDownloads.get(name):null;
  let w,stage='파일 열기';
  try{
   const f=dest.kind==='folder'?await dest.handle.getFileHandle(name,{create:true}):dest.handle;
   if(dest.kind==='file'){const wanted=name.match(/\.([^.]+)$/)?.[1],actual=f.name?.match(/\.([^.]+)$/)?.[1]?.toLowerCase();if(wanted&&actual&&actual!==wanted&&!(wanted==='jpg'&&actual==='jpeg'))throw Error('원본 형식은 '+wanted.toUpperCase()+'입니다. 파일 확장자를 맞춰 다시 선택해주세요.')}
   live();stage='쓰기 시작';w=await f.createWritable();live();stage='파일 쓰기';await w.write(blob);live();stage='저장 확정';await w.close();
   if(sourceCode){markRecoveredBatch(sourceCode,name);recordSave(sourceCode,name,'written',blob.size,dest.label)}
   if(pending?.folderRetry&&pending.code===sourceCode&&preparedDownloads.get(name)===pending){
    removePrepared(name);
    const issue=folderIssueFor(sourceCode);if(issue&&!preparedFiles(sourceCode,true).length){
     if(issue.unprepared)issue.reconnected=true;else folderIssues.delete(sourceCode);
    }
   }
   return dest.label;
  }catch(e){if(w)try{await w.abort()}catch{};if(dest.kind==='folder')throw folderFailure(e,stage,{handle:dest.handle,blob,name,code:sourceCode});throw e}
 }
 if(sourceCode)rememberDownload(blob,name,sourceCode);requestBrowserDownload(blob,name);if(sourceCode)recordSave(sourceCode,name,'requested',blob.size,dest.label);return '브라우저에 다운로드 요청';
}
function requestBrowserDownload(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.setAttribute('data-ri-owned','');a.href=u;a.download=name;document.body.appendChild(a);try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}}
function recordSave(code,name,state,size=0,destination=''){
 if(!/^[A-Za-z0-9_-]+$/.test(code)||!name||!['written','requested'].includes(state))return;
 const key='p:'+code,old=saveHistory[key],files=Array.isArray(old?.files)?old.files:[],previous=files.find(x=>x.name===name);
 const next={name,state,size,at:Date.now(),destination:String(destination||''),requestedAt:state==='requested'?Date.now():previous?.requestedAt||null,writtenAt:state==='written'?Date.now():previous?.writtenAt||null};
 saveHistory[key]={code,at:Date.now(),files:[next,...files.filter(x=>x.name!==name)].slice(0,80)};
 const keys=Object.keys(saveHistory).sort((a,b)=>(saveHistory[b]?.at||0)-(saveHistory[a]?.at||0));for(const k of keys.slice(100))delete saveHistory[k];
 writeStorage(SAVE_HISTORY_KEY,JSON.stringify(saveHistory));
}
function historySummary(code){const files=saveHistory['p:'+code]?.files||[];return {written:files.filter(x=>x.writtenAt).length,requested:files.filter(x=>x.requestedAt&&!x.writtenAt).length}}
function archiveEntry(code){return [...preparedDownloads].find(([,x])=>x.code===code&&x.names)}
function clearPreparedArchive(code=currentId()?.code){const a=archiveEntry(code);if(a)removePrepared(a[0])}
function removePrepared(name){const x=preparedDownloads.get(name);if(!x)return;preparedDownloads.delete(name);URL.revokeObjectURL(x.url);const a=archiveEntry(x.code);if(a?.[1].names.includes(name))removePrepared(a[0])}
function clearPreparedDownloads(code){for(const key of folderIssues.keys())if(!code||code===key)folderIssues.delete(key);for(const [name,x] of preparedDownloads)if(!code||x.code===code)removePrepared(name)}
function preparedBytes(){return [...preparedDownloads.values()].reduce((n,x)=>n+x.size,0)}
function reservePrepared(size,code,credit=0){if(size>PREPARED_LIMIT)return false;const candidates=[...preparedDownloads].filter(([,x])=>x.code!==code&&(x.names||!x.folderRetry&&!x.awaiting)).sort((a,b)=>Number(!!b[1].names)-Number(!!a[1].names));for(const [name] of candidates){if(preparedBytes()-credit+size<=PREPARED_LIMIT)break;removePrepared(name)}return preparedBytes()-credit+size<=PREPARED_LIMIT}
function rememberDownload(blob,name,code,folderRetry=false,awaiting=false){
 const old=preparedDownloads.get(name);if(old&&old.code!==code)return false;
 if(!reservePrepared(blob.size,code,old?.size||0))return false;
 if(old)removePrepared(name);preparedDownloads.set(name,{url:URL.createObjectURL(blob),size:blob.size,code,blob,awaiting,folderRetry:folderRetry||!!old?.folderRetry});return true
}
const zipCrcTable=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);return i>>>0});
function zipCrc32(bytes){let c=0xffffffff;for(const byte of bytes)c=(c>>>8)^zipCrcTable[(c^byte)&255];return (c^0xffffffff)>>>0}
async function makeStoredZip(files){
 const local=[],central=[],enc=new TextEncoder();
 let offset=0,dirSize=0;
 for(const {name,blob} of files){
  const nameBytes=enc.encode(name),size=blob.size,crc=zipCrc32(new Uint8Array(await blob.arrayBuffer()));
  const h=new Uint8Array(30),d=new DataView(h.buffer);
  d.setUint32(0,0x04034b50,true);d.setUint16(4,20,true);d.setUint16(6,0x800,true);
  d.setUint16(12,0x21,true);d.setUint32(14,crc,true);d.setUint32(18,size,true);d.setUint32(22,size,true);d.setUint16(26,nameBytes.length,true);
  const v=new Uint8Array(46),c=new DataView(v.buffer);
  c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);c.setUint16(14,0x21,true);
  c.setUint32(16,crc,true);c.setUint32(20,size,true);c.setUint32(24,size,true);c.setUint16(28,nameBytes.length,true);c.setUint32(42,offset,true);
  local.push(h,nameBytes,blob);central.push(v,nameBytes);offset+=h.length+nameBytes.length+size;dirSize+=v.length+nameBytes.length;
 }
 const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,dirSize,true);e.setUint32(16,offset,true);
 return new Blob([...local,...central,end],{type:'application/zip'});
}
async function prepareCarouselArchive(m,names,selected,partial=false){
 if(names.length<2)return;const files=names.map(name=>({name,blob:preparedDownloads.get(name)?.code===m.code?preparedDownloads.get(name).blob:null}));
 if(files.some(x=>!x.blob)||files.reduce((n,x)=>n+x.blob.size,0)>72*1024*1024)return;
 const blob=await makeStoredZip(files);if(destroyed||files.some(x=>preparedDownloads.get(x.name)?.blob!==x.blob))return;
 clearPreparedArchive(m.code);const name=base(m)+(partial?'_일부.zip':selected?'_선택.zip':'_전체.zip');
 if(rememberDownload(blob,name,m.code)){Object.assign(preparedDownloads.get(name),{names:[...names],partial});return name}
}
function downloadNameLabel(name){
 if(/\.(zip|txt|json)$/i.test(name))return (name.includes('_텍스트')?'텍스트':name.includes('_자료')?'자료':'파일')+' '+(name.includes('_일부')?'일부 ':'')+name.split('.').pop().toUpperCase()+' 다운로드';
 const m=name.match(/_(\d+)\.(jpg|png|webp|avif|mp4)$/i);return (m?Number(m[1])+'번 ':'')+(name.endsWith('.mp4')?'영상':name.endsWith('.m4a')?'오디오':'사진')+' 다운로드';
}
function folderRepairHtml(code=currentId()?.code,detached=false){
 const issue=folderIssueFor(code);if(!code||!issue||saveJob)return '';
 const count=preparedFiles(code,true).length;
 return viewBox('folder-fix',count||!issue.reconnected?researchButton(detached?'repair-held-'+code:'repair-folder',count?'폴더 다시 선택하고 저장':'폴더 다시 선택',typeof showDirectoryPicker!=='function')+(!count?researchButton('repair-default','기본 다운로드로 전환'):''):panelText(issue.unprepared+'개 미수집 · 다시 시도'));
}
async function repairFolder(code=currentId()?.code,detached=false){
 const unprepared=folderIssueFor(code)?.unprepared||0,handle=await chooseDir();
 if(!code||!detached&&currentId()?.code!==code)return;
 const pending=preparedFiles(code,true);
 if(!pending.length){folderIssues.delete(code);activityClear();notify('폴더 연결 완료');return}
 const dest={kind:'folder',handle,label:'지정 폴더/'+(handle.name||'')};let done=0;
 return saveTask('folder-repair','폴더',async()=>{
  for(const [name,x] of pending){
   if(!detached&&currentId()?.code!==code)throw abortError('다른 게시물로 이동했습니다');
   if(preparedDownloads.get(name)!==x)continue;
   await saveBlob(x.blob,name,dest,code);const slot=name.match(/_(\d+)\.[^.]+$/);
   if(slot&&slideSelection?.code===code)slideSelection.indexes.delete(Number(slot[1])-1);done++;
  }
  folderIssues.delete(code);const message=done+'개 파일 저장 완료',detail=unprepared?unprepared+'개 미수집 · 다시 시도':dest.label;
  if(detached&&currentId()?.code!==code)notify(message+' · '+detail);
  activitySet('folder-repair',unprepared?'error':'success',message,detail);
 },'선택한 폴더에 저장 중');
}
function downloadLink(code,name,url,label,zip=false){
 return '<a'+(zip?' class="ri98-zip-download"':'')+' data-ri-file-code="'+esc(code)+'" download="'+esc(name)+'" href="'+esc(url)+'" title="'+esc(name)+'">'+esc(label)+'</a>';
}
function preparedHtml(code=currentId()?.code,expanded=false){
 if(!code||saveJob)return '';const entries=preparedFiles(code);
 if(!entries.length)return '';entries.sort((a,b)=>Number(!!b[1].names)-Number(!!a[1].names));
 const screen=name=>/_screen_[a-z0-9-]+\./i.test(name),many=entries.filter(([n])=>screen(n)).length>1;let i=0;
 const links=entries.map(([name,x])=>downloadLink(code,name,x.url,x.names?(x.partial?'일부 ':'')+x.names.length+'개 ZIP 다운로드':many&&screen(name)?'화면 '+(name.endsWith('.mp4')?'영상 ':'사진 ')+(++i)+' 다운로드':downloadNameLabel(name),!!x.names));
 const held=entries.some(([,x])=>x.folderRetry),awaiting=entries.some(([,x])=>x.awaiting);
 const body='<div>'+links.join('')+'</div>';return held||awaiting||expanded?'<section class="ri98-download-box">'+body+'</section>':'<details class="ri98-download-box" data-ri-keep="retry-files"><summary>다시 다운로드 · '+entries.length+'개</summary>'+body+'</details>';
}
async function firstFrame(url){const x=await fetchMedia(url),u=URL.createObjectURL(x.blob),v=document.createElement('video');v.setAttribute('data-ri-owned','');v.muted=true;v.playsInline=true;v.preload='auto';v.style='position:fixed;left:-9999px;top:-9999px;width:2px;height:2px';document.body.appendChild(v);function wait(event,start,ms){return new Promise((ok,no)=>{const done=e=>{clearTimeout(to);v.removeEventListener(event,good);v.removeEventListener('error',bad);e?no(e):ok()},good=()=>done(),bad=()=>done(Error('영상 프레임 로드 실패')),to=setTimeout(()=>done(Error('프레임 로드 시간초과')),ms);v.addEventListener(event,good,{once:true});v.addEventListener('error',bad,{once:true});start()})}try{await wait('loadeddata',()=>{v.src=u;v.load()},12000);live();v.pause();if(v.currentTime!==0)await wait('seeked',()=>v.currentTime=0,4000);live();if(!v.videoWidth||!v.videoHeight)throw Error('영상 크기 확인 실패');const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);return await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error('JPG 생성 실패')),'image/jpeg',.95))}finally{v.removeAttribute('src');v.load();v.remove();URL.revokeObjectURL(u)}}
async function model(m){live();if(m)return m;const id=currentId();if(!id?.code)throw Error('현재 콘텐츠 없음');if(current?.code===id.code&&freshModel(id.code))return current;return resolveCurrent()}
function saveStatusAllowed(){return !saveScope||(saveScope.code===currentId()?.code&&saveScope.generation===surfaceGeneration&&saveScope.signature===surfaceSignature())}
function activitySet(kind,state,message,detail=''){
 if(destroyed||!saveStatusAllowed())return;
 const same=activity.kind===kind&&activity.state==='running';
 Object.assign(activity,{kind,state,message,detail});renderProgress(activity,same);
}
function activityClear(){if(saveStatusAllowed()){Object.assign(activity,{kind:'',state:'idle',message:'',detail:''});renderSheet()}}
async function withSave(fn,targetCode=currentId()?.code){
 if(saveJob){notify('이미 저장 작업이 진행 중입니다.');return}
 const key=sheetKey();saveScope={code:targetCode,signature:surfaceSignature(),generation:surfaceGeneration};saveJob=true;renderSheet();
 try{return await fn()}finally{saveJob=false;saveScope=null;pump();if(sheet)sheet.__riHtml=null;renderSheet();if(key===sheetKey()&&sheetView==='carousel-pick'&&activity.state!=='idle'){const body=sheetBody();if(body)body.scrollTop=0}}
}
function mediaFile(m,kind){
 const stem=base(m),cover=kind==='image'&&explicitCover(m.item);
 const name=kind==='video'?stem+'.mp4':kind==='audio'?stem+'_a.m4a':kind==='image'?(cover?stem+'_c.'+ext('',cover):stem+'_f.jpg'):stem+'.'+ext('',imageUrl(m.item));
 return {name,label:({video:'영상',audio:'오디오',image:cover?'대표 이미지':'첫 장면',photo:'사진'})[kind],async get(){
  if(kind==='video')return {blob:(await verifiedVideo(m)).blob,note:'오디오 포함'};
  if(kind==='audio'){
   const url=dashAudio(dash(m.item));if(!url)throw Error('따로 저장할 수 있는 음원을 찾지 못했어요.');
   const {blob}=await fetchMedia(url),tracks=await inspectMp4(blob);
   if(!tracks.audio||tracks.video)throw Error('분리 오디오 파일이 아닙니다');return {blob};
  }
  if(kind==='image'&&!cover)return {blob:await firstFrame(videoUrl(m.item)),note:'영상 첫 화면'};
  const {blob,suffix}=await verifiedImage(m,!!cover);
  return {blob,name:stem+(cover?'_c.':'.')+suffix,note:cover?'게시물 대표 이미지':''};
 }};
}
async function writeFileTask(m,file,dest,entry){
 const {blob,name=file.name,note=''}=await file.get();if(entry)entry.name=name;
 return {name,note,where:await saveBlob(blob,name,dest,m.code)};
}
async function saveTask(kind,label,fn,running=label+' 저장 중',failure=label+' 저장 실패'){
 activitySet(kind,'running',running);
 try{return await fn()}catch(e){if(e.name==='AbortError')activityClear();else activitySet(kind,'error',failure,err(e));throw e}
}
async function saveOne(m,dest,kind,file,running=file.label+' 저장 중',failure=file.label+' 저장 실패'){
 const chosen=dest?Promise.resolve(dest):destination(file.name);
 return saveTask(kind,file.label,async()=>{const d=await chosen,{name,note,where}=await writeFileTask(m,file,d);activitySet(kind,'success',file.label+' '+batchResultLabel(d),[name,note,where].filter(Boolean).join(' · '));return name},running,failure);
}
function saveKind(kind,m,dest){m=m||capturedModel();return saveOne(m,dest,kind,mediaFile(m,kind))}
async function saveVideo(m,dest){return saveKind('video',m,dest)}
async function saveAudio(m,dest){return saveKind('audio',m,dest)}
async function saveImage(m,dest){return saveKind('image',m,dest)}
function verifiedImage(m,cover=false){return verifiedMedia(m,false,cover)}
async function savePhoto(m,dest){return saveKind('photo',m,dest)}
async function carouselMedia(m,i){
 const children=x=>x.children?.length?x.children:childItems(x.item),original=children(m)[i],identity=slideFingerprint(original);
 if(!original||!identity)throw Error('슬라이드 항목 없음');
 let child=original;
 try{return await verifiedMedia({item:child,code:''},isVideo(child))}
 catch(e){if(m.screen||e.name==='AbortError'||![401,403,404].includes(e.status))throw e}
 const fresh=await resolve(m.code,m.kind,true);child=children(fresh)[i];
 if(!child||slideFingerprint(child)!==identity)throw Error('슬라이드가 변경되었습니다. 다시 확인하세요.');
 return verifiedMedia({item:child,code:''},isVideo(child));
}

function carouselIndexes(count,selection){if(!count)throw Error('슬라이드 항목 없음');if(selection==null)return Array.from({length:count},(_,i)=>i);const values=[...selection];if(!values.length)throw Error('저장할 장을 선택해주세요');if(values.some(i=>!Number.isInteger(i)||i<0||i>=count))throw Error('현재 게시물의 슬라이드를 다시 선택해주세요');return [...new Set(values)].sort((a,b)=>a-b)}
function setSlideSelection(m,index){if(!m||m.type!=='carousel')return;if(slideSelection?.code!==m.code)slideSelection={code:m.code,indexes:new Set()};if(index===undefined)return;carouselIndexes(m.children?.length||0,[index]);const selected=slideSelection.indexes;selected.has(index)?selected.delete(index):selected.add(index)}
function clearSlideSelection(){slideSelection=null}
function clearTransientSelections(){slideSelection=null;ocrSelection=null;screenAlbum=null;videoSelection=null}
function slideFingerprint(child){const identity=String(child?.pk||child?.id||mediaIdentity(child)||'');if(identity)return 'id:'+identity;const raw=isVideo(child)?videoUrl(child):imageUrl(child);return raw?'url:'+raw.split(/[?#]/)[0]:''}
function batchRecord(m,kind,keys,selected=false){const record={code:m.code,kind,selected,keys:[...keys],items:keys.map(key=>({key,state:'pending',name:'',error:'',held:false})),model:m,at:Date.now()};batchRecords.delete(m.code);batchRecords.set(m.code,record);while(batchRecords.size>12)batchRecords.delete(batchRecords.keys().next().value);return record}
function pendingBatchItems(record){return record.items.filter(x=>x.state!=='done'&&!(x.held&&x.name&&preparedDownloads.get(x.name)?.folderRetry))}
function markRecoveredBatch(code,name){const entry=batchRecords.get(code)?.items.find(x=>x.state==='failed'&&x.name===name);if(entry){entry.state='done';entry.held=false;entry.error=''}}
function retryBatchHtml(){const code=currentId()?.code,record=batchRecords.get(code),m=record?.model?.screen?record.model:currentModel();if(saveJob||!record||m?.code!==code||m.type!==(record.kind==='carousel'?'carousel':'video'))return '';const remaining=pendingBatchItems(record);return remaining.length?'<div class="ri98-command ri98-batch-retry"><button type="button" data-a="retry-batch">'+(remaining.every(x=>x.state==='failed')?'실패한 ':'남은 ')+remaining.length+'개 다시 저장</button></div>':''}
async function runBatchItems(record,items,dest,perform,onSaved,selected){
 const kind=record.kind,verb=batchVerb(dest),errors=[],savedNames=[];let done=0;
 record.transport=dest.kind;
 activitySet(kind,'running','파일 '+verb+' 중 · 0/'+items.length);
 for(const entry of items){
  live();
  try{const name=await perform(entry,dest);entry.name=name;entry.state='done';entry.error='';entry.held=false;done++;savedNames.push(name);onSaved?.(entry.key)}
  catch(e){if(e.name==='AbortError')throw e;entry.state='failed';entry.error=err(e);entry.held=!!(entry.name&&preparedDownloads.get(entry.name)?.folderRetry);errors.push(e)}
  activitySet(kind,'running','파일 '+verb+' · '+done+'/'+items.length);
 }
 if(bufferedDestination(dest)){
  const all=record.items.filter(x=>x.state==='done').map(x=>x.name),available=all.filter(name=>preparedDownloads.get(name)?.code===record.code);
  const partial=record.items.some(x=>x.state!=='done')||available.length!==all.length;
  if(dest.kind==='archive'&&available.length>=2){let zipName;try{zipName=await prepareCarouselArchive(record.model,available,selected,partial)}catch{}if(zipName&&!partial){const zip=preparedDownloads.get(zipName);requestBrowserDownload(zip.blob,zipName);recordSave(record.code,zipName,'requested',zip.size,'ZIP 다운로드');for(const name of zip.names){const file=preparedDownloads.get(name);if(file)file.awaiting=false}record.transport='zip-requested'}}
 }
 if(errors.length)throw batchFailure(done,items.length,errors,dest);
 return {done,failed:0,names:savedNames};
}
function checkRetryModel(record,m){
 if(!record||m.code!==record.code||m.type!==(record.kind==='carousel'?'carousel':'video'))throw Error('같은 게시물을 다시 열어주세요.');
 if(record.kind==='carousel'){
  const old=record.model.children?.length?record.model.children:childItems(record.model.item),next=m.children?.length?m.children:childItems(m.item);
  if(old.length!==next.length||next.length<expectedSlides(m)||record.items.some(x=>{const a=slideFingerprint(old[x.key]),b=slideFingerprint(next[x.key]);return !a||a!==b}))throw Error('게시물의 사진 순서가 바뀌었어요. 다시 선택해주세요.');
 }
}
async function retryBatch(){
 const record=batchRecords.get(currentId()?.code),m=record?.model?.screen?record.model:capturedModel();checkRetryModel(record,m);const items=pendingBatchItems(record);if(!items.length)throw Error('다시 저장할 항목이 없어요.');
 if(record.kind==='carousel')return saveCarousel(m,items.map(x=>x.key),i=>{if(slideSelection?.code===m.code)slideSelection.indexes.delete(i)},record);
 return saveVideoSet(m,record,items.map(x=>x.key));
}
async function saveCarousel(m,selection=null,onSaved,retryRecord=null,chosen=null){
 m=m||capturedModel();const children=m.children?.length?m.children:childItems(m.item);
 if(children.length<expectedSlides(m))throw Error('게시물 전체 목록을 받지 못했어요. 게시물을 연 뒤 화면에서 전체 저장을 사용해주세요.');
 const keys=carouselIndexes(children.length,selection),first=children[keys[0]],stem=base(m)+'_'+String(keys[0]+1).padStart(2,'0');
 const single=selection!=null&&keys.length===1&&!(retryRecord?.transport==='archive'&&saveMode==='default'&&multiDownload==='zip');
 const dest=chosen||(single?destination(stem+'.'+(isVideo(first)?'mp4':ext('',imageUrl(first)))):batchDestination(stem+'.jpg'));
 return saveBatch(m,'carousel',keys,dest,retryRecord,entry=>({async get(){
  const check=()=>{if(selection!=null&&currentId()?.code!==m.code)throw abortError('다른 게시물로 이동했습니다')};
  check();const x=await carouselMedia(m,entry.key);check();return {blob:x.blob,name:base(m)+'_'+String(entry.key+1).padStart(2,'0')+'.'+x.suffix};
 }}),onSaved,selection!=null);
}
async function saveBatch(m,kind,keys,chosen,retry,makeFile,onSaved,selected=false){
 const carousel=kind==='carousel',label=carousel?(m.screen?'화면 슬라이드':'슬라이드'):'파일';
 return saveTask(kind,label,async()=>{
  const dest=await chosen,r=retry||batchRecord(m,kind,keys,selected),items=pendingBatchItems(r).filter(x=>keys.includes(x.key));
  if(bufferedDestination(dest)&&!retry)clearPreparedArchive(m.code);
  const result=await runBatchItems(r,items,dest,async(entry,d)=>(await writeFileTask(m,makeFile(entry),d,entry)).name,onSaved,r.selected);
  const left=pendingBatchItems(r).length;
  activitySet(kind,left?'error':'success',left?(r.items.length-left)+'/'+r.items.length+'개 처리 · '+left+'개 남음':(carousel?(m.screen?'화면 파일 ':'슬라이드 '):'')+result.done+'개 '+(r.transport==='zip-requested'?'ZIP 다운로드 요청':batchResultLabel(dest)));
  return carousel?{done:result.done,failed:0}:result.names;
 });
}
function fullCarousel(m){return m?.type==='carousel'&&m.children?.length>1&&m.children.length===expectedSlides(m)}
function pickerModel(){return screenAlbum?.code===currentId()?.code?screenAlbum:currentModel()}
function albumSelection(m){const signature=m.children.map(slideFingerprint).join('|');if(!slideSelection||slideSelection.code!==m.code||slideSelection.signature!==signature)slideSelection={code:m.code,signature,indexes:new Set(m.children.map((_,i)=>i))};return slideSelection}
async function openCarouselPick(){
 if(saveJob)return;const id=currentId(),m=pickerModel();if(fullCarousel(m)){albumSelection(m);renderSheet();return}
 return withSave(async()=>{activitySet('carousel','running','사진·영상 목록 확인 중');try{const next=await screenAlbumModel(id);if(sheet.hidden||currentId()?.code!==id.code)throw abortError('게시물이 변경되었습니다');screenAlbum=next;albumSelection(next);activityClear();sheetMode='expanded';renderSheet()}catch(e){if(e.name==='AbortError')activityClear();else activitySet('carousel','error','목록 확인 실패',err(e));throw e}})
}
function saveSelectedCarousel(){const m=pickerModel(),state=fullCarousel(m)?albumSelection(m):null;if(!state?.indexes.size)throw Error('다운로드할 파일을 선택하세요.');return saveCarousel(m,[...state.indexes])}
function videoOptions(m){return [['video','영상',!!videoUrl(m.item)],['audio','오디오',!!dashAudio(dash(m.item))],['image',explicitCover(m.item)?'대표 이미지':'첫 장면',!!(explicitCover(m.item)||videoUrl(m.item))]]}
function videoChoices(m){const available=videoOptions(m).filter(x=>x[2]),keys=available.map(x=>x[0]),signature=keys.join('|');if(videoSelection?.code!==m.code||videoSelection.signature!==signature)videoSelection={code:m.code,signature,keys:new Set(keys.includes('video')?['video']:keys.slice(0,1))};return {available,selected:videoSelection.keys}}
function toggleVideoChoice(key){const m=currentModel();if(saveJob||m?.type!=='video')return;const {available,selected}=videoChoices(m);if(!available.some(x=>x[0]===key))return;selected.has(key)?selected.delete(key):selected.add(key);renderSheet()}
function saveSelectedVideo(){const m=capturedModel(),{available,selected}=videoChoices(m);const keys=available.map(x=>x[0]).filter(k=>selected.has(k));if(!keys.length)throw Error('다운로드할 파일을 선택하세요.');return keys.length===1?saveKind(keys[0],m):saveVideoSet(m,null,keys)}

function slideThumb(child){try{const u=new URL(explicitCover(child)||imageUrl(child),location.href);return u.protocol==='https:'?esc(u.href):''}catch{return ''}}
function slideChoiceRows(children,selected,blocked,prefix){
 return (children||[]).map((c,i)=>{
  const thumb=slideThumb(c),on=selected.has(i),type=isVideo(c)?'영상':'사진';
  return '<button type="button" class="ri98-slide-choice" data-a="'+prefix+i+'" aria-pressed="'+on+'" '+(blocked?'disabled':'')+'>'+(thumb?'<img src="'+thumb+'" alt="" referrerpolicy="no-referrer" loading="lazy">':'<span class="ri98-slide-placeholder" aria-hidden="true">'+type+'</span>')+'<span>'+(i+1)+'번 '+type+'</span><span aria-hidden="true">'+(on?'✓':'○')+'</span></button>'
 }).join('');
}
function slidePickerHtml(ocr=false){
 const m=ocr?currentModel():pickerModel(),state=ocr?ocrSelection:slideSelection;
 if(m?.type!=='carousel'||state?.code!==m.code)return headHtml(ocr?'텍스트 추출':'미디어',true)+emptyTab('게시물을 다시 확인해주세요.');
 const {indexes:selected}=state,blocked=ocr?researchBusy.has(m.code+':ocr'):saveJob||activity.state==='running';
 const unit=ocr||m.children.some(isVideo)?'개':'장',count=selected.size,total=m.children.length;
 const title=ocr?'텍스트 추출':'미디어';
 const status=ocr?activityHtml(true,false,infoActivities.ocr||{state:'idle'}):activityHtml()+'<p class="ri98-sheet-hint"><small class="ri98-pick-dest">저장 위치: '+esc(modeLabel())+'</small></p>';
 const all=count<total?researchButton(ocr?'ocr-select-all':'select-all-pick','전체 선택',blocked):'';
 const clear=count?researchButton(ocr?'ocr-clear':'clear-pick','선택 해제',blocked):'';
 const label=count?count+unit+(ocr?' 텍스트 추출':' 다운로드'):(ocr?'텍스트 추출':'다운로드');
 return headHtml(title,true)+'<div class="ri98-pick-scroll">'+status+'<div class="ri98-slide-grid">'+slideChoiceRows(m.children,selected,blocked,ocr?'ocr-pick-':'pick-slide-')+'</div></div><div class="ri98-command ri98-slide-actions"><div class="ri98-pick-count"><span aria-live="polite">'+count+unit+' 선택</span>'+all+clear+'</div><button type="button" class="primary" data-a="'+(ocr?'ocr-selected':'save-selected')+'" '+(!count||blocked?'disabled':'')+'>'+label+'</button></div>';
}
function carouselPickHtml(){return contentCompactHtml()}
async function saveVideoSet(m,retryRecord=null,keys=['video','audio','image']){m=m||capturedModel();if(!keys.length||keys.some(k=>!['video','audio','image'].includes(k)))throw Error('파일을 선택하세요.');const chosen=keys.length===1&&!retryRecord?destination(mediaFile(m,keys[0]).name):batchDestination(names(m).video);return saveBatch(m,'all3',keys,chosen,retryRecord,entry=>mediaFile(m,entry.key),null,keys.length<3)}
function metricValues(rec){if(rec?.schema!==2)rec=null;const d=deriveMetric(rec||{});return{views:fmtCount(rec?.views),likes:fmtCount(rec?.likes),comments:fmtCount(rec?.comments),reposts:fmtCount(rec?.reposts),shares:fmtCount(rec?.shares),er:d.erApprox?'≈'+fmtPct(d.er):fmtPct(d.er),growth:fmtPct(d.growth,true),multiple:fmtMul(d.multiple),date:shortDate(rec?.postedAt)}}

function gridAnchors(){return [...document.querySelectorAll('a[href*="/reel/"],a[href*="/reels/"],a[href*="/p/"],a[href*="/tv/"]')].map(a=>{const id=parseHref(a.getAttribute('href')||''),img=a.querySelector('img');if(!id||!img)return null;const w=a.offsetWidth||img.offsetWidth||0,h=a.offsetHeight||img.offsetHeight||0;if(w<70||h<70||w>innerWidth*.52||h>w*1.7)return null;return{a,id}}).filter(Boolean)}
function nearestVisible(items,nodeOf,checkWidth=false){
 const cy=innerHeight/2;let best=null,distance=Infinity;
 for(const x of items){
  const r=nodeOf(x).getBoundingClientRect();
  if(r.bottom<=0||r.top>=innerHeight||checkWidth&&(r.right<=0||r.left>=innerWidth))continue;
  const d=Math.abs((r.top+r.bottom)/2-cy);
  if(d<distance){best=x.id;distance=d}
 }
 return best;
}
function gridTargetId(xs=gridAnchors()){return nearestVisible(xs,x=>x.a,true)}
function renderCardMetrics(ui,code){if(!destroyed&&ui){const el=ui.querySelector('.ri98-metrics'),html=overlay?metricCellsHtml(metricStore[code],'',true):'';setHtml(el,html);el.hidden=!html}}
function removeCardUi(a){a.querySelector(':scope > .ri98-card-ui')?.remove();a.classList.remove('ri98-host')}
function ensureCard(a,id){
 a.classList.add('ri98-host');let ui=a.querySelector(':scope > .ri98-card-ui');
 if(!ui){ui=document.createElement('div');ui.className='ri98-card-ui';ui.innerHTML='<button class="ri98-save" type="button" aria-label="저장">'+dlIcon+'</button><div class="ri98-metrics"></div>';a.appendChild(ui);ui.querySelector('button').addEventListener('click',onGridSave)}
 ui.dataset.code=id.code;renderCardMetrics(ui,id.code);if(autoLookup&&overlay&&nearScreen(a))queueResolve(id);
}
function nearScreen(el){const r=el.getBoundingClientRect();return r.bottom>-innerHeight*.5&&r.top<innerHeight*1.5}
function feedPostId(article,media){
 const links=[...article.querySelectorAll('a[href*="/reel/"],a[href*="/reels/"],a[href*="/p/"],a[href*="/tv/"]')].filter(a=>!ownNode(a));
 const unique=xs=>[...new Map(xs.map(a=>parseHref(a.getAttribute('href')||'')).filter(Boolean).map(id=>[id.code,id])).values()];
 const timed=unique(links.filter(a=>a.querySelector('time[datetime]')));
 if(timed.length)return timed.length===1?timed[0]:null;
 const wrapped=media?.closest?.('a[href]'),bound=wrapped&&links.includes(wrapped)?parseHref(wrapped.getAttribute('href')||''):null;
 if(bound)return bound;
 const ids=unique(links);
 return ids.length===1?ids[0]:null;
}
function feedItems(){
 const out=[];
 for(const article of document.querySelectorAll('article')){
  if(ownNode(article))continue;
  let media=null,area=0;
  for(const node of article.querySelectorAll('video,img')){
   if(ownNode(node)||node.clientWidth<180)continue;
   const a=node.clientWidth*node.clientHeight;if(a>area){area=a;media=node}
  }
  if(!media)continue;
  const id=feedPostId(article,media);if(id)out.push({article,id,media});
 }
 return out;
}
function feedTargetId(xs=feedItems()){return nearestVisible(xs,x=>x.article)}
function ensureFeed(items=feedItems()){
 // Native reaction counts are already visible in the feed. Do not cover the media.
 for(const bar of document.querySelectorAll('.ri98-feed'))bar.remove();
 for(const el of document.querySelectorAll('.ri98-feed-host,.ri98-feed-article'))el.classList.remove('ri98-feed-host','ri98-feed-article');
 const id=currentId();if(id?.code){const f=items.find(x=>x.id.code===id.code);if(f&&nearScreen(f.article)){mergeNative(id.code,f.article);if(!sheet?.hidden)screenCaption(id,f.article)}}
}
function readSurfaceFrame(grids,feeds){
 const route=routeId(),stream=/^\/reels\/?$/i.test(location.pathname);
 const root=stream||route?.kind==='reel'?currentReelRoot():null;
 return {id:pinnedId()||route||(stream?streamReelId(root):feedTargetId(feeds)||gridTargetId(grids)),reelRoot:root};
}
function ensureCards(){
 frameId=0;ensureQueued=false;if(destroyed)return;
 const grids=gridAnchors(),feeds=feedItems(),valid=new Set(grids.map(x=>x.a)),previous=surfaceFrame;
 surfaceFrame=readSurfaceFrame(grids,feeds);
 try{
  const visible=new Set([...grids.filter(x=>nearScreen(x.a)),...feeds.filter(x=>nearScreen(x.article))].map(x=>x.id.code));
  if(surfaceFrame.id)visible.add(surfaceFrame.id.code);
  for(let i=queue.length-1;i>=0;i--)if(!visible.has(queue[i].code))pending.delete(queue.splice(i,1)[0].code);
  const selected=currentId();if(selected&&(!sheet?.hidden||autoLookup))queueResolve(selected,true);
  document.querySelectorAll('a.ri98-host').forEach(a=>{if(!valid.has(a))removeCardUi(a)});
  for(const {a,id} of grids)ensureCard(a,id);
  ensureFeed(feeds);syncSurface();
 }finally{surfaceFrame=previous}
}
function scheduleEnsure(){if(destroyed||ensureQueued||document.hidden)return;ensureQueued=true;later(()=>{frameId=requestAnimationFrame(ensureCards)},120)}
function queueResolve(id,priority=false){
 if(destroyed||document.hidden||!autoLookup&&(sheet?.hidden||id?.code!==currentId()?.code)||Date.now()<apiBlockedUntil||!id?.code||freshModel(id.code)||inFlight.has(id.code))return;
 if(pending.has(id.code)){
  if(priority){const i=queue.findIndex(x=>x.code===id.code);if(i>0)queue.unshift(...queue.splice(i,1))}
  return;
 }
 const rec=metricStore[id.code],failed=failures.get(id.code);
 if(failed&&Date.now()-failed.at<RETRY_MS)return;
 if(rec?.schema===2&&Date.now()-Number(rec.apiAt||0)<CACHE_MS)return;
 if(queue.length>=40){if(!priority)return;const dropped=queue.pop();if(dropped)pending.delete(dropped.code)}
 pending.add(id.code);if(priority)queue.unshift(id);else queue.push(id);pump();
}
function pump(){while(!destroyed&&!document.hidden&&(!sheet?.hidden||autoLookup)&&!saveJob&&workers<2&&queue.length&&Date.now()>=apiBlockedUntil){const id=queue.shift();workers++;resolve(id.code,id.kind).catch(()=>{}).finally(()=>{pending.delete(id.code);workers--;if(!destroyed)pump()})}}
function onGridSave(e){e.preventDefault();e.stopImmediatePropagation();const b=e.currentTarget,a=b.closest('a'),id=parseHref(a?.getAttribute('href')||'');if(id)openGridMenu(id,b)}

function openGridMenu(id,trigger){if(!saveJob)openSheet({id,path:routeSignature(),anchor:trigger.closest('a')})}

function modeLabel(){return saveMode==='folder'?(dirHandle?.name||'지정 폴더'):saveMode==='prompt'?'저장 위치 선택':'브라우저 다운로드'}
function currentRecord(){const id=currentId()?.code;return id?metricStore[id]||null:null}
function currentModel(id=currentId()){return id?.code&&current?.code===id.code?current:null}

function metricCellsHtml(rec,placeholder='',grid=false){
 const values=metricValues(rec),short={views:'▶',likes:'♥',comments:'●',reposts:'↻',shares:'↗',er:'ER ',growth:'24h '};
 return metricDefs.filter(([key])=>values[key]!==''&&values[key]!=null).map(([key,label])=>grid?'<span>'+esc((short[key]||'')+values[key])+'</span>':'<div><span>'+label+'</span><b>'+esc(values[key])+'</b></div>').join('')
}
function renderResearchGrid(el,rec,compact=false){if(!destroyed&&el){const html=metricCellsHtml(rec);setHtml(el,html);if(el===reelMetrics)el.hidden=!html}}
function researchGridHtml(rec,cls=""){return '<div class="ri98-research-grid '+cls+'">'+metricCellsHtml(rec)+'</div>'}

function readableSaveDetail(detail,status=activity){
 if(status.state==='success'&&status.message.includes('다운로드 요청'))return /원본 (화질|품질)/.test(detail)?'화면 파일 · 원본 화질 미확인':'';
 if(status.state!=='error')return detail;
 const counts=detail.match(/^(?:PartialSaveError: )?(\d+)개 중 (\d+)개 (다운로드 요청|저장|준비), (\d+)개 실패/);
 if(counts)return counts[2]+'개 '+counts[3]+' · '+counts[4]+'개 실패';
 if(/HTTP (403|429|401)\b|Failed to fetch|NetworkError|Load failed/i.test(detail))return '인스타에서 파일을 가져오지 못했어요. 게시물로 돌아가 다시 시도해주세요.';
 if(/HTTP 404\b/.test(detail))return '파일을 찾지 못했어요. 게시물을 다시 열어주세요.';
 return detail.replace(/^(?:Error|TypeError|DOMException|[A-Za-z]+Error): /,'');
}
function statusHtml(status){
 if(!status||status.state==='idle')return '';
 const detail=status.state==='success'&&status.message.includes('다운로드 요청')?'':readableSaveDetail(status.detail||'',status);
 return '<div role="status" class="ri98-activity '+esc(status.state)+'" data-ri-progress="'+esc(status.kind||'')+'"><span class="dot"></span><div><b>'+esc(status.message)+'</b>'+(detail?'<small>'+esc(detail)+'</small>':'')+'</div></div>';
}
function activityHtml(showStatus=true,showFiles=true,status=activity){return (showStatus?statusHtml(status):'')+(showFiles?folderRepairHtml()+retryBatchHtml()+preparedHtml():'')}
function renderProgress(status,wasRunning){
 if(destroyed||!sheet||sheet.hidden)return;
 if(wasRunning&&status.state==='running'){
  const el=[...sheet.querySelectorAll('[data-ri-progress]')].find(x=>x.dataset.riProgress===status.kind);
  if(el){el.outerHTML=statusHtml(status);return}
 }
 renderSheet();
}
function typeLabel(m=currentModel()){
 if(m?.type==='video')return '영상';
 if(m?.type==='photo')return '사진 1장';
 if(m?.type!=='carousel'){const v=visibleMedia();return v?(nativeCarousel(v)?'사진·영상 게시물':v.video?'영상':'사진'):'게시물'}
 const total=expectedSlides(m),children=m.children||[];
 if(!total)return '여러 장 게시물';
 if(children.length!==total)return '전체 '+total+'개 · 목록 미확인';
 const videos=children.filter(isVideo).length,photos=total-videos;
 return [photos?'사진 '+photos+'장':'',videos?'영상 '+videos+'개':''].filter(Boolean).join(' · ');
}
function headHtml(title,back=false){return '<header class="ri98-head"><button class="ri98-icon" data-a="'+(back?'back':'global')+'" aria-label="'+(back?'뒤로':'설정')+'">'+(back?'‹':'⚙')+'</button><h2 class="ri98-title">'+esc(title)+'</h2>'+(!back&&currentId()?.code?'<button class="ri98-zip-action" data-a="bundle-export" aria-label="확보한 게시물 자료 ZIP 다운로드" '+(saveJob?'disabled':'')+'>ZIP</button>':'')+'<button data-a="close" class="ri98-icon" aria-label="접기">⌄</button></header>'}

function isMediaSaveError(){return activity.state==='error'&&['video','audio','image','photo','carousel','all3','visible'].includes(activity.kind)}
function contentCompactHtml(){const id=currentId(),tab={media:mediaTab,content:contentTab,summary:summaryTab}[detailTab]||mediaTab;return headHtml(id?.kind==='reel'?'릴스':typeLabel(),false)+tabBar()+'<div class="ri98-body" role="tabpanel">'+tab()+(detailTab==='media'||['material','bundle'].includes(activity.kind)?activityHtml():activity.state==='running'?statusHtml(activity):'')+'</div>'}
function viewBox(cls,body){return '<div class="ri98-'+cls+'">'+body+'</div>'}
const detailTabs=[['media','미디어'],['content','텍스트'],['summary','정보']];
function tabBar(){return '<div class="ri98-tabs" role="tablist">'+detailTabs.map(([k,l])=>'<button role="tab" data-tab="'+k+'" aria-selected="'+(detailTab===k)+'" class="'+(detailTab===k?'active':'')+'">'+l+'</button>').join('')+'</div>'}
function selectDetailTab(tab){if(!detailTabs.some(x=>x[0]===tab))return;detailTab=tab;sheetView='content';sheetMode=tab==='media'?'compact':'expanded';renderSheet()}

function postMaterial(id=currentId()){
 if(!id?.code||!/^[A-Za-z0-9_-]+$/.test(id.code))throw Error('게시물을 먼저 열어주세요.');
 const code=id.code,m=current?.code===code?current:null,r=researchStore[code]||{},rec=metricStore[code],username=m?.username||rec?.username;
 return {code,url:'https://www.instagram.com/'+(id.kind==='reel'?'reel':id.kind==='tv'?'tv':'p')+'/'+code+'/',username:username&&username!=='unknown'?username:null,metrics:rec?Object.fromEntries(['views','likes','comments','reposts','shares','postedAt'].filter(k=>rec[k]!=null).map(k=>[k,rec[k]])):null,caption:typeof r.caption==='string'?r.caption:null,captionSource:r.captionSource||null,metricSources:rec?.sources||null,comments:r.comments||null,stt:r.stt||null,ocr:r.ocr||null,ocrBatch:r.ocrBatch||null,ocrLegacy:r.ocrLegacy||null};
}
function commentMaterial(c){
 if(!c?.rows?.length)return '';
 return c.rows.map(row=>[row.username?'@'+row.username:'',row.text||'',...(row.replies||[]).map(reply=>'↳ '+(reply.username?'@'+reply.username+' ':'')+(reply.text||''))].filter(Boolean).join('\n')).join('\n\n');
}
function postMaterialText(p,part='all'){
 if(part==='source')return p.url;
 if(part==='caption')return p.caption||'';
 if(part==='stt'||part==='ocr')return p[part]?.text||'';
 if(part==='comments')return commentMaterial(p.comments);
 const out=['출처: '+p.url];if(p.username)out.push('계정: @'+p.username);
 if(p.caption)out.push('[본문'+(p.captionSource==='screen'?' · 화면에서 확인한 범위':'')+']\n'+p.caption);
 if(p.comments?.rows?.length){const coverage=p.comments.error||p.comments.hasMore?'일부 수집':'수집 결과';out.push('[댓글 · '+coverage+' · 답글은 미리보기 범위]\n'+commentMaterial(p.comments))}
 if(p.stt?.text)out.push('[음성 인식 결과]\n'+p.stt.text);
 if(p.ocr?.text)out.push('[화면 글자 인식 결과]\n'+p.ocr.text);
 return out.join('\n\n');
}
async function copyText(text){
 if(!text)throw Error('복사할 내용이 없어요.');
 if(navigator.clipboard?.writeText)try{await navigator.clipboard.writeText(text);return}catch{}
 const field=document.createElement('textarea');field.value=text;field.setAttribute('data-ri-owned','');field.style.cssText='position:fixed;left:0;top:0;opacity:0;pointer-events:none';document.body.appendChild(field);
 try{field.focus();field.select();if(!document.execCommand?.('copy'))throw Error('복사를 허용하지 않는 브라우저예요. 본문을 길게 눌러 복사해주세요.')}finally{field.remove()}
}
async function copyPostMaterial(part){const p=postMaterial();await copyText(postMaterialText(p,part));if(currentId()?.code===p.code)notify('복사했어요.')}
async function exportPostMaterial(format){
 const p=postMaterial(),json=format==='json';
 return saveOne(p,null,'material',{name:base(p)+'_자료.'+format,label:'수집 자료',async get(){
  return {blob:new Blob([json?JSON.stringify(p,null,2):postMaterialText(p)],{type:json?'application/json':'text/plain;charset=utf-8'})};
 }},'자료 저장 중','자료 저장 실패');
}
const BUNDLE_FIELDS=[['media','원본 사진·영상'],['caption','게시물 본문'],['metrics','조회·반응 정보'],['comments','댓글·답글'],['ocr','글자 인식 결과'],['stt','음성 인식 결과']];

function bundleText(name,text,json=false){return {name,blob:new Blob([json?JSON.stringify(text,null,2):String(text??'')],{type:json?'application/json':'text/plain;charset=utf-8'})}}
function bundleTextEntries(p,fields){
 const files=[bundleText('출처.txt',p.url+(p.username?'\n계정: @'+p.username:''))],sections={};
 for(const key of fields){
  if(key==='media')continue;
  if(key==='caption'&&p.caption!==null){files.push(bundleText('본문.txt',p.caption));sections[key]={state:'included',files:['본문.txt']};continue}
  const val=p[key];if(!val||key==='metrics'&&!Object.keys(val).length){sections[key]={state:'missing'};continue}
  if(key==='metrics'){files.push(bundleText('게시물정보.json',val,true));sections[key]={state:'included',files:['게시물정보.json']};continue}
  const label=key==='comments'?'댓글':key==='ocr'?'글자인식':'음성인식',text=postMaterialText(p,key),json=key==='ocr'?{result:val,batch:p.ocrBatch||null,legacy:p.ocrLegacy||null}:val;
  files.push(bundleText(label+'.txt',text),bundleText(label+'.json',json,true));
  const partial=key==='comments'?!!(val.error||val.hasMore):key==='ocr'&&p.ocrBatch?((p.ocrBatch.rows||[]).filter(x=>x.state==='done').length!==p.ocrBatch.total):false;
  sections[key]={state:partial?'partial':'included',coverage:key==='ocr'?val.coverage||null:key==='comments'?'답글 미리보기 범위':null,files:[label+'.txt',label+'.json']};
 }
 return {files,sections};
}
async function bundleMediaEntries(m,p,add){
 const carousel=m?.type==='carousel',count=carousel?expectedSlides(m):1;
 if(!m||m.code!==p.code||carousel&&(!count||m.children?.length!==count)||!carousel&&!['photo','video'].includes(m.type))return [{state:'missing',error:'원본 정보 또는 전체 항목 목록 미확인'}];
 const rows=[];
 for(let i=0;i<count;i++){
  const row=carousel?{index:i+1}:{};live();
  try{const x=carousel?await carouselMedia(m,i):await verifiedMedia(m,m.type==='video'),name=(carousel?String(i+1).padStart(2,'0'):'원본')+'.'+x.suffix;add({name,blob:x.blob});rows.push({...row,state:'included',name})}
  catch(e){if(e.name==='AbortError')throw e;rows.push({...row,state:'failed',error:String(e.message||e).slice(0,240)})}
  activitySet('bundle','running','원본 파일 확인 '+(i+1)+'/'+count);
 }
 return rows;
}
async function exportBundle(){
 const p=postMaterial(),m=currentModel(),fields=BUNDLE_FIELDS.map(x=>x[0]),stem=base(p)+'_자료',name=stem+'.zip',chosen=destination(name);chosen.catch(()=>{});
 return saveTask('bundle','자료 ZIP',async()=>{
  const dest=await chosen,{files,sections}=bundleTextEntries(p,fields),limit=72*1024*1024;let bytes=files.reduce((n,x)=>n+x.blob.size,0);
  const add=file=>{if(bytes+file.blob.size>limit-256*1024)throw Error('ZIP 용량 한도 초과');bytes+=file.blob.size;files.push(file)};
  if(bytes>limit-256*1024)throw Error('TXT 또는 JSON으로 저장해주세요.');
  const entries=await bundleMediaEntries(m,p,add),ok=entries.filter(x=>x.state==='included').length;
  sections.media={state:ok===entries.length&&ok?'included':ok?'partial':'missing',entries};
  const partial=Object.values(sections).some(x=>x.state!=='included');
  files.push(bundleText('포함목록.json',{version:V,code:p.code,url:p.url,createdAt:new Date().toISOString(),requested:fields,partial,sections},true));
  const blob=await makeStoredZip(files),actual=partial&&dest.kind!=='file'?stem+'_일부.zip':name,prepared=dest.kind==='default';
  live();if(blob.size>limit)throw Error('ZIP 용량 한도 초과');
  await saveBlob(blob,actual,dest,p.code);
  activitySet('bundle',partial?'partial':'success',(partial?'일부 ':'')+'게시물 자료 ZIP '+(prepared?'다운로드 요청':'저장 완료'),partial?'포함목록.json에서 누락 항목 확인':'');
 },'자료 묶음 준비 중');
}

function metricTime(at){const n=Number(at);if(!Number.isFinite(n)||n<=0||n>Date.now())return '';const d=new Date(n);return [d.getMonth()+1,d.getDate()].join('/')+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}
function metricEvidenceRow(label,value,detail){
 return '<div><span>'+esc(label)+'</span>'+(value?'<b>'+esc(value)+'</b>':'')+'<small>'+esc(detail)+'</small></div>';
}
function metricEvidenceHtml(rec){
 if(rec?.schema!==2)return '';
 const d=deriveMetric(rec),rows=[];
 for(const [key,label] of metricDefs.slice(0,5)){
  if(scalarNum(rec[key])===undefined)continue;
  const obs=metricObservation(rec,key),when=metricTime(obs?.at);
  rows.push(metricEvidenceRow(label,Number(rec[key]).toLocaleString('ko-KR')+(obs?.source==='native'?' (화면 값)':''),when?when+' 확인':'확인 시각 없음'));
 }
 if(d.er!==undefined)rows.push(metricEvidenceRow('반응률',(d.erApprox?'약 ':'')+fmtPct(d.er),'(좋아요 + 댓글 + 재게시) ÷ 조회수 × 100 · 10분 이내 관측값'));
 else if(scalarNum(rec.views)>0)rows.push(metricEvidenceRow('반응률','','같은 시간대의 조회·반응 기록이 필요해요.'));
 if(d.growthBaseline)rows.push(metricEvidenceRow('24시간 변화',fmtPct(d.growth,true),metricTime(d.growthBaseline.at)+' · '+fmtCount(d.growthBaseline.views)+'회, '+d.growthBaseline.hours.toFixed(1)+'시간 전'));
 if(d.baseline)rows.push(metricEvidenceRow('평소 대비',d.baseline.median>0?fmtMul(d.multiple):'비교 기록 부족',(d.baseline.type&&d.baseline.type!=='unknown'?'같은 유형의 ':'')+'수집 기록 '+d.baseline.count+'개'+(d.baseline.median>0?' · 중앙값 '+fmtCount(d.baseline.median)+'회':' · 최소 5개 필요')));
 return rows.length?'<details class="ri98-metric-evidence" data-ri-keep="metric-evidence"><summary>수치 원본·계산 기준</summary><div>'+rows.join('')+'</div></details>':'';
}
function summaryTab(){
 const r=currentRecord(),id=currentId(),m=currentModel(),owner=m?.username||r?.username,grid=metricCellsHtml(r);
 return panelText([owner&&owner!=='unknown'?'@'+owner:'',typeLabel()].filter(Boolean).join(' · '))+
 (grid?researchGridHtml(r,'summary')+metricEvidenceHtml(r):emptyTab('확인된 지표 없음'))+
 actionsHtml([['retry','새로고침',!id||infoActivities.resolve?.state==='running'],['copy-source','링크 복사',!id]])+activityHtml(true,false,infoActivities.resolve||{state:'idle'});
}
function emptyTab(message){return '<p class="ri98-tab-empty">'+esc(message)+'</p>'}
function panelCard(title,body){return '<section class="ri98-research-card"><h4>'+esc(title)+'</h4>'+body+'</section>'}
function panelText(text){return '<p class="ri98-tab-text">'+esc(text)+'</p>'}
function actionsHtml(items){return '<div class="ri98-tab-actions">'+items.map(x=>researchButton(...x)).join('')+'</div>'}
function textPreview(key,text,limit=600){
 if(!text)return '';return panelText(text.slice(0,limit)+(text.length>limit?'…':''))+(text.length>limit?lazySection(key,'전체 보기'):'')
}
function textRow(title,actions,body=''){return '<section class="ri98-research-card"><div class="ri98-text-row"><h4>'+esc(title)+'</h4>'+actionsHtml(actions)+'</div>'+body+'</section>'}
function resultStatus(kind,hasResult){const status=infoActivities[kind];return status&&(status.state!=='success'||!hasResult)?statusHtml(status):''}
function contentTab(){
 const r=researchRecord(),m=researchTarget('ocr'),id=currentId(),busy=k=>researchBusy.has(id?.code+':'+k),hasText=!!(r.caption||r.comments?.rows?.length||r.ocr?.text||r.stt?.text);
 const result=(k,title,action,controls)=>{const text=r[k]?.text||'';return textRow(title,[...(controls||[[k,action,!researchMedia(researchTarget(k),k)||busy(k)]]),...(text?[['copy-'+k,'복사']]:[])],resultStatus(k,!!text)+textPreview(k,text))};
 const caption=typeof r.caption==='string'?textPreview('caption',r.caption)||emptyTab('본문 없음'):'';
 const cap=textRow('본문',r.caption?[['copy-caption','복사']]:typeof r.caption==='string'?[]:[['read-caption','가져오기',!id]],caption+resultStatus('caption',!!r.caption));
 const multi=fullCarousel(m),ocrLabel=m?.type==='video'?'영상 속 글자':multi?'사진·영상 속 글자':m?.screen?'현재 이미지 속 글자':'이미지 속 글자';
 const ocrActions=multi?[['ocr-pick','선택',busy('ocr')],...(ocrFailedIndexes(m).length?[['ocr-retry','실패 항목 재시도',busy('ocr')]]:[])]:null;
 const sttAvailable=!!researchMedia(researchTarget('stt'),'stt');
 return cap+commentsTab()+result('ocr',ocrLabel,'추출',ocrActions)+
 (sttAvailable||r.stt?result('stt','영상 속 음성','텍스트 변환'): '')+
 '<details data-ri-keep="import-text"><summary>인식 결과 파일 불러오기</summary>'+actionsHtml([['import-ocr','이미지·영상 글자',!id||busy('ocr')],['import-stt','음성 텍스트',!id||busy('stt')]])+'</details>'+
 actionsHtml([['copy-material','전체 복사',!hasText],['export-text',textFormat.toUpperCase()+' 다운로드',!hasText||saveJob]]);
}
function commentsTab(){
 const id=currentId(),c=researchRecord().comments,rows=c?.rows||[],busy=researchBusy.has(id?.code+':comments');
 const label=rows.length?'댓글 · '+rows.length+'개'+(c.hasMore||c.error?' (일부)':''):'댓글';
 return textRow(label,[['collect-comments',busy?'가져오는 중…':rows.length?'새로고침':'가져오기',!id||busy],...(rows.length?[['copy-comments','복사']]:[])],resultStatus('comments',!!rows.length)+textPreview('comments',commentMaterial(c)));
}

const SAVE_ACTIONS={'download-media':saveSelectedCarousel,'download-video':saveSelectedVideo,video:saveVideo,audio:saveAudio,image:saveImage,'video-set':saveVideoSet,photo:savePhoto,carousel:saveCarousel,visible:saveVisible,'visible-all':saveVisibleSet,'save-selected':saveSelectedCarousel,'retry-batch':retryBatch,'repair-folder':repairFolder,'bundle-export':exportBundle};

function downloadFooter(action,label,count){return '<div class="ri98-download-footer">'+researchButton(action,label,saveJob||count===0)+'</div>'}
function mediaTab(){
 const original=currentModel(),id=currentId(),m=pickerModel(),failed=isMediaSaveError()&&!folderIssueFor(id?.code),v=(!original||original.type==='carousel'&&!fullCarousel(original)||failed)&&visibleMedia(id);
 let note='',body='';
 if(fullCarousel(m)){
  const {indexes:selected}=albumSelection(m),total=m.children.length,count=selected.size,unit=m.children.some(isVideo)?'개':'장';
  note=m.screen?'원본 여부 미확인':typeLabel(m);
  body='<div class="ri98-selection-head"><span>'+count+'/'+total+unit+' 선택</span>'+researchButton(count===total?'clear-pick':'select-all-pick',count===total?'선택 해제':'전체 선택',saveJob)+'</div>'+
   '<div class="ri98-slide-grid">'+slideChoiceRows(m.children,selected,saveJob,'pick-slide-')+'</div>'+downloadFooter('download-media',count?count+unit+' 다운로드':'다운로드',count)
 }else if(original?.type==='video'){
  const {available,selected}=videoChoices(original);note=typeLabel(original);
  body='<div class="ri98-media-options">'+available.map(([key,label])=>'<button class="ri98-media-choice" data-a="video-choice-'+key+'" aria-pressed="'+selected.has(key)+'" '+(saveJob?'disabled':'')+'><span aria-hidden="true">'+(selected.has(key)?'✓':'○')+'</span><span>'+label+'</span><small>'+(key==='video'?'MP4':key==='audio'?'M4A':'이미지')+'</small></button>').join('')+'</div>'+
   (!available.length?emptyTab('다운로드할 파일을 확인하지 못했습니다.'):downloadFooter('download-video',selected.size===1?available.find(x=>selected.has(x[0]))[1]+' 다운로드':selected.size?selected.size+'개 다운로드':'다운로드',selected.size))
 }else if(original?.type==='photo'){note='사진 1장';body=downloadFooter('photo','사진 다운로드',1)}
 else if(v){
  const multi=!!nativeCarousel(v);note=multi?'전체 목록 미확인':'원본 여부 미확인';
  body=(multi?actionsHtml([['carousel-pick','사진·영상 목록 확인',saveJob]]):'')+downloadFooter('visible',v.video?'현재 영상 다운로드':'현재 사진 다운로드',1)
 }else{
  const waiting=id&&!original&&!failures.has(id.code);note=id?'파일 정보 미확인':'게시물을 열어주세요.';
  body=actionsHtml([[pin&&!waiting?'open-post':'retry',pin&&!waiting?'게시물 열기':waiting?'확인 중':'다시 확인',!id||waiting]]);
 }
 if(failed&&original&&['video','photo'].includes(original.type))body+=actionsHtml(v?[['visible',v.video?'현재 영상 다운로드':'현재 사진 다운로드',saveJob],['open-visible','파일 열기']]:[['open-original','파일 열기']]);
 return '<div class="ri98-context"><span>'+esc(note)+'</span><button class="ri98-link" data-a="storage" '+(saveJob?'disabled':'')+'>'+esc(modeLabel())+' ›</button></div>'+body;
}

function visibleArea(node,stop){const r=node.getBoundingClientRect();let l=Math.max(0,r.left),t=Math.max(0,r.top),right=Math.min(innerWidth,r.right),bottom=Math.min(innerHeight,r.bottom);for(let p=node.parentElement;p;p=p.parentElement){const st=getComputedStyle(p);if(st.visibility==='hidden'||st.display==='none'||Number(st.opacity)===0)return 0;const b=p.getBoundingClientRect();if(/^(hidden|auto|scroll|clip)$/.test(st.overflowX)){l=Math.max(l,b.left);right=Math.min(right,b.right)}if(/^(hidden|auto|scroll|clip)$/.test(st.overflowY)){t=Math.max(t,b.top);bottom=Math.min(bottom,b.bottom)}if(p===stop)break}return Math.max(0,right-l)*Math.max(0,bottom-t)}
function screenMediaUrl(raw){if(typeof raw!=='string'||!raw.trim())return '';try{const u=new URL(raw,location.href);return u.protocol==='https:'&&/(^|\.)(?:cdninstagram\.com|instagram\.com|fbcdn\.net)$/i.test(u.hostname)&&u.href!==location.href&&!parseHref(u.href)?u.href:''}catch{return ''}}
function reelScreenMedia(root,id){
 if(!root||!id?.code||streamReelId(root)?.code!==id.code)return null;
 const videos=[...root.querySelectorAll('video')].filter(v=>!ownNode(v));if(videos.length!==1)return null;
 const node=videos[0],url=screenMediaUrl(node.currentSrc||node.src||'');if(url)return {url,video:true,code:id.code,node};
 const poster=screenMediaUrl(node.poster||'');return poster?{url:poster,video:false,code:id.code,node}:null;
}
function visibleMedia(id=currentId(),carouselRoot=null){
 if(!id?.code||pin&&pin.id.code===id.code)return null;
 if(!routeId()&&id.kind==='reel'&&/^\/reels\/?$/i.test(location.pathname))return reelScreenMedia(currentReelRoot(),id);
 const route=routeId();let root=targetRoot(id),mainFallback=false;
 if(!root&&route?.code===id.code){root=document.querySelector('main,[role="main"]');mainFallback=!!root}
 if(carouselRoot?.isConnected)root=carouselRoot;
 if(!root)return null;
 const nodes=[];
 for(const n of root.querySelectorAll('video,img')){
  const dialog=n.closest('[role="dialog"]');if(ownNode(n)||dialog&&!dialog.contains(root)&&![...dialog.querySelectorAll('a[href]')].some(x=>parseHref(x.getAttribute('href'))?.code===id.code))continue;
  const a=n.closest('a[href]'),link=a&&parseHref(a.getAttribute('href'));if(link&&link.code!==id.code||mainFallback&&a&&!link)continue;
  const r=n.getBoundingClientRect(),screen=visibleArea(n,root);if(r.width<180||r.height<120||screen<Math.max(14000,r.width*r.height*.40))continue;
  const video=n.tagName==='VIDEO',url=screenMediaUrl(n.currentSrc||n.src||'');if(!url)continue;
  if(!video&&n.naturalWidth===0)continue;
  nodes.push({area:screen,url,video,code:id.code,node:n})
 }
 nodes.sort((a,b)=>b.area-a.area);const first=nodes[0];if(!first||!first.video&&nodes.some(x=>x.video&&x.area>first.area*.6))return null;
 return {url:first.url,video:first.video,code:first.code,node:first.node}
}
function reelView(){return routeId()?.kind==='reel'||/^\/reels\/?$/i.test(location.pathname)}
function routeSignature(){const id=routeId();return id?id.kind+':'+id.code:location.pathname+location.search}
function surfaceSignature(id=currentId()){return routeSignature()+'|'+(id?.code||'')}
function carouselUrlSlot(){const n=Number(new URLSearchParams(location.search).get('img_index'));return Number.isInteger(n)&&n>0?n:null}
function nativeCarousel(v=visibleMedia()){
 if(!v?.node||pinnedId()||currentId()?.code!==v.code)return null;
 const root=targetRoot({code:v.code,kind:currentId()?.kind});if(!root||!root.contains(v.node))return null;
 const control=(el,pattern)=>[...el.querySelectorAll('button,[role="button"]')].find(b=>!ownNode(b)&&!b.disabled&&b.getAttribute('aria-disabled')!=='true'&&elementLabels(b).some(label=>pattern.test(label))&&b.getClientRects().length);
 let candidate=null;
 for(let el=v.node.parentElement;el&&root.contains(el);el=el.parentElement){
  const next=control(el,/^(?:next(?: (?:slide|photo|image))?|다음(?: (?:사진|슬라이드|이미지))?)$/i),previous=control(el,/^(?:go back|previous(?: (?:slide|photo|image))?|이전(?: (?:사진|슬라이드|이미지))?|뒤로)$/i);
  if(next||previous){candidate={next,previous,span:el};break}
  if(el===root)break;
 }
 return candidate;
}
function sameCarouselTarget(id,span){const root=targetRoot(id);return currentId()?.code===id.code&&span?.isConnected&&!!root&&root.contains(span)}

async function waitCarouselStep(id,before,span){
 const until=Date.now()+2400;let result=null,stable=0;
 while(Date.now()<until){
  live();if(!sameCarouselTarget(id,span))throw abortError('다른 게시물로 이동했어요.');
  await new Promise(resolve=>setTimeout(resolve,100));
  if(!span?.isConnected)throw Error('게시물 화면이 바뀌었어요. 전체 저장을 다시 눌러주세요.');
  const v=visibleMedia(id,span);
  if(!v||v.url===before.url&&v.node===before.node){result=null;stable=0;continue}
  if(v.url===result?.url&&v.node===result?.node){if(++stable>=2)return v}else{result=v;stable=0}
 }
 throw Error('다음 사진이 화면에 나타나지 않았어요. 전체를 확인하지 못했어요.');
}
async function readVisibleCarousel(id){
 let shot=visibleMedia(id),start=0,index=0;const found=[],span=nativeCarousel(shot)?.span,originalSlot=routeId()?.code===id.code?carouselUrlSlot():null,expected=current?.code===id.code?expectedSlides(current):0;
 if(!span)throw Error('이 게시물은 화면에서 전체 사진을 확인할 수 없어요.');
 try{
  while(nativeCarousel(shot)?.previous){
   if(start>=39)throw Error('첫 사진을 확인하지 못했어요.');
   nativeCarousel(shot).previous.click();shot=await waitCarouselStep(id,shot,span);start++;index--;
  }
  if(originalSlot!==null&&((carouselUrlSlot()??1)!==1||start!==originalSlot-1))throw Error('첫 사진으로 이동하지 못했어요. 파일은 저장하지 않았어요.');
  const startIndex=index;
  for(;;){
   if(!shot||found.length>=40)throw Error('게시물의 끝을 확인하지 못했어요.');
   const slot=routeId()?.code===id.code?carouselUrlSlot():null;if(slot!==null&&slot!==found.length+1)throw Error('사진 순서가 바뀌었어요. 파일은 저장하지 않았어요.');
   found.push(shot);
   const next=nativeCarousel(shot)?.next;
   if(!next){
    const lastItem=shot.node.closest('li');
    if(found.length<expected||lastItem?.nextElementSibling?.querySelector('img,video'))throw Error('뒤에 남은 항목을 열지 못했어요. 일부만 저장하지 않고 중단했어요.');
    break;
   }
   next.click();shot=await waitCarouselStep(id,shot,span);index++;
  }
  if(found.length<2||index-startIndex+1!==found.length)throw Error('전체 사진을 확인하지 못했어요.');
  return found;
 } finally {
  try{while(index!==0&&sameCarouselTarget(id,span)){const go=index>0?'previous':'next',button=nativeCarousel(shot)?.[go];if(!button)break;button.click();shot=await waitCarouselStep(id,shot,span);index+=index>0?-1:1}}catch{}
 }
}
async function screenAlbumModel(id=currentId()){
 if(!id?.code||!nativeCarousel())throw Error('캐러셀 사진을 화면에 먼저 열어주세요.');
 const shots=await readVisibleCarousel(id);
 if(currentId()?.code!==id.code)throw abortError('다른 게시물로 이동했어요.');
 const children=shots.map(v=>v.video?{video_url:v.url,is_video:true,display_url:v.node?.poster||''}:{display_url:v.url});
 return {code:id.code,kind:id.kind,type:'carousel',screen:true,username:'unknown',children,item:{carousel_media:children}};
}
async function saveVisibleSet(){
 const id=currentId();if(!id?.code||!nativeCarousel())throw Error('캐러셀 사진을 화면에 먼저 열어주세요.');
 const chosen=batchDestination(visibleFileStem(id.code)+'_01.jpg');chosen.catch(()=>{});
 activitySet('carousel','running','화면 사진 목록 확인 중');
 try{const m=await screenAlbumModel(id);return await saveCarousel(m,null,null,null,chosen)}
 catch(e){if(e.name==='AbortError')activityClear();else activitySet('carousel','error','화면 파일 저장 실패',err(e));throw e}
}
function visibleFileStem(code){return 'IG_'+safe(code)+'_screen'}
async function saveVisible(){
 const v=visibleMedia();if(!v)throw Error('현재 화면의 직접 저장 가능한 미디어 주소가 없습니다');
 const slot=routeId()?.code===v.code?carouselUrlSlot():null,hash=zipCrc32(new TextEncoder().encode(v.url.split('?')[0])).toString(16);const stem=visibleFileStem(v.code)+'_'+(slot?String(slot).padStart(2,'0'):hash);
 return saveOne(v,null,'visible',{name:stem+'.'+(v.video?'mp4':ext('',v.url)),label:v.video?'영상':'사진',async get(){
  const {blob}=await fetchMedia(v.url);return {blob,name:stem+'.'+await verifiedSuffix(blob,v.video),note:'원본 품질 미확인'};
 }},'화면 파일 확인 중','화면 미디어 저장 실패');
}
function openMediaUrl(url){if(!/^https:\/\//i.test(url||''))throw Error('직접 열 수 있는 미디어 주소가 없습니다');const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.click();notify('미디어 열기를 요청했습니다. 브라우저에서 확인하세요.')}
function openVisible(){openMediaUrl(visibleMedia()?.url)}
function openOriginal(){const {item,type}=capturedModel();openMediaUrl(type==='video'?videoUrl(item):imageUrl(item))}

function preparedCodes(){return [...new Set([...preparedDownloads.values()].map(x=>x.code))]}
function heldFilesHtml(){return preparedCodes().map(code=>panelCard(code,folderRepairHtml(code,true)+preparedHtml(code,true)+researchButton('discard-held-'+code,'임시 파일 비우기',saveJob))).join('')||emptyTab('임시 파일 없음')}
function saveHistoryHtml(){return Object.values(saveHistory).filter(x=>x?.files).sort((a,b)=>b.at-a.at).map(r=>lazySection('history-'+r.code,r.code+' · '+r.files.length+'개')).join('')||emptyTab('기록 없음')}
function globalHtml(){return headHtml('설정',true)+viewBox('body',storageHtml()+panelCard('화면',actionsHtml([['toggle-overlay','게시물 통계 '+(overlay?'켜짐':'꺼짐')],['toggle-auto','정보 자동 확인 '+(autoLookup?'켜짐':'꺼짐')]]))+
 lazySection('held','임시 파일 · 게시물 '+preparedCodes().length+'개')+lazySection('history','다운로드 기록')+
 panelCard('데이터 백업',actionsHtml([['export-json','전체 JSON'],['export-csv','지표 CSV']]))+
 actionsHtml([['update','업데이트 · v'+V],['destroy','종료']])+(storageWarning?panelText('저장공간 기록 실패'):''))}
function lazySection(key,label){return '<details data-ri-keep="'+esc(key)+'" data-ri-lazy="'+esc(key)+'"><summary>'+esc(label)+'</summary><div></div></details>'}
function hydrateSection(el){
 if(!el.open||!el.dataset.riLazy||!sheet?.contains(el))return;
 const key=el.dataset.riLazy,r=researchRecord();
 const html=key==='held'?heldFilesHtml():key==='history'?saveHistoryHtml():key.startsWith('history-')?panelText((saveHistory['p:'+key.slice(8)]?.files||[]).map(f=>f.name+' · '+(f.writtenAt?'저장 확인':'다운로드 요청')).join('\n')):key==='comments'?panelText(commentMaterial(r.comments)):panelText(key==='caption'?r.caption:r[key]?.text);
 setHtml(el.lastElementChild,html);
}
function choiceButton(action,title,sub,active,disabled=false){return '<button data-a="'+action+'" class="'+(active?'active':'')+'" '+(disabled?'disabled':'')+'><div><b>'+esc(title)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</div><span>'+(active?'✓':'')+'</span></button>'}
function storageHtml(){
 return panelCard('저장 위치',viewBox('choice-list',[
 ['default','브라우저 다운로드','',saveMode==='default'],['folder','지정 폴더',typeof showDirectoryPicker!=='function'?'미지원':dirHandle?.name||'',saveMode==='folder',typeof showDirectoryPicker!=='function'],['prompt','저장할 때 위치 선택',typeof showSaveFilePicker!=='function'?'미지원':'',saveMode==='prompt',typeof showSaveFilePicker!=='function']
 ].map(x=>choiceButton(...x)).join('')))+panelCard('여러 파일',actionsHtml([['multi-individual','개별 파일'+(multiDownload==='individual'?' ✓':''),saveJob],['multi-zip','ZIP'+(multiDownload==='zip'?' ✓':''),saveJob]]))+panelCard('텍스트 파일 형식',actionsHtml([['format-txt','TXT'+(textFormat==='txt'?' ✓':'')],['format-json','JSON'+(textFormat==='json'?' ✓':'')]]));
}

function sheetViewHtml(){return sheetView==='global'?globalHtml():sheetView==='ocr-pick'?ocrPickHtml():sheetView==='carousel-pick'?carouselPickHtml():contentCompactHtml()}
const SAVE_BUTTON_SELECTOR=Object.keys(SAVE_ACTIONS).map(a=>'[data-a="'+a+'"]').join(',');
function captureSheetInteraction(el,key,html){
 const same=el.__riViewKey===key,replace=el.__riHtml!==html||!same,active=el.getRootNode().activeElement,focus=same&&replace&&el.contains(active)?active:null;
 return {same,replace,open:same&&replace?new Set([...el.querySelectorAll('details[data-ri-keep][open]')].map(x=>x.dataset.riKeep)):new Set(),action:focus?.dataset?.a,tab:focus?.dataset?.tab};
}
function restoreSheetInteraction(el,state){
 if(!state.same)return;
 for(const node of el.querySelectorAll('details[data-ri-keep]')){
  if(state.replace&&state.open.has(node.dataset.riKeep))node.open=true;
  hydrateSection(node);
 }
 if(!state.replace)return;
 for(const node of el.querySelectorAll('details[data-ri-lazy^="history-"]'))if(state.open.has(node.dataset.riKeep)){node.open=true;hydrateSection(node)}
 const focus=[...el.querySelectorAll('button[data-a],button[data-tab]')].find(x=>state.action?x.dataset.a===state.action:state.tab&&x.dataset.tab===state.tab);
 if(focus&&!focus.disabled)focus.focus({preventScroll:true});
}
function renderSheet(){
 if(destroyed||!sheet||sheet.hidden)return;
 const previous=renderTarget;renderTarget=currentId();
 try{
  sheet.dataset.mode=sheetView==='content'&&detailTab==='media'&&fullCarousel(pickerModel())?'expanded':sheetMode;sheet.dataset.view=sheetView;
  const html=sheetViewHtml(),key=sheetKey(),state=captureSheetInteraction(sheet,key,html),top=state.same?(sheetBody()?.scrollTop||0):0;
  if(!state.same)sheet.__riHtml=null;setHtml(sheet,html);sheet.__riViewKey=key;
  if(saveJob)sheet.querySelectorAll(SAVE_BUTTON_SELECTOR).forEach(b=>b.disabled=true);
  restoreSheetInteraction(sheet,state);const body=sheetBody();if(body&&body.scrollTop!==top)body.scrollTop=top;
 }finally{renderTarget=previous}
}
function openSheet(target=null){clearTransientSelections();pin=target;const id=target?.id||targetId();locked=id?{id,path:routeSignature(),root:targetRoot(id)}:null;sheetView='content';detailTab='media';sheetMode='compact';sheet.__riViewKey=null;sheet.hidden=false;launcher.hidden=true;reelMetrics.hidden=true;screenSnapshot(id,true);syncSurface();renderSheet();if(!currentModel()&&id)scanQuiet()}
function closeSheet(){locked=null;pin=null;if(!autoLookup){for(const id of queue.splice(0))pending.delete(id.code)}clearTransientSelections();sheet.hidden=true;launcher.hidden=false;syncSurface();launcher.focus({preventScroll:true})}
function navigateSheet(view){sheetView=view;sheetMode='panel';renderSheet()}
function backSheet(){clearTransientSelections();sheetView='content';sheetMode=detailTab==='media'?'compact':'expanded';renderSheet()}

async function retryCurrentInfo(){
 const code=currentId()?.code,generation=surfaceGeneration;if(!code||infoActivities.resolve?.state==='running')return;
 researchActivity(code,'resolve','running','게시물 정보 확인 중');
 try{screenSnapshot(currentId(),true);await resolveCurrent(true);if(surfaceGeneration===generation)researchActivity(code,'resolve','idle')}
 catch(e){if(surfaceGeneration!==generation||currentId()?.code!==code)return;researchActivity(code,'resolve',e.name==='AbortError'?'idle':'error','원본 정보 조회 실패',err(e));if(!visibleMedia()&&e.name!=='AbortError')throw e}
}

function changeOcrSelection(a){return changeSelection(a,true)}
function changeSaveSelection(a){return changeSelection(a,false)}
function changeSelection(a,ocr){
 const m=ocr?currentModel():pickerModel(),state=ocr?ocrSelection:fullCarousel(m)?albumSelection(m):null;
 if(!m||state?.code!==m.code||saveJob||ocr&&researchBusy.has(m.code+':ocr'))return;
 if(a.includes('clear'))state.indexes.clear();
 else if(a.includes('select-all'))state.indexes=new Set(carouselIndexes(m.children.length,null));
 else{const i=Number(a.match(/\d+$/)?.[0]);carouselIndexes(m.children.length,[i]);state.indexes.has(i)?state.indexes.delete(i):state.indexes.add(i)}
 renderSheet();
}
async function changeSaveMode(a){
 if(saveJob)throw Error('저장 중에는 저장 방식을 변경할 수 없습니다');
 if(a==='folder')await chooseDir();else setMode(a);
}
async function heldFileAction(a){
 const repair=a.startsWith('repair-held-'),code=a.slice(repair?12:13);
 if(!preparedCodes().includes(code))return;
 if(repair)await withSave(()=>repairFolder(code,true),code);
 else if(!saveJob&&confirm('이 게시물의 임시 파일을 비울까요? 이미 저장된 파일은 그대로 남아요.')){clearPreparedDownloads(code);renderSheet()}
}
async function sheetAct(a){
 let saveError=false;
 try{
  if(Object.hasOwn(SAVE_ACTIONS,a)){saveError=true;return await withSave(SAVE_ACTIONS[a])}
  if(/^(repair|discard)-held-/.test(a))return await heldFileAction(a);
  if(a.startsWith('video-choice-'))return toggleVideoChoice(a.slice(13));
   if(/^(pick-slide-\d+|select-all-pick|clear-pick)$/.test(a))return changeSaveSelection(a);
  if(/^ocr-(pick-\d+|clear|select-all)$/.test(a))return changeOcrSelection(a);
  if(/^copy-(source|caption|stt|ocr|comments|material)$/.test(a))return await copyPostMaterial(a==='copy-material'?'all':a.slice(5));
  if(a==='export-text'){saveError=true;return await withSave(()=>exportPostMaterial(textFormat))}
   if(a==='format-txt'||a==='format-json'){textFormat=a.slice(7);writeStorage('riTextFormat',textFormat);renderSheet();return}
   if(/^export-post-(txt|json)$/.test(a)){saveError=true;return await withSave(()=>exportPostMaterial(a.slice(12)))}
  if(/^export-(json|csv)$/.test(a))return await exportData(a.slice(7));
  if(/^import-(stt|ocr)$/.test(a))return importResearch(a.slice(7));
  if(a==='global'||a==='storage')return navigateSheet('global');if(a==='toggle-overlay'||a==='toggle-auto'){if(a==='toggle-overlay'){overlay=!overlay;writeStorage('riOverlay',overlay?'on':'off')}else{autoLookup=!autoLookup;writeStorage('riAutoLookup',autoLookup?'on':'off')}scheduleEnsure();renderSheet();return}if(a==='read-caption'){const id=currentId();screenSnapshot(id,true);if(typeof researchRecord().caption!=='string')researchActivity(id?.code,'caption','error','본문 영역 미확인','본문을 펼친 뒤 다시 시도하세요.');renderSheet();return}
  if(['default','folder','prompt'].includes(a))return await changeSaveMode(a);
  if(a==='multi-individual'||a==='multi-zip')return setMultiDownload(a.slice(6));
  const actions={close:closeSheet,back:backSheet,retry:retryCurrentInfo,'carousel-pick':openCarouselPick,'open-visible':openVisible,'open-original':openOriginal,'collect-comments':collectComments,'ocr-all':()=>runCarouselOcr(),'ocr-pick':openOcrPick,'ocr-retry':()=>runCarouselOcr(ocrFailedIndexes(capturedModel())),'ocr-selected':()=>{const m=capturedModel();if(ocrSelection?.code===m.code)return runCarouselOcr([...ocrSelection.indexes])},stt:()=>runResearch('stt'),ocr:()=>runResearch('ocr'),update:()=>window.__RI_LOADER_REFRESH?.(),destroy,
   'open-post':()=>{const id=currentId();if(id)location.assign('/'+id.kind+'/'+id.code+'/')},
   'repair-default':()=>{setMode('default');folderIssues.delete(currentId()?.code);activityClear()}
  };if(Object.hasOwn(actions,a))return await actions[a]();
 }catch(e){if(e.name!=='AbortError'&&!(saveError&&activity.state==='error'&&!sheet?.hidden))notify(e.message||'작업을 완료하지 못했습니다.')}
}
function notify(msg){if(destroyed||!msg)return;toast?.remove();const el=document.createElement('div');toast=el;el.id='ri98-toast';el.textContent=msg;document.documentElement.appendChild(el);later(()=>{el.remove();if(toast===el)toast=null},4500)}
function currentReelRoot(){
 const mid=innerHeight/2,stream=/^\/reels\/?$/i.test(location.pathname),videos=[];
 for(const v of document.querySelectorAll('video')){
  if(ownNode(v))continue;const r=v.getBoundingClientRect(),area=visibleArea(v);
  if(r.width<150||r.height<200||area<r.width*r.height*.35||stream&&(r.top>mid||r.bottom<mid))continue;
  videos.push({v,area});
 }
 videos.sort((a,b)=>b.area-a.area);
 if(!videos.length||stream&&videos.length!==1)return null;
 const video=videos[0].v;let fallback=video.parentElement;
 for(let n=video.parentElement,i=0;n&&i<6;i++,n=n.parentElement){
  if(n.querySelectorAll('video').length!==1)break;
  if(stream){if([...n.querySelectorAll('a[href]')].some(a=>parseHref(a.getAttribute('href'))?.kind==='reel'))return n}
  else if(n.querySelectorAll('button,[role="button"]').length>=3)return n;
 }
 return fallback;
}
function renderReelMetrics(id=currentId()){if(!reelMetrics)return;if(!overlay||pin||!reelView()||id?.kind!=='reel'||!sheet?.hidden){reelMetrics.hidden=true;return}const root=surfaceFrame?surfaceFrame.reelRoot:currentReelRoot();mergeNative(id.code,root);const rec=metricStore[id.code];if(!rec){reelMetrics.hidden=true;if(autoLookup)queueResolve(id,true);return}reelMetrics.hidden=false;renderResearchGrid(reelMetrics,rec,true)}
function refreshVisibleMetrics(code){
 if(destroyed)return;
 const owner=metricStore[code]?.username,related=id=>!code||id===code||owner&&owner!=='unknown'&&metricStore[id]?.username===owner;
 for(const ui of document.querySelectorAll('.ri98-card-ui,.ri98-feed'))if(related(ui.dataset.code)){if(ui.classList.contains('ri98-feed'))renderResearchGrid(ui.querySelector('.ri98-feed-grid'),metricStore[ui.dataset.code],true);else renderCardMetrics(ui,ui.dataset.code)}
 renderReelMetrics();if(!sheet?.hidden&&related(currentId()?.code))renderSheet();
}
function syncSurface(){if(destroyed||!launcher)return;const reel=reelView();launcher.classList.toggle('reel',reel);const label='RI',aria='게시물 도구 열기';if(launcher.textContent!==label)launcher.textContent=label;if(launcher.getAttribute('aria-label')!==aria)launcher.setAttribute('aria-label',aria);if(sheet&&sheet.dataset.surface!==(reel?'reel':'post'))sheet.dataset.surface=reel?'reel':'post';const id=currentId(),sig=surfaceSignature(id);renderReelMetrics(id);if(sig!==routeTick||current&&current.code!==id?.code){surfaceGeneration++;for(const kind of Object.keys(infoActivities))delete infoActivities[kind];activity.kind='';activity.state='idle';activity.message='';activity.detail='';routeTick=sig;scanEpoch++;current=null;clearTransientSelections();if(sheetView!=='global'){sheetView='content';sheetMode=detailTab==='media'?'compact':'expanded'}renderSheet();if(id&&(!sheet?.hidden||autoLookup))queueResolve(id,true);if(!sheet?.hidden)scanQuiet()}else if(!sheet?.hidden&&id?.code&&!current&&!inFlight.has(id.code)&&Date.now()-(failures.get(id.code)?.at||0)>=RETRY_MS)scanQuiet()}
function scanQuiet(){
 if(destroyed)return;const id=currentId();
 if(!id?.code){scanEpoch++;current=null;renderSheet();return}
 const cached=freshModel(id.code);if(cached){current=cached;renderSheet();return}
 screenSnapshot(id);
 resolveCurrent(false).catch(e=>{if(!destroyed&&e.name!=='AbortError'&&currentId()?.code===id.code)renderSheet()});
}
const SHEET_CSS="\n:host{all:initial;color-scheme:dark}\n#ri98-sheet{--bg:#18191e;--surface:#262830;--muted:#b7bbc7;--line:#393c46;--accent:#bac8ff;position:fixed;z-index:2147483646;left:8px;right:8px;bottom:max(58px,calc(env(safe-area-inset-bottom) + 52px));max-width:520px;max-height:min(70vh,560px);max-height:min(70dvh,560px);margin:auto;display:flex;flex-direction:column;overflow:hidden;background:var(--bg);color:#f6f7fb;font:14px/1.45 system-ui,sans-serif;border:1px solid var(--line);border-radius:16px;box-shadow:0 5px 24px #0005;overscroll-behavior:contain}\n#ri98-sheet[hidden]{display:none}\n#ri98-sheet[data-mode=compact]{max-height:min(42vh,280px);max-height:min(42dvh,280px)}\n*{box-sizing:border-box}button,a,summary{touch-action:manipulation}\nbutton{appearance:none;font:600 13px/1.25 system-ui,sans-serif;color:inherit;min-height:42px;padding:7px 10px;border:0;border-radius:8px;background:var(--surface);cursor:pointer}\nbutton:disabled{opacity:.42;cursor:default}\nbutton:focus-visible,a:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}\nh2,h4,p{margin:0;color:inherit}small{font-size:11px;color:var(--muted)}\n.ri98-head{height:44px;flex:none;display:flex;align-items:center;gap:4px;padding:0 6px;touch-action:none}\n.ri98-title{flex:1;text-align:center;font-size:14px;font-weight:750;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.ri98-icon{width:44px;min-height:40px;padding:0;background:none;font-size:22px}\n.ri98-tabs{flex:none;display:grid;grid-template-columns:repeat(3,1fr);padding:0 10px;border-bottom:1px solid var(--line)}\n.ri98-tabs button{min-height:38px;border-radius:0;background:none;border-bottom:2px solid transparent;color:var(--muted);padding:4px}\n.ri98-tabs .active{color:#fff;border-color:var(--accent)}\n.ri98-body,.ri98-pick-scroll{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;padding:8px 12px 12px;scrollbar-width:thin}\n.ri98-context{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;font-size:12px;color:var(--muted)}\n.ri98-context span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.ri98-context .ri98-link{background:none;color:var(--muted);font-size:12px;padding:4px;min-height:32px;max-width:58%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.ri98-save-grid,.ri98-slide-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}\n.ri98-save-grid.ri98-single{grid-template-columns:1fr}\n.ri98-save-grid:not(.ri98-single)>button:last-child:nth-child(odd){grid-column:1/-1}\n.ri98-save-grid button:is([data-a=carousel],[data-a=video],[data-a=photo],[data-a=visible-all],[data-a=visible]:only-child){background:#e9edff;color:#171a25;font-weight:750}\n.ri98-tab-actions,.ri98-folder-fix,.ri98-download-box>div,.ri98-command{display:flex;flex-wrap:wrap;gap:5px;align-items:center}\n.ri98-tab-actions button{flex:1 1 auto;min-width:0}\n.ri98-research-card{padding:9px 0;border-bottom:1px solid var(--line)}\n.ri98-research-card:first-child{padding-top:2px}.ri98-research-card:last-child{border-bottom:0}\nh4{font-size:12px;font-weight:750;margin:0 0 6px;color:var(--accent)}\n.ri98-tab-text,.ri98-tab-empty{font-size:13px;line-height:1.5;overflow-wrap:anywhere;white-space:pre-wrap;margin:4px 0}\n.ri98-tab-empty{color:var(--muted)}\n.ri98-research-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:6px 0}\n.ri98-research-grid>div{min-width:0;display:grid;gap:2px;padding:6px 4px;background:var(--surface);border-radius:7px}\n.ri98-research-grid span{font-size:10px;color:var(--muted)}\n.ri98-research-grid b{font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.ri98-activity{display:flex;align-items:flex-start;gap:6px;margin:7px 0 0;font-size:12px;overflow-wrap:anywhere}\n.ri98-activity>div{min-width:0;flex:1}.ri98-activity b{font-weight:650}.ri98-activity small{display:block}\n.ri98-activity .dot{width:6px;height:6px;flex:none;margin-top:6px;background:var(--accent);border-radius:50%}\n.ri98-activity.error .dot{background:#ff8e94}.ri98-activity.partial .dot{background:#eec88d}\ndetails{margin:5px 0;font-size:12px;overflow-wrap:anywhere}\nsummary{padding:6px 0;min-height:36px;color:var(--muted);cursor:pointer}\n.ri98-download-box a{display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:7px 10px;background:var(--surface);color:var(--accent);text-decoration:none;border-radius:7px;overflow-wrap:anywhere}\n.ri98-choice-list{display:grid;gap:3px}\n.ri98-choice-list button{display:flex;justify-content:space-between;align-items:center;background:none;text-align:left;padding:6px 8px}\n.ri98-choice-list .active{background:var(--surface);color:var(--accent)}\n.ri98-choice-list small{display:block}\n.ri98-slide-choice{display:grid;grid-template-columns:1fr auto;align-items:center;gap:4px;padding:5px;text-align:left}\n.ri98-slide-choice[aria-pressed=true]{outline:2px solid var(--accent);outline-offset:-2px}\n.ri98-slide-choice img,.ri98-slide-placeholder{grid-column:1/-1;width:100%;height:74px;object-fit:cover;display:grid;place-items:center}\n.ri98-slide-actions{flex:none;display:flex;gap:6px;align-items:center;justify-content:space-between;border-top:1px solid var(--line);padding:8px 10px}\n.ri98-pick-count{display:flex;align-items:center;gap:4px;flex-wrap:wrap;font-size:12px}\n.primary{background:#e9edff;color:#171a25}\n.ri98-metric-evidence>div>div{display:flex;justify-content:space-between;flex-wrap:wrap;border-top:1px solid var(--line);padding:4px 0}\n.ri98-metric-evidence small{flex-basis:100%}\n\n.ri98-zip-action{min-height:32px;padding:4px 8px;background:none;color:var(--muted);font-size:11px}\n.ri98-selection-head,.ri98-text-row{display:flex;align-items:center;justify-content:space-between;gap:6px}\n.ri98-selection-head{margin:2px 0 6px;font-size:12px;color:var(--muted)}\n.ri98-selection-head button{min-height:34px;padding:4px 8px;font-size:12px;background:none;color:var(--accent)}\n.ri98-slide-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}\n.ri98-slide-choice{min-width:0;font-size:11px;gap:3px}\n.ri98-slide-choice[aria-pressed=true]{background:#333c57}\n.ri98-download-footer{margin-top:8px}\n.ri98-download-footer button{width:100%;min-height:44px;background:#e9edff;color:#171a25;font-weight:750}\n.ri98-media-options{display:grid;gap:3px}\n.ri98-media-choice{display:grid;grid-template-columns:18px 1fr auto;align-items:center;gap:7px;text-align:left;background:transparent;min-height:36px;padding:4px 8px}\n.ri98-media-choice[aria-pressed=true]{background:var(--surface);color:var(--accent)}\n.ri98-media-choice small{color:var(--muted)}\n.ri98-text-row h4{flex:1;min-width:0;margin:0;color:inherit;font-size:13px}\n.ri98-text-row .ri98-tab-actions{flex:0 1 auto;justify-content:flex-end}\n.ri98-text-row button{min-height:34px;padding:5px 8px;font-size:12px}\n.ri98-research-card .ri98-tab-text{font-size:12px}\n";
function injectCss(){if(document.getElementById('ri98-style'))return;const style=document.createElement('style');style.id='ri98-style';style.textContent="\n:where(#ri98-launcher,#ri98-toast,#ri98-reel-metrics,.ri98-card-ui){font:13px/1.4 system-ui,sans-serif;color:white;box-sizing:border-box}\n.ri98-host{position:relative!important}.ri98-card-ui{position:absolute;inset:0;pointer-events:none;overflow:hidden}\n.ri98-card-ui .ri98-save{all:unset;box-sizing:border-box;position:absolute;top:5px;left:5px;width:34px;height:34px;display:grid;place-items:center;border-radius:50%;background:#15151cc9;color:#fff;pointer-events:auto;cursor:pointer}\n.ri98-save svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}\n.ri98-metrics{position:absolute;inset:auto 0 0;background:linear-gradient(transparent,#000b);padding:14px 4px 4px;display:flex;flex-wrap:wrap;justify-content:center;gap:2px 5px;font:700 10px/1.3 system-ui;color:#fff;pointer-events:none}\n.ri98-metrics[hidden],#ri98-reel-metrics[hidden],#ri98-launcher[hidden]{display:none!important}\n#ri98-reel-metrics{position:fixed;top:max(8px,env(safe-area-inset-top));left:10px;right:72px;z-index:2147483500;display:flex;flex-wrap:wrap;gap:6px;background:#14141bbc;border-radius:10px;padding:5px 8px;pointer-events:none}\n#ri98-reel-metrics>div{display:flex;gap:4px;font:11px/1.4 system-ui;color:white}\n#ri98-launcher{all:unset;box-sizing:border-box;position:fixed;right:12px;bottom:max(100px,calc(env(safe-area-inset-bottom) + 88px));z-index:2147483643;width:44px;height:44px;display:grid;place-items:center;border-radius:50%;background:#202027ed;color:white;font:700 11px system-ui;box-shadow:0 2px 8px #0005;cursor:pointer}\n#ri98-launcher.reel{right:66px}\n#ri98-toast{position:fixed;top:max(12px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:2147483647;max-width:84vw;padding:8px 12px;border-radius:10px;background:#18181eee;color:white;pointer-events:none;overflow-wrap:anywhere}\n";document.documentElement.appendChild(style)}
function onScroll(e){if(ownNode(e?.target))return;scheduleEnsure()}
function onResize(){scheduleEnsure()}
function onVisibility(){if(!document.hidden){scheduleEnsure();pump()}}
function handlePreparedLink(link){const code=link.dataset.riFileCode,name=link.download,x=preparedDownloads.get(name);if(x?.code!==code||x.url!==link.href)return false;recordSave(code,name,'requested',x.size,'직접 다운로드');x.awaiting=false;for(const n of x.names||[]){const y=preparedDownloads.get(n);if(y?.code===code)y.awaiting=false}later(renderSheet,0);return true}
function ui(){injectCss();launcher=document.createElement('button');launcher.id='ri98-launcher';launcher.textContent='RI';launcher.setAttribute('aria-label','게시물 도구 열기');launcher.onclick=()=>openSheet();document.documentElement.appendChild(launcher);reelMetrics=document.createElement('div');reelMetrics.id='ri98-reel-metrics';reelMetrics.hidden=true;document.documentElement.appendChild(reelMetrics);uiHost=document.createElement('div');uiHost.setAttribute('data-ri-owned','');uiHost.id='ri98-ui-host';uiHost.style.setProperty('display','contents','important');const shadow=uiHost.attachShadow({mode:'open'}),css=document.createElement('style');css.textContent=SHEET_CSS;shadow.appendChild(css);sheet=document.createElement('div');sheet.id='ri98-sheet';sheet.hidden=true;sheet.addEventListener('toggle',e=>hydrateSection(e.target),true);sheet.addEventListener('click',e=>{const download=e.target?.closest?.('a[data-ri-file-code][download]');if(download){handlePreparedLink(download);return}const tab=e.target?.closest?.('[data-tab]')?.dataset?.tab;if(tab){selectDetailTab(tab);return}const el=e.target?.closest?.('[data-a]');if(el)sheetAct(el.dataset.a,el)});sheet.addEventListener('keydown',e=>{
 const key=e.target?.dataset?.tab;if(!key)return;
 const i=detailTabs.findIndex(([k])=>k===key),len=detailTabs.length,next=e.key==='ArrowRight'?(i+1)%len:e.key==='ArrowLeft'?(i+len-1)%len:e.key==='Home'?0:e.key==='End'?len-1:null;
 if(next===null)return;e.preventDefault();selectDetailTab(detailTabs[next][0]);
 });let start=null;sheet.addEventListener('pointerdown',e=>{if(e.target.closest('.ri98-head')&&!e.target.closest('button')){start={id:e.pointerId,y:e.clientY,x:e.clientX};try{e.target.setPointerCapture(e.pointerId)}catch{}}});sheet.addEventListener('pointerup',e=>{if(start?.id===e.pointerId&&e.clientY-start.y>55&&Math.abs(e.clientX-start.x)<55)closeSheet();start=null});sheet.addEventListener('pointercancel',()=>{start=null});shadow.appendChild(sheet);document.documentElement.appendChild(uiHost);syncSurface()}
function destroy(){if(destroyed)return;destroyed=true;scanEpoch++;obs?.disconnect();if(frameId)cancelAnimationFrame(frameId);frameId=0;ensureQueued=false;for(const c of controllers)c.abort();for(const id of timers)clearTimeout(id);for(const id of intervals)clearInterval(id);for(const job of [...jobs])job();for(const task of apiTasks.splice(0))task.no(abortError());queue.length=0;pending.clear();
  batchRecords.clear();clearPreparedDownloads();uiHost?.remove();sheet?.remove();launcher?.remove();toast?.remove();reelMetrics?.remove();document.getElementById('ri98-style')?.remove();document.querySelectorAll('a.ri98-host').forEach(removeCardUi);document.querySelectorAll('.ri98-feed').forEach(x=>x.remove());document.querySelectorAll('.ri98-feed-host,.ri98-feed-article').forEach(x=>x.classList.remove('ri98-feed-host','ri98-feed-article'));window.removeEventListener('scroll',onScroll,true);window.removeEventListener('resize',onResize,true);window.removeEventListener('popstate',scheduleEnsure);document.removeEventListener?.('visibilitychange',onVisibility);if(window[K]===runtime)delete window[K];if(window.__RI_ACTIVE===runtime)delete window.__RI_ACTIVE;
}
const runtime={version:V,ready:false,scan:resolveCurrent,open:()=>openSheet(),close:closeSheet,destroy,saveVideo,saveAudio,saveImage,savePhoto,saveCarousel,saveVideoSet,metrics:()=>metricStore};
window[K]=runtime;window.__RI_ACTIVE=runtime;
try{
  ui();restoreDir();ensureCards();obs=new MutationObserver(onMutations);obs.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['href','datetime']});window.addEventListener('scroll',onScroll,true);window.addEventListener('resize',onResize,true);window.addEventListener('popstate',scheduleEnsure);document.addEventListener('visibilitychange',onVisibility);
  every(()=>{if(!document.hidden&&surfaceSignature()!==routeTick)scheduleEnsure()},700);every(()=>{if(!document.hidden)scheduleEnsure()},30000);
  runtime.ready=true;document.getElementById('__ri_update_btn')?.style.setProperty('display','none','important');
}catch(e){destroy();throw e}
})();
