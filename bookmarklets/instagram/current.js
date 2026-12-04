(()=>{
'use strict';
const K='__RISAVE0937',V='0.9.37';
const BRIDGE_URL='https://raw.githack.com/sunsee83/open_lab/403e631f2c684c9f789d266924312a0f9bd92b65/bookmarklets/instagram/bridge-stable.svg';
const OCR_SEQUENCE_URL='https://raw.githack.com/sunsee83/open_lab/4fb197d397c41495517af46b5155212955594c6c/bookmarklets/instagram/bridge-stable.svg';
const DB='ri-bookmarklet',STORE='handles',DIRKEY='instagram-download-dir',MODEKEY='riSaveMode',DATAKEY='riMetricsV1';
try{window.__RI_ACTIVE?.destroy?.()}catch{}
for(const k of [K,'__RISAVE0936','__RISAVE0935','__RISAVE0934','__RISAVE0933','__RISAVE0932','__RISAVE0931','__RISAVE0930','__RISAVE0929','__RISAVE0928','__RISAVE0927','__RISAVE0926','__RISAVE0925','__RISAVE0924','__RISAVE0923','__RISAVE0922','__RISAVE0921','__RISAVE0920','__RISAVE0919','__RISAVE0918','__RISAVE0917','__RISAVE0916','__RISAVE0915','__RISAVE0914','__RISAVE0913','__RISAVE0912','__RISAVE0911','__RISAVE0910','__RISAVE099','__RISAVE098','__RISAVE097','__RISAVE096','__RISAVE095','__RISAVE094','__RISAVE093','__RISAVE092','__RISAVE091','__RISAVE090','__RISAVE089','__RISAVE088','__RISAVE087','__RISAVE086','__RISAVE085','__RISAVE084','__RISAVE083'])try{window[k]?.destroy?.()}catch{}
let sheet,launcher,toast,menu,obs,reelMetrics,dirHandle=null,current=null;
let saveMode=readStorage(MODEKEY)||'default',sheetMode='compact',sheetView='content',detailTab='summary',ensureQueued=false,routeTick='';
const cache=new Map(),metricStore=readJson(DATAKEY,{}),queue=[],pending=new Set();
const inFlight=new Map(),failures=new Map(),controllers=new Set(),timers=new Set(),intervals=new Set(),jobs=new Set(),apiTasks=[];
const CACHE_MS=600000,RETRY_MS=30000;
let accountMetricIndex=null;const nativeReadAt=new Map();
let apiBlockedUntil=0,visibleBusy=false,saveJob=false;const preparedDownloads=new Map(),preparedArchives=new Map(),folderIssues=new Map();let dirRevision=0;let dirWrites=Promise.resolve();
let slideSelection=null,ocrSelection=null,bundleSelection=null;const sheetTrail=[];
let saveScope=null,surfaceGeneration=0,batchChild=false;const infoActivities=Object.create(null),batchRecords=new Map();
const sheetScroller='.ri98-detail-body,.ri98-list,.ri98-compact-body,.ri98-pick-scroll,.ri98-choice-list';
function sheetBody(){return sheet?.querySelector(sheetScroller)}
function sheetKey(){const scope=['content','detail','carousel-pick','ocr-pick','bundle','research'].includes(sheetView)?currentId()?.code||'':'';return sheetView+':'+sheetMode+':'+(sheetView==='detail'?detailTab:'')+':'+scope}
let destroyed=false,frameId=0,scanEpoch=0,apiActive=0,storageWarning=false;
const researchStore=readJson('riResearchV1',{}),researchBusy=new Set();
const SAVE_HISTORY_KEY='riSaveHistoryV1',saveHistory=readJson(SAVE_HISTORY_KEY,{}),PREPARED_LIMIT=256*1024*1024;
const MULTI_KEY='riMultiDownload';let multiDownload=readStorage(MULTI_KEY)==='zip'?'zip':'individual';
let workers=0,surfaceFrame=null;
const activity={kind:'',state:'idle',message:'',detail:''};
const safe=s=>String(s||'x').normalize('NFKC').replace(/[\\/:*?"<>|\s]+/g,'_').replace(/^_+|_+$/g,'').slice(0,40)||'x';
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const err=e=>`${e?.name||'Error'}: ${e?.message||e||''}`;
const dlIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11m0 0 4-4m-4 4-4-4M5 18v2h14v-2"/></svg>';
const metricDefs=[['views','조회'],['likes','좋아요'],['comments','댓글'],['reposts','재게시'],['er','반응률'],['growth','24시간'],['multiple','평소 대비'],['date','게시일']];

function readStorage(key){try{return localStorage.getItem(key)}catch{return null}}
function writeStorage(key,value){try{localStorage.setItem(key,value);return true}catch(e){if(!storageWarning){storageWarning=true;queueMicrotask(()=>notify('저장공간에 기록하지 못했습니다. 데이터 내보내기를 사용하세요.'))}return false}}
function abortError(message='작업 취소'){return new DOMException(message,'AbortError')}
function live(){if(destroyed)throw abortError('저장 도구가 꺼졌어요.')}
function later(fn,ms){const id=setTimeout(()=>{timers.delete(id);if(!destroyed)fn()},ms);timers.add(id);return id}
function every(fn,ms){const id=setInterval(()=>{if(!destroyed)fn()},ms);intervals.add(id);return id}
function freshModel(code){const m=cache.get(code);return m&&Date.now()-m.fetchedAt<CACHE_MS?m:null}
function setHtml(el,html){if(el&&el.__riHtml!==html){el.innerHTML=html;el.__riHtml=html}}
function ownNode(node){const el=node?.nodeType===1?node:node?.parentElement;return !!el?.closest?.('[data-ri-owned],.ri98-card-ui,.ri98-feed,#ri98-sheet,#ri98-reel-metrics,#ri98-menu,#ri98-launcher,#ri98-toast,#ri98-style,#__ri_update_btn')}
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
 if(r.caption===text&&Array.isArray(r.hashtags)&&Array.isArray(r.mentions))return;
 researchStore[m.code]={...r,caption:text,hashtags:[...new Set(text.match(/#[\p{L}\p{N}_]+/gu)||[])],mentions:[...new Set(text.match(/@[A-Za-z0-9_.]+/g)||[])],updatedAt:Date.now()};
 saveResearch();
}
function saveResearch(){writeStorage('riResearchV1',JSON.stringify(researchStore))}

function boxHeader(v,pos,end){if(pos+8>end)throw Error('잘린 MP4 box');let size=v.getUint32(pos),head=8;const type=String.fromCharCode(...new Uint8Array(v.buffer,v.byteOffset+pos+4,4));if(size===1){if(pos+16>end)throw Error('잘린 MP4 확장 box');size=v.getUint32(pos+8)*4294967296+v.getUint32(pos+12);head=16}else if(size===0)size=end-pos;if(!Number.isSafeInteger(size)||size<head||pos+size>end)throw Error('잘못된 MP4 box 크기');return {type,size,head}}
function moovTracks(buffer){const v=new DataView(buffer),tracks=new Set();function walk(start,end,path=[]){for(let p=start;p<end;){const b=boxHeader(v,p,end),next=[...path,b.type];if(b.type==='hdlr'&&path.join('/')==='trak/mdia'&&b.size>=b.head+12){const kind=String.fromCharCode(...new Uint8Array(buffer,p+b.head+8,4));tracks.add(kind)}else if(['trak','mdia'].includes(b.type))walk(p+b.head,p+b.size,next);p+=b.size}}walk(0,v.byteLength);return tracks}
async function inspectMp4(blob){let p=0,ftyp=false,mdat=false,tracks=new Set();while(p<blob.size){const header=await blob.slice(p,p+16).arrayBuffer(),v=new DataView(header);if(v.byteLength<8)throw Error('잘린 MP4 파일');let size=v.getUint32(0),head=8;if(size===1){if(v.byteLength<16)throw Error('잘린 MP4 파일');size=v.getUint32(8)*4294967296+v.getUint32(12);head=16}else if(size===0)size=blob.size-p;const type=String.fromCharCode(...new Uint8Array(header,4,4));if(!Number.isSafeInteger(size)||size<head||p+size>blob.size)throw Error('정상 MP4 파일이 아닙니다');if(type==='ftyp'&&size>=16)ftyp=true;if(type==='mdat'&&size>head)mdat=true;if(type==='moov'){if(size>8*1024*1024)throw Error('MP4 메타데이터가 너무 큽니다');tracks=moovTracks(await blob.slice(p+head,p+size).arrayBuffer())}p+=size}if(!ftyp||!mdat||!tracks.size)throw Error('MP4 미디어 구조를 확인할 수 없습니다');return {video:tracks.has('vide'),audio:tracks.has('soun')}}
async function imageType(blob){const b=new Uint8Array(await blob.slice(0,32).arrayBuffer());if(b[0]===255&&b[1]===216&&b[2]===255)return 'jpg';if(b[0]===137&&String.fromCharCode(...b.slice(1,4))==='PNG')return 'png';if(String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP')return 'webp';if(String.fromCharCode(...b.slice(4,8))==='ftyp'&&/avif|avis/.test(String.fromCharCode(...b.slice(8))))return 'avif';throw Error('지원되는 원본 이미지 형식이 아닙니다')}
async function verifiedVideo(m){let last=Error('소리 포함 원본 영상 URL 없음'),expired=false;for(let pass=0;pass<2;pass++){for(const url of [...new Set([...videoVersions(m.item).map(x=>x.url),m.item?.video_url].filter(Boolean))].slice(0,4)){try{const x=await fetchMedia(url),tracks=await inspectMp4(x.blob);if(!tracks.video||!tracks.audio)throw Error('영상과 오디오 트랙이 함께 있는 MP4를 찾지 못했습니다');return x}catch(e){if(e.name==='AbortError')throw e;last=e;if([401,403,404].includes(e.status))expired=true}}if(pass===0&&expired&&m.code)m=await resolve(m.code,m.kind,true);else break}throw last}
function setMultiDownload(mode){if(!['zip','individual'].includes(mode)||saveJob)return;multiDownload=mode;writeStorage(MULTI_KEY,mode);renderSheet()}
function bufferedDestination(dest){return dest.kind==='default'||dest.kind==='archive'}
function batchVerb(dest){return dest.kind==='archive'?'준비':dest.kind==='default'?'다운로드 요청':'저장'}
function batchResultLabel(dest){return dest.kind==='archive'?'받기 준비됨':dest.kind==='default'?'다운로드 요청':'저장 완료'}
async function batchDestination(name){if(saveMode==='default'&&multiDownload==='zip')return {kind:'archive',label:'ZIP 다운로드'};if(saveMode!=='prompt')return destination(name);if(typeof showDirectoryPicker!=='function')throw Error('일괄 저장은 기본 다운로드 또는 지정 폴더를 선택해주세요');const h=await showDirectoryPicker({mode:'readwrite'});return {kind:'folder',handle:h,label:'이번 저장 폴더'}}
function batchFailure(done,total,errors,dest){const issue=folderIssueFor(saveScope?.code||currentId()?.code);if(issue)issue.unprepared=errors.filter(x=>!x?.stage).length;const e=Error(`${total}개 중 ${done}개 ${dest?batchVerb(dest):saveMode==='default'?'다운로드 요청':'저장'}, ${total-done}개 실패${errors[0]?': '+(errors[0].message||errors[0]):''}`);e.name='PartialSaveError';e.done=done;e.failed=total-done;return e}
function researchRecord(){const code=currentId()?.code;return code?researchStore[code]||{}:{}}
function researchButton(action,label,disabled=false){return `<button data-a="${action}" ${disabled?'disabled':''}>${label}</button>`}
function textCard(title,text){return `<section class="ri98-research-card"><b>${esc(title)}</b><p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(text||'확인된 내용이 없습니다.')}</p></section>`}
function classifyComment(text){const rules=[['질문',/[?？]|어떻게|어디서|언제|궁금|인가요|나요/],['구매의도',/구매|사고\s?싶|주문|구입|링크|가격|얼마/],['불만',/불만|별로|실망|불량|비싸|안\s?돼|최악/],['반론',/아닌데|아니라|틀렸|반대|하지만/],['긍정',/좋아|좋네|멋|최고|감사|추천|유용/],['팁/정보',/방법|참고|팁|정보|하면\s?돼/]];return rules.filter(([,re])=>re.test(text)).map(([label])=>label)}
function normalizedComment(c){const text=String(c?.text||'').slice(0,20000);if(!text)return null;return {id:String(c.pk||c.id||''),username:String(c.user?.username||''),text,createdAt:observedTime(c.created_at),labels:classifyComment(text),replies:(Array.isArray(c.preview_child_comments)?c.preview_child_comments:Array.isArray(c.child_comments)?c.child_comments:[]).filter(x=>x&&typeof x==='object').map(x=>({id:String(x.pk||x.id||''),username:String(x.user?.username||''),text:String(x.text||'').slice(0,20000)})).filter(x=>x.text),replyCount:scalarNum(c.child_comment_count)}}
function commentKey(row){return row.id||row.username+':'+row.text}
function researchActivity(code,kind,state,message='',detail=''){
 if(destroyed||currentId()?.code!==code)return;
 if(state==='idle')delete infoActivities[kind];
 else infoActivities[kind]={kind,state,message,detail};
 renderSheet();
}
async function collectComments(){
 const m=capturedModel(),code=m.code,key=code+':comments';if(researchBusy.has(key))return;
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
function analyzeResearch(rec){const caption=String(rec.caption||''),speech=String(rec.stt?.text||''),ocr=String(rec.ocr?.text||''),text=[caption,speech,ocr].filter(Boolean).join('\n');const sentences=text.split(/\n+|(?<=[.!?。！？])\s+/).map(x=>x.trim()).filter(Boolean);return {firstCaption:caption.split(/\n|(?<=[.!?。！？])\s/)[0]||'',speechStart:rec.stt?.chunks?.filter(x=>x.start!=null&&x.start<3).map(x=>x.text).join(' ')||'',cta:[...new Set(sentences.filter(x=>/구매|주문|신청|예약|댓글|저장|공유|팔로우|링크|클릭|프로필|subscribe|follow|click|shop/i.test(x)))].slice(0,30),numbers:[...new Set(text.match(/\d[\d,.]*(?:\s*(?:%|퍼센트|원|만원|억|개|명|분|초|시간|일|개월|년))?/g)||[])].slice(0,60),prices:[...new Set(text.match(/(?:[₩$€]\s*[\d,.]+|\d[\d,.]*\s*(?:만\s?원|천\s?원|원|달러))/g)||[])].slice(0,40)}}
function timeLabel(x){return x==null?'시간 미확인':`${Number(x).toFixed(1)}초`}
function parseTime(s){const parts=String(s).replace(',','.').split(':').map(Number);if(parts.some(x=>!Number.isFinite(x)))return null;return parts.reduce((n,x)=>n*60+x,0)}
function normalizeResearchResult(kind,result){if(!result||typeof result!=='object'||typeof result.text!=='string'||result.text.length>100000)throw Error('인식 결과 형식 또는 크기 오류');const text=result.text;const out={text,source:String(result.source||'import').slice(0,60),at:Date.now()};if(kind==='stt'){out.chunks=(result.chunks||[]).slice(0,2000).map(x=>{const stamp=x.timestamp||[x.start,x.end],num=v=>v==null?null:Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;return {start:num(stamp[0]),end:num(stamp[1]),text:String(x.text||'').slice(0,10000)}});out.language=String(result.language||'').slice(0,30)}else{out.frames=(result.frames||[]).slice(0,60).map(x=>({time:x.time==null?null:Math.max(0,Number(x.time)||0),text:String(x.text||'').slice(0,10000),width:Number(x.width)||0,height:Number(x.height)||0,lines:(x.lines||[]).slice(0,300).map(l=>({text:String(l.text||'').slice(0,2000),confidence:Number(l.confidence)||0,bbox:l.bbox&&['x0','y0','x1','y1'].every(k=>Number.isFinite(l.bbox[k]))?l.bbox:null}))}));out.coverage=String(result.coverage||'가져온 결과').slice(0,200)}return out}
function parseResearchFile(kind,text,name){if(text.length>1000000)throw Error('1MB 이하 결과 파일을 선택해주세요');if(/\.json$/i.test(name)){const j=JSON.parse(text);return normalizeResearchResult(kind,Array.isArray(j)?{text:j.map(x=>x.text||'').join('\n'),[kind==='stt'?'chunks':'frames']:j}:j)}if(kind==='stt'){const chunks=[];const re=/(\d{1,2}:\d{2}(?::\d{2})?[.,]\d+)\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?[.,]\d+)[^\n]*\n([\s\S]*?)(?=\n\s*\n|$)/g;let m;while((m=re.exec(text)))chunks.push({start:parseTime(m[1]),end:parseTime(m[2]),text:m[3].replace(/<[^>]*>/g,'').trim()});if(!chunks.length&&/\.(srt|vtt)$/i.test(name))throw Error('자막 시간이나 문장을 읽지 못했어요. SRT 또는 VTT 파일을 확인해주세요.');return normalizeResearchResult(kind,{text:chunks.length?chunks.map(x=>x.text).join('\n'):text.trim(),chunks})}return normalizeResearchResult(kind,{text:text.trim(),frames:[]})}
function importResearch(kind){const m=capturedModel(),key=m.code+':'+kind;if(researchBusy.has(key))throw Error('인식이 끝난 뒤 결과 파일을 가져올 수 있어요.');const input=document.createElement('input');input.type='file';input.hidden=true;input.accept='.txt,.srt,.vtt,.json';input.setAttribute('data-ri-owned','');input.onchange=async()=>{try{const f=input.files?.[0];if(!f)return;const result=parseResearchFile(kind,await f.text(),f.name);live();if(researchBusy.has(key))throw Error('인식이 끝난 뒤 다시 가져와주세요.');if(!result.text.trim())throw Error('이 파일에 가져올 글자가 없어요. 기존 결과는 그대로 남겨뒀어요.');const record=researchStore[m.code]||(researchStore[m.code]={});record[kind]=result;if(kind==='ocr'){delete record.ocrBatch;delete record.ocrLegacy}saveResearch();if(currentId()?.code===m.code)researchActivity(m.code,kind,'success','결과 파일을 가져왔어요.');}catch(e){if(e.name!=='AbortError'&&currentId()?.code===m.code)notify(e.message)}finally{input.remove()}};input.oncancel=()=>input.remove();document.documentElement.appendChild(input);input.click()}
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
function openOcrSequence(){
 const token=[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join(''),origin=new URL(OCR_SEQUENCE_URL).origin;
 const w=window.open(OCR_SEQUENCE_URL+'?mode=research&sequence=1&origin='+encodeURIComponent(location.origin)+'#'+token,'_blank','width=440,height=360');
 if(!w)throw Error('분석 창을 허용해주세요.');
 let ready=false,seq=0,pending=null,closed=false,timer=null;
 let readyOk,readyNo;const readiness=new Promise((ok,no)=>{readyOk=ok;readyNo=no});readiness.catch(()=>{});
 const fail=e=>{if(closed)return;closed=true;clearTimeout(timer);readyNo(e);if(pending){const p=pending;pending=null;clearTimeout(p.timer);p.no(e)}};
 const on=e=>{const d=e.data;if(e.origin!==origin||e.source!==w||!d||d.token!==token||closed)return;
  if(d.type==='RI_RESEARCH_READY'){if(d.sequence!==1){fail(Error('여러 장 인식 창을 업데이트하지 못했어요.'));return}ready=true;clearTimeout(timer);readyOk();return}
  if(!pending||d.seq!==pending.seq)return;
  if(d.type==='RI_RESEARCH_RESULT'&&d.kind==='ocr'||d.type==='RI_RESEARCH_ERROR'){
   const p=pending;pending=null;clearTimeout(p.timer);
   if(d.type==='RI_RESEARCH_ERROR')p.no(Error(String(d.error||'인식 실패').slice(0,300)));
   else try{p.ok(normalizeResearchResult('ocr',d.result))}catch(error){p.no(error)}
  }
 };
 const cancel=()=>fail(abortError('분석 창 닫힘'));
 const poll=setInterval(()=>{if(w.closed)cancel()},500);
 timer=setTimeout(()=>fail(Error('분석 창을 열지 못했어요.')),30000);
 addEventListener('message',on);jobs.add(cancel);
 return {async recognize(blob,mediaType){
  await readiness;if(closed||w.closed)throw abortError('분석 창 닫힘');if(pending)throw Error('이전 인식 작업이 진행 중이에요.');
  return new Promise((ok,no)=>{const n=++seq;pending={seq:n,ok,no,timer:setTimeout(()=>fail(Error('글자 인식 시간초과')),10*60000)};
   try{w.postMessage({type:'RI_RESEARCH_INPUT',token,kind:'ocr',seq:n,blob,mediaType},origin)}catch(e){fail(e)}
  });
 },isClosed:()=>closed||w.closed,dispose(){if(!closed&&ready)try{w.postMessage({type:'RI_RESEARCH_FINISH',token},origin)}catch{}fail(abortError());clearInterval(poll);removeEventListener('message',on);jobs.delete(cancel);try{w.close()}catch{}}};
}
async function ocrSlideBlob(m,plan){
 const child=plan.child;
 if(plan.mediaType==='photo')return (await verifiedImage({item:child,code:''})).blob;
 const x=await fetchMedia(videoUrl(child));const tracks=await inspectMp4(x.blob);if(!tracks.video)throw Error('영상 트랙을 확인하지 못했어요.');return x.blob
}
async function runCarouselOcr(selection=null){
 const m=capturedModel(),key=m.code+':ocr';if(researchBusy.has(key))return;
 const plans=ocrPlan(m,selection),session=openOcrSequence();researchBusy.add(key);
 let done=0,failed=0;
 researchActivity(m.code,'ocr','running','글자 인식 중 · 0/'+plans.length);
 try{
  for(const plan of plans){
   live();if(session.isClosed())throw abortError('분석 창 닫힘');
   try{const blob=await ocrSlideBlob(m,plan),result=await session.recognize(blob,plan.mediaType);live();mergeOcrSlide(m,plan,result);done++}
   catch(e){if(e.name==='AbortError')throw e;live();mergeOcrSlide(m,plan,null,e.message||'인식 실패');failed++;if(session.isClosed())throw e}
   researchActivity(m.code,'ocr','running','글자 인식 '+(done+failed)+'/'+plans.length);
  }
  researchActivity(m.code,'ocr',failed?'error':'success',done+'개 인식 완료'+(failed?' · '+failed+'개 실패':''),failed?'실패한 항목만 다시 인식할 수 있어요.':'');
 }catch(e){if(e.name==='AbortError')researchActivity(m.code,'ocr','idle');else researchActivity(m.code,'ocr','error','글자 인식 중단',done+'개 완료 · '+failed+'개 실패');if(e.name!=='AbortError'&&currentId()?.code===m.code)throw e}
 finally{session.dispose();researchBusy.delete(key);if(currentId()?.code===m.code)renderSheet()}
}
function ocrFailedIndexes(m){return matchingOcrRows(m,researchStore[m.code]?.ocrBatch).filter(x=>x.state==='failed').map(x=>x.index)}
function openOcrPick(){const m=capturedModel();ocrPlan(m);ocrSelection={code:m.code,indexes:new Set()};navigateSheet('ocr-pick','panel')}
function ocrPickHtml(){
 const m=current;if(!m||m.type!=='carousel'||ocrSelection?.code!==m.code)return headHtml('글자 인식할 항목',true)+emptyTab('게시물을 다시 확인해주세요.');
 const busy=researchBusy.has(m.code+':ocr'),selected=ocrSelection.indexes;
 const rows=slideChoiceRows(m.children,selected,busy,'ocr-pick-');
 return headHtml('글자 인식할 항목',true)+'<div class="ri98-pick-scroll">'+activityHtml(true,false,infoActivities.ocr||{state:'idle'})+'<div class="ri98-slide-grid">'+rows+'</div></div><div class="ri98-command ri98-slide-actions"><div class="ri98-pick-count"><span>'+selected.size+'개 선택</span>'+researchButton(selected.size===m.children.length?'ocr-clear':'ocr-select-all',selected.size===m.children.length?'선택 해제':'전체 선택',busy)+'</div><button class="primary" data-a="ocr-selected" '+(!selected.size||busy?'disabled':'')+'>선택 인식</button></div>';
}
function carouselOcrCard(m,r,busy){
 const complete=m.children?.length===expectedSlides(m)&&m.children?.length>0,failed=ocrFailedIndexes(m),rows=matchingOcrRows(m,r.ocrBatch);
 const actions='<div class="ri98-tab-actions">'+researchButton('ocr-all',busy?'인식 중…':'전체 글자 인식',busy||!complete)+researchButton('ocr-pick','골라서 인식',busy||!complete)+(failed.length?researchButton('ocr-retry','실패한 '+failed.length+'개 다시 인식',busy||!complete):'')+researchButton('import-ocr','결과 가져오기',busy)+'</div>';
 const details=rows.map(x=>panelCard((x.index+1)+'번 '+(x.mediaType==='video'?'영상':'사진'),panelText(x.state==='failed'?'인식 실패'+(x.result?' · 이전 결과 보존':''):x.result?.coverage||'인식 완료')+(x.result?.text?panelText(x.result.text):emptyTab(x.state==='done'?'인식된 글자가 없어요.':x.error)))).join('');
 return panelCard('화면 글자 인식',actions+(r.ocrBatch?panelText(r.ocr?.coverage||''):'')+(r.ocr?.text?researchButton('copy-ocr','글자 결과 복사'):'')+(!complete?emptyTab('전체 사진 목록을 확인한 뒤 인식할 수 있어요.'):'')+(!rows.length&&r.ocr?.text?panelText(r.ocr.text):'')+details+(r.ocrLegacy?.text?panelCard('이전 인식 결과',panelText(r.ocrLegacy.text)):''));
}
async function runResearch(kind){const m=capturedModel(),key=m.code+':'+kind;if(researchBusy.has(key))return;
 if(kind==='ocr'&&m.type==='carousel')return runCarouselOcr();
 const item=researchMedia(m,kind),url=kind==='stt'?(dashAudio(dash(item))||videoUrl(item)):(isVideo(item)?videoUrl(item):imageUrl(item));
 if(!url)throw Error(kind==='stt'?'인식할 영상이나 음원이 없어요.':'인식할 원본 이미지 또는 영상이 없어요.');const token=[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join(''),origin=new URL(BRIDGE_URL).origin;const w=window.open(BRIDGE_URL+'?mode=research&origin='+encodeURIComponent(location.origin)+'#'+token,'_blank','width=440,height=360');if(!w)throw Error('분석 창을 허용해주세요');researchBusy.add(key);researchActivity(m.code,kind,'running',kind==='stt'?'음성 인식 중':'글자 인식 중');let dispose=()=>{},ready=false,payload=null,sent=false;const send=()=>{if(ready&&payload&&!sent){sent=true;w.postMessage({type:'RI_RESEARCH_INPUT',token,kind,...payload},origin)}};try{const resultPromise=new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('분석 시간초과: 결과 파일 가져오기를 사용할 수 있습니다')),10*60000),poll=setInterval(()=>{if(w.closed)no(abortError('분석 창 닫힘'))},500);const cancel=()=>no(abortError());const on=e=>{const d=e.data;if(e.origin!==origin||e.source!==w||!d||d.token!==token)return;if(d.type==='RI_RESEARCH_READY'){ready=true;send()}else if(d.type==='RI_RESEARCH_RESULT'&&d.kind===kind)try{ok(normalizeResearchResult(kind,d.result))}catch(error){no(error)}else if(d.type==='RI_RESEARCH_ERROR')no(Error(String(d.error||'인식 실패').slice(0,300)))};dispose=()=>{clearTimeout(timer);clearInterval(poll);removeEventListener('message',on);jobs.delete(cancel);try{w.close()}catch{}};jobs.add(cancel);addEventListener('message',on)});resultPromise.catch(()=>{});const media=await fetchMedia(url);payload={blob:media.blob,mediaType:isVideo(item)?'video':'photo'};send();const result=await resultPromise;live();(researchStore[m.code]||(researchStore[m.code]={}))[kind]=result;saveResearch();researchActivity(m.code,kind,'success','인식 완료',result.text?'결과를 확인해주세요':'인식된 글자가 없어요.')}catch(e){if(e.name==='AbortError')researchActivity(m.code,kind,'idle');else researchActivity(m.code,kind,'error','인식 실패',e.message);if(currentId()?.code!==m.code)throw abortError('다른 게시물로 이동했어요.');throw e}finally{dispose();researchBusy.delete(key);if(currentId()?.code===m.code)renderSheet()}}
async function exportData(format){const name=`RI_${new Date().toISOString().slice(0,10)}.${format}`,chosen=destination(name);let text,type;if(format==='json'){text=JSON.stringify({version:V,exportedAt:new Date().toISOString(),metrics:metricStore,research:researchStore},null,2);type='application/json'}else{const cols=['shortcode','username','postedAt','views','likes','comments','reposts','er','growth','multiple'];const cell=x=>{let s=String(x??'');if(/^[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};text='\uFEFF'+[cols,...Object.values(metricStore).map(r=>{const d=deriveMetric(r);return cols.map(k=>r[k]??d[k]??'')})].map(row=>row.map(cell).join(',')).join('\r\n');type='text/csv;charset=utf-8'}await saveBlob(new Blob([text],{type}),name,await chosen)}
function installLoader(U,launch=true){
  if(!['https://www.instagram.com','https://instagram.com','https://m.instagram.com'].includes(location.origin)){alert('Instagram 웹에서 실행해주세요');return}
  const existing=window.__RI_LOADER2;
  if(existing?.url===U){window.__RI_LOADER_REFRESH=existing.refresh;if(launch)existing.launch();return}
  const B='__RI_STABLE_BODY',O=new URL(U).origin;let busy=false;
  function button(show=true){let b=document.getElementById('__ri_update_btn');if(!b){b=document.createElement('button');b.id='__ri_update_btn';b.style.cssText='position:fixed;z-index:2147483647;right:10px;bottom:132px;background:#111;color:white;border:1px solid #777;border-radius:16px;padding:7px 10px;font:12px system-ui';document.documentElement.appendChild(b)}b.style.setProperty('display',show?'block':'none','important');b.textContent='RI 업데이트';b.onclick=refresh;return b}
  function read(){try{return localStorage.getItem(B)||''}catch{return ''}}
  function run(code){return new Promise((ok,no)=>{if(typeof code!=='string'||code.length<100||code.length>524288){no(Error('본체 코드 크기 오류'));return}const version=(code.match(/\bV\s*=\s*['"](\d+\.\d+\.\d+)['"]/)||[])[1];if(!version){no(Error('본체 버전 확인 실패'));return}const before=window.__RI_ACTIVE,s=document.createElement('script'),u=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));let done=false;const finish=e=>{if(done)return;done=true;clearTimeout(timer);s.remove();URL.revokeObjectURL(u);e?no(e):ok()};const timer=setTimeout(()=>finish(Error('본체 실행 시간초과')),6000);s.src=u;s.onload=()=>{const a=window.__RI_ACTIVE;finish(a!==before&&a?.ready&&a.version===version?null:Error('본체가 정상 실행되지 않았습니다'))};s.onerror=()=>finish(Error('브라우저가 본체 실행을 차단했습니다'));try{document.documentElement.appendChild(s)}catch(e){finish(e)}})}
  async function refresh(){if(busy)return;busy=true;let w,cleanup=()=>{};const backup=read();try{const bytes=new Uint8Array(16);crypto.getRandomValues(bytes);const token=[...bytes].map(x=>x.toString(16).padStart(2,'0')).join('');w=window.open(U+'?origin='+encodeURIComponent(location.origin)+'#'+token,'_blank','width=360,height=240');if(!w)throw Error('업데이트 창을 허용해주세요');const payload=await new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('업데이트 시간초과')),30000),poll=setInterval(()=>{if(w.closed)no(Error('업데이트 창이 닫혔습니다'))},500);const on=e=>{const d=e.data;if(e.origin!==O||e.source!==w||!d||d.token!==token)return;if(d.type==='RI_STABLE_ERROR'){no(Error(String(d.error||'업데이트 실패').slice(0,300)));return}if(d.type!=='RI_STABLE_CODE'||d.target!=='current.js'||typeof d.code!=='string'||d.code.length>524288||!/^[0-9a-f]{40}$/i.test(d.sha||''))return;ok(d)};cleanup=()=>{clearTimeout(timer);clearInterval(poll);removeEventListener('message',on)};addEventListener('message',on)});cleanup();w.close();await run(payload.code);localStorage.setItem(B,payload.code);localStorage.setItem('__RI_STABLE_SHA',payload.sha);localStorage.setItem('__RI_STABLE_TARGET','current.js');localStorage.setItem('__RI_STABLE_PROTOCOL','2');button(false)}catch(e){cleanup();try{w?.close()}catch{}if(backup&&!window.__RI_ACTIVE?.ready)try{await run(backup)}catch{}button(true);alert('RI 업데이트 실패: '+(e.message||e))}finally{busy=false}}
  function start(){const code=read();let supported=false;try{supported=localStorage.getItem('__RI_STABLE_PROTOCOL')==='2'}catch{}button(true);if(code&&supported)run(code).then(()=>button(false)).catch(e=>{button(true);alert('RI 실행 실패: '+e.message+' · RI 업데이트를 눌러 복구해주세요')});else refresh()}
  window.__RI_LOADER2={url:U,refresh,launch:start};window.__RI_LOADER_REFRESH=refresh;
  window.__RI_BOOKMARKLET='javascript:('+installLoader.toString()+')('+JSON.stringify(U)+',true)';
  button(false);if(launch)start();
}

function readJson(k,f){try{const x=JSON.parse(readStorage(k)||'');return x&&typeof x==='object'&&!Array.isArray(x)?x:f}catch{return f}}
function writeMetrics(){writeStorage(DATAKEY,JSON.stringify(metricStore))}
function parseHref(h){try{const u=new URL(String(h||''),location.origin||'https://www.instagram.com');if(!/(^|\.)instagram\.com$/i.test(u.hostname))return null;const m=u.pathname.match(/^\/(?:[a-z0-9_.]+\/)?(reels?|p|tv)\/([A-Za-z0-9_-]+)\/?$/i);return m?{kind:/^reels?$/i.test(m[1])?'reel':m[1].toLowerCase(),code:m[2]}:null}catch{return null}}
function routeId(){try{return parseHref(location.pathname)}catch{return null}}
function currentId(){return surfaceFrame?surfaceFrame.id:routeId()||(/^\/reels\/?$/i.test(location.pathname)?streamReelId():feedTargetId()||gridTargetId())}
function streamReelId(active=currentReelRoot()){if(!active)return null;const ids=[...new Map([...active.querySelectorAll('a[href]')].map(a=>parseHref(a.getAttribute('href'))).filter(id=>id?.kind==='reel').map(id=>[id.code,id])).values()];return ids.length===1?ids[0]:null}
function appId(){for(const s of document.querySelectorAll('script[type="application/json"]')){const m=(s.textContent||'').match(/"APP_ID":"?(\d+)"?/i);if(m)return m[1]}return'936619743392459'}
async function sameOriginJson(url){return apiTask(async()=>{if(Date.now()<apiBlockedUntil){const e=Error('인스타그램 요청 제한: 잠시 후 다시 확인하세요');e.status=429;throw e}try{return await request(url,{credentials:'include',cache:'no-store',headers:{'X-IG-App-ID':appId(),'Accept':'application/json'}},r=>r.json())}catch(e){if(e.status===429){apiBlockedUntil=Date.now()+120000;for(const id of queue.splice(0))pending.delete(id.code)}throw e}})}
function normalizeItem(x,code){
  const q=[{x,d:0}],seen=new Set();
  while(q.length){const {x:v,d}=q.shift();if(!v||typeof v!=='object'||seen.has(v)||d>5)continue;seen.add(v);if(validItem(v,code))return v;
    for(const key of ['data','graphql','xdt_api__v1__media__shortcode__web_info','xdt_shortcode_media','shortcode_media','items','node','media']){const child=v[key];if(Array.isArray(child))for(const item of child.slice(0,30))q.push({x:item,d:d+1});else if(child)q.push({x:child,d:d+1})}
  }return null;
}
function usernameOf(i){return i?.user?.username||i?.owner?.username||i?.owner?.user?.username||i?.username||'unknown'}
function childItems(i){if(Array.isArray(i?.carousel_media))return i.carousel_media;if(Array.isArray(i?.edge_sidecar_to_children?.edges))return i.edge_sidecar_to_children.edges.map(e=>e?.node).filter(Boolean);if(Array.isArray(i?.children))return i.children;return[]}
function expectedSlides(m){
 const item=m?.item,values=[m?.children?.length,childItems(item).length,item?.carousel_media_count,item?.edge_sidecar_to_children?.count];
 return Math.max(0,...values.map(Number).filter(n=>Number.isSafeInteger(n)&&n>0));
}
function videoVersions(i){const a=Array.isArray(i?.video_versions)?i.video_versions:[],b=Array.isArray(i?.video_resources)?i.video_resources.map(x=>({url:x.src,width:x.config_width||x.width,height:x.config_height||x.height})):[];return[...a,...b].filter(x=>x?.url).sort((x,y)=>((y.width||0)*(y.height||0))-((x.width||0)*(x.height||0)))}
function videoUrl(i){return videoVersions(i)[0]?.url||i?.video_url||''}
function imageCandidates(i){const a=Array.isArray(i?.image_versions2?.candidates)?i.image_versions2.candidates:[],b=[];if(i?.display_url)b.push({url:i.display_url,width:i.dimensions?.width,height:i.dimensions?.height});if(i?.display_resources)for(const x of i.display_resources)b.push({url:x.src,width:x.config_width,height:x.config_height});return[...a,...b].filter(x=>x?.url).sort((x,y)=>((y.width||0)*(y.height||0))-((x.width||0)*(x.height||0)))}
function imageUrl(i){return imageCandidates(i)[0]?.url||''}
function explicitCover(i){return i?.cover_frame_url||i?.cover_url||i?.clips_metadata?.cover_frame_url||i?.clips_metadata?.cover_media?.image_versions2?.candidates?.[0]?.url||''}
function isVideo(i){return !!(videoUrl(i)||i?.is_video||Number(i?.media_type)===2||/video|clips|reel/i.test(String(i?.product_type||i?.__typename||'')))}
function mediaType(i){const ch=childItems(i);if(ch.length>1||Number(i?.media_type)===8||/sidecar/i.test(String(i?.__typename||'')))return'carousel';return isVideo(i)?'video':'photo'}
function dash(i){return i?.video_dash_manifest||i?.dash_info?.video_dash_manifest||''}
function dashAudio(xml){if(!xml)return'';try{const doc=new DOMParser().parseFromString(xml,'application/xml'),xs=[...doc.querySelectorAll('Representation')].map(rep=>{const a=rep.closest('AdaptationSet'),mime=rep.getAttribute('mimeType')||a?.getAttribute('mimeType')||'',type=a?.getAttribute('contentType')||'',bw=+(rep.getAttribute('bandwidth')||0),url=rep.querySelector('BaseURL')?.textContent?.trim()||'';return{mime,type,bw,url}}).filter(x=>x.url&&(x.mime.startsWith('audio')||x.type==='audio'));return xs.sort((a,b)=>b.bw-a.bw)[0]?.url||''}catch{return''}}
function scalarNum(x){if(x&&typeof x==='object')x=x.count??x.value;if(x==null||typeof x==='boolean'||typeof x==='object'||String(x).trim()==='')return undefined;const n=Number(x);return Number.isFinite(n)&&n>=0?n:undefined}
function metricDeep(root,keys,code){
  const q=[{v:root,d:0}],seen=new Set();
  while(q.length){const {v,d}=q.shift();if(!v||typeof v!=='object'||seen.has(v)||d>3)continue;seen.add(v);const id=mediaIdentity(v);if(id&&id!==code)continue;
    for(const k of keys){const n=scalarNum(v[k]);if(n!==undefined)return n}
    // Only metric containers belonging to this media. Never search comments, owner, or carousel children.
    for(const k of ['metrics','statistics','insights','counts','clips_metadata','media','node']){const child=v[k];if(child&&typeof child==='object'&&!Array.isArray(child))q.push({v:child,d:d+1})}
  }return undefined;
}
function itemDate(item,code){const t=observedTime(item?.taken_at??item?.taken_at_timestamp??item?.date??item?.created_at??metricDeep(item,['taken_at','taken_at_timestamp','takenAt'],code));return t?new Date(t).toISOString().slice(0,10):''}
function metricFromItem(item,code,kind){const now=Date.now();return {shortcode:code,username:usernameOf(item),type:mediaType(item),kind,postedAt:itemDate(item,code),postedAtMs:observedTime(item?.taken_at??item?.taken_at_timestamp??item?.date??item?.created_at),apiAt:now,updatedAt:now,source:'api',views:metricDeep(item,['play_count','ig_play_count','video_play_count','video_view_count','view_count','clips_play_count','reel_view_count','media_view_count','views','plays'],code),likes:metricDeep(item,['like_count','likes_count','likes','likeCount','edge_media_preview_like','edge_liked_by'],code),comments:metricDeep(item,['comment_count','comments_count','comments','commentCount','edge_media_to_comment','edge_media_to_parent_comment'],code),reposts:metricDeep(item,['repost_count','reshare_count','reposts_count','reposts','repostCount'],code)}}
function persistMetric(rec){
  if(destroyed||!rec?.shortcode)return null;
  const old=metricStore[rec.shortcode]||{shortcode:rec.shortcode},next=old.schema===2?{...old,sources:{...old.sources}}:{shortcode:rec.shortcode,schema:2,sources:{}};
  for(const k of ['username','type','kind','postedAt','postedAtMs','updatedAt','apiAt','nativeAt'])if(rec[k]!==undefined&&rec[k]!==''&&rec[k]!=='unknown'&&rec[k]!==0)next[k]=rec[k];
  for(const k of ['views','likes','comments','reposts']){const n=scalarNum(rec[k]);if(n===undefined)continue;if(rec.source==='native'&&next[k]!==undefined&&next.sources[k]?.source!=='native')continue;next[k]=n;next.sources[k]={source:rec.source||'unknown',at:rec.apiAt||rec.nativeAt||Date.now()}}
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
function parseCompactCount(text){return cleanCount(text)}
function buttonMetric(root,terms){if(!root)return undefined;for(const b of root.querySelectorAll('button,[role="button"]')){if(ownNode(b))continue;const label=(b.getAttribute('aria-label')||'')+' '+[...b.querySelectorAll('svg')].map(x=>x.getAttribute('aria-label')||'').join(' ');if(!terms.some(t=>label.toLowerCase().includes(t)))continue;
  for(const text of [b.textContent,label.replace(/좋아요\s*취소|좋아요|댓글|재게시|unlike|likes?|comments?|reposts?/gi,'').trim()]){const n=cleanCount(text);if(n!==undefined)return n}
  const p=b.parentElement;if(p&&p.querySelectorAll('button,[role="button"]').length===1){const n=cleanCount(nativeText(p));if(n!==undefined)return n}
}return undefined}
function textMetric(root,patterns){const txt=[...root.querySelectorAll('a[href*="/liked_by"],a[href*="/comments"]')].filter(x=>!ownNode(x)).map(nativeText).join(' ');for(const re of patterns){const m=txt.match(re);if(m){const n=cleanCount(m[1]);if(n!==undefined)return n}}return undefined}
function nativeMetrics(root){if(!root)return{};const likes=buttonMetric(root,['좋아요','like','unlike'])??textMetric(root,[/좋아요\s*([\d,.]+\s*(?:만|천|억|[KkMm])?)/i,/([\d,.]+\s*(?:만|천|억|[KkMm])?)\s*likes?/i]);const comments=buttonMetric(root,['댓글','comment'])??textMetric(root,[/댓글\s*([\d,.]+\s*(?:만|천|억|[KkMm])?)/i,/([\d,.]+\s*(?:만|천|억|[KkMm])?)\s*comments?/i]);const reposts=buttonMetric(root,['재게시','repost'])??textMetric(root,[/재게시\s*([\d,.]+\s*(?:만|천|억|[KkMm])?)/i,/([\d,.]+\s*(?:만|천|억|[KkMm])?)\s*reposts?/i]);const time=root.querySelector('time[datetime]')?.getAttribute('datetime')||'';let postedAt='';if(time){const d=new Date(time);if(!Number.isNaN(d.getTime()))postedAt=d.toISOString().slice(0,10)}return{likes,comments,reposts,postedAt}}
function mergeNative(code,root){
 if(destroyed||!code||!root||ownNode(root))return;
 const now=Date.now(),stored=metricStore[code],old=stored?.schema===2?stored:{};
 const needed=['likes','comments','reposts'].filter(k=>old[k]===undefined||old.sources?.[k]?.source==='native');
 if(!needed.length&&old.postedAt)return;
 if(now-Math.max(old.nativeAt||0,nativeReadAt.get(code)||0)<3000)return;
 nativeReadAt.delete(code);nativeReadAt.set(code,now);
 while(nativeReadAt.size>300)nativeReadAt.delete(nativeReadAt.keys().next().value);
 const n=nativeMetrics(root),patch={shortcode:code,nativeAt:now,source:'native'};
 for(const k of needed)if(n[k]!==undefined)patch[k]=n[k];
 if(n.postedAt&&!old.postedAt)patch.postedAt=n.postedAt;
 if(Object.keys(patch).length>3)persistMetric(patch);
}
async function resolve(code,kind='p',force=false){
  live();if(!/^[A-Za-z0-9_-]+$/.test(code||''))throw Error('올바른 shortcode 없음');
  const cached=freshModel(code);if(!force&&cached)return cached;if(inFlight.has(code))return inFlight.get(code);
  const failed=failures.get(code);if(!force&&failed&&Date.now()-failed.at<RETRY_MS)throw failed.error;
  const task=(async()=>{let item=null,last=null;const vars=encodeURIComponent(JSON.stringify({shortcode:code}));const urls=[`/graphql/query/?query_id=9496392173716084&variables=${vars}`,`/graphql/query/?query_hash=2c4c2e343a8f64c625ba02b2aa12c7f8&variables=${vars}`,`/${kind==='reel'?'reel':'p'}/${encodeURIComponent(code)}/?__a=1&__d=dis`];
    for(const url of urls){try{const j=await sameOriginJson(url);item=normalizeItem(j,code);if(item)break;last=Error('콘텐츠 구조 또는 shortcode 불일치')}catch(e){if(destroyed||e.name==='AbortError')throw e;last=e;if([401,403,429].includes(e.status))break}}
    live();if(!item)throw last||Error('콘텐츠 원본 정보 없음');const m={code,kind,item,username:usernameOf(item),type:mediaType(item),children:childItems(item),fetchedAt:Date.now()};cache.set(code,m);failures.delete(code);persistMetric(metricFromItem(item,code,kind));captureCaption(m);refreshVisibleMetrics();return m;
  })();inFlight.set(code,task);try{return await task}catch(error){if(!destroyed&&error.name!=='AbortError')failures.set(code,{at:Date.now(),error});throw error}finally{if(inFlight.get(code)===task)inFlight.delete(code)}
}
async function resolveCurrent(force=false){const id=currentId(),epoch=++scanEpoch;if(!id?.code){current=null;renderSheet();throw Error('현재 콘텐츠 shortcode를 찾지 못함')}if(current?.code!==id.code){current=null;renderSheet()}const m=await resolve(id.code,id.kind,force);live();if(epoch!==scanEpoch||currentId()?.code!==id.code)throw abortError('화면이 변경되었습니다');current=m;refreshVisibleMetrics();return m}
function base(m){return`IG_${safe(m?.code)}`}
function ext(type,url=''){type=String(type||'').toLowerCase();if(type.includes('png')||/\.png(?:[?#]|$)/i.test(url))return'png';if(type.includes('webp')||/\.webp(?:[?#]|$)/i.test(url))return'webp';if(type.includes('avif')||/\.avif(?:[?#]|$)/i.test(url))return'avif';return'jpg'}
function names(m){return{video:`${base(m)}.mp4`,audio:`${base(m)}_a.m4a`,frame:`${base(m)}_f.jpg`}}
async function fetchMedia(url){if(!url)throw Error('원본 URL 없음');const u=new URL(url,location.href);if(u.protocol!=='https:')throw Error('브라우저에서 열 수 있는 안전한 파일 주소가 아니에요.');return request(u.href,{credentials:'omit',mode:'cors',cache:'no-cache'},async r=>{const size=Number(r.headers.get('content-length'));if(size>256*1024*1024)throw Error('256MB 이하 파일만 저장할 수 있습니다');const blob=await r.blob();if(!blob.size||blob.size>256*1024*1024)throw Error('파일 크기를 확인해주세요');return {blob,type:blob.type||r.headers.get('content-type')||'',url}},60000)}
function openDb(){return new Promise((ok,no)=>{const q=indexedDB.open(DB,1);q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains(STORE))q.result.createObjectStore(STORE)};q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})}
async function idbPut(k,v){const db=await openDb();try{await new Promise((ok,no)=>{const tx=db.transaction(STORE,'readwrite');tx.oncomplete=ok;tx.onerror=()=>no(tx.error);tx.onabort=()=>no(tx.error||Error('폴더 저장 취소'));tx.objectStore(STORE).put(v,k)})}finally{db.close()}}
async function idbGet(k){const db=await openDb();try{return await new Promise((ok,no)=>{const q=db.transaction(STORE,'readonly').objectStore(STORE).get(k);q.onsuccess=()=>ok(q.result||null);q.onerror=()=>no(q.error)})}finally{db.close()}}
function persistDir(handle){dirWrites=dirWrites.catch(()=>{}).then(()=>idbPut(DIRKEY,handle));return dirWrites}
async function restoreDir(){const revision=dirRevision;try{const handle=await idbGet(DIRKEY);if(!destroyed&&revision===dirRevision){dirHandle=handle;renderSheet()}}catch{}}
function forgetStaleDir(handle){if(handle!==dirHandle)return;dirRevision++;dirHandle=null;persistDir(null).catch(()=>{})}
function folderIssueFor(code=currentId()?.code){return code?folderIssues.get(code):undefined}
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
function setMode(mode){if(mode==='prompt'&&typeof showSaveFilePicker!=='function')throw Error('매번 선택 저장 미지원');if(mode!=='folder'&&mode!==saveMode){const hadFolderIssue=!!folderIssueFor();folderIssues.clear();for(const x of preparedDownloads.values())x.folderRetry=false;if(hadFolderIssue&&activity.state==='error')activityClear()}saveMode=mode;writeStorage(MODEKEY,mode);renderSheet()}
async function writableDir(){const h=dirHandle;try{if(!h)throw new DOMException('폴더가 선택되어 있지 않습니다.','NotFoundError');let p=typeof h.queryPermission==='function'?await h.queryPermission({mode:'readwrite'}):'granted';if(p!=='granted'&&typeof h.requestPermission==='function')p=await h.requestPermission({mode:'readwrite'});if(p!=='granted')throw new DOMException('폴더 쓰기 권한이 없습니다.','NotAllowedError');if(h!==dirHandle)throw new DOMException('저장 폴더가 바뀌었습니다.','InvalidStateError');return h}catch(error){throw folderFailure(error,'폴더 연결 확인',{handle:h})}}
async function destination(name){if(saveMode==='folder'){try{const h=await writableDir();return{kind:'folder',handle:h,label:`지정 폴더/${h.name||''}`}}catch(error){if(error.name==='AbortError')throw error;return {kind:'folder-unavailable',error}}}if(saveMode==='prompt'){const h=await showSaveFilePicker({suggestedName:name});return{kind:'file',handle:h,label:'직접 선택'}}return{kind:'default',label:'기본 다운로드'}}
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
    const issue=folderIssueFor(sourceCode);if(issue&&![...preparedDownloads.values()].some(x=>x.code===sourceCode&&x.folderRetry)){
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
function clearPreparedArchive(code=currentId()?.code){const a=preparedArchives.get(code);if(a){URL.revokeObjectURL(a.url);preparedArchives.delete(code)}}
function removePrepared(name){const x=preparedDownloads.get(name);if(!x)return;const a=preparedArchives.get(x.code);if(a?.names.includes(name))clearPreparedArchive(x.code);URL.revokeObjectURL(x.url);preparedDownloads.delete(name)}
function clearPreparedDownloads(code){
 if(code){folderIssues.delete(code);clearPreparedArchive(code);for(const [name,x] of preparedDownloads)if(x.code===code)removePrepared(name);return}
 folderIssues.clear();for(const key of [...preparedArchives.keys()])clearPreparedArchive(key);for(const name of [...preparedDownloads.keys()])removePrepared(name)
}
function preparedBytes(){let n=0;for(const x of preparedDownloads.values())n+=x.size;for(const x of preparedArchives.values())n+=x.size;return n}
function reservePrepared(size,code,credit=0){
 if(size>PREPARED_LIMIT)return false;
 for(const key of [...preparedArchives.keys()]){if(preparedBytes()-credit+size<=PREPARED_LIMIT)break;if(key!==code)clearPreparedArchive(key)}
 for(const [name,x] of preparedDownloads){if(preparedBytes()-credit+size<=PREPARED_LIMIT)break;if(x.code!==code&&!x.folderRetry&&!x.awaiting)removePrepared(name)}
 return preparedBytes()-credit+size<=PREPARED_LIMIT;
}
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
 if(names.length<2)return;
 const files=names.map(name=>({name,blob:preparedDownloads.get(name)?.code===m.code?preparedDownloads.get(name).blob:null}));
 if(files.some(x=>!x.blob)||files.reduce((n,x)=>n+x.blob.size,0)>72*1024*1024)return;
 const blob=await makeStoredZip(files);
 if(destroyed||files.some(x=>preparedDownloads.get(x.name)?.blob!==x.blob))return;
 clearPreparedArchive(m.code);if(!reservePrepared(blob.size,m.code))return;preparedArchives.set(m.code,{url:URL.createObjectURL(blob),code:m.code,name:base(m)+(partial?'_일부.zip':selected?'_선택.zip':'_전체.zip'),names:[...names],count:files.length,size:blob.size,partial});
}
function downloadNameLabel(name){if(/_자료(?:_일부)?\.zip$/i.test(name))return name.includes('_일부.zip')?'일부 자료 ZIP 받기':'자료 묶음 (ZIP) 받기';if(/_자료\.(txt|json)$/i.test(name))return name.endsWith('.json')?'자료 JSON 받기':'자료 TXT 받기';const m=name.match(/_(\d+)\.(jpg|png|webp|avif|mp4)$/i);if(m)return Number(m[1])+'번 '+(m[2].toLowerCase()==='mp4'?'영상 받기':'사진 받기');return (name.endsWith('.mp4')?'동영상':name.endsWith('.m4a')?'음원':'사진')+' 받기'}
function folderRepairHtml(code=currentId()?.code,detached=false){const folderIssue=folderIssueFor(code);if(!code||!folderIssue||saveJob)return'';const count=[...preparedDownloads.values()].filter(x=>x.code===code&&x.folderRetry).length;if(!count&&folderIssue.reconnected)return '<div class="ri98-folder-fix"><small>'+folderIssue.unprepared+'개는 파일을 받아오지 못했어요. 저장되지 않은 항목을 다시 시도해주세요.</small></div>';const action=count?'폴더 다시 선택하고 저장':'폴더 다시 선택';return '<div class="ri98-folder-fix"><button type="button" data-a="'+(detached?'repair-held-'+esc(code):'repair-folder')+'" '+(typeof showDirectoryPicker!=='function'?'disabled':'')+'>'+action+'</button><small>'+(count?'받아둔 파일 '+count+'개를 새로 고른 폴더에 저장해요.':'폴더를 고른 뒤 저장 버튼을 다시 누르세요.')+'</small>'+(!count?'<button type="button" data-a="repair-default">기본 다운로드로 전환</button>':'')+'</div>'}
async function repairFolder(code=currentId()?.code,detached=false){
 const unprepared=folderIssueFor(code)?.unprepared||0;
 const handle=await chooseDir();if(!code||!detached&&currentId()?.code!==code)return;
 const pending=[...preparedDownloads].filter(([,x])=>x.code===code&&x.folderRetry);
 if(!pending.length){folderIssues.delete(code);activityClear();notify('폴더를 연결했어요. 저장 버튼을 다시 눌러주세요.');return}
 const dest={kind:'folder',handle,label:'지정 폴더/'+(handle.name||'')};
 let done=0;
 activitySet('folder-repair','running','선택한 폴더에 저장 중');
 try{
  for(const [name,x] of pending){
   if(!detached&&currentId()?.code!==code)throw abortError('다른 게시물로 이동했습니다');
   if(preparedDownloads.get(name)!==x)continue;
   await saveBlob(x.blob,name,dest,code);markRecoveredBatch(code,name);
   const slot=name.match(/_(\d+)\.[^.]+$/);
   if(slot&&slideSelection?.code===code)slideSelection.indexes.delete(Number(slot[1])-1);
   done++;
  }
  folderIssues.delete(code);if(detached&&currentId()?.code!==code)notify(done+'개 파일 저장 완료'+(unprepared?' · '+unprepared+'개 미수집':''));activitySet('folder-repair',unprepared?'error':'success',done+'개 파일 저장 완료',unprepared?unprepared+'개는 파일을 받아오지 못했어요. 저장되지 않은 항목을 다시 시도해주세요.':dest.label);
 }catch(e){if(e.name!=='AbortError')activitySet('folder-repair','error','폴더 저장 실패',(done?done+'개 저장됨 · ':'')+err(e));throw e}
}
function preparedHtml(code=currentId()?.code){if(!code||saveJob)return'';const preparedArchive=preparedArchives.get(code);const entries=[...preparedDownloads].filter(([,x])=>x.code===code),isScreen=name=>/_screen_[a-z0-9]+-r[0-9a-f]{16}\./i.test(name),count=entries.filter(([name])=>isScreen(name)).length;let n=0;const links=entries.map(([name,x])=>{const label=isScreen(name)&&count>1?'화면 '+(name.endsWith('.mp4')?'영상 ':'사진 ')+(++n)+' 받기':downloadNameLabel(name);return '<a data-ri-file-code="'+esc(code)+'" download="'+esc(name)+'" href="'+esc(x.url)+'" title="'+esc(name)+'">'+esc(label)+'</a>'});const zip=preparedArchive?.code===code?'<a data-ri-file-code="'+esc(code)+'" class="ri98-zip-download" download="'+esc(preparedArchive.name)+'" href="'+esc(preparedArchive.url)+'">'+(preparedArchive.partial?'받아온 ':'')+preparedArchive.count+'개 한 번에 받기 (ZIP)</a>':'';const tip=entries.some(([,x])=>x.folderRetry)?'폴더에 저장하지 못한 파일이에요. 아래에서 직접 받을 수도 있어요.':entries.some(([,x])=>x.awaiting)?(zip?'ZIP 또는 필요한 파일을 눌러 받으세요.':'준비된 파일을 눌러 받으세요.'):'다운로드 목록에 없으면 여기서 다시 받으세요.';return links.length?'<section class="ri98-download-box" aria-label="파일 다시 받기"><p>'+tip+'</p><div>'+zip+links.join('')+'</div></section>':''}
async function firstFrame(url){const x=await fetchMedia(url),u=URL.createObjectURL(x.blob),v=document.createElement('video');v.setAttribute('data-ri-owned','');v.muted=true;v.playsInline=true;v.preload='auto';v.style='position:fixed;left:-9999px;top:-9999px;width:2px;height:2px';document.body.appendChild(v);function wait(event,start,ms){return new Promise((ok,no)=>{const done=e=>{clearTimeout(to);v.removeEventListener(event,good);v.removeEventListener('error',bad);e?no(e):ok()},good=()=>done(),bad=()=>done(Error('영상 프레임 로드 실패')),to=setTimeout(()=>done(Error('프레임 로드 시간초과')),ms);v.addEventListener(event,good,{once:true});v.addEventListener('error',bad,{once:true});start()})}try{await wait('loadeddata',()=>{v.src=u;v.load()},12000);live();v.pause();if(v.currentTime!==0)await wait('seeked',()=>v.currentTime=0,4000);live();if(!v.videoWidth||!v.videoHeight)throw Error('영상 크기 확인 실패');const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);return await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error('JPG 생성 실패')),'image/jpeg',.95))}finally{v.removeAttribute('src');v.load();v.remove();URL.revokeObjectURL(u)}}
async function model(m){live();if(m)return m;const id=currentId();if(!id?.code)throw Error('현재 콘텐츠 없음');if(current?.code===id.code&&freshModel(id.code))return current;return resolveCurrent()}
function saveStatusAllowed(){return !saveScope||(saveScope.code===currentId()?.code&&saveScope.generation===surfaceGeneration&&saveScope.signature===surfaceSignature())}
function activitySet(kind,state,message,detail=''){if(destroyed||batchChild||!saveStatusAllowed())return;activity.kind=kind;activity.state=state;activity.message=state==='success'&&saveMode==='default'&&['video','audio','image','photo','carousel','all3','visible'].includes(kind)?message.replace(/저장 완료|개 완료|저장 \d+\/\d+|완료/g,x=>x==='개 완료'?'개 요청':x.startsWith('저장 ')?x.replace('저장','요청'):'다운로드 요청'):message;activity.detail=detail;renderSheet()}
function activityClear(){if(batchChild||!saveStatusAllowed())return;activity.kind='';activity.state='idle';activity.message='';activity.detail='';renderSheet()}
async function withSave(fn,targetCode=currentId()?.code){if(saveJob){notify('이미 저장 작업이 진행 중입니다.');return}const key=sheetKey(),code=currentId()?.code;saveScope={code:targetCode,signature:surfaceSignature(),generation:surfaceGeneration};saveJob=true;renderSheet();try{return await fn()}finally{saveJob=false;saveScope=null;pump();if(sheet)sheet.__riHtml=null;renderSheet();if(key===sheetKey()&&currentId()?.code===code&&activity.state!=='idle'&&(sheetView==='carousel-pick'||sheetView==='detail'&&detailTab==='media')){const body=sheetBody();if(body)body.scrollTop=0}else if(key===sheetKey()&&currentId()?.code===code&&sheetView==='bundle'&&activity.kind==='bundle'&&activity.state!=='idle'){const body=sheetBody();if(body)body.scrollTop=body.scrollHeight}}}
async function saveVideo(m,dest){m=m||capturedModel();const chosen=dest?Promise.resolve(dest):destination(names(m).video);activitySet('video','running','영상 저장 중');try{const d=await chosen,x=await verifiedVideo(m),name=names(m).video,where=await saveBlob(x.blob,name,d,m.code);activitySet('video','success',saveOutcome('영상',d),`${name} · 오디오 포함 · ${where}`);return name}catch(e){if(e.name==='AbortError')activityClear();else activitySet('video','error','영상 저장 실패',err(e));throw e}}
async function saveAudio(m,dest){m=m||capturedModel();const name=names(m).audio,chosen=dest?Promise.resolve(dest):destination(name);activitySet('audio','running','음원 저장 중');try{const d=await chosen,url=dashAudio(dash(m.item));if(!url)throw Error('따로 저장할 수 있는 음원을 찾지 못했어요.');const x=await fetchMedia(url),tracks=await inspectMp4(x.blob);if(!tracks.audio||tracks.video)throw Error('분리 오디오 파일이 아닙니다');const where=await saveBlob(x.blob,name,d,m.code);activitySet('audio','success',saveOutcome('음원',d),`${name} · ${where}`);return name}catch(e){if(e.name==='AbortError')activityClear();else activitySet('audio','error','음원 저장 실패',err(e));throw e}}
async function saveImage(m,dest){m=m||capturedModel();const cover=explicitCover(m.item),suggested=cover?`${base(m)}_c.${ext('',cover)}`:names(m).frame,chosen=dest?Promise.resolve(dest):destination(suggested);activitySet('image','running','표지 사진 저장 중');try{const d=await chosen;let blob,name;if(cover){const x=await verifiedImage(m,true);blob=x.blob;name=`${base(m)}_c.${await imageType(blob)}`}else{blob=await firstFrame(videoUrl(m.item));name=names(m).frame}const where=await saveBlob(blob,name,d,m.code);activitySet('image','success',saveOutcome('표지 사진',d),`${name} · ${cover?'게시물 표지':'영상 첫 화면'} · ${where}`);return name}catch(e){if(e.name==='AbortError')activityClear();else activitySet('image','error','표지 사진 저장 실패',err(e));throw e}}
async function verifiedImage(m,cover=false){let last=Error('이미지 주소 없음');for(let pass=0;pass<2;pass++){const urls=cover?[explicitCover(m.item)]:imageCandidates(m.item).map(x=>x.url);let expired=false;for(const url of [...new Set(urls.filter(Boolean))].slice(0,3)){try{const x=await fetchMedia(url);await imageType(x.blob);return x}catch(e){if(e.name==='AbortError')throw e;last=e;if([401,403,404].includes(e.status))expired=true}}if(!expired||pass||!m.code)break;m=await resolve(m.code,m.kind,true)}throw last}
async function savePhoto(m,dest){m=m||capturedModel();const url=imageUrl(m.item),chosen=dest?Promise.resolve(dest):destination(`${base(m)}.${ext('',url)}`);activitySet('photo','running','사진 저장 중');try{const d=await chosen,x=await verifiedImage(m),name=`${base(m)}.${await imageType(x.blob)}`,where=await saveBlob(x.blob,name,d,m.code);activitySet('photo','success',saveOutcome('사진',d),`${name} · ${where}`);return name}catch(e){if(e.name==='AbortError')activityClear();else activitySet('photo','error','사진 저장 실패',err(e));throw e}}
async function carouselMedia(m,i){let parent=m,child=(parent.children?.length?parent.children:childItems(parent.item))[i];if(!child)throw Error('슬라이드 항목 없음');const identity=String(child.pk||child.id||mediaIdentity(child)||'');for(let pass=0;pass<2;pass++){try{const vid=isVideo(child),x=vid?await verifiedVideo({code:'',kind:parent.kind,item:child}):await verifiedImage({code:'',kind:parent.kind,item:child});return {blob:x.blob,suffix:vid?'mp4':await imageType(x.blob)}}catch(e){if(e.name==='AbortError'||pass||![401,403,404].includes(e.status))throw e;parent=await resolve(parent.code,parent.kind,true);const fresh=parent.children?.length?parent.children:childItems(parent.item);const next=fresh[i];if(!next||identity&&String(next.pk||next.id||mediaIdentity(next)||'')!==identity)throw Error('슬라이드가 변경되었습니다. 다시 확인하세요.');child=next}}}
async function saveCarouselItem(i){const m=capturedModel(),child=m.children?.[i];if(m.type!=='carousel'||!child)throw Error('슬라이드 항목 없음');const stem=`${base(m)}_${String(i+1).padStart(2,'0')}`,chosen=destination(stem+'.'+(isVideo(child)?'mp4':ext('',imageUrl(child))));activitySet('carousel','running',`슬라이드 ${i+1} 확인 중`);try{const d=await chosen,x=await carouselMedia(m,i),name=stem+'.'+x.suffix,where=await saveBlob(x.blob,name,d,m.code);activitySet('carousel','success',saveOutcome(`사진·영상 ${i+1}번`,d),`${name} · ${where}`)}catch(e){if(e.name==='AbortError')activityClear();else activitySet('carousel','error',`슬라이드 ${i+1} 저장 실패`,err(e));throw e}}
function carouselIndexes(count,selection){if(!count)throw Error('슬라이드 항목 없음');if(selection==null)return Array.from({length:count},(_,i)=>i);const values=[...selection];if(!values.length)throw Error('저장할 장을 선택해주세요');if(values.some(i=>!Number.isInteger(i)||i<0||i>=count))throw Error('현재 게시물의 슬라이드를 다시 선택해주세요');return [...new Set(values)].sort((a,b)=>a-b)}
function setSlideSelection(m,index){if(!m||m.type!=='carousel')return;if(slideSelection?.code!==m.code)slideSelection={code:m.code,indexes:new Set()};if(index===undefined)return;carouselIndexes(m.children?.length||0,[index]);const selected=slideSelection.indexes;selected.has(index)?selected.delete(index):selected.add(index)}
function clearSlideSelection(){slideSelection=null}
function clearTransientSelections(){clearSlideSelection();ocrSelection=null;bundleSelection=null}
function slideFingerprint(child){const identity=String(child?.pk||child?.id||mediaIdentity(child)||'');if(identity)return 'id:'+identity;const raw=isVideo(child)?videoUrl(child):imageUrl(child);return raw?'url:'+raw.split(/[?#]/)[0]:''}
function batchRecord(m,kind,keys,selected=false){const record={code:m.code,kind,selected,keys:[...keys],items:keys.map(key=>({key,state:'pending',name:'',error:'',held:false})),model:m,at:Date.now()};batchRecords.delete(m.code);batchRecords.set(m.code,record);while(batchRecords.size>12)batchRecords.delete(batchRecords.keys().next().value);return record}
function pendingBatchItems(record){return record.items.filter(x=>x.state!=='done'&&!(x.held&&x.name&&preparedDownloads.get(x.name)?.folderRetry))}
function markRecoveredBatch(code,name){const entry=batchRecords.get(code)?.items.find(x=>x.state==='failed'&&x.name===name);if(entry){entry.state='done';entry.held=false;entry.error=''}}
function retryBatchHtml(){const code=currentId()?.code,record=batchRecords.get(code);if(saveJob||!record||current?.code!==code||record.kind==='carousel'&&current?.type!=='carousel'||record.kind==='all3'&&current?.type!=='video')return '';const remaining=pendingBatchItems(record);return remaining.length?'<div class="ri98-command ri98-batch-retry"><button type="button" data-a="retry-batch">'+(remaining.every(x=>x.state==='failed')?'실패한 ':'남은 ')+remaining.length+'개 다시 저장</button></div>':''}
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
  if(available.length>=2)try{await prepareCarouselArchive(record.model,available,selected,partial)}catch{}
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
 const m=capturedModel(),record=batchRecords.get(m.code);checkRetryModel(record,m);const items=pendingBatchItems(record);if(!items.length)throw Error('다시 저장할 항목이 없어요.');
 if(record.kind==='carousel')return saveCarousel(m,items.map(x=>x.key),i=>{if(slideSelection?.code===m.code)slideSelection.indexes.delete(i)},record);
 return saveVideoSet(m,record);
}
async function saveCarousel(m,selection=null,onSaved,retryRecord=null){
 m=m||capturedModel();const ch=m.children?.length?m.children:childItems(m.item);
 if(ch.length<expectedSlides(m))throw Error('게시물 전체 목록을 받지 못했어요. 게시물을 연 뒤 화면에서 전체 저장을 사용해주세요.');
 const indexes=carouselIndexes(ch.length,selection),first=ch[indexes[0]],stem=base(m)+'_'+String(indexes[0]+1).padStart(2,'0'),chosen=selection!=null&&indexes.length===1&&!(retryRecord?.transport==='archive'&&saveMode==='default'&&multiDownload==='zip')?destination(stem+'.'+(isVideo(first)?'mp4':ext('',imageUrl(first)))):batchDestination(stem+'.jpg');
 activitySet('carousel','running','슬라이드 저장 중');
 try{
  const dest=await chosen,record=retryRecord||batchRecord(m,'carousel',indexes,selection!=null),items=record.items.filter(x=>indexes.includes(x.key));
  if(bufferedDestination(dest)&&!retryRecord)clearPreparedArchive(m.code);
  const result=await runBatchItems(record,items,dest,async(entry,d)=>{
   if(selection!=null&&currentId()?.code!==m.code)throw abortError('다른 게시물로 이동했습니다');
   const x=await carouselMedia(m,entry.key);
   if(selection!=null&&currentId()?.code!==m.code)throw abortError('다른 게시물로 이동했습니다');
   entry.name=base(m)+'_'+String(entry.key+1).padStart(2,'0')+'.'+x.suffix;
   await saveBlob(x.blob,entry.name,d,m.code);return entry.name;
  },onSaved,record.selected);
  const remaining=record.items.filter(x=>x.state!=='done').length;
  activitySet('carousel',remaining?'error':'success',remaining?record.items.filter(x=>x.state==='done').length+'/'+record.items.length+'개 처리 · '+remaining+'개 남음':'슬라이드 '+result.done+'개 '+batchResultLabel(dest));
  return {done:result.done,failed:0};
 }catch(e){if(e.name==='AbortError')activityClear();else activitySet('carousel','error','슬라이드 저장 실패',err(e));throw e}
}
function openCarouselPick(){const m=capturedModel();if(m.type!=='carousel')throw Error('여러 장 게시물에서 사용할 수 있습니다');if(sheetView!=='carousel-pick')clearSlideSelection();setSlideSelection(m);navigateSheet('carousel-pick','panel')}
function saveSelectedCarousel(){const m=capturedModel(),state=slideSelection;if(m.type!=='carousel'||state?.code!==m.code||!state.indexes.size)throw Error('저장할 장을 선택해주세요');return saveCarousel(m,[...state.indexes],i=>{if(slideSelection===state)state.indexes.delete(i)})}
function slideThumb(child){try{const u=new URL(explicitCover(child)||imageUrl(child),location.href);return u.protocol==='https:'?esc(u.href):''}catch{return ''}}
function slideChoiceRows(children,selected,blocked,prefix){
 return (children||[]).map((c,i)=>{
  const thumb=slideThumb(c),on=selected.has(i),type=isVideo(c)?'영상':'사진';
  return '<button type="button" class="ri98-slide-choice" data-a="'+prefix+i+'" aria-pressed="'+on+'" '+(blocked?'disabled':'')+'>'+(thumb?'<img src="'+thumb+'" alt="" referrerpolicy="no-referrer" loading="lazy">':'<span class="ri98-slide-placeholder" aria-hidden="true">'+type+'</span>')+'<span>'+(i+1)+'번 '+type+'</span><span aria-hidden="true">'+(on?'✓':'○')+'</span></button>'
 }).join('');
}
function carouselPickHtml(){
 const m=current,valid=m?.type==='carousel'&&m.code===slideSelection?.code;
 if(!valid)return headHtml('사진 골라 저장',true)+'<div class="ri98-choice-list">현재 게시물을 다시 확인해주세요.</div>';
 const selected=slideSelection.indexes,blocked=saveJob||activity.state==='running';
 const rows=slideChoiceRows(m.children,selected,blocked,'pick-slide-');
 const unit=(m.children||[]).some(isVideo)?'개':'장';
 return headHtml(unit==='장'?'저장할 사진 고르기':'저장할 사진·영상 고르기',true)
 +'<div class="ri98-pick-scroll">'+activityHtml()+'<p class="ri98-sheet-hint">저장할 항목을 누르세요. 다시 누르면 선택이 풀려요.<small class="ri98-pick-dest">저장 위치: '+esc(modeLabel())+'</small></p><div class="ri98-slide-grid">'+rows+'</div></div>'
 +'<div class="ri98-command ri98-slide-actions"><div class="ri98-pick-count"><span aria-live="polite">'+selected.size+unit+' 선택</span>'+(selected.size===(m.children||[]).length?'<button type="button" data-a="clear-pick" '+(blocked?'disabled':'')+'>선택 해제</button>':'<button type="button" data-a="select-all-pick" '+(blocked?'disabled':'')+'>전체 선택</button>'+(selected.size?'<button type="button" data-a="clear-pick" '+(blocked?'disabled':'')+' >선택 해제</button>':''))+'</div><button type="button" class="primary" data-a="save-selected" '+(!selected.size||blocked?'disabled':'')+'>'+(selected.size?selected.size+unit+' 저장':'선택 저장')+'</button></div>';
}
async function saveVideoSet(m,retryRecord=null){
 m=m||capturedModel();const keys=['video','audio','image'],record=retryRecord||null,items=record?pendingBatchItems(record):null;
 const chosen=batchDestination(names(m).video);
 try{
  const dest=await chosen,r=record||batchRecord(m,'all3',keys);
  if(bufferedDestination(dest)&&!record)clearPreparedArchive(m.code);
  const result=await runBatchItems(r,items||r.items,dest,async(entry,d)=>{
   const f=entry.key==='video'?saveVideo:entry.key==='audio'?saveAudio:saveImage;
   entry.name=entry.key==='video'?names(m).video:entry.key==='audio'?names(m).audio:'';
   batchChild=true;try{return await f(m,d)}catch(e){if(entry.key==='image'){const matches=[...preparedDownloads].filter(([name,x])=>x.code===m.code&&x.folderRetry&&name.startsWith(base(m)+'_')&&/_(c\.(jpg|png|webp|avif)|f\.jpg)$/i.test(name));if(matches.length===1)entry.name=matches[0][0]}throw e}finally{batchChild=false}
  },null,false);
  const remaining=r.items.filter(x=>x.state!=='done').length;
  activitySet('all3',remaining?'error':'success',remaining?'파일 '+(r.items.length-remaining)+'/3개 처리 · '+remaining+'개 남음':result.done+'개 '+batchResultLabel(dest));
  return result.names;
 }catch(e){if(e.name==='AbortError')activityClear();else activitySet('all3','error','파일 저장 실패',err(e));throw e}
}
function metricValues(rec){if(rec?.schema!==2)rec=null;const d=deriveMetric(rec||{});return{views:fmtCount(rec?.views),likes:fmtCount(rec?.likes),comments:fmtCount(rec?.comments),reposts:fmtCount(rec?.reposts),er:d.erApprox?'≈'+fmtPct(d.er):fmtPct(d.er),growth:fmtPct(d.growth,true),multiple:fmtMul(d.multiple),date:shortDate(rec?.postedAt)}}
function gridRows(code){const rec=metricStore[code];if(!rec)return{row1:['','','',''],row2:['','','','']};const v=metricValues(rec);return{row1:[v.views?`▶${v.views}`:'',v.likes?`♥${v.likes}`:'',v.comments?`●${v.comments}`:'',v.reposts?`↻${v.reposts}`:''],row2:[v.er?`ER ${v.er}`:'',v.growth?`24h ${v.growth}`:'',v.multiple||'',v.date||'']}}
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
function renderCardMetrics(ui,code){if(destroyed)return;const rows=gridRows(code),box=ui?.querySelector('.ri98-metrics');if(!box)return;box.hidden=false;const els=box.querySelectorAll('.ri98-row');[rows.row1,rows.row2].forEach((vals,j)=>[...els[j].children].forEach((sp,i)=>{const text=vals[i]||'';if(sp.textContent!==text)sp.textContent=text;sp.classList.toggle('empty',!text)}))}
function removeCardUi(a){a.querySelector(':scope > .ri98-card-ui')?.remove();a.classList.remove('ri98-host')}
function ensureCard(a,id){a.classList.add('ri98-host');let ui=a.querySelector(':scope > .ri98-card-ui');if(!ui){ui=document.createElement('div');ui.className='ri98-card-ui';ui.innerHTML=`<button class="ri98-save" type="button" aria-label="저장">${dlIcon}</button><div class="ri98-metrics"><div class="ri98-row r1"><span></span><span></span><span></span><span></span></div><div class="ri98-row r2"><span></span><span></span><span></span><span></span></div></div>`;a.appendChild(ui);ui.querySelector('.ri98-save').addEventListener('click',onGridSave)}ui.dataset.code=id.code;ui.dataset.kind=id.kind;renderCardMetrics(ui,id.code);const r=a.getBoundingClientRect();if(r.bottom>-innerHeight*.5&&r.top<innerHeight*1.5)queueResolve(id)}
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
 const valid=new Set();
 for(const {article,id,media} of items){
  valid.add(article);article.classList.add('ri98-feed-article');
  const host=media.parentElement||article;
  let bar=article.querySelector('.ri98-feed');
  if(!bar){
   bar=document.createElement('div');bar.className='ri98-feed';
   bar.innerHTML='<div class="ri98-feed-title">게시물 정보</div><div class="ri98-feed-grid"></div>';
  }
  if(bar.parentElement!==host){
   const old=bar.parentElement;host.classList.add('ri98-feed-host');host.appendChild(bar);
   if(old&&!old.querySelector('.ri98-feed'))old.classList.remove('ri98-feed-host');
  }
  if(bar.dataset.code!==id.code)bar.dataset.code=id.code;
  const r=article.getBoundingClientRect();
  if(r.bottom>-innerHeight*.5&&r.top<innerHeight*1.5){mergeNative(id.code,article);queueResolve(id)}
  renderResearchGrid(bar.querySelector('.ri98-feed-grid'),metricStore[id.code],true);
 }
 document.querySelectorAll('article.ri98-feed-article').forEach(a=>{
  if(valid.has(a))return;
  const bar=a.querySelector('.ri98-feed'),host=bar?.parentElement;bar?.remove();
  if(host&&!host.querySelector('.ri98-feed'))host.classList.remove('ri98-feed-host');
  a.classList.remove('ri98-feed-article');
 });
}
function readSurfaceFrame(grids,feeds){
 const route=routeId(),stream=/^\/reels\/?$/i.test(location.pathname);
 const root=stream||route?.kind==='reel'?currentReelRoot():null;
 return {id:route||(stream?streamReelId(root):feedTargetId(feeds)||gridTargetId(grids)),reelRoot:root};
}
function ensureCards(){
 frameId=0;ensureQueued=false;if(destroyed)return;
 const grids=gridAnchors(),feeds=feedItems(),valid=new Set(grids.map(x=>x.a)),previous=surfaceFrame;
 surfaceFrame=readSurfaceFrame(grids,feeds);
 try{
  if(surfaceFrame.id)queueResolve(surfaceFrame.id,true);
  document.querySelectorAll('a.ri98-host').forEach(a=>{if(!valid.has(a))removeCardUi(a)});
  for(const {a,id} of grids)ensureCard(a,id);
  ensureFeed(feeds);syncSurface();
 }finally{surfaceFrame=previous}
}
function scheduleEnsure(){if(destroyed||ensureQueued)return;ensureQueued=true;frameId=requestAnimationFrame(ensureCards)}
function queueResolve(id,priority=false){
 if(destroyed||Date.now()<apiBlockedUntil||!id?.code||freshModel(id.code)||inFlight.has(id.code))return;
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
function pump(){while(!destroyed&&!saveJob&&workers<2&&queue.length&&Date.now()>=apiBlockedUntil){const id=queue.shift();workers++;resolve(id.code,id.kind).catch(()=>{}).finally(()=>{pending.delete(id.code);workers--;if(!destroyed)pump()})}}
function onGridSave(e){e.preventDefault();e.stopImmediatePropagation();const b=e.currentTarget,a=b.closest('a'),id=parseHref(a?.getAttribute('href')||'');if(id)openGridMenu(id,b)}
function positionMenu(trigger){if(!menu)return;const r=trigger.getBoundingClientRect(),mr=menu.getBoundingClientRect(),bottomLimit=Math.max(120,innerHeight-78);let left=Math.max(6,Math.min(innerWidth-mr.width-6,r.left)),top=r.bottom+6;if(top+mr.height>bottomLimit)top=Math.max(8,r.top-mr.height-6);menu.style.left=`${left}px`;menu.style.top=`${top}px`}
function addMenuButton(label,fn,wide=false){const owner=menu,b=document.createElement('button');b.textContent=label;if(wide)b.className='wide';b.onclick=async e=>{e.preventDefault();e.stopPropagation();if(menu!==owner)return;const trigger=menu?.__trigger,html=trigger?.innerHTML,targetCode=menu?.__targetCode;closeMenu();if(saveJob){notify('이미 저장 작업이 진행 중입니다.');return}try{if(trigger){trigger.innerHTML='<span class="ri98-spinner"></span>';trigger.disabled=true}await withSave(fn,targetCode);live();if(trigger)trigger.textContent=saveMode==='default'?'↓':'✓'}catch(x){if(!destroyed&&trigger)trigger.textContent=x.name==='AbortError'?'': '!';if(!destroyed&&x.name!=='AbortError')notify(x.message||'저장에 실패했습니다.')}finally{if(trigger&&!destroyed)later(()=>{trigger.innerHTML=html||dlIcon;trigger.disabled=false},1100)}};menu.appendChild(b)}
function openGridMenu(id,trigger){closeMenu();menu=document.createElement('div');menu.id='ri98-menu';menu.__trigger=trigger;menu.__targetCode=id.code;document.documentElement.appendChild(menu);const owner=menu,build=m=>{if(destroyed||menu!==owner||m.code!==id.code||parseHref(trigger.closest?.('a')?.getAttribute('href')||'')?.code&&parseHref(trigger.closest('a').getAttribute('href')).code!==id.code)return;menu.innerHTML='';if(currentId()?.code===m.code)current=m;if(m.type==='carousel')addMenuButton(m.children.length>=2&&m.children.length===expectedSlides(m)?'전체 저장':'게시물 열기',()=>m.children.length>=2&&m.children.length===expectedSlides(m)?saveCarousel(m):location.assign('/p/'+m.code+'/'),true);else if(m.type==='photo')addMenuButton('원본 사진',()=>savePhoto(m),true);else{addMenuButton('영상',()=>saveVideo(m));addMenuButton('음원',()=>saveAudio(m));addMenuButton('표지 사진',()=>saveImage(m));addMenuButton('영상·음원·표지',()=>saveVideoSet(m))}positionMenu(trigger)};const cached=freshModel(id.code);if(cached){build(cached);return}const wait=document.createElement('button');wait.className='wide';wait.disabled=true;wait.textContent='콘텐츠 확인 중';menu.appendChild(wait);positionMenu(trigger);resolve(id.code,id.kind).then(build).catch(()=>{if(menu===owner){menu.innerHTML='';addMenuButton('게시물 열기',()=>{location.assign('/'+(id.kind==='reel'?'reel':id.kind==='tv'?'tv':'p')+'/'+id.code+'/')},true);positionMenu(trigger)}})}
function closeMenu(){menu?.remove();menu=null}
function modeLabel(){return saveMode==='folder'?(dirHandle?.name?`지정 폴더 · ${dirHandle.name}`:'지정 폴더'):saveMode==='prompt'?'매번 선택':'기본 다운로드'}
function currentRecord(){const id=currentId()?.code;return id?metricStore[id]||null:null}
function currentModel(id=currentId()){return id?.code&&current?.code===id.code?current:null}
function researchCells(rec,placeholder='확인중'){const v=metricValues(rec||{});return metricDefs.map(([key,label])=>({key,label,value:v[key]||placeholder,known:!!v[key]}))}
function renderResearchGrid(el,rec,compact=false){if(destroyed||!el)return;setHtml(el,researchCells(rec,compact?'·':'확인중').map(x=>`<div class="${x.known?'known':'pending'}"><span>${x.label}</span><b>${esc(x.value)}</b></div>`).join(''))}
function researchGridHtml(rec,cls='',placeholder='확인 중'){return`<div class="ri98-research-grid ${cls}">${researchCells(rec,placeholder).map(x=>`<div class="${x.known?'known':'pending'}"><span>${x.label}</span><b>${esc(x.value)}</b></div>`).join('')}</div>`}
function saveOutcome(what,dest){return what+' '+batchResultLabel(dest)}
function readableSaveDetail(detail,status=activity){
 if(status.state==='success'&&status.message.includes('다운로드 요청'))return /원본 (화질|품질)/.test(detail)?'화면 파일 · 원본 화질 미확인':'';
 if(status.state!=='error')return detail;
 const counts=detail.match(/^(?:PartialSaveError: )?(\d+)개 중 (\d+)개 (다운로드 요청|저장|준비), (\d+)개 실패/);
 if(counts)return counts[2]+'개 '+counts[3]+' · '+counts[4]+'개 실패';
 if(/HTTP (403|429|401)\b|Failed to fetch|NetworkError|Load failed/i.test(detail))return '인스타에서 파일을 가져오지 못했어요. 게시물로 돌아가 다시 시도해주세요.';
 if(/HTTP 404\b/.test(detail))return '파일을 찾지 못했어요. 게시물을 다시 열어주세요.';
 return detail.replace(/^(?:Error|TypeError|DOMException|[A-Za-z]+Error): /,'');
}
function activityHtml(showStatus=true,showFiles=true,status=activity){const files=showFiles?folderRepairHtml()+retryBatchHtml()+preparedHtml():'';if(!showStatus||!status||status.state==='idle')return files;const detail=readableSaveDetail(status.detail||'',status);return '<div role="status" class="ri98-activity '+(status.state==='error'?'error':status.state==='partial'?'partial':'')+'"><span class="dot"></span><div><b>'+esc(status.message)+'</b>'+(detail?'<small>'+esc(detail)+'</small>':'')+'</div></div>'+files}
function typeLabel(m=currentModel()){
 if(m?.type==='video')return '동영상';
 if(m?.type==='photo')return '사진 1장';
 if(m?.type!=='carousel')return '게시물';
 const total=expectedSlides(m),children=m.children||[];
 if(!total)return '여러 장 게시물';
 if(children.length!==total)return '전체 '+total+'개 · 목록 미확인';
 const videos=children.filter(isVideo).length,photos=total-videos;
 return [photos?'사진 '+photos+'장':'',videos?'영상 '+videos+'개':''].filter(Boolean).join(' · ');
}
function headHtml(title,back=false){return`<header class="ri98-head">${back?'<button data-a="back" class="icon" aria-label="뒤로">‹</button>':'<span class="ri98-head-slot" aria-hidden="true"></span>'}<h2 class="ri98-title">${esc(title)}</h2><button data-a="close" class="icon" aria-label="접기">⌄</button></header>`}
function isInfoActivity(){return ['resolve','comments','stt','ocr'].includes(activity.kind)}
function isMediaSaveError(){return activity.state==='error'&&['video','audio','image','photo','carousel','all3','visible'].includes(activity.kind)}
function contentCompactHtml(){
 const id=currentId(),model=currentModel(id),reel=reelView(),known=expectedSlides(model),carousel=model?.type==='carousel'&&model.children?.length>1&&model.children.length===known;
 const action=carousel?'carousel-pick':model?.type==='photo'?'photo':model?.type==='video'?'video':'retry';
 const label=action==='carousel-pick'?(model.children.some(isVideo)?'골라 저장':'사진 골라 저장'):action==='photo'?'사진 저장':action==='video'?(reel?'릴스 저장':'동영상 저장'):!id?(reel?'저장할 릴스 없음':'저장할 게시물 없음'):'다시 확인';
 const checking=infoActivities.resolve?.state==='running',failure=id&&failures.get(id.code),waiting=id&&!model&&(checking||!failure),saveFailed=isMediaSaveError()&&!folderIssueFor(id?.code),blocked=visibleBusy||saveJob;
 const shown=id&&(!model||model.type==='carousel'&&!carousel||saveFailed)&&visibleMedia(id);
 const all=carousel?'carousel':shown&&nativeCarousel(shown)?'visible-all':'';
 const onlyScreen=shown&&(!model||model.type==='carousel'&&!carousel),primaryAction=onlyScreen?'visible':action,primaryLabel=onlyScreen?(shown.video?'화면 영상 저장':reel?'표지 사진 저장':'현재 사진 저장'):checking&&action==='retry'?'확인 중':label;
 const subtitle=onlyScreen?'':model&&action!=='retry'?((model.username&&model.username!=='unknown'?'@'+model.username+' · ':'')+typeLabel()):!id?(reel?'릴스를 먼저 열어주세요.':'게시물을 먼저 열어주세요.'):waiting?'저장할 파일을 찾는 중이에요.':'저장할 파일을 찾지 못했어요.';
 const secondary=all?`<button data-a="${all}" ${blocked?'disabled':''}>전체 저장</button>`:model||shown?'<button data-a="media">'+(reel&&model?'음원·표지':'저장 옵션')+'</button>':'';
 const fallback=onlyScreen?'<small class="ri98-fallback-note">'+(all==='visible-all'?'전체 저장은 화면에서 보이는 파일을 모아요.':'화면에 보이는 파일을 저장해요.')+'</small>':'';
 const extra=saveFailed&&shown?`<div class="ri98-command ri98-visible-actions">${onlyScreen?'':'<button data-a="visible">화면 파일 저장</button>'}<button data-a="open-visible">파일 열기</button></div>`:saveFailed&&model&&model.type!=='carousel'?'<div class="ri98-command"><button data-a="open-original">파일 주소 열기</button></div>':'';
 return headHtml(reel?'릴스 저장':'게시물 저장')+`<div class="ri98-compact-body">${subtitle?'<p class="ri98-compact-meta">'+esc(subtitle)+'</p>':''}<div class="ri98-command ri98-main-actions">${secondary}<button class="primary" data-a="${primaryAction}" ${blocked||!id||waiting&&!onlyScreen||checking&&primaryAction==='retry'?'disabled':''}>${primaryLabel}</button></div>${activityHtml(!isInfoActivity())}${extra}${fallback}<div class="ri98-compact-links"><button data-a="storage" aria-label="저장 위치 변경" title="${esc(modeLabel())}">저장 위치 ›</button>${all?'<button data-a="media">저장 옵션</button>':''}<button data-a="detail">게시물 정보</button><button data-a="global">설정</button></div></div>`;
}
const detailTabs=[
 ['summary','요약','게시물 한눈에 보기'],
 ['content','본문','본문과 인식 결과'],
 ['comments','댓글','댓글과 답글'],
 ['analysis','분석','문구 살펴보기'],
 ['media','저장','저장할 파일 고르기']
];
function tabBar(){return `<div class="ri98-tabs" role="tablist" aria-label="게시물 정보 메뉴">${detailTabs.map(([k,l])=>`<button type="button" id="ri98-tab-${k}" role="tab" data-tab="${k}" aria-controls="ri98-detail-panel" aria-selected="${detailTab===k}" tabindex="${detailTab===k?0:-1}" class="${detailTab===k?'active':''}">${l}</button>`).join('')}</div>`}
function selectDetailTab(tab){
 if(!detailTabs.some(([key])=>key===tab))return;
 detailTab=tab;renderSheet();sheet.querySelector('[data-tab="'+tab+'"]')?.focus({preventScroll:true});
}
function detailIntro(){
 const [, ,title]=detailTabs.find(([key])=>key===detailTab)||detailTabs[0],save=detailTab==='media';
 return `<div class="ri98-tab-intro"><h3>${title}</h3>${save?'<p>저장 위치: '+esc(modeLabel())+'</p>':''}${save?'<button type="button" data-a="storage">저장 위치 변경</button>':''}</div>`;
}
function postMaterial(id=currentId()){
 if(!id?.code||!/^[A-Za-z0-9_-]+$/.test(id.code))throw Error('게시물을 먼저 열어주세요.');
 const code=id.code,m=current?.code===code?current:null,r=researchStore[code]||{},rec=metricStore[code],username=m?.username||rec?.username;
 return {code,url:'https://www.instagram.com/'+(id.kind==='reel'?'reel':id.kind==='tv'?'tv':'p')+'/'+code+'/',username:username&&username!=='unknown'?username:null,metrics:rec?Object.fromEntries(['views','likes','comments','reposts','postedAt'].filter(k=>rec[k]!=null).map(k=>[k,rec[k]])):null,caption:typeof r.caption==='string'?r.caption:null,comments:r.comments||null,stt:r.stt||null,ocr:r.ocr||null,ocrBatch:r.ocrBatch||null,ocrLegacy:r.ocrLegacy||null};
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
 if(p.caption)out.push('[본문]\n'+p.caption);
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
 const p=postMaterial(),name='IG_'+safe(p.code)+'_자료.'+format,chosen=destination(name);
 const text=format==='json'?JSON.stringify(p,null,2):postMaterialText(p),type=format==='json'?'application/json':'text/plain;charset=utf-8';
 activitySet('material','running','자료 저장 중');
 try{const dest=await chosen;await saveBlob(new Blob([text],{type}),name,dest,p.code);activitySet('material','success',saveOutcome('수집 자료',dest),name)}catch(e){if(e.name==='AbortError')activityClear();else activitySet('material','error','자료 저장 실패',err(e));throw e}
}
const BUNDLE_FIELDS=[['media','원본 사진·영상'],['caption','게시물 본문'],['metrics','조회·반응 정보'],['comments','댓글·답글'],['ocr','글자 인식 결과'],['stt','음성 인식 결과']];
const BUNDLE_PRESETS={all:['media','caption','metrics','comments','ocr','stt'],text:['caption','metrics','comments','ocr','stt'],quick:['media','caption']};
const BUNDLE_PREF_KEY='riBundlePresetV1';
function bundleFields(keys){return BUNDLE_FIELDS.map(([key])=>key).filter(key=>keys.includes(key))}
function savedBundleFields(){const raw=readJson(BUNDLE_PREF_KEY,{});return Array.isArray(raw.fields)?bundleFields(raw.fields):[...BUNDLE_PRESETS.quick]}
function bundleAvailability(p,m,key){
 if(key==='media')return m&&m.code===p.code&&(m.type==='carousel'?m.children?.length===expectedSlides(m)&&expectedSlides(m)>0:['photo','video'].includes(m.type))?'수집 가능':'원본 정보 미확인';
 if(key==='caption')return p.caption===null?'미수집':p.caption?'수집됨':'본문 없음';
 if(key==='metrics')return p.metrics&&Object.keys(p.metrics).length?'확인된 값만 포함':'미수집';
 if(key==='comments')return p.comments?(p.comments.error||p.comments.hasMore?'일부 수집':'수집됨'):'미수집';
 if(key==='ocr')return p.ocr?(p.ocrBatch?(p.ocr.coverage||'항목별 결과'):'수집됨'):'미수집';
 return p.stt?'수집됨':'미수집';
}
function openBundle(){const p=postMaterial();bundleSelection={code:p.code,fields:new Set(savedBundleFields())};navigateSheet('bundle','panel')}
function materialDownloadHtml(code,zipOnly=false){
 if(saveJob||!code)return '';
 const files=[...preparedDownloads].filter(([name,x])=>x.code===code&&(/_자료(?:_일부)?\.zip$/i.test(name)||!zipOnly&&/_자료\.(txt|json)$/i.test(name)));
 const links=files.map(([name,x])=>{
  const zip=name.endsWith('.zip'),label=zip?(name.includes('_일부.zip')?'일부 자료 ZIP':'자료 ZIP'):name.endsWith('.txt')?'자료 TXT':'자료 JSON';
  return '<a'+(zip?' class="ri98-zip-download"':'')+' data-ri-file-code="'+esc(code)+'" download="'+esc(name)+'" href="'+esc(x.url)+'">'+label+(x.awaiting?' 받기':' 다시 받기')+'</a>';
 }).join('');
 const repair=files.some(([,x])=>x.folderRetry)?folderRepairHtml(code):'';
 return files.length?'<section class="ri98-download-box" aria-label="수집 자료 파일">'+repair+'<div>'+links+'</div></section>':'';
}
function bundleDownloadHtml(code){return materialDownloadHtml(code,true)}
function bundleHtml(){
 if(!currentId()?.code)return headHtml('자료 묶음',true)+emptyTab('게시물을 다시 선택해주세요.');
 const p=postMaterial(),m=current?.code===p.code?current:null,state=bundleSelection;
 if(!state||state.code!==p.code)return headHtml('자료 묶음',true)+emptyTab('게시물을 다시 선택해주세요.');
 const active=state.fields;
 return headHtml('자료 묶음',true)+'<div class="ri98-list ri98-bundle-body">'+panelCard('구성 선택','<div class="ri98-tab-actions">'+researchButton('bundle-preset-quick','사진·영상 + 본문',saveJob)+researchButton('bundle-preset-text','수집 자료만',saveJob)+researchButton('bundle-preset-all','전체 자료',saveJob)+'</div>')+
 '<div class="ri98-choice-list ri98-bundle-choices">'+BUNDLE_FIELDS.map(([key,label])=>'<button type="button" data-a="bundle-toggle-'+key+'" aria-pressed="'+active.has(key)+'" class="'+(active.has(key)?'active':'')+'" '+(saveJob?'disabled':'')+'><div><b>'+esc(label)+'</b><small>'+esc(bundleAvailability(p,m,key))+'</small></div><span>'+(active.has(key)?'✓':'')+'</span></button>').join('')+'</div>'+
 '<p class="ri98-tab-text">출처·포함목록 자동 포함 · 댓글·인식은 수집된 결과만 저장</p>'+ (activity.kind==='bundle'?activityHtml(true,false):'')+bundleDownloadHtml(p.code)+'</div>'+
 '<div class="ri98-command ri98-bundle-actions"><button class="primary" data-a="bundle-export" '+(!active.size||saveJob?'disabled':'')+'>자료 ZIP 저장</button></div>';
}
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
 const out=[];
 if(!m||m.code!==p.code){out.push({state:'missing',error:'원본 정보 미확인'});return out}
 if(m.type==='carousel'){
  const count=expectedSlides(m);if(!count||m.children?.length!==count){out.push({state:'missing',expected:count,error:'전체 항목 목록 미확인'});return out}
  for(let i=0;i<count;i++){
   live();try{
    const x=await carouselMedia(m,i),name=String(i+1).padStart(2,'0')+'.'+x.suffix;
    add({name,blob:x.blob});out.push({index:i+1,state:'included',name});
   }catch(e){if(e.name==='AbortError')throw e;out.push({index:i+1,state:'failed',error:String(e.message||e).slice(0,240)})}
   activitySet('bundle','running','원본 파일 확인 '+(i+1)+'/'+count);
  }
 }else if(m.type==='photo'||m.type==='video'){
  try{const x=m.type==='photo'?await verifiedImage(m):await verifiedVideo(m),suffix=m.type==='photo'?await imageType(x.blob):'mp4',name='원본.'+suffix;add({name,blob:x.blob});out.push({state:'included',name})}
  catch(e){if(e.name==='AbortError')throw e;out.push({state:'failed',error:String(e.message||e).slice(0,240)})}
 }else out.push({state:'missing',error:'지원하는 원본 유형 미확인'});
 return out;
}
async function exportBundle(){
 const p=postMaterial(),m=current?.code===p.code?current:null,state=bundleSelection;
 if(!state||state.code!==p.code||!state.fields.size)throw Error('묶을 자료를 선택해주세요.');
 const fields=bundleFields([...state.fields]),name=base(p)+'_자료.zip',chosen=destination(name);chosen.catch(()=>{});
 writeStorage(BUNDLE_PREF_KEY,JSON.stringify({fields}));activitySet('bundle','running','자료 묶음 준비 중');
 try{
  const dest=await chosen,{files,sections}=bundleTextEntries(p,fields);let bytes=files.reduce((n,x)=>n+x.blob.size,0),limit=72*1024*1024-256*1024;
  if(bytes>limit)throw Error('수집 자료가 ZIP 용량 한도를 넘었어요. TXT 또는 JSON으로 저장해주세요.');
  const add=file=>{if(bytes+file.blob.size>limit)throw Error('ZIP 용량 한도 초과');files.push(file);bytes+=file.blob.size};
  if(fields.includes('media')){const entries=await bundleMediaEntries(m,p,add);const ok=entries.filter(x=>x.state==='included').length;sections.media={state:ok===entries.length&&ok?'included':ok?'partial':'missing',entries}}
  const partial=Object.values(sections).some(x=>x.state!=='included');
  const manifest={version:V,code:p.code,url:p.url,createdAt:new Date().toISOString(),requested:fields,partial,sections};
  files.push(bundleText('포함목록.json',manifest,true));
  const blob=await makeStoredZip(files);live();
  const actual=partial&&dest.kind!=='file'?base(p)+'_자료_일부.zip':name;
  if(blob.size>72*1024*1024)throw Error('ZIP 용량 한도 초과');
  if(dest.kind==='default'){
   await saveBlob(blob,actual,{kind:'archive',label:'ZIP 다운로드'},p.code);
   activitySet('bundle',partial?'partial':'success',partial?'일부 자료 ZIP 준비됨':'자료 ZIP 준비됨',partial?'포함목록.json에서 누락 항목을 확인하세요.':'아래 ZIP을 눌러 받으세요.');
  }else{
   await saveBlob(blob,actual,dest,p.code);
   activitySet('bundle',partial?'partial':'success',partial?'일부 자료 ZIP 저장 완료':'자료 ZIP 저장 완료',partial?'포함목록.json에서 누락 항목을 확인하세요.':actual);
  }
 }catch(e){if(e.name==='AbortError')activityClear();else activitySet('bundle','error','자료 ZIP 저장 실패',err(e));throw e}
}
function materialActions(id){if(!id?.code)return '';return panelCard('수집 자료','<div class="ri98-tab-actions">'+researchButton('copy-source','출처 복사')+researchButton('copy-material','자료 복사')+researchButton('export-post-txt','TXT 저장',saveJob)+researchButton('export-post-json','JSON 저장',saveJob)+researchButton('open-bundle','자료 ZIP',saveJob)+'</div>'+ (['material','bundle'].includes(activity.kind)?activityHtml(true,false):'')+materialDownloadHtml(id.code))}
function metricTime(at){const n=Number(at);if(!Number.isFinite(n)||n<=0||n>Date.now())return '';const d=new Date(n);return [d.getMonth()+1,d.getDate()].join('/')+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}
function metricEvidenceHtml(rec){
 if(rec?.schema!==2)return '';
 const d=deriveMetric(rec),rows=[];
 for(const [key,label] of metricDefs.slice(0,4)){
  if(scalarNum(rec[key])===undefined)continue;
  const obs=metricObservation(rec,key),when=metricTime(obs?.at);
  rows.push('<div><span>'+esc(label)+'</span><b>'+esc(Number(rec[key]).toLocaleString('ko-KR'))+(obs?.source==='native'?' (화면 값)':'')+'</b><small>'+esc(when?(when+' 확인'):'확인 시각 없음')+'</small></div>');
 }
 if(d.er!==undefined)rows.push('<div><span>반응률</span><b>'+esc((d.erApprox?'약 ':'')+fmtPct(d.er))+'</b><small>(좋아요 + 댓글 + 재게시) ÷ 조회수 × 100 · 10분 이내 관측값</small></div>');
 else if(scalarNum(rec.views)>0)rows.push('<div><span>반응률</span><small>같은 시간대의 조회·반응 기록이 필요해요.</small></div>');
 if(d.growthBaseline)rows.push('<div><span>24시간 변화</span><b>'+esc(fmtPct(d.growth,true))+'</b><small>'+esc(metricTime(d.growthBaseline.at)+' · '+fmtCount(d.growthBaseline.views)+'회, '+d.growthBaseline.hours.toFixed(1)+'시간 전')+'</small></div>');
 if(d.baseline)rows.push('<div><span>평소 대비</span><b>'+esc(d.baseline.median>0?fmtMul(d.multiple):'비교 기록 부족')+'</b><small>'+esc((d.baseline.type&&d.baseline.type!=='unknown'?'같은 유형의 ':'')+'수집 기록 '+d.baseline.count+'개'+(d.baseline.median>0?' · 중앙값 '+fmtCount(d.baseline.median)+'회':' · 최소 5개 필요'))+'</small></div>');
 return rows.length?'<details class="ri98-metric-evidence" data-ri-keep="metric-evidence"><summary>수치 원본·계산 기준</summary><div>'+rows.join('')+'</div></details>':'';
}
function summaryTab(){
 const r=currentRecord(),id=currentId(),m=currentModel(id),unavailable=id&&failures.has(id.code)&&!m;
 const checking=infoActivities.resolve?.state==='running',reported=infoActivities.resolve?.state==='error';
 const info=unavailable?'<div class="ri98-research-card">'+(checking||reported?'':'<p class="ri98-tab-text">조회·반응 같은 게시물 정보를 확인할 수 없어요.</p>')+'<button type="button" data-a="retry" '+(checking?'disabled':'')+'>게시물 정보 다시 확인</button></div>':'';
 return info+`<section class="ri98-section"><h4>조회·반응</h4>${r?researchGridHtml(r,'summary','미확인')+metricEvidenceHtml(r):unavailable?'':emptyTab('표시할 조회·반응이 없어요.')}</section><section class="ri98-section"><h4>기본 정보</h4><div class="ri98-info"><div><span>계정</span><b>${esc(m?.username&&m.username!=='unknown'?'@'+m.username:r?.username&&r.username!=='unknown'?'@'+r.username:'미확인')}</b></div><div><span>유형</span><b>${esc(typeLabel())}</b></div><div><span>게시물 코드</span><b>${esc(id?.code||'미확인')}</b></div></div></section>`+materialActions(id);
}
function emptyTab(message){return '<p class="ri98-tab-empty">'+esc(message)+'</p>'}
function panelCard(title,body){return '<section class="ri98-research-card"><h4>'+esc(title)+'</h4>'+body+'</section>'}
function panelText(text){return '<p class="ri98-tab-text">'+esc(text)+'</p>'}
function contentTab(){
 const r=researchRecord(),m=currentModel(),busy=k=>researchBusy.has((m?.code||'')+':'+k);
 const caption=panelCard('게시물 본문',r.caption?panelText(r.caption)+researchButton('copy-caption','본문 복사'):emptyTab(m?'게시물에 표시할 본문이 없어요.':'게시물 본문을 가져오지 못했어요.'));
 const speech=panelCard('음성 인식',panelText(m&&!researchMedia(m,'stt')?'이 게시물에는 인식할 수 있는 영상이 없어요.':m?.type==='carousel'?'여러 장 게시물에서는 첫 번째로 인식할 수 있는 영상의 음성을 글로 바꿔요.':'이 기기에서 영상의 음성을 글로 바꿔요. 처음에는 인식 파일을 내려받아요.')
  +'<div class="ri98-tab-actions">'+researchButton('stt',busy('stt')?'인식 중…':'음성 인식',!researchMedia(m,'stt')||busy('stt'))+researchButton('import-stt','음성 결과 가져오기',!m||busy('stt'))+'</div>'
  +(r.stt?.text?panelText(r.stt.text)+researchButton('copy-stt','음성 결과 복사'):'')+(r.stt?.chunks?.length?textCard('시간대별 문장',r.stt.chunks.map(x=>timeLabel(x.start)+' ~ '+timeLabel(x.end)+'  '+x.text).join('\n')):''));
 const ocr=m?.type==='carousel'?carouselOcrCard(m,r,busy('ocr')):panelCard('화면 글자 인식',panelText('사진이나 영상 속 글자를 읽어요. 영상은 2초마다 최대 60장을 확인해요.')
  +'<div class="ri98-tab-actions">'+researchButton('ocr',busy('ocr')?'인식 중…':'글자 인식',!m||busy('ocr'))+researchButton('import-ocr','글자 결과 가져오기',!m||busy('ocr'))+'</div>'
  +(r.ocr?.text?panelText(r.ocr.text)+researchButton('copy-ocr','글자 결과 복사'):'')+(r.ocr?.frames?.length?textCard(r.ocr.coverage||'인식 범위',r.ocr.frames.map(f=>timeLabel(f.time)+'\n'+(f.lines.length?f.lines.map(l=>l.text+(l.bbox?` [${l.bbox.x0},${l.bbox.y0}–${l.bbox.x1},${l.bbox.y1}]`:'')).join('\n'):f.text)).join('\n\n')):''));
 return caption+speech+ocr;
}
function commentsTab(){
 const m=currentModel(),c=researchRecord().comments,rows=c?.rows||[],busy=!!m&&researchBusy.has(m.code+':comments'),counts={};
 for(const row of rows)for(const label of row.labels||[])counts[label]=(counts[label]||0)+1;
 const status=!m?'게시물 정보를 불러온 뒤 댓글을 가져올 수 있어요.':busy?'댓글을 가져오는 중이에요.':!c?'아직 댓글을 가져오지 않았어요.':c.error?(rows.length?'지금 볼 수 있는 댓글 '+rows.length+'개 · 전체를 가져오지 못했어요.':'댓글을 가져오지 못했어요. 다시 시도할 수 있어요.'):!rows.length?'가져올 수 있는 댓글이 없어요.':'댓글 '+rows.length+'개 · 답글 '+rows.reduce((n,x)=>n+(x.replies?.length||0),0)+'개'+(c.hasMore?' · 아직 가져오지 않은 댓글이 있어요.':'');
 return panelCard('댓글 가져오기',panelText(status)+researchButton('collect-comments',busy?'가져오는 중…':c?'댓글 다시 가져오기':'댓글 가져오기',!m||busy)+panelText('답글은 인스타에서 미리 볼 수 있는 범위만 보여요.')+(rows.length?researchButton('copy-comments','댓글 복사'):''))
  +(Object.keys(counts).length?panelCard('댓글 분류',panelText(Object.entries(counts).map(([k,v])=>k+' '+v).join(' · '))):'')
  +rows.map(c=>panelCard('@'+c.username+(c.labels?.length?' · '+c.labels.join(' / '):''),panelText(c.text+(c.replies?.length?'\n\n'+c.replies.map(x=>'↳ @'+x.username+' '+x.text).join('\n'):'')))).join('');
}
function analysisTab(){
 const r=researchRecord(),a=analyzeResearch(r);
 if(![r.caption,r.stt?.text,r.ocr?.text].some(x=>String(x||'').trim()))return panelCard('아직 분석할 글이 없어요',panelText('본문 탭에서 음성이나 화면 글자를 가져오면 여기에서도 확인할 수 있어요.')+'<button type="button" data-a="analysis-content">본문 탭 열기</button>');
 return [['본문 첫 문장',a.firstCaption],['첫 3초 음성',a.speechStart],['클릭·구매 등을 권하는 문구',a.cta.join('\n')],['숫자',a.numbers.join(' · ')],['가격',a.prices.join(' · ')]].filter(([,text])=>text).map(([title,text])=>panelCard(title,panelText(text))).join('')+emptyTab('문구를 찾아 모은 결과이며 영상의 의도나 감정을 판단하지 않아요.');
}
function mediaTab(){const m=currentModel();if(!m||(m.type==='carousel'&&m.children?.length!==expectedSlides(m))||m.type==='carousel'&&m.children?.length<2){
 const visible=visibleMedia(),all=nativeCarousel(visible),failed=failures.has(currentId()?.code)||!!m,checking=infoActivities.resolve?.state==='running';
 if(!visible)return '<div class="ri98-empty">'+(!currentId()?'사진이나 영상을 먼저 열어주세요.':failed&&!checking?'저장할 파일을 찾지 못했어요.':'저장할 파일을 찾는 중이에요.')+'</div>'+(failed&&!checking?'<button class="ri98-media-retry" data-a="retry">다시 확인</button>':'');
 return '<div class="ri98-media-card"><div><b>'+ (visible.video?'화면에 보이는 영상':'지금 보고 있는 사진') +'</b></div><button data-a="visible">화면 파일 저장</button></div>'+(all?'<div class="ri98-media-card"><div><b>게시물 전체</b><span>화면에 보이는 파일을 순서대로 저장</span></div><button data-a="visible-all">전체 저장</button></div>':'')+'<div class="ri98-media-card"><div><b>화면 파일 열기</b></div><button data-a="open-visible">열기</button></div>';
 }if(m.type==='video')return `<div class="ri98-media-card"><div><b>동영상</b><span>소리가 포함된 MP4</span></div><button data-a="video">영상 저장</button></div><div class="ri98-media-card"><div><b>음원</b><span>소리만 M4A로 저장</span></div><button data-a="audio">음원 저장</button></div><div class="ri98-media-card"><div><b>표지 사진</b><span>표지가 없으면 영상 첫 화면</span></div><button data-a="image">표지 저장</button></div><div class="ri98-media-card"><div><b>영상·음원·표지</b><span>세 파일로 나눠 저장</span></div><button data-a="video-set">3종 저장</button></div>`;if(m.type==='photo')return `<div class="ri98-media-card"><div><b>원본 사진</b><span>확인할 수 있는 가장 큰 사진</span></div><button data-a="photo">저장</button></div>`;return `<div class="ri98-media-card"><div><b>게시물 전체</b><span>${m.children?.length||''}개를 순서대로 저장</span></div><button data-a="carousel">전체 저장</button></div><div class="ri98-media-card"><div><b>원하는 장만</b><span>미리보기에서 고른 것만 저장</span></div><button data-a="carousel-pick">골라 저장</button></div>${(m.children||[]).map((c,i)=>`<div class="ri98-media-card"><div><b>${i+1}번 ${isVideo(c)?'영상':'사진'}</b></div><button data-a="slide-${i}" aria-label="${i+1}번 ${isVideo(c)?'영상':'사진'} 저장">저장</button></div>`).join('')}`}
function detailBody(){return detailTab==='summary'?summaryTab():detailTab==='content'?contentTab():detailTab==='comments'?commentsTab():detailTab==='analysis'?analysisTab():mediaTab()}
function visibleArea(node,stop){const r=node.getBoundingClientRect();let l=Math.max(0,r.left),t=Math.max(0,r.top),right=Math.min(innerWidth,r.right),bottom=Math.min(innerHeight,r.bottom);for(let p=node.parentElement;p;p=p.parentElement){const st=getComputedStyle(p);if(st.visibility==='hidden'||st.display==='none'||Number(st.opacity)===0)return 0;const b=p.getBoundingClientRect();if(/^(hidden|auto|scroll|clip)$/.test(st.overflowX)){l=Math.max(l,b.left);right=Math.min(right,b.right)}if(/^(hidden|auto|scroll|clip)$/.test(st.overflowY)){t=Math.max(t,b.top);bottom=Math.min(bottom,b.bottom)}if(p===stop)break}return Math.max(0,right-l)*Math.max(0,bottom-t)}
function screenMediaUrl(raw){if(typeof raw!=='string'||!raw.trim())return '';try{const u=new URL(raw,location.href);return u.protocol==='https:'&&/(^|\.)(?:cdninstagram\.com|instagram\.com|fbcdn\.net)$/i.test(u.hostname)&&u.href!==location.href&&!parseHref(u.href)?u.href:''}catch{return ''}}
function reelScreenMedia(root,id){
 if(!root||!id?.code||streamReelId(root)?.code!==id.code)return null;
 const videos=[...root.querySelectorAll('video')].filter(v=>!ownNode(v));if(videos.length!==1)return null;
 const node=videos[0],url=screenMediaUrl(node.currentSrc||node.src||'');if(url)return {url,video:true,code:id.code,node};
 const poster=screenMediaUrl(node.poster||'');return poster?{url:poster,video:false,code:id.code,node}:null;
}
function visibleMedia(id=currentId(),carouselRoot=null){
 if(!id?.code)return null;
 if(!routeId()&&id.kind==='reel'&&/^\/reels\/?$/i.test(location.pathname))return reelScreenMedia(currentReelRoot(),id);
 const route=routeId();let root=null,mainFallback=false;
 if(route?.code===id.code){
  const articles=[...document.querySelectorAll('article')];root=articles.find(a=>[...a.querySelectorAll('a[href]')].some(x=>parseHref(x.getAttribute('href'))?.code===id.code))||(id.kind==='reel'?currentReelRoot():null);
  if(!root&&articles.length===1)root=articles[0];
  if(!root){root=document.querySelector('main,[role="main"]');mainFallback=!!root}
 }else if(!route){root=feedItems().find(x=>x.id.code===id.code)?.article}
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
 if(!v?.node||routeId()?.kind!=='p'||routeId()?.code!==v.code)return null;
 const span=v.node.closest('[role="presentation"]');
 if(!span?.querySelector('ul li'))return null;
 const control=(root,pattern)=>[...root.querySelectorAll('button,[role="button"]')].find(b=>!ownNode(b)&&b.getAttribute('aria-disabled')!=='true'&&!b.disabled&&pattern.test((b.getAttribute('aria-label')||b.title||b.querySelector('svg')?.getAttribute('aria-label')||'').trim())&&b.getClientRects().length);
 for(let root=span,depth=0;root&&depth<4;root=root.parentElement,depth++){
  const previous=control(root,/^(go back|previous(?: (?:slide|photo))?|이전(?: 사진)?|뒤로)$/i),next=control(root,/^(next(?: (?:slide|photo))?|다음(?: 사진)?)$/i);
  if(next||previous)return {next,previous,span};
 }
 return null;
}
async function waitCarouselStep(id,before,span){
 const until=Date.now()+2400;let result=null,stable=0;
 while(Date.now()<until){
  live();if(routeId()?.code!==id.code)throw abortError('다른 게시물로 이동했어요.');
  await new Promise(resolve=>setTimeout(resolve,100));
  if(!span?.isConnected)throw Error('게시물 화면이 바뀌었어요. 전체 저장을 다시 눌러주세요.');
  const v=visibleMedia(id,span);
  if(!v||v.url===before.url&&v.node===before.node){result=null;stable=0;continue}
  if(v.url===result?.url&&v.node===result?.node){if(++stable>=2)return v}else{result=v;stable=0}
 }
 throw Error('다음 사진이 화면에 나타나지 않았어요. 전체를 확인하지 못했어요.');
}
async function readVisibleCarousel(id){
 let shot=visibleMedia(id),start=0,index=0;const found=[],span=nativeCarousel(shot)?.span,originalSlot=carouselUrlSlot(),expected=current?.code===id.code?expectedSlides(current):0;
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
   const slot=carouselUrlSlot();if(slot!==null&&slot!==found.length+1)throw Error('사진 순서가 바뀌었어요. 파일은 저장하지 않았어요.');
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
  try{while(index!==0&&routeId()?.code===id.code){const go=index>0?'previous':'next',button=nativeCarousel(shot)?.[go];if(!button)break;button.click();shot=await waitCarouselStep(id,shot,span);index+=index>0?-1:1}}catch{}
 }
}
async function saveVisibleSet(){
 const id=currentId();if(!id?.code||!nativeCarousel())throw Error('전체 사진이 보이는 게시물을 먼저 열어주세요.');
 const stem=visibleFileStem(id.code),choose=batchDestination(stem+'_01.jpg');choose.catch(()=>{});
 activitySet('carousel','running','게시물의 처음부터 끝까지 확인 중');
 try{
  const dest=await choose,shots=await readVisibleCarousel(id),names=[],errors=[];
  if(bufferedDestination(dest))clearPreparedArchive(id.code);
  for(const [i,v] of shots.entries()){
   live();if(currentId()?.code!==id.code)throw abortError('다른 게시물로 이동했어요.');
   try{
    const x=await fetchMedia(v.url);let suffix;
    if(v.video){const tracks=await inspectMp4(x.blob);if(!tracks.audio||!tracks.video)throw Error('이 영상은 소리 포함 파일로 받을 수 없어요.');suffix='mp4'}else suffix=await imageType(x.blob);
    if(currentId()?.code!==id.code)throw abortError('다른 게시물로 이동했어요.');
    const name=stem+'_'+String(i+1).padStart(2,'0')+'.'+suffix;
    await saveBlob(x.blob,name,dest,id.code);names.push(name);
   }catch(e){if(e.name==='AbortError')throw e;errors.push(e)}
  }
  if(bufferedDestination(dest))try{await prepareCarouselArchive({code:id.code,kind:id.kind,username:'unknown'},names,false,errors.length>0)}catch{}
  if(errors.length)throw batchFailure(names.length,shots.length,errors,dest);
  activitySet('carousel','success','화면에서 확인한 '+names.length+'개 '+batchResultLabel(dest),'원본 화질은 확인하지 못했어요.');
 }catch(e){if(e.name==='AbortError')activityClear();else activitySet('carousel','error','전체 저장을 마치지 못했어요.',err(e));throw e}
}
function visibleFileStem(code){const salt=Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,'0')).join('');return 'IG_'+safe(code)+'_screen_'+Date.now().toString(36)+'-r'+salt}
async function saveVisible(){if(visibleBusy)return;const v=visibleMedia();if(!v)throw Error('현재 화면의 직접 저장 가능한 미디어 주소가 없습니다');const stem=visibleFileStem(v.code);visibleBusy=true;activitySet('visible','running','화면 파일 확인 중');try{const d=await destination(stem+'.'+(v.video?'mp4':ext('',v.url))),x=await fetchMedia(v.url);let suffix;if(v.video){const tracks=await inspectMp4(x.blob);if(!tracks.video||!tracks.audio)throw Error('화면 영상은 오디오 포함 MP4가 아닙니다. 미디어 열기로 확인하세요.');suffix='mp4'}else suffix=await imageType(x.blob);const name=stem+'.'+suffix,where=await saveBlob(x.blob,name,d,v.code);activitySet('visible','success',saveOutcome('화면에 보이는 파일',d),`${name} · ${where} · 원본 품질 미확인`)}catch(e){if(e.name==='AbortError')activityClear();else activitySet('visible','error','화면 미디어 저장 실패',e instanceof TypeError?'브라우저의 미디어 접근 제한 또는 네트워크 오류. 파일 열기를 이용해 브라우저에서 직접 저장하세요.':err(e));throw e}finally{visibleBusy=false;renderSheet()}}
function openMediaUrl(url){if(!/^https:\/\//i.test(url||''))throw Error('직접 열 수 있는 미디어 주소가 없습니다');const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.click();notify('미디어 열기를 요청했습니다. 브라우저에서 확인하세요.')}
function openVisible(){const v=visibleMedia();if(!v)throw Error('현재 화면 미디어 주소 없음');openMediaUrl(v.url)}
function openOriginal(){const m=capturedModel();openMediaUrl(m.type==='video'?videoUrl(m.item):imageUrl(m.item))}
function failedSaveFallbackHtml(){
 const m=current,id=currentId();if(!m||m.code!==id?.code||!isMediaSaveError()||folderIssueFor(id.code)||m.type==='carousel'&&(m.children?.length!==expectedSlides(m)||m.children?.length<2))return '';
 const v=visibleMedia(id);if(v)return '<div class="ri98-media-card"><div><b>화면 파일</b><span>원본 파일 대신 화면에 표시된 파일</span></div><button data-a="visible">저장</button><button data-a="open-visible">열기</button></div>';
 if(m.type!=='carousel'&&(m.type==='video'?videoUrl(m.item):imageUrl(m.item)))return '<div class="ri98-media-card"><div><b>파일 주소</b></div><button data-a="open-original">열기</button></div>';
 return '';
}
function detailHtml(){
 const kinds=detailTab==='summary'?['resolve']:detailTab==='comments'?['comments']:detailTab==='content'?['stt','ocr']:[];
 const related=kinds.map(k=>activityHtml(true,false,infoActivities[k]||{state:'idle'})).join('');
 return `${headHtml('게시물 정보',true)}${tabBar()}<div id="ri98-detail-panel" role="tabpanel" tabindex="0" aria-labelledby="ri98-tab-${detailTab}" class="ri98-detail-body">${detailIntro()}${detailTab==='media'?activityHtml():related}${detailBody()}${detailTab==='media'?failedSaveFallbackHtml():''}</div>`;
}
function listRow(icon,title,sub,value,action,disabled=false){return`<button ${disabled?'disabled':''} data-a="${action||''}" class="ri98-list-row"><span class="ri98-row-icon">${icon}</span><span class="ri98-row-copy"><b>${title}</b><small>${sub||''}</small></span>${value?`<span class="ri98-row-value">${esc(value)}</span>`:''}${!disabled&&action?'<span class="ri98-chevron">›</span>':''}</button>`}
function preparedCodes(){return [...new Set([...preparedDownloads.values()].map(x=>x.code))]}
function heldFilesHtml(){const codes=preparedCodes();return headHtml('받아둔 파일',true)+'<div class="ri98-list">'+(saveJob?'<p class="ri98-tab-text">저장 작업 진행 중</p>':codes.length?'<p class="ri98-tab-text">현재 탭에서 임시 보관 · 최대 256MB</p>'+codes.reverse().map(code=>{const rec=metricStore[code],name=rec?.username&&rec.username!=='unknown'?'@'+rec.username+' · '+code:code;return panelCard(name,folderRepairHtml(code,true)+preparedHtml(code)+researchButton('discard-held-'+code,'임시 파일 비우기'))}).join(''):'<p class="ri98-tab-text">받아둔 파일이 없어요.</p>')+'</div>'}
function saveHistoryHtml(){
 const rows=Object.values(saveHistory).filter(x=>x?.code&&Array.isArray(x.files)).sort((a,b)=>b.at-a.at);
 return headHtml('파일 저장 이력',true)+'<div class="ri98-list">'+(rows.length?rows.map(r=>{
  const counts=historySummary(r.code),owner=metricStore[r.code]?.username,title=owner&&owner!=='unknown'?'@'+owner+' · '+r.code:r.code;
  const items=r.files.map(x=>'<div class="ri98-history-file"><b>'+esc(x.name)+'</b><small>'+esc((x.writtenAt?(x.state==='requested'?'저장 확인 · 재요청':'저장 확인'):'다운로드 요청')+(metricTime(x.at)?' · '+metricTime(x.at):''))+'</small></div>').join('');
  return panelCard(title,panelText('저장 확인 '+counts.written+'개 · 다운로드 요청 '+counts.requested+'개')+'<details class="ri98-history-detail" data-ri-keep="history-'+esc(r.code)+'"><summary>파일 '+r.files.length+'개 보기</summary>'+items+'</details>');
 }).join(''):emptyTab('파일 저장 기록이 없어요.'))+'</div>';
}
function globalHtml(){return`${headHtml('설정',true)}<div class="ri98-list"><div class="ri98-list-label">관리</div>${listRow('⇩','저장 위치','기본 다운로드 또는 지정 폴더',modeLabel(),'storage')}${listRow('⇩','받아둔 파일','현재 탭의 임시 다운로드',`${preparedCodes().length}개 게시물`,'held')}${listRow('▤','파일 저장 이력','확정 저장과 다운로드 요청',`${Object.keys(saveHistory).length}개 게시물`,'save-history')}${listRow('▤','조회·반응 기록','수집한 게시물 지표',`${Object.keys(metricStore).length}개`,'data')}${listRow('◎','내용 확인','댓글·음성·화면 글자','','research')}${listRow('↻','업데이트',`현재 v${V}`,'','update')}<div class="ri98-list-label">시스템</div>${listRow('⎘','문제 정보 복사','오류를 알려줄 때 붙여넣을 수 있어요.','','copy')}${listRow('×','저장 도구 끄기','이 페이지에서 버튼을 숨겨요','','destroy')}</div>`}
function storageHtml(){return`${headHtml('저장 위치',true)}<div class="ri98-choice-list"><button data-a="default" class="${saveMode==='default'?'active':''}"><div><b>기본 다운로드</b><small>브라우저의 기본 다운로드 폴더</small></div><span>${saveMode==='default'?'✓':''}</span></button><button data-a="folder" class="${saveMode==='folder'?'active':''}" ${typeof showDirectoryPicker!=='function'?'disabled':''}><div><b>지정 폴더</b><small>${typeof showDirectoryPicker!=='function'?'이 브라우저에서 지원하지 않아요':esc(dirHandle?.name||'한 번 고른 폴더를 다시 사용')}</small></div><span>${saveMode==='folder'?'✓':''}</span></button><button data-a="prompt" class="${saveMode==='prompt'?'active':''}" ${typeof showSaveFilePicker!=='function'?'disabled':''}><div><b>매번 선택</b><small>${typeof showSaveFilePicker!=='function'?'이 브라우저에서 지원하지 않아요':'한 개는 파일 위치, 여러 개는 저장 폴더를 선택'}</small></div><span>${saveMode==='prompt'?'✓':''}</span></button><div class="ri98-list-label">기본 다운로드 · 여러 파일</div><button data-a="multi-individual" class="${multiDownload==='individual'?'active':''}" ${saveJob?'disabled':''}><div><b>개별 다운로드</b><small>각 파일을 브라우저에 요청</small></div><span>${multiDownload==='individual'?'✓':''}</span></button><button data-a="multi-zip" class="${multiDownload==='zip'?'active':''}" ${saveJob?'disabled':''}><div><b>ZIP으로 받기</b><small>파일을 준비한 후 한 번에 받기</small></div><span>${multiDownload==='zip'?'✓':''}</span></button></div>`}
function dataHtml(){const recs=Object.values(metricStore),snaps=recs.reduce((s,x)=>s+(x.history?.filter(snapshotValid).length||0),0),accounts=new Set(recs.map(x=>x.username).filter(Boolean)).size;return `${headHtml('조회·반응 기록',true)}<div class="ri98-data-summary"><div><b>${recs.length}</b><span>콘텐츠</span></div><div><b>${snaps}</b><span>검증된 기록</span></div><div><b>${accounts}</b><span>계정</span></div></div><div class="ri98-note">${researchButton('export-json','JSON 내보내기')}${researchButton('export-csv','CSV 내보내기')}<p>${storageWarning?'저장공간 기록 실패: 내보내기로 보관해주세요.':'기록은 이 브라우저에만 남아요.'}</p></div>`}
function researchHtml(){const m=currentModel();return `${headHtml('내용 확인',true)}<div class="ri98-list">${listRow('C','댓글','인스타에서 가져올 수 있는 댓글과 답글','','collect-comments',!m)}${listRow('S','음성 인식','이 기기에서 처리 · 최대 3분','','stt',!researchMedia(m,'stt')||researchBusy.has(m.code+':stt'))}${listRow('O','글자 인식',m?.type==='carousel'?'전체 또는 골라서 인식':'영상은 2초마다 글자를 읽어요','','ocr',!m)}${listRow('S','음성 결과 가져오기','SRT / VTT / TXT / JSON','','import-stt',!m)}${listRow('O','글자 인식 결과 가져오기','TXT / JSON','','import-ocr',!m)}</div>`}
function sheetViewHtml(){
 switch(sheetView){
  case 'content':return sheetMode==='compact'?contentCompactHtml():'';
  case 'detail':return detailHtml();
  case 'carousel-pick':return carouselPickHtml();
  case 'ocr-pick':return ocrPickHtml();
  case 'bundle':return bundleHtml();
  case 'global':return globalHtml();
  case 'storage':return storageHtml();
  case 'data':return dataHtml();
  case 'held':return heldFilesHtml();
  case 'save-history':return saveHistoryHtml();
  case 'research':return researchHtml();
  default:return '';
 }
}
const SAVE_BUTTON_SELECTOR='[data-a="video"],[data-a="audio"],[data-a="image"],[data-a="photo"],[data-a="carousel"],[data-a="visible"],[data-a="visible-all"],[data-a="video-set"],[data-a^="slide-"]';
function captureSheetInteraction(el,key,html){
 const same=el.__riViewKey===key,replace=el.__riHtml!==html||!same;
 const focus=same&&replace&&el.contains(document.activeElement)?document.activeElement:null;
 return {same,replace,open:same&&replace?new Set([...el.querySelectorAll('details[data-ri-keep][open]')].map(x=>x.dataset.riKeep)):new Set(),action:focus?.dataset?.a||null,tab:focus?.dataset?.tab||null};
}
function restoreSheetInteraction(el,state){
 if(!state.same||!state.replace)return;
 for(const node of el.querySelectorAll('details[data-ri-keep]'))if(state.open.has(node.dataset.riKeep))node.open=true;
 if(state.action||state.tab){
  const node=[...el.querySelectorAll('button[data-a],button[data-tab]')].find(x=>state.action?x.dataset.a===state.action:x.dataset.tab===state.tab);
  if(node&&!node.disabled)node.focus({preventScroll:true});
 }
}
function renderSheet(){
 if(destroyed||!sheet||sheet.hidden)return;
 sheet.dataset.mode=sheetMode;sheet.dataset.view=sheetView;
 const html=sheetViewHtml(),key=sheetKey(),state=captureSheetInteraction(sheet,key,html),top=state.same?(sheetBody()?.scrollTop||0):0;
 if(!state.same)sheet.__riHtml=null;
 setHtml(sheet,html);sheet.__riViewKey=key;
 if(saveJob)sheet.querySelectorAll(SAVE_BUTTON_SELECTOR).forEach(b=>b.disabled=true);
 restoreSheetInteraction(sheet,state);
 const body=sheetBody();if(body&&body.scrollTop!==top)body.scrollTop=top;
}
function openSheet(view='content',mode='compact'){sheetTrail.length=0;sheetView=view;sheetMode=mode;sheet.__riViewKey=null;sheet.hidden=false;if(launcher)launcher.hidden=true;if(reelMetrics)reelMetrics.hidden=true;closeMenu();renderSheet();scanQuiet()}
function closeSheet(){clearTransientSelections();sheet.hidden=true;if(launcher){launcher.hidden=false;syncSurface();launcher.focus({preventScroll:true})}}
function navigateSheet(view,mode,tab=detailTab){if(view===sheetView&&mode===sheetMode&&tab===detailTab)return;sheetTrail.push([sheetView,sheetMode,detailTab,sheetBody()?.scrollTop||0]);sheetView=view;sheetMode=mode;detailTab=tab;renderSheet()}
function backSheet(){if(sheetView==='bundle')bundleSelection=null;if(sheetView==='ocr-pick')ocrSelection=null;if(sheetView==='carousel-pick')clearSlideSelection();const previous=sheetTrail.pop()||['content','compact','summary',0];[sheetView,sheetMode,detailTab]=previous;renderSheet();const body=sheetBody();if(body)body.scrollTop=previous[3]||0}
function openSaveMenu(trigger){const id=currentId();if(id?.code)openGridMenu(id,trigger)}
async function copyDiag(){const folderIssue=folderIssueFor();const text=JSON.stringify({version:V,url:location.href,current:current?{code:current.code,type:current.type,username:current.username}:null,saveMode,activity,infoActivities,folderError:folderIssue?{stage:folderIssue.stage,reason:folderIssue.reason,detail:folderIssue.detail}:null,metricCount:Object.keys(metricStore).length},null,2);if(!navigator.clipboard?.writeText)throw Error('클립보드가 지원되지 않습니다');await navigator.clipboard.writeText(text);notify('진단을 복사했습니다.')}
async function retryCurrentInfo(){const code=currentId()?.code,generation=surfaceGeneration;if(!code||infoActivities.resolve?.state==='running')return;const here=()=>currentId()?.code===code&&surfaceGeneration===generation;researchActivity(code,'resolve','running','게시물 정보 확인 중');try{await resolveCurrent(true);if(here())researchActivity(code,'resolve','idle')}catch(e){if(!here())return;if(e.name==='AbortError')researchActivity(code,'resolve','idle');else researchActivity(code,'resolve','error','게시물 정보를 확인할 수 없어요.');throw (visibleMedia()?abortError():e)}}
function changeBundleSelection(a){
 if(saveJob||bundleSelection?.code!==currentId()?.code)return;
 if(a.startsWith('bundle-preset-')){
  const preset=BUNDLE_PRESETS[a.slice(14)];if(Array.isArray(preset))bundleSelection.fields=new Set(preset);
 }else{
  const key=a.slice(14);if(BUNDLE_FIELDS.some(([k])=>k===key)){const set=bundleSelection.fields;set.has(key)?set.delete(key):set.add(key)}
 }
 renderSheet();
}
function changeOcrSelection(a){
 const m=capturedModel();if(ocrSelection?.code!==m.code||researchBusy.has(m.code+':ocr'))return;
 if(a==='ocr-clear')ocrSelection.indexes.clear();
 else if(a==='ocr-select-all')ocrSelection.indexes=new Set(ocrPlan(m).map(x=>x.index));
 else{const i=Number(a.slice(9));ocrPlan(m,[i]);const set=ocrSelection.indexes;set.has(i)?set.delete(i):set.add(i)}
 renderSheet();
}
function changeSaveSelection(a){
 if(saveJob)return;
 if(a==='select-all-pick'){const m=capturedModel();if(slideSelection?.code===m.code)slideSelection.indexes=new Set(carouselIndexes(m.children.length,null));}
 else if(a==='clear-pick')slideSelection?.indexes.clear();
 else setSlideSelection(capturedModel(),Number(a.slice(11)));
 renderSheet();if(/^pick-slide-\d+$/.test(a))sheet?.querySelector('[data-a="'+a+'"]')?.focus({preventScroll:true});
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
async function sheetAct(a,target){
 try{
  // Dynamic actions: all identifiers are checked by the owning feature.
  if(a.startsWith('repair-held-')||a.startsWith('discard-held-'))return await heldFileAction(a);
  if(a.startsWith('bundle-preset-')||a.startsWith('bundle-toggle-'))return changeBundleSelection(a);
  if(/^pick-slide-\d+$/.test(a))return changeSaveSelection(a);
  if(/^slide-\d+$/.test(a))return await withSave(()=>saveCarouselItem(Number(a.slice(6))));
  if(/^ocr-pick-\d+$/.test(a))return changeOcrSelection(a);
  // Fixed actions: group by workflow rather than a growing conditional chain.
  switch(a){
   case 'copy-source':case 'copy-caption':case 'copy-stt':case 'copy-ocr':case 'copy-comments':case 'copy-material':
    return await copyPostMaterial(a==='copy-material'?'all':a.slice(5));
   case 'open-bundle':return openBundle();
   case 'bundle-export':return await withSave(exportBundle);
   case 'export-post-txt':case 'export-post-json':return await withSave(()=>exportPostMaterial(a.endsWith('json')?'json':'txt'));
   case 'retry-batch':return await withSave(retryBatch);
   case 'repair-folder':return await withSave(repairFolder);
   case 'repair-default':setMode('default');folderIssues.delete(currentId()?.code);activityClear();return notify('기본 다운로드로 바꿨어요. 저장 버튼을 다시 눌러주세요.');
   case 'visible-all':return await withSave(saveVisibleSet);
   case 'carousel-pick':return openCarouselPick();
   case 'save-selected':return await withSave(saveSelectedCarousel);
   case 'select-all-pick':case 'clear-pick':return changeSaveSelection(a);
   case 'visible':return await withSave(saveVisible);
   case 'open-visible':return openVisible();
   case 'open-original':return openOriginal();
   case 'retry':return await retryCurrentInfo();
   case 'analysis-content':return selectDetailTab('content');
   case 'media':return navigateSheet('detail','expanded','media');
   case 'close':return closeSheet();
   case 'back':return backSheet();
   case 'detail':return navigateSheet('detail','expanded','summary');
   case 'global':return navigateSheet('global','panel');
   case 'save':return openSaveMenu(target);
   case 'storage':case 'data':case 'research':case 'held':case 'save-history':return navigateSheet(a,'panel');
   case 'video-set':return await withSave(()=>saveVideoSet());
   case 'video':return await withSave(()=>saveVideo());
   case 'audio':return await withSave(()=>saveAudio());
   case 'image':return await withSave(()=>saveImage());
   case 'photo':return await withSave(()=>savePhoto());
   case 'carousel':return await withSave(()=>saveCarousel());
   case 'default':case 'folder':case 'prompt':return await changeSaveMode(a);
   case 'multi-individual':case 'multi-zip':return setMultiDownload(a==='multi-zip'?'zip':'individual');
   case 'update':return await window.__RI_LOADER_REFRESH?.();
   case 'copy':return await copyDiag();
   case 'destroy':return destroy();
   case 'collect-comments':return await collectComments();
   case 'ocr-all':return await runCarouselOcr();
   case 'ocr-pick':return openOcrPick();
   case 'ocr-retry':return await runCarouselOcr(ocrFailedIndexes(capturedModel()));
   case 'ocr-selected':{const m=capturedModel();if(ocrSelection?.code===m.code)return await runCarouselOcr([...ocrSelection.indexes]);return}
   case 'ocr-clear':case 'ocr-select-all':return changeOcrSelection(a);
   case 'stt':case 'ocr':return await runResearch(a);
   case 'import-stt':case 'import-ocr':return importResearch(a.slice(7));
   case 'export-json':case 'export-csv':return await exportData(a.slice(7));
  }
 }catch(e){if(e.name!=='AbortError')notify(e.message||'작업을 완료하지 못했습니다.')}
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
function renderReelMetrics(id=currentId()){if(!reelMetrics)return;if(!reelView()||id?.kind!=='reel'||!sheet?.hidden){reelMetrics.hidden=true;return}const root=surfaceFrame?surfaceFrame.reelRoot:currentReelRoot();mergeNative(id.code,root);const rec=metricStore[id.code];if(!rec){reelMetrics.hidden=true;queueResolve(id,true);return}reelMetrics.hidden=false;renderResearchGrid(reelMetrics,rec,true)}
function refreshVisibleMetrics(){if(destroyed)return;document.querySelectorAll('.ri98-card-ui').forEach(ui=>renderCardMetrics(ui,ui.dataset.code));document.querySelectorAll('.ri98-feed').forEach(bar=>renderResearchGrid(bar.querySelector('.ri98-feed-grid'),metricStore[bar.dataset.code],true));renderReelMetrics();if(!sheet?.hidden)renderSheet()}
function syncSurface(){if(destroyed||!launcher)return;const reel=reelView();launcher.classList.toggle('reel',reel);const label=reel?'릴스 저장':'저장 도구',aria=reel?'릴스 저장 도구 열기':'인스타 저장 도구 열기';if(launcher.textContent!==label)launcher.textContent=label;if(launcher.getAttribute('aria-label')!==aria)launcher.setAttribute('aria-label',aria);if(sheet&&sheet.dataset.surface!==(reel?'reel':'post'))sheet.dataset.surface=reel?'reel':'post';const id=currentId(),sig=surfaceSignature(id);renderReelMetrics(id);if(sig!==routeTick||current&&current.code!==id?.code){surfaceGeneration++;for(const kind of Object.keys(infoActivities))delete infoActivities[kind];activity.kind='';activity.state='idle';activity.message='';activity.detail='';routeTick=sig;scanEpoch++;current=null;clearTransientSelections();if(sheetView==='carousel-pick'||sheetView==='ocr-pick'||sheetView==='bundle'){sheetTrail.length=0;sheetView='content';sheetMode='compact'}closeMenu();renderSheet();if(id)queueResolve(id,true);if(!sheet?.hidden)scanQuiet()}else if(!sheet?.hidden&&id?.code&&!current&&!inFlight.has(id.code)&&Date.now()-(failures.get(id.code)?.at||0)>=RETRY_MS)scanQuiet()}
function scanQuiet(){if(destroyed)return;const id=currentId();if(!id?.code){scanEpoch++;current=null;renderSheet();return}if(current?.code!==id.code){current=null;renderSheet()}if(id.kind==='reel')mergeNative(id.code,surfaceFrame?surfaceFrame.reelRoot:currentReelRoot());resolveCurrent(false).catch(e=>{if(destroyed||e.name==='AbortError')return;if(currentId()?.code===id.code){current=null;renderSheet()}})}
function injectCss(){if(document.getElementById('ri98-style'))return;const s=document.createElement('style');s.id='ri98-style';s.textContent=`
.ri98-host{position:relative!important}.ri98-card-ui{position:absolute;inset:0;pointer-events:none;overflow:hidden}.ri98-save{position:absolute;left:4px;top:4px;width:25px;height:25px;padding:0;border:1px solid rgba(255,255,255,.48);border-radius:50%;background:rgba(0,0,0,.32);color:#fff;display:grid;place-items:center;pointer-events:auto;box-shadow:0 1px 3px rgba(0,0,0,.32);-webkit-tap-highlight-color:transparent}.ri98-save svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.ri98-save:active{transform:scale(.94);background:rgba(0,0,0,.58)}.ri98-spinner{width:11px;height:11px;border:2px solid rgba(255,255,255,.35);border-top-color:#fff;border-radius:50%;animation:ri98spin .7s linear infinite}@keyframes ri98spin{to{transform:rotate(360deg)}}
.ri98-metrics{position:absolute;left:0;right:0;bottom:0;padding:17px 4px 4px;background:linear-gradient(to bottom,transparent,rgba(0,0,0,.62));pointer-events:none}.ri98-row{position:relative;width:100%;height:11px;white-space:nowrap}.ri98-row span{position:absolute;top:0;height:11px;line-height:11px;overflow:hidden;text-align:center;font-variant-numeric:tabular-nums;letter-spacing:-.45px;padding:0 1px;box-sizing:border-box}.ri98-row.r1 span{color:#fff;font:800 9.5px/11px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;text-shadow:0 1px 2px #000,0 0 3px #000}.ri98-row.r2 span{color:#fff;font:760 8.2px/11px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;text-shadow:0 1px 2px #000,0 0 2px #000}.ri98-row span:nth-child(1){left:0;width:31%;text-align:left}.ri98-row span:nth-child(2){left:31%;width:27%}.ri98-row span:nth-child(3){left:58%;width:21%}.ri98-row span:nth-child(4){left:79%;width:21%;text-align:right}.ri98-row.r2 span:nth-child(1){left:0;width:27%}.ri98-row.r2 span:nth-child(2){left:27%;width:25%}.ri98-row.r2 span:nth-child(3){left:52%;width:24%}.ri98-row.r2 span:nth-child(4){left:76%;width:24%}.ri98-row span.empty{opacity:0}
#ri98-menu{position:fixed;z-index:2147483646;width:172px;padding:5px;border:1px solid rgba(255,255,255,.15);border-radius:14px;background:rgba(18,18,20,.95);box-shadow:0 8px 22px rgba(0,0,0,.34);display:grid;grid-template-columns:1fr 1fr;gap:4px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}#ri98-menu button{height:35px;border:0;border-radius:9px;background:rgba(255,255,255,.07);color:#fff;font:700 10.5px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}#ri98-menu .wide{grid-column:1/-1}
#ri98-launcher{position:fixed;right:12px;bottom:max(88px,calc(env(safe-area-inset-bottom) + 78px));z-index:2147483643;width:36px;height:36px;border:1px solid rgba(255,255,255,.32);border-radius:50%;background:rgba(15,15,16,.56);color:#fff;display:grid;place-items:center;font:850 10px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;box-shadow:0 2px 7px rgba(0,0,0,.34)}#ri98-launcher[hidden]{display:none}
#ri98-reel-metrics{position:fixed;left:10px;right:72px;top:max(10px,env(safe-area-inset-top));z-index:2147483500;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border-radius:11px;background:linear-gradient(90deg,rgba(0,0,0,.42),rgba(0,0,0,.20));backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);pointer-events:none;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;font-variant-numeric:tabular-nums;overflow:hidden}#ri98-reel-metrics[hidden]{display:none}#ri98-reel-metrics>div{height:31px;padding:4px 5px;box-sizing:border-box;display:grid;align-content:center;gap:1px;border-right:1px solid rgba(255,255,255,.08);border-bottom:1px solid rgba(255,255,255,.07)}#ri98-reel-metrics span{font-size:7.2px;font-weight:680;color:rgba(255,255,255,.62)}#ri98-reel-metrics b{font-size:10px;line-height:1;font-weight:820;text-shadow:0 1px 2px #000;white-space:nowrap;overflow:hidden;text-overflow:clip}#ri98-reel-metrics .pending b{opacity:.35}
.ri98-feed-host{position:relative!important}.ri98-feed{position:absolute;left:7px;right:7px;bottom:7px;z-index:7;padding:5px 6px 6px;border-radius:11px;background:rgba(0,0,0,.46);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);pointer-events:none;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}.ri98-feed-title{font-size:7px;font-weight:850;opacity:.65;margin-bottom:3px}.ri98-feed-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px 6px}.ri98-feed-grid div{min-width:0;display:flex;gap:3px;align-items:baseline}.ri98-feed-grid span{font-size:7px;opacity:.55;white-space:nowrap}.ri98-feed-grid b{font-size:9.2px;white-space:nowrap;overflow:hidden;text-overflow:clip}.ri98-feed-grid .pending b{opacity:.25}
#ri98-sheet{position:fixed;z-index:2147483646;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;overflow:hidden;box-shadow:0 -8px 28px rgba(0,0,0,.30);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}#ri98-sheet[hidden]{display:none}#ri98-sheet[data-mode="compact"]{left:6px;right:6px;bottom:max(6px,env(safe-area-inset-bottom));max-height:146px;border:1px solid rgba(255,255,255,.12);border-radius:17px;background:rgba(18,18,20,.94)}#ri98-sheet[data-mode="expanded"]{left:0;right:0;bottom:0;height:auto;max-height:min(78vh,680px);border-top:1px solid rgba(255,255,255,.12);border-radius:20px 20px 0 0;background:rgba(18,18,20,.96);padding-bottom:env(safe-area-inset-bottom)}#ri98-sheet[data-mode="panel"]{left:6px;right:6px;bottom:max(6px,env(safe-area-inset-bottom));height:auto;max-height:min(70vh,600px);border:1px solid rgba(255,255,255,.12);border-radius:17px;background:rgba(18,18,20,.96)}.ri98-head{height:36px;display:flex;align-items:center;gap:4px;padding:0 7px 0 11px;border-bottom:1px solid rgba(255,255,255,.07)}.ri98-title{flex:1;min-width:0;font-size:12px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ri98-head button,.ri98-command button{border:0;background:transparent;color:#fff}.ri98-head .icon,.ri98-command .icon{min-width:32px;height:32px;border-radius:10px;font-size:16px}.ri98-compact-body{padding:6px 9px 8px}.ri98-research-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}.ri98-research-grid>div{min-width:0;padding:6px 5px;border-radius:9px;background:rgba(255,255,255,.052);display:grid;gap:2px}.ri98-research-grid span{font-size:7.4px;color:rgba(255,255,255,.48);white-space:nowrap}.ri98-research-grid b{font-size:10.2px;line-height:1.05;font-weight:820;white-space:nowrap;overflow:hidden;text-overflow:clip}.ri98-research-grid .pending b{font-size:8px;font-weight:650;color:rgba(255,255,255,.28)}.ri98-research-grid.compact>div{padding:4px 4px}.ri98-research-grid.compact b{font-size:9.5px}.ri98-command{display:flex;align-items:center;gap:5px;margin-top:6px}.ri98-command button{height:32px;padding:0 10px;border-radius:10px;background:rgba(255,255,255,.07);font:720 10.2px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}.ri98-command .primary{background:#fff;color:#111;font-weight:840;min-width:70px}.ri98-activity{display:flex;align-items:center;gap:7px;margin-top:5px;padding:5px 7px;border-radius:8px;background:rgba(255,255,255,.055)}.ri98-activity .dot{width:5px;height:5px;border-radius:50%;background:#fff}.ri98-activity div{display:grid}.ri98-activity b{font-size:9px}.ri98-activity small{font-size:8px;color:rgba(255,255,255,.46)}
.ri98-tabs{height:38px;display:flex;align-items:flex-end;gap:1px;padding:0 7px;border-bottom:1px solid rgba(255,255,255,.07);overflow-x:auto}.ri98-tabs button{height:35px;padding:0 10px;border:0;border-bottom:2px solid transparent;background:transparent;color:rgba(255,255,255,.50);font:720 10.5px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}.ri98-tabs button.active{color:#fff;border-bottom-color:#fff}.ri98-detail-body{max-height:calc(78vh - 78px);overflow:auto;padding:9px 11px 14px;overscroll-behavior:contain}.ri98-section+.ri98-section{margin-top:12px}.ri98-section h3{margin:0 0 7px;font-size:9px;color:rgba(255,255,255,.46);letter-spacing:.2px}.ri98-research-grid.summary>div{padding:8px 6px}.ri98-research-grid.summary b{font-size:11px}.ri98-info{border-top:1px solid rgba(255,255,255,.065)}.ri98-info div{min-height:34px;display:flex;align-items:center;border-bottom:1px solid rgba(255,255,255,.055)}.ri98-info span{flex:1;font-size:9.2px;color:rgba(255,255,255,.44)}.ri98-info b{font-size:10.3px}.ri98-empty{padding:10px 2px;color:rgba(255,255,255,.44);font-size:9.7px}.ri98-research-card{padding:10px 11px;margin-bottom:7px;border:1px solid rgba(255,255,255,.07);border-radius:12px;background:rgba(255,255,255,.03)}.ri98-research-card p{margin:6px 0 0;color:rgba(255,255,255,.48);font-size:9.2px;line-height:1.45}.ri98-media-card{min-height:48px;display:flex;align-items:center;gap:8px;border-bottom:1px solid rgba(255,255,255,.06)}.ri98-media-card div{flex:1;display:grid;gap:2px}.ri98-media-card b{font-size:10.8px}.ri98-media-card span{font-size:8.8px;color:rgba(255,255,255,.42)}.ri98-media-card button{height:31px;padding:0 10px;border:1px solid rgba(255,255,255,.10);border-radius:9px;background:rgba(255,255,255,.06);color:#fff;font:700 9.8px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}
.ri98-list{max-height:calc(70vh - 42px);overflow:auto;padding:2px 10px 11px}.ri98-list-label{padding:8px 2px 4px;color:rgba(255,255,255,.34);font-size:8.3px;font-weight:750}.ri98-list-row{width:100%;min-height:46px;padding:0 2px;border:0;border-bottom:1px solid rgba(255,255,255,.055);background:transparent;color:#fff;display:flex;align-items:center;text-align:left;font-family:inherit}.ri98-list-row:disabled{opacity:.40}.ri98-row-icon{width:28px;height:28px;margin-right:9px;border-radius:9px;background:rgba(255,255,255,.052);display:grid;place-items:center;font-size:10.5px;font-weight:800}.ri98-row-copy{flex:1;min-width:0;display:grid;gap:2px}.ri98-row-copy b{font-size:10.8px}.ri98-row-copy small{font-size:8.5px;color:rgba(255,255,255,.41);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ri98-row-value{font-size:9.2px;color:rgba(255,255,255,.46);max-width:100px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ri98-chevron{font-size:18px;color:rgba(255,255,255,.27);margin-left:8px}.ri98-choice-list{padding:6px 10px 11px}.ri98-choice-list button{width:100%;min-height:49px;margin-bottom:6px;padding:0 11px;border:1px solid rgba(255,255,255,.07);border-radius:12px;background:rgba(255,255,255,.028);color:#fff;display:flex;align-items:center;text-align:left}.ri98-choice-list button.active{border-color:rgba(255,255,255,.26);background:rgba(255,255,255,.07)}.ri98-choice-list button div{flex:1;display:grid;gap:2px}.ri98-choice-list b{font-size:10.8px}.ri98-choice-list small{font-size:8.7px;color:rgba(255,255,255,.41)}.ri98-choice-list span{font-size:13px}.ri98-data-summary{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin:8px 10px}.ri98-data-summary div{padding:9px 5px;border-radius:10px;background:rgba(255,255,255,.05);display:grid;gap:2px;text-align:center}.ri98-data-summary b{font-size:12px}.ri98-data-summary span{font-size:7.8px;color:rgba(255,255,255,.43)}.ri98-note{margin:0 10px 11px;padding:9px 10px;border-radius:10px;background:rgba(255,255,255,.032);color:rgba(255,255,255,.46);font-size:9.2px;line-height:1.5}
#ri98-sheet .ri98-research-card button,#ri98-sheet .ri98-note button{margin:6px 5px 0 0;padding:7px 10px;border:1px solid #555;border-radius:8px;background:#333;color:#fff;font-size:10px}#ri98-sheet button:disabled{opacity:.4}#ri98-toast{position:fixed;left:50%;top:max(12px,env(safe-area-inset-top));transform:translateX(-50%);z-index:2147483647;max-width:82vw;padding:7px 11px;border-radius:13px;background:rgba(20,20,20,.94);color:#fff;font:700 10px/1.3 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.28);pointer-events:none}

/* Mobile layout overrides: keep viewport fallbacks and responsive rules in cascade order. */
#ri98-sheet{box-sizing:border-box;display:flex;flex-direction:column;max-width:560px;margin-inline:auto;font-size:14px;overscroll-behavior:contain}
#ri98-sheet[data-mode="compact"]{max-height:min(42vh,290px);max-height:min(42dvh,290px)}
#ri98-sheet[data-mode]{left:8px;right:8px;bottom:max(64px,calc(env(safe-area-inset-bottom) + 56px));border-radius:18px;padding-bottom:0}
#ri98-sheet[data-mode="expanded"],#ri98-sheet[data-mode="panel"]{max-height:min(76vh,660px);max-height:min(76dvh,660px)}
#ri98-sheet .ri98-head{flex:none;height:46px;touch-action:pan-x}
#ri98-sheet .ri98-title{font-size:16px;font-weight:750;margin:0;text-align:center;line-height:1.3}
#ri98-sheet .ri98-head-slot{min-width:44px}
#ri98-sheet .ri98-sheet-hint{font-size:13px;line-height:1.45;margin:8px 12px 0;color:#dedee4;flex:none}
#ri98-sheet .ri98-head .icon{min-width:44px;height:44px;font-size:24px}
#ri98-sheet .ri98-compact-body,#ri98-sheet .ri98-detail-body,#ri98-sheet .ri98-list,#ri98-sheet .ri98-choice-list{min-height:0;max-height:none;overflow:auto;overscroll-behavior:contain;flex:1 1 auto}
#ri98-sheet .ri98-command{margin:0;gap:6px}
#ri98-sheet .ri98-command button{min-width:44px;height:44px;padding:0 9px;font-size:13px;white-space:nowrap}
#ri98-sheet .ri98-command .primary{flex:1;min-width:44px}
#ri98-sheet .ri98-compact-meta{margin:0 0 6px;color:#dedee4;font-size:13px;min-height:17px}
#ri98-sheet .ri98-compact-links{display:flex;align-items:center;gap:4px;justify-content:space-between;flex-wrap:wrap}
#ri98-sheet .ri98-compact-links{flex-wrap:wrap}#ri98-sheet .ri98-visible-actions{flex-wrap:wrap}#ri98-sheet .ri98-compact-links button{border:0;background:transparent;color:#e1e1e6;font-size:13px;min-height:44px;min-width:44px;padding:0 5px}
#ri98-sheet .ri98-subline{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:12px;color:#b8b8bd}
#ri98-sheet .ri98-subline button{border:0;background:transparent;color:#ccc;font-size:12px;padding:8px 0;text-align:left}
#ri98-sheet .ri98-media-retry{min-height:44px;padding:0 10px;border-radius:8px;border:1px solid #878c9e;background:transparent;color:#fff}
#ri98-sheet .ri98-fallback-note{font-size:12px;color:#b8b8bd;display:block;margin-top:4px}
#ri98-sheet .ri98-tabs{height:44px;flex:none;padding:0 3px;gap:0}
#ri98-sheet .ri98-tabs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));align-items:stretch;padding:0 8px;gap:2px;overflow:visible}
#ri98-sheet .ri98-tabs button{height:44px;min-width:0;padding:0 2px;font-size:13px;color:#bfc2ce;white-space:nowrap}
#ri98-sheet .ri98-tabs button.active{color:#e2e9ff;background:#293146;border-bottom-color:#b5c4ff;border-radius:8px 8px 0 0;font-weight:800}
#ri98-sheet[data-mode="expanded"]{height:min(76vh,520px,calc(100vh - 76px));height:min(76dvh,520px,calc(100dvh - 76px))}
#ri98-sheet .ri98-detail-body{padding:0 12px 12px}
#ri98-sheet .ri98-tab-intro{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:6px;row-gap:3px;padding:12px 0 11px;margin:0 0 10px;border-bottom:1px solid #484956}
#ri98-sheet .ri98-tab-intro h3{grid-column:1;margin:0;font-size:16px;line-height:1.35}
#ri98-sheet .ri98-tab-intro p{grid-column:1;margin:0;font-size:12px;color:#c9cbd5;line-height:1.5;overflow-wrap:anywhere}
#ri98-sheet .ri98-tab-intro button{grid-column:2;grid-row:1/span 2;min-height:44px;white-space:nowrap;border-radius:8px;border:1px solid #878c9e;padding:0 8px;background:transparent;color:#fff;font-size:12px}
#ri98-sheet .ri98-detail-body h4{font-size:14px;margin:0 0 5px;color:#f2f2f8;overflow-wrap:anywhere}
#ri98-sheet .ri98-tab-empty{margin:3px 0 10px;font-size:13px;line-height:1.5;color:#c9cbd5}
#ri98-sheet .ri98-tab-text{white-space:pre-wrap;overflow-wrap:anywhere}
#ri98-sheet .ri98-tab-actions{display:flex;flex-wrap:wrap;gap:6px}
#ri98-sheet .ri98-tab-actions button{margin-right:0}
#ri98-sheet .ri98-batch-retry button{flex:1;white-space:normal;min-height:44px}
#ri98-sheet .ri98-slide-actions .ri98-pick-count{min-width:0;flex:1}
#ri98-sheet .ri98-slide-actions .ri98-pick-count button{min-width:0;min-height:44px;height:44px;padding:0 4px;white-space:nowrap;font-size:12px}

#ri98-sheet .ri98-research-grid span,#ri98-sheet .ri98-research-grid .pending b{font-size:11px}
#ri98-sheet .ri98-research-grid b{font-size:14px;text-overflow:ellipsis}
#ri98-sheet .ri98-section h3,#ri98-sheet .ri98-list-label{font-size:12px;color:#aaa}
#ri98-sheet .ri98-info span,#ri98-sheet .ri98-info b,#ri98-sheet .ri98-research-card p,#ri98-sheet .ri98-media-card span,#ri98-sheet .ri98-row-copy small,#ri98-sheet .ri98-row-value,#ri98-sheet .ri98-choice-list small{font-size:12px;line-height:1.5;color:#c4c4c9}
#ri98-sheet .ri98-research-card b,#ri98-sheet .ri98-media-card b,#ri98-sheet .ri98-row-copy b,#ri98-sheet .ri98-choice-list b{font-size:14px}
#ri98-sheet .ri98-media-card button,#ri98-sheet .ri98-research-card button,#ri98-sheet .ri98-note button{min-height:44px;width:auto;height:auto;max-width:100%;white-space:nowrap;font-size:13px}
#ri98-sheet .ri98-media-card button{flex:0 0 auto;min-width:72px;padding:0 10px}
#ri98-sheet .ri98-media-card>div{min-width:0}
#ri98-sheet .ri98-list-row{min-height:54px}
#ri98-sheet .ri98-activity{align-items:flex-start;padding:8px;gap:7px}
#ri98-sheet .ri98-activity div{min-width:0;flex:1}
#ri98-sheet .ri98-activity b{font-size:13px}
#ri98-sheet .ri98-activity small{font-size:12px;overflow-wrap:anywhere;color:#c2c2c8}
#ri98-sheet .ri98-activity button{min-height:38px;border:0;border-radius:8px;background:#39393d;color:white;font-size:12px;white-space:nowrap}
#ri98-sheet .ri98-activity.error .dot{background:#ff8888}
#ri98-launcher{width:auto;min-width:74px;height:44px;padding:0 10px;border-radius:24px;font-size:12px;background:#24242a;right:12px;left:auto}
#ri98-launcher.reel{left:auto;right:66px;bottom:max(88px,calc(env(safe-area-inset-bottom) + 78px));background:#222328}
#ri98-menu{width:208px;max-width:calc(100vw - 12px)}
#ri98-menu button{height:44px;font-size:13px}
#ri98-toast{font-size:13px;line-height:1.4;padding:9px 13px}
#ri98-sheet .ri98-download-box{flex:none;max-height:min(22dvh,160px);overflow:auto;margin:4px 8px 6px;padding:6px 8px;background:#252831;border-radius:9px;color:white}
#ri98-sheet .ri98-folder-fix{flex:none;display:flex;align-items:center;gap:8px;margin:4px 8px 6px;flex-wrap:wrap}
#ri98-sheet .ri98-folder-fix button{min-height:44px;padding:0 9px;border:1px solid #8c98bb;border-radius:8px;background:#e7ecff;color:#12203a;font-size:13px;white-space:normal;max-width:100%;flex:0 0 auto}
#ri98-sheet .ri98-folder-fix small{font-size:12px;color:#e1e1e6;flex:1 1 100px}
.ri98-download-box p{font-size:12px;margin:0 0 4px}
.ri98-download-box div{display:flex;flex-wrap:wrap;gap:5px}
#ri98-sheet .ri98-download-box a{display:inline-grid;place-items:center;min-height:44px;min-width:74px;padding:0 7px;border-radius:7px;background:#e7ecff;color:#12203a;font-size:13px;text-decoration:underline}
.ri98-slide-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:8px 12px}
#ri98-sheet .ri98-slide-choice{display:grid;grid-template-columns:1fr auto;gap:4px;align-items:center;min-height:44px;padding:6px;border:1px solid #696971;border-radius:8px;background:#28282d;color:white;font-size:13px;text-align:left}
#ri98-sheet .ri98-slide-choice[aria-pressed="true"]{border:2px solid #b5c4ff;background:#313c67;padding:5px}
.ri98-slide-choice img,.ri98-slide-placeholder{grid-column:1/-1;width:100%;height:72px;object-fit:cover;display:grid;place-items:center;border-radius:4px}
#ri98-sheet .ri98-slide-actions{flex:none;display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-top:1px solid #555}
#ri98-sheet .ri98-pick-scroll{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain}
#ri98-sheet .ri98-pick-scroll .ri98-download-box,#ri98-sheet .ri98-detail-body .ri98-download-box{overflow:visible;max-height:none}
#ri98-sheet .ri98-pick-dest{display:block;margin:3px 0 0;color:#c4c4c9;font-size:12px;overflow-wrap:anywhere}
#ri98-sheet .ri98-pick-scroll>.ri98-activity,#ri98-sheet .ri98-detail-body>.ri98-activity{margin:8px}
#ri98-sheet .ri98-slide-actions .primary{flex:0 0 98px;min-width:98px;font-size:14px;align-self:center}
#ri98-sheet .ri98-pick-count{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:center;gap:4px;font-size:13px;line-height:18px;color:#e1e1e6}
#ri98-sheet .ri98-pick-count>span{grid-column:1/-1;white-space:nowrap}
#ri98-sheet .ri98-pick-count button{background:transparent;border:1px solid #82828c;color:#fff}
#ri98-sheet .ri98-metric-evidence{margin-top:8px;font-size:13px;border:1px solid #555;border-radius:9px;padding:0 9px}
#ri98-sheet .ri98-metric-evidence summary{min-height:44px;line-height:44px;cursor:pointer;color:#dedee4}
#ri98-sheet .ri98-metric-evidence>div>div{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 8px;padding:8px 0;border-top:1px solid #555}
#ri98-sheet .ri98-metric-evidence b{margin-left:auto;font-size:13px}
#ri98-sheet .ri98-metric-evidence small{flex-basis:100%;color:#c4c4cc;overflow-wrap:anywhere}
#ri98-sheet .ri98-history-detail summary{min-height:44px;line-height:44px;font-size:13px;cursor:pointer;color:#dedee4}
#ri98-sheet .ri98-history-file{display:grid;gap:4px;border-top:1px solid #555;padding:8px 0;overflow-wrap:anywhere}
#ri98-sheet .ri98-history-file b{font-size:13px}
#ri98-sheet .ri98-history-file small{font-size:12px;color:#c4c4cc}
#ri98-sheet .ri98-bundle-body .ri98-bundle-choices{overflow:visible;max-height:none;flex:none;padding:0}
#ri98-sheet .ri98-bundle-body .ri98-download-box{max-height:none;overflow:visible}
#ri98-sheet .ri98-bundle-actions{flex:none;padding:8px 12px;border-top:1px solid #555}
#ri98-sheet .ri98-activity.partial .dot{background:#ffd48a}
#ri98-sheet :focus-visible{outline:2px solid #b5c4ff;outline-offset:-2px}
.ri98-save{width:32px;height:32px}
@media(max-width:340px){#ri98-sheet .ri98-command button{font-size:12px;padding:0 6px}#ri98-sheet .ri98-tabs button{padding:0 6px}}
`;document.documentElement.appendChild(s)}
function onScroll(e){if(ownNode(e?.target))return;closeMenu();scheduleEnsure()}
function onResize(){closeMenu();scheduleEnsure()}
function onVisibility(){if(!document.hidden)scheduleEnsure()}
function handlePreparedLink(download){
 const code=download.dataset.riFileCode,name=download.download,entry=preparedDownloads.get(name),archive=preparedArchives.get(code);
 const fileMatch=entry?.code===code&&entry.url===download.href,archiveMatch=archive?.name===name&&archive.url===download.href;
 if(!fileMatch&&!archiveMatch)return false;
 recordSave(code,name,'requested',fileMatch?entry.size:archive.size,'직접 다운로드');
 if(fileMatch)entry.awaiting=false;
 if(archiveMatch)for(const filename of archive.names){const x=preparedDownloads.get(filename);if(x?.code===code)x.awaiting=false}
 // Keep the native anchor intact until the browser has handled the click.
 later(()=>{if(!destroyed)renderSheet()},0);
 return true;
}
function ui(){injectCss();launcher=document.createElement('button');launcher.id='ri98-launcher';launcher.textContent='저장 도구';launcher.setAttribute('aria-label','인스타 저장 도구 열기');launcher.onclick=()=>openSheet('content','compact');document.documentElement.appendChild(launcher);reelMetrics=document.createElement('div');reelMetrics.id='ri98-reel-metrics';reelMetrics.hidden=true;document.documentElement.appendChild(reelMetrics);sheet=document.createElement('div');sheet.id='ri98-sheet';sheet.hidden=true;sheet.addEventListener('click',e=>{const download=e.target?.closest?.('a[data-ri-file-code][download]');if(download){handlePreparedLink(download);return}const tab=e.target?.closest?.('[data-tab]')?.dataset?.tab;if(tab){selectDetailTab(tab);return}const el=e.target?.closest?.('[data-a]');if(el)sheetAct(el.dataset.a,el)});sheet.addEventListener('keydown',e=>{
 const key=e.target?.dataset?.tab;if(!key)return;
 const i=detailTabs.findIndex(([k])=>k===key),len=detailTabs.length,next=e.key==='ArrowRight'?(i+1)%len:e.key==='ArrowLeft'?(i+len-1)%len:e.key==='Home'?0:e.key==='End'?len-1:null;
 if(next===null)return;e.preventDefault();selectDetailTab(detailTabs[next][0]);
 });let start=null;sheet.addEventListener('pointerdown',e=>{if(e.target.closest('.ri98-head')&&!e.target.closest('button'))start={id:e.pointerId,y:e.clientY,x:e.clientX}});sheet.addEventListener('pointerup',e=>{if(start?.id===e.pointerId&&e.clientY-start.y>55&&Math.abs(e.clientX-start.x)<55)closeSheet();start=null});sheet.addEventListener('pointercancel',()=>{start=null});document.documentElement.appendChild(sheet);syncSurface()}
function destroy(){if(destroyed)return;destroyed=true;scanEpoch++;obs?.disconnect();if(frameId)cancelAnimationFrame(frameId);frameId=0;ensureQueued=false;for(const c of controllers)c.abort();for(const id of timers)clearTimeout(id);for(const id of intervals)clearInterval(id);for(const job of [...jobs])job();for(const task of apiTasks.splice(0))task.no(abortError());queue.length=0;pending.clear();
  batchRecords.clear();clearPreparedDownloads();closeMenu();sheet?.remove();launcher?.remove();toast?.remove();reelMetrics?.remove();document.getElementById('ri98-style')?.remove();document.querySelectorAll('a.ri98-host').forEach(removeCardUi);document.querySelectorAll('.ri98-feed').forEach(x=>x.remove());document.querySelectorAll('.ri98-feed-host,.ri98-feed-article').forEach(x=>x.classList.remove('ri98-feed-host','ri98-feed-article'));window.removeEventListener('scroll',onScroll,true);window.removeEventListener('resize',onResize,true);window.removeEventListener('popstate',scheduleEnsure);document.removeEventListener?.('visibilitychange',onVisibility);if(window[K]===runtime)delete window[K];if(window.__RI_ACTIVE===runtime)delete window.__RI_ACTIVE;
}
const runtime={version:V,ready:false,scan:resolveCurrent,open:openSheet,close:closeSheet,destroy,saveVideo,saveAudio,saveImage,savePhoto,saveCarousel,saveVideoSet,metrics:()=>metricStore};
window[K]=runtime;window.__RI_ACTIVE=runtime;
try{
  ui();restoreDir();ensureCards();scanQuiet();obs=new MutationObserver(onMutations);obs.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['href','datetime']});window.addEventListener('scroll',onScroll,true);window.addEventListener('resize',onResize,true);window.addEventListener('popstate',scheduleEnsure);document.addEventListener('visibilitychange',onVisibility);
  every(()=>{if(!document.hidden&&surfaceSignature()!==routeTick)scheduleEnsure()},700);every(()=>{if(!document.hidden)scheduleEnsure()},30000);
  installLoader(BRIDGE_URL,false);runtime.ready=true;document.getElementById('__ri_update_btn')?.style.setProperty('display','none','important');
}catch(e){destroy();throw e}
})();
