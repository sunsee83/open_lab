const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'../bookmarklets/instagram');
const source=fs.readFileSync(process.env.IG_QA_BODY||path.join(root,'current.js'),'utf8');
const initAt=source.indexOf('\nconst runtime={');
assert.ok(initAt>0);
const names=["metricFromItem","persistMetric","deriveMetric","mergeNative","resolve","resolveCurrent","destroy","savePhoto","saveVideo","saveCarousel","scheduleEnsure","onMutations","inspectMp4","parseResearchFile","collectComments","setSlideSelection","carouselPickHtml","saveSelectedCarousel","preparedHtml","rememberDownload","clearPreparedDownloads","saveBlob","folderRepairHtml","destination","activity","infoActivities","researchActivity","activitySet","activityClear","withSave","surfaceSignature","activityHtml","storageHtml","screenMediaUrl","reelScreenMedia","prepareCarouselArchive","retryBatch","retryBatchHtml","postMaterial","postMaterialText","preparedCodes","preparedBytes","recordSave","historySummary","heldFilesHtml","folderIssueFor","reservePrepared","batchDestination","setMultiDownload","batchResultLabel","ocrPlan","matchingOcrRows","mergeOcrSlide","ocrFailedIndexes","bundleTextEntries","accountBaseline","batchRecord","pendingBatchItems","feedPostId"];
const exposed=`\nconst runtime={};window.audit={${names.join(',')},setMenu(m){menu=m},setCurrent(m){current=m},get current(){return current},cache,metricStore,researchStore,queue,failures,inFlight};})();`;
function make(fetchImpl=async()=>json({}),seed={}){
 let now=1750000000000,calls=0,raf=0;const store=new Map(Object.entries(seed)),frames=new Map();
 class Clock extends Date{static now(){return now}}
 const context={window:{addEventListener(){},removeEventListener(){}},Date:Clock,console,Blob,URL,URLSearchParams,AbortController,DOMException,DataView,Uint8Array,TextEncoder,performance:{now:()=>now},crypto:require('node:crypto').webcrypto,
 location:{pathname:'/p/A/',search:'',origin:'https://www.instagram.com',href:'https://www.instagram.com/p/A/'},
 localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,String(v))},
 document:{querySelectorAll:()=>[],querySelector:()=>null,getElementById:()=>null,createTreeWalker:r=>{let used=false;return {nextNode:()=>used?null:(used=true,{nodeType:3,parentElement:r,textContent:r.textContent||''})}}},NodeFilter:{SHOW_TEXT:4},
 fetch:async(...a)=>{calls++;return fetchImpl(...a)},innerWidth:390,innerHeight:844,navigator:{},
 requestAnimationFrame:f=>{frames.set(++raf,f);return raf},cancelAnimationFrame:id=>frames.delete(id),setTimeout,clearTimeout,setInterval,clearInterval,queueMicrotask};
 vm.createContext(context);vm.runInContext(source.slice(0,initAt)+exposed,context);
 return {context,a:context.window.audit,store,frames,advance:ms=>now+=ms,calls:()=>calls};
}
function json(data){return {ok:true,status:200,json:async()=>data,headers:{get:()=>null}}}
function media(code='A',extra={}){return {code,pk:'123',media_type:2,user:{username:'owner'},play_count:1000,like_count:12345,comment_count:20,repost_count:0,taken_at:1749000000,video_versions:[{url:'https://media.example/video.mp4',width:1080,height:1920}],...extra}}
function turn(){return new Promise(ok=>setImmediate(ok))}
function nativeRoot(text){const root={textContent:text,closest:()=>null,querySelectorAll:()=>[],querySelector:()=>null};return root}
function box(type,...parts){const payload=Buffer.concat(parts);const head=Buffer.alloc(8);head.writeUInt32BE(payload.length+8);head.write(type,4);return Buffer.concat([head,payload])}
function mp4(kinds=['vide','soun']){const tracks=kinds.map(kind=>{const data=Buffer.alloc(12);data.write(kind,8);return box('trak',box('mdia',box('hdlr',data)))});return new Blob([box('ftyp',Buffer.from('isom0000')),box('moov',...tracks),box('mdat',Buffer.alloc(20))],{type:'video/mp4'})}

test('body, loader and SVG bridge parse as JavaScript',()=>{new vm.Script(source);new vm.Script(fs.readFileSync(path.join(root,'bookmarklet-url.txt'),'utf8').replace(/^javascript:/,''));new vm.Script(fs.readFileSync(path.join(root,'bridge-stable.svg'),'utf8').match(/<!\[CDATA\[([\s\S]*?)\]\]>/)[1])});
test('empty response tries fallback instead of caching a photo',async()=>{const h=make(async()=>h.calls()===1?json({data:{}}):json({data:{items:[media()]}}));assert.equal((await h.a.resolve('A')).type,'video');assert.equal(h.calls(),2)});
test('wrong shortcode is never accepted',async()=>{const h=make(async()=>json({data:{items:[media('B')]}}));await assert.rejects(h.a.resolve('A'));assert.equal(h.a.cache.size,0)});
test('403 stops fallback and triggers cooldown',async()=>{const h=make(async()=>({ok:false,status:403}));await assert.rejects(h.a.resolve('A'));await assert.rejects(h.a.resolve('A'));assert.equal(h.calls(),1)});
test('same content shares an in-flight request',async()=>{let release;const h=make(()=>new Promise(ok=>release=()=>ok(json({data:{items:[media()]}}))));const a=h.a.resolve('A'),b=h.a.resolve('A');await turn();release();assert.equal(await a,await b);assert.equal(h.calls(),1)});
test('cache refreshes after 10 minutes',async()=>{const h=make(async()=>json({data:{items:[media()]}}));await h.a.resolve('A');h.advance(599999);await h.a.resolve('A');assert.equal(h.calls(),1);h.advance(2);await h.a.resolve('A');assert.equal(h.calls(),2)});
test('late A response cannot replace route B',async()=>{const releases={};const h=make(url=>new Promise(ok=>{const vars=JSON.parse(new URL(url,'https://www.instagram.com').searchParams.get('variables'));releases[vars.shortcode]=()=>ok(json({data:{items:[media(vars.shortcode)]}}))}));const a=h.a.resolveCurrent();const caught=assert.rejects(a,{name:'AbortError'});h.context.location.pathname='/p/B/';const b=h.a.resolveCurrent();await turn();releases.B();await b;releases.A();await caught;assert.equal(h.a.current.code,'B')});
test('detail save refuses a model from another route',async()=>{const h=make();h.a.setCurrent({code:'A',item:media()});h.context.location.pathname='/p/B/';await assert.rejects(h.a.saveVideo(),/현재 콘텐츠/);assert.equal(h.calls(),0)});
test('carousel child and commenter likes never become parent metrics',()=>{const h=make();const r=h.a.metricFromItem({code:'A',carousel_media:[{code:'B',play_count:999,like_count:777}],comments:[{like_count:9}],owner:{like_count:8}},'A','p');assert.equal(r.views,undefined);assert.equal(r.likes,undefined)});
test('GraphQL aggregate count keys and real zero are supported',()=>{const h=make();const r=h.a.metricFromItem({code:'A',edge_media_preview_like:{count:0},edge_media_to_parent_comment:{count:5}},'A','p');assert.equal(r.likes,0);assert.equal(r.comments,5)});
test('exact API value survives rounded native fallback',()=>{const h=make();h.a.persistMetric(h.a.metricFromItem(media(),'A','reel'));h.a.mergeNative('A',nativeRoot('좋아요 1.2만'));assert.equal(h.a.metricStore.A.likes,12345)});
test('24h uses verified actual observations',()=>{const h=make();h.a.persistMetric(h.a.metricFromItem(media(),'A','reel'));h.advance(24*3600000);h.a.persistMetric(h.a.metricFromItem(media('A',{play_count:1500}),'A','reel'));assert.equal(h.a.deriveMetric(h.a.metricStore.A).growth,50)});
test('legacy history is excluded',()=>{const h=make();const now=h.context.Date.now();assert.equal(h.a.deriveMetric({views:1500,viewsAt:now,history:[{t:now-86400000,v:1000}]}).growth,undefined)});
test('account baseline uses publication date, not fetch order',()=>{const h=make();for(let i=0;i<20;i++)h.a.metricStore['n'+i]={shortcode:'n'+i,schema:2,username:'owner',views:100,postedAtMs:1749000000000+i,apiAt:1};for(let i=0;i<20;i++)h.a.metricStore['o'+i]={shortcode:'o'+i,schema:2,username:'owner',views:1000,postedAtMs:1700000000000+i,apiAt:999999};assert.equal(h.a.deriveMetric({shortcode:'A',username:'owner',views:200}).multiple,2)});
test('own mutations are ignored; native changes schedule one frame',()=>{const h=make();h.a.onMutations([{target:{nodeType:1,closest:()=>({})},type:'childList',addedNodes:[],removedNodes:[]}]);assert.equal(h.frames.size,0);const r={target:{nodeType:1,closest:()=>null},type:'characterData'};h.a.onMutations([r]);h.a.onMutations([r]);assert.equal(h.frames.size,1)});
test('destroy cancels pending frame and prevents rescheduling',()=>{const h=make();h.a.scheduleEnsure();h.a.destroy();assert.equal(h.frames.size,0);h.a.scheduleEnsure();assert.equal(h.frames.size,0)});
test('valid video requires audio and video tracks',async()=>{const h=make();const result=await h.a.inspectMp4(mp4());assert.equal(result.video,true);assert.equal(result.audio,true);assert.equal((await h.a.inspectMp4(mp4(['vide']))).audio,false)});
test('HTML and truncated MP4 are rejected',async()=>{const h=make();await assert.rejects(h.a.inspectMp4(new Blob(['<html>login error</html>'])));await assert.rejects(h.a.inspectMp4(new Blob([Buffer.from([0,0,0,100,109,111,111,118])])))});
test('photo picker is requested before media fetch',async()=>{const order=[];const h=make(async()=>{order.push('fetch');throw Error('expected fixture failure')},{riSaveMode:'prompt'});h.context.showSaveFilePicker=async()=>{order.push('picker');return {name:'IG_A.jpg'}};await assert.rejects(h.a.savePhoto({code:'A',item:{display_url:'https://media.example/photo.jpg'}}));assert.deepEqual(order,['picker','fetch'])});
test('carousel total failure rejects and reports failed count',async()=>{const h=make(async()=>{throw Error('offline')});await assert.rejects(h.a.saveCarousel({code:'A',children:[{display_url:'https://media.example/a.jpg'},{display_url:'https://media.example/b.jpg'}]}),e=>e.name==='PartialSaveError'&&e.done===0&&e.failed===2)});

function loaderHarness(){const h=make(),listeners=new Map(),nodes=new Map(),scripts=[];let popupURL;const popup={closed:false,close(){this.closed=true}};h.context.alert=()=>{};h.context.addEventListener=(k,fn)=>listeners.set(k,fn);h.context.removeEventListener=k=>listeners.delete(k);h.context.window.open=u=>{popupURL=u;return popup};h.context.document.getElementById=id=>nodes.get(id)||null;h.context.document.createElement=tag=>({tag,style:{setProperty(){}},remove(){},set id(v){this._id=v;nodes.set(v,this)},get id(){return this._id}});h.context.document.documentElement={appendChild:n=>{if(n.tag==='script')scripts.push(n)}};const loader=fs.readFileSync(path.join(root,'bookmarklet-url.txt'),'utf8').replace(/^javascript:/,'').replace(/\)\("[^"]+",true\)\s*$/,"\)('https://raw.githack.com/owner/repo/ref/bridge.svg',false)");vm.runInContext(loader,h.context);return {...h,listeners,popup,scripts,getToken:()=>new URL(popupURL).hash.slice(1)}}
test('loader rejects forged origin/source and keeps cache until ready',async()=>{const h=loaderHarness(),work=h.context.window.__RI_LOADER_REFRESH();const token=h.getToken(),data={type:'RI_STABLE_CODE',target:'current.js',token,sha:'a'.repeat(40),code:source};const on=h.listeners.get('message');on({origin:'https://evil.example',source:h.popup,data});on({origin:'https://raw.githack.com',source:{},data});assert.equal(h.scripts.length,0);on({origin:'https://raw.githack.com',source:h.popup,data});await turn();assert.equal(h.scripts.length,1);assert.equal(h.store.has('__RI_STABLE_BODY'),false);h.context.window.__RI_ACTIVE={ready:true,version:source.match(/\bV\s*=\s*['"](\d+\.\d+\.\d+)['"]/)[1]};h.scripts[0].onload();await work;assert.equal(h.store.get('__RI_STABLE_BODY'),source)});
test('loader runtime failure never caches broken code',async()=>{const h=loaderHarness(),work=h.context.window.__RI_LOADER_REFRESH();h.listeners.get('message')({origin:'https://raw.githack.com',source:h.popup,data:{type:'RI_STABLE_CODE',target:'current.js',token:h.getToken(),sha:'a'.repeat(40),code:source}});await turn();h.scripts[0].onload();await work;assert.equal(h.store.has('__RI_STABLE_BODY'),false)});
function bridgeHarness(origin='https://www.instagram.com'){
 const messages=[],listeners=new Map(),token='a'.repeat(32),element={setAttribute(){},appendChild(){},textContent:''};
 const opener={postMessage:(m,to)=>messages.push({m,to})};
 const context={opener,location:{hash:'#'+token,search:'?mode=research&origin='+encodeURIComponent(origin)},URLSearchParams,Blob,URL,AbortController,setTimeout,clearTimeout,console,
  document:{getElementById:()=>element,documentElement:element,createElementNS:()=>element},
  addEventListener:(key,fn)=>listeners.set(key,fn),window:{AudioContext:class{async decodeAudioData(){throw Error('audio fixture reached')}async close(){}}}};
 vm.createContext(context);vm.runInContext(fs.readFileSync(path.join(root,'bridge-stable.svg'),'utf8').match(/<!\[CDATA\[([\s\S]*?)\]\]>/)[1],context);
 return {messages,listeners,opener,token};
}
test('bridge uses an exact target origin and ignores foreign input',async()=>{const b=bridgeHarness();assert.equal(b.messages[0].m.type,'RI_RESEARCH_READY');assert.equal(b.messages[0].to,'https://www.instagram.com');const on=b.listeners.get('message'),data={type:'RI_RESEARCH_INPUT',token:b.token,kind:'stt',blob:new Blob(['audio']),mediaType:'video'};await on({source:b.opener,origin:'https://evil.example',data});assert.equal(b.messages.length,1);await on({source:{},origin:'https://www.instagram.com',data});assert.equal(b.messages.length,1);await on({source:b.opener,origin:'https://www.instagram.com',data});assert.equal(b.messages.at(-1).m.type,'RI_RESEARCH_ERROR');assert.match(b.messages.at(-1).m.error,/audio fixture/)});

test('test JPEG and reel are saved byte-for-byte to a writable file',async t=>{
 const image=fs.readFileSync(path.join(__dirname,'fixtures/instagram-ri/image.jpg'));
 const video=fs.readFileSync(path.join(__dirname,'fixtures/instagram-ri/reel.mp4'));
 const h=make(async url=>({ok:true,status:200,headers:new Headers(),blob:async()=>String(url).endsWith('.mp4')?new Blob([video],{type:'video/mp4'}):new Blob([image],{type:'image/jpeg'})}));
 const out=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ri-save-'));t.after(()=>fs.rmSync(out,{recursive:true,force:true}));
 for(const [kind,run,expected,mime] of [
  ['photo',d=>h.a.savePhoto({code:'A',item:{display_url:'https://fixture.invalid/image.jpg'}},d),image,'jpg'],
  ['video',d=>h.a.saveVideo({code:'A',item:media()},d),video,'mp4']
 ]){
  const filePath=path.join(out,kind+'.'+mime);
  await run({kind:'file',label:'test folder',handle:{name:kind+'.'+mime,createWritable:async()=>({write:async blob=>fs.writeFileSync(filePath,Buffer.from(await blob.arrayBuffer())),close:async()=>{},abort:async()=>{}})}});
  assert.deepEqual(fs.readFileSync(filePath),expected);
 }
});

function slides(){return {code:'A',type:'carousel',username:'owner',children:[0,1,2,3,4].map((i)=>({display_url:'https://fixture.invalid/'+i+'.jpg'}))}}
function jpegFixture(){return {ok:true,status:200,headers:new Headers(),blob:async()=>new Blob([new Uint8Array([255,216,255,224])],{type:'image/jpeg'})}}
test('selected batch writes only chosen photos with original slide numbers',async()=>{
 const fetched=[],written=[],h=make(async url=>{fetched.push(new URL(url).pathname);return jpegFixture()},{riSaveMode:'prompt'});
 h.context.showDirectoryPicker=async()=>({getFileHandle:async name=>({createWritable:async()=>({write:async blob=>written.push([name,blob.size]),close:async()=>{}})})});
 const m=slides();h.a.setCurrent(m);h.a.setSlideSelection(m,4);h.a.setSlideSelection(m,1);
 const result=await h.a.saveSelectedCarousel();
 assert.equal(result.done,2);
 assert.deepEqual(fetched,['/1.jpg','/4.jpg']);
 assert.equal(written.length,2);
 assert.match(written[0][0],/_02\.jpg$/);
 assert.match(written[1][0],/_05\.jpg$/);
 assert.match(h.a.carouselPickHtml(),/0장 선택/);
});
test('only failed selected photos remain chosen for retry',async()=>{
 const h=make(async url=>new URL(url).pathname==='/4.jpg'?{ok:false,status:503,headers:new Headers()}:jpegFixture(),{riSaveMode:'prompt'});
 h.context.showDirectoryPicker=async()=>({getFileHandle:async()=>({createWritable:async()=>({write:async()=>{},close:async()=>{}})})});
 const m=slides();h.a.setCurrent(m);h.a.setSlideSelection(m,1);h.a.setSlideSelection(m,4);
 await assert.rejects(h.a.saveSelectedCarousel(),e=>e.name==='PartialSaveError'&&e.done===1&&e.failed===1);
 assert.match(h.a.carouselPickHtml(),/data-a="pick-slide-1" aria-pressed="false"/);
 assert.match(h.a.carouselPickHtml(),/data-a="pick-slide-4" aria-pressed="true"/);
});
test('changing post during selected fetch stops the old batch before writing',async()=>{
 let h,writes=0;h=make(async()=>{h.context.location.pathname='/p/B/';return jpegFixture()},{riSaveMode:'prompt'});
 h.context.showSaveFilePicker=async()=>({name:'IG_A_02.jpg',createWritable:async()=>({write:async()=>writes++,close:async()=>{}})});
 const m=slides();h.a.setCurrent(m);h.a.setSlideSelection(m,1);
 await assert.rejects(h.a.saveSelectedCarousel(),e=>e.name==='AbortError');
 assert.equal(writes,0);
});

test('a stale folder write keeps the exact file available and does not auto-download to a different place',async()=>{
 const h=make();let aborted=0;
 const handle={getFileHandle:async()=>({createWritable:async()=>({write:async()=>{},close:async()=>{throw new DOMException('disk state changed','InvalidStateError')},abort:async()=>aborted++})})};
 await assert.rejects(h.a.saveBlob(new Blob([new Uint8Array([1,2,3])]),'post_02.jpg',{kind:'folder',handle,label:'folder'},'A'),e=>e.name==='InvalidStateError'&&e.stage==='저장 확정');
 assert.equal(aborted,1);assert.match(h.a.preparedHtml(),/2번 사진 받기/);assert.match(h.a.folderRepairHtml(),/폴더 다시 선택하고 저장/);
 h.context.location.pathname='/p/B/';assert.equal(h.a.folderRepairHtml(),'');assert.equal(h.a.preparedHtml(),'');
});

test('no folder connected: the chosen photo remains ready and must not be sent to another location',async()=>{
 const h=make(undefined,{riSaveMode:'folder'}),d=await h.a.destination('a.jpg');
 assert.equal(d.kind,'folder-unavailable');
 await assert.rejects(h.a.saveBlob(new Blob(['photo']),'a.jpg',d,'A'),e=>e.name==='NotFoundError'&&e.stage==='폴더 연결 확인');
 assert.match(h.a.preparedHtml(),/download="a\.jpg"/);
 assert.equal(h.a.historySummary('A').requested,0);
 assert.match(h.a.folderRepairHtml(),/폴더 다시 선택하고 저장/);
});

test('incomplete carousel metadata cannot be saved as the entire post',async()=>{
 const h=make(async()=>jpegFixture(),{riSaveMode:'prompt'}),m={...slides(),item:{carousel_media_count:7}};
 h.context.showDirectoryPicker=async()=>({getFileHandle:async()=>({createWritable:async()=>({write:async()=>{},close:async()=>{}})})});
 await assert.rejects(h.a.saveCarousel(m),/전체 목록을 받지 못했어요/);
 assert.equal(h.calls(),0);
});

test('partial comment refresh preserves older rows and deduplicates overlapping pages',async()=>{
 let phase=0;
 const h=make(async url=>{
  const row=(pk,text)=>({pk,text,user:{username:'reader'}});
  if(phase===0)return url.includes('min_id=cursor')?json({comments:[row('2','이전 두 번째'),row('3','이전 세 번째')]}):json({comments:[row('1','첫 번째'),row('2','이전 두 번째')],has_more_comments:true,next_min_id:'cursor'});
  if(url.includes('min_id=retry'))return {ok:false,status:503};
  return json({comments:[row('1','새 첫 번째')],has_more_comments:true,next_min_id:'retry'});
 });
 h.a.setCurrent({code:'A',item:media()});
 await h.a.collectComments();
 assert.equal(h.a.researchStore.A.comments.rows.length,3);
 phase=1;await h.a.collectComments();
 const c=h.a.researchStore.A.comments;
 assert.equal(c.hasMore,true);assert.equal(c.received,1);
 assert.deepEqual(Array.from(c.rows,x=>x.text),['새 첫 번째','이전 두 번째','이전 세 번째']);
});
test('invalid subtitle files cannot replace imported results',()=>{
 const h=make();assert.throws(()=>h.a.parseResearchFile('stt','WEBVTT\nnot a timed cue','wrong.vtt'),/자막 시간/);
});

test('metadata and research status never replace a running or completed save',()=>{
 const h=make();
 h.a.activitySet('photo','running','사진 저장 중');
 h.a.researchActivity('A','comments','running','댓글 확인 중');
 h.a.researchActivity('A','resolve','error','게시물 정보 조회 실패');
 assert.equal(h.a.activity.message,'사진 저장 중');
 assert.equal(h.a.infoActivities.comments.state,'running');
 assert.equal(h.a.infoActivities.resolve.state,'error');
 h.a.activitySet('photo','success','사진 다운로드 요청');
 h.a.researchActivity('A','comments','success','댓글 확인 완료');
 assert.equal(h.a.activity.message,'사진 다운로드 요청');
 assert.equal(h.a.infoActivities.comments.state,'success');
 h.a.researchActivity('B','ocr','success','다른 게시물');
 assert.equal(h.a.infoActivities.ocr,undefined);
});
test('save completion and cancellation after navigation cannot change the new surface status',async()=>{
 const h=make();
 assert.equal(h.a.surfaceSignature(),'p:A|A');
 await h.a.withSave(async()=>{
  h.a.activitySet('photo','running','사진 저장 중');
  h.context.location.pathname='/p/B/';
  h.a.activitySet('photo','success','이전 작업 완료');
  assert.notEqual(h.a.activity.message,'이전 작업 완료');
  h.a.activityClear();
  assert.equal(h.a.activity.state,'running');
 });
 assert.equal(h.a.surfaceSignature(),'p:B|B');
});
test('screen save retains quality information and empty download details are omitted',()=>{
 const h=make();
 h.a.activitySet('visible','success','화면 파일 다운로드 요청','원본 품질 미확인');
 assert.match(h.a.activityHtml(true,false),/원본 화질 미확인/);
 h.a.activitySet('photo','success','사진 다운로드 요청','photo.jpg');
 assert.doesNotMatch(h.a.activityHtml(true,false),/<small>/);
 assert.match(h.a.storageHtml(),/data-a="folder"[^>]*disabled/);
});

test('the active reel fallback rejects different reel and invalid media URLs',()=>{
 const h=make(),id={kind:'reel',code:'R'},root=(v,code='R')=>({querySelectorAll:q=>q==='video'?[v]:q==='a[href]'?[{getAttribute:()=>'/reel/'+code+'/'}]:[]});
 assert.equal(h.a.screenMediaUrl(''), '');
 assert.equal(h.a.screenMediaUrl('https://www.instagram.com/p/A/'), '');
 assert.equal(h.a.screenMediaUrl('https://example.org/video.mp4'), '');
 assert.equal(h.a.reelScreenMedia(root({currentSrc:'https://video.cdninstagram.com/v.mp4'}),id).video,true);
 assert.equal(h.a.reelScreenMedia(root({currentSrc:'blob:fake',poster:'https://img.cdninstagram.com/p.jpg'}),id).video,false);
 assert.equal(h.a.reelScreenMedia(root({currentSrc:'https://video.cdninstagram.com/v.mp4'},'WRONG'),id),null);
 assert.equal(h.a.reelScreenMedia(root({currentSrc:'blob:fake'}),id),null);
});
test('one selected slide opens the file picker rather than the folder picker',async()=>{
 const h=make(async()=>jpegFixture(),{riSaveMode:'prompt'}),written=[];
 h.context.showDirectoryPicker=async()=>{throw Error('unexpected folder picker')};
 h.context.showSaveFilePicker=async options=>({name:options.suggestedName,createWritable:async()=>({write:async()=>written.push(options.suggestedName),close:async()=>{}})});
 const m=slides();h.a.setCurrent(m);h.a.setSlideSelection(m,1);await h.a.saveSelectedCarousel();
 assert.deepEqual(written,['IG_A_02.jpg']);
});
test('partial ZIP includes only prepared files and is not named whole-post ZIP',async()=>{
 const h=make(),m=slides();
 h.a.rememberDownload(new Blob(['one']),'IG_A_01.jpg','A');
 h.a.rememberDownload(new Blob(['three']),'IG_A_03.jpg','A');
 await h.a.prepareCarouselArchive(m,['IG_A_01.jpg','IG_A_03.jpg'],false,true);
 assert.match(h.a.preparedHtml(),/IG_A_일부\.zip/);
 assert.match(h.a.preparedHtml(),/받아온 2개 한 번에 받기/);
 assert.doesNotMatch(h.a.preparedHtml(),/IG_A_전체\.zip/);
 h.a.clearPreparedDownloads();
});

test('whole carousel retry downloads only failed original slide indexes',async()=>{
 let fail=true;const fetched=[],written=[],h=make(async url=>{const p=new URL(url).pathname;fetched.push(p);return fail&&p==='/2.jpg'?{ok:false,status:503,headers:new Headers()}:jpegFixture()},{riSaveMode:'prompt'});
 h.context.showDirectoryPicker=async()=>({getFileHandle:async name=>({createWritable:async()=>({write:async()=>written.push(name),close:async()=>{}})})});
 h.context.showSaveFilePicker=async options=>({name:options.suggestedName,createWritable:async()=>({write:async()=>written.push(options.suggestedName),close:async()=>{}})});
 const m=slides();h.a.setCurrent(m);
 await assert.rejects(h.a.saveCarousel(m),e=>e.done===4&&e.failed===1);
 assert.match(h.a.retryBatchHtml(),/실패한 1개 다시 저장/);
 fail=false;const result=await h.a.retryBatch();
 assert.equal(result.done,1);assert.equal(fetched.filter(p=>p==='/2.jpg').length,2);
 assert.equal(fetched.filter(p=>p==='/0.jpg').length,1);assert.equal(written.length,5);
 assert.equal(h.a.retryBatchHtml(),'');
});
test('retry rejects changed slide order',async()=>{
 const h=make(async()=>{throw Error('offline')});const m=slides();h.a.setCurrent(m);
 await assert.rejects(h.a.saveCarousel(m));h.a.setCurrent({...m,children:[...m.children].reverse()});
 await assert.rejects(h.a.retryBatch(),/사진 순서/);
});

test('post export stays bound to the requested code and preserves raw collected content',()=>{
 const h=make();h.a.researchStore.A={caption:'첫 줄\n둘째 줄',comments:{rows:[{username:'a',text:'댓글',replies:[{username:'b',text:'답글'}]}],hasMore:true},stt:{text:'음성'},ocr:{text:'사진 글자'}};
 h.a.researchStore.B={caption:'다른 게시물'};
 const p=h.a.postMaterial(),t=h.a.postMaterialText(p);
 assert.equal(p.url,'https://www.instagram.com/p/A/');
 assert.match(t,/첫 줄\n둘째 줄/);assert.match(t,/일부 수집/);assert.match(t,/↳ @b 답글/);
 assert.match(t,/음성/);assert.match(t,/사진 글자/);assert.doesNotMatch(t,/다른 게시물/);
 assert.equal(h.a.postMaterialText(p,'caption'),'첫 줄\n둘째 줄');
});

test('prepared files and folder recovery remain isolated across posts',async()=>{
 const h=make(),blob=new Blob(['a']);h.a.rememberDownload(blob,'A.jpg','A');
 h.context.location.pathname='/p/B/';h.a.rememberDownload(blob,'B.jpg','B');
 const d={kind:'folder',handle:{getFileHandle:async()=>{throw new DOMException('disk','InvalidStateError')}},label:'folder'};
 await assert.rejects(h.a.saveBlob(blob,'A2.jpg',d,'A'));
 assert.match(h.a.preparedHtml(),/B.jpg/);assert.doesNotMatch(h.a.preparedHtml(),/A2.jpg/);
 assert.match(h.a.heldFilesHtml(),/A2.jpg/);
 assert.equal(h.a.folderIssueFor('A').reason,'InvalidStateError');
 h.context.location.pathname='/p/A/';assert.match(h.a.folderRepairHtml(),/폴더 다시 선택하고 저장/);
 h.a.clearPreparedDownloads('B');assert.match(h.a.preparedHtml(),/A.jpg/);assert.equal(h.a.preparedCodes().length,1);
});
test('save history distinguishes write confirmation from download request',()=>{
 const h=make();h.a.recordSave('A','a.jpg','requested',4);h.a.recordSave('A','b.jpg','written',5);
 assert.equal(h.a.historySummary('A').requested,1);assert.equal(h.a.historySummary('A').written,1);
 h.a.recordSave('A','b.jpg','requested',5);
 assert.equal(h.a.historySummary('A').written,1);
 assert.equal(JSON.parse(h.store.get('riSaveHistoryV1'))['p:A'].files.length,2);
});
test('memory pressure removes other ordinary buffers before folder recovery',()=>{
 const h=make();h.a.rememberDownload(new Blob(['keep']),'a.jpg','A',true);h.a.rememberDownload(new Blob(['normal']),'b.jpg','B');
 assert.equal(h.a.reservePrepared(256*1024*1024-4,'C'),true);
 assert.equal(h.a.preparedCodes().join(','),'A');assert.equal(h.a.preparedBytes(),4);
 assert.equal(h.a.reservePrepared(256*1024*1024,'C'),false);
});

test('ZIP-only multi-file mode prepares files without requesting browser downloads',async()=>{
 const h=make();h.a.setMultiDownload('zip');const dest=await h.a.batchDestination('a.jpg');
 assert.equal(dest.kind,'archive');await h.a.saveBlob(new Blob(['a']),'a.jpg',dest,'A');
 assert.equal(h.a.historySummary('A').requested,0);
 assert.match(h.a.preparedHtml(),/준비된 파일을 눌러 받으세요/);
 assert.equal(h.a.batchResultLabel(dest),'받기 준비됨');
 assert.equal(h.store.get('riMultiDownload'),'zip');
 assert.equal((await h.a.destination('a.jpg')).kind,'default');
 h.a.setMultiDownload('individual');assert.equal((await h.a.batchDestination('a.jpg')).kind,'default');
});

test('carousel OCR preserves page order and failed items independently',()=>{
 const h=make(),m=slides(),plan=h.a.ocrPlan(m,[4,1,1]);assert.deepEqual(Array.from(plan,x=>x.index),[1,4]);
 h.a.mergeOcrSlide(m,plan[1],{text:'다섯째',coverage:'이미지 1장'});
 h.a.mergeOcrSlide(m,plan[0],{text:'둘째',coverage:'이미지 1장'});
 assert.match(h.a.researchStore.A.ocr.text,/둘째[\s\S]*다섯째/);
 h.a.mergeOcrSlide(m,plan[0],null,'offline');
 assert.deepEqual(Array.from(h.a.ocrFailedIndexes(m)),[1]);
 assert.match(h.a.researchStore.A.ocr.text,/이전 인식 결과/);
 h.a.mergeOcrSlide(m,plan[0],{text:'둘째 다시 인식'});
 assert.equal(h.a.ocrFailedIndexes(m).length,0);
 assert.ok(h.a.researchStore.A.ocr.coverage.includes('2/5개 인식'));
});
test('carousel OCR refuses incomplete slide lists and excludes results after reorder',()=>{
 const h=make(),m=slides();assert.throws(()=>h.a.ocrPlan({...m,item:{carousel_media_count:6}}),/전체 사진 목록/);
 h.a.mergeOcrSlide(m,h.a.ocrPlan(m,[0])[0],{text:'첫 장'});
 assert.equal(h.a.matchingOcrRows({...m,children:[...m.children].reverse()},h.a.researchStore.A.ocrBatch).length,0);
});

test('bundle includes only selected collected data and reports missing or partial entries',async()=>{
 const h=make(),p={code:'A',url:'https://www.instagram.com/p/A/',caption:'원문',metrics:null,comments:{rows:[{username:'u',text:'댓글'}],hasMore:true},ocr:null,stt:{text:'음성'}};
 const pack=h.a.bundleTextEntries(p,['caption','metrics','comments']);
 assert.deepEqual(Array.from(pack.files,x=>x.name),['출처.txt','본문.txt','댓글.txt','댓글.json']);
 assert.equal(pack.sections.metrics.state,'missing');
 assert.equal(pack.sections.comments.state,'partial');
 assert.equal(await pack.files[1].blob.text(),'원문');
 assert.equal(pack.sections.stt,undefined);
});

test('reaction rate requires observations within ten minutes and marks native approximation',()=>{
 const h=make(),now=h.context.Date.now();
 h.a.persistMetric(h.a.metricFromItem(media(),'A','reel'));
 assert.equal(h.a.deriveMetric(h.a.metricStore.A).er,1236.5);
 h.advance(600001);
 h.a.persistMetric({shortcode:'A',source:'api',apiAt:h.context.Date.now(),views:2000});
 assert.equal(h.a.deriveMetric(h.a.metricStore.A).er,undefined);
 const r={views:100,likes:10,comments:1,reposts:0,sources:Object.fromEntries(['views','likes','comments','reposts'].map(k=>[k,{source:k==='likes'?'native':'api',at:now}]))};
 assert.equal(h.a.deriveMetric(r).erApprox,true);
});
test('baseline uses same media type and refreshes when observations change',()=>{
 const h=make();
 for(let i=0;i<5;i++)h.a.persistMetric({shortcode:'v'+i,username:'owner',type:'video',views:100,postedAtMs:1749000000000+i,source:'api'});
 for(let i=0;i<6;i++)h.a.persistMetric({shortcode:'p'+i,username:'owner',type:'photo',views:10000,postedAtMs:1749000010000+i,source:'api'});
 const r={shortcode:'A',username:'owner',type:'video',views:200};
 assert.equal(h.a.deriveMetric(r).multiple,2);
 assert.equal(h.a.accountBaseline(r).count,5);
 h.a.persistMetric({shortcode:'v0',source:'api',views:1000});
 h.a.persistMetric({shortcode:'v1',source:'api',views:1000});
 h.a.persistMetric({shortcode:'v2',source:'api',views:1000});
 assert.equal(h.a.deriveMetric(r).multiple,.2);
});

test('interrupted batch exposes remaining unprocessed items',()=>{
 const h=make(),m=slides();h.a.setCurrent(m);
 const r=h.a.batchRecord(m,'carousel',[0,1,2]);
 r.items[0].state='done';r.items[1].state='failed';
 assert.equal(h.a.pendingBatchItems(r).length,2);
 assert.match(h.a.retryBatchHtml(),/남은 2개 다시 저장/);
});
test('ZIP retry of the final photo does not issue an individual download',async()=>{
 const h=make(async()=>jpegFixture());h.a.setMultiDownload('zip');
 const m=slides();h.a.setCurrent(m);
 const r=h.a.batchRecord(m,'carousel',[0,1]);r.transport='archive';r.items[0].state='done';r.items[0].name='old.jpg';r.items[1].state='failed';
 await h.a.retryBatch();
 assert.equal(h.a.historySummary('A').requested,0);assert.equal(r.transport,'archive');
 assert.equal(h.a.pendingBatchItems(r).length,0);
});

test('feed target prefers its own timestamp over a related post link',()=>{
 const h=make(),link=(code,time=false)=>({getAttribute:()=>'/p/'+code+'/',querySelector:()=>time?{}:null});
 const a=link('A',true),b=link('B'),article={querySelectorAll:()=>[b,a]};
 assert.equal(h.a.feedPostId(article,{}).code,'A');
 assert.equal(h.a.feedPostId({querySelectorAll:()=>[link('A'),b]},{}),null);
 assert.equal(h.a.feedPostId({querySelectorAll:()=>[link('A'),b]},{closest:()=>b}).code,'B');
});
