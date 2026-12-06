const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'../bookmarklets/instagram');
const source=fs.readFileSync(process.env.IG_QA_BODY||path.join(root,'current.js'),'utf8');
const initAt=source.indexOf('\nconst runtime={');
assert.ok(initAt>0);
const names=['metricFromItem','persistMetric','deriveMetric','mergeNative','resolve','resolveCurrent','savePhoto','saveVideo','saveCarousel','inspectMp4','collectComments','mergeComments','saveBlob','destination','activity','withSave','saveLive','surfaceSignature','screenMediaUrl','cardPreview','mediaPreview','retryBatch','postMaterial','postMaterialText','preparedDownloads','folderIssues','preparedCodes','recordSave','saveHistory','clearPreparedDownloads','cacheFile','pendingBatchItems','batchRecords','albumSelection','feedPostId','makeStoredZip','setMultiDownload','finishPrepared','materialSections','writeEntry','bundleText','streamReelId','embeddedObjects','pageItems','ingestItems','nativeMetrics','gridAnchors','embeddedReelId','missingReplies','materialPart','descriptionMetrics','audioTrackFile'];
const exposed=`\nconst runtime={};window.audit={${names.join(',')},setCurrent(m){cache.set(m.code,m)},pin(target){locked=target},pinnedId,setCommentLimit(n,sort='latest'){commentLimit=n;commentSort=sort},cache,metricStore,researchStore,queue,failures,inFlight};})();`;
function make(fetchImpl=async()=>json({}),seed={}){
 let now=1750000000000,calls=0,raf=0;const store=new Map(Object.entries(seed)),frames=new Map();
 class Clock extends Date{static now(){return now}}
 const context={window:{addEventListener(){},removeEventListener(){}},Date:Clock,console,Blob,URL,URLSearchParams,AbortController,DOMException,DataView,Uint8Array,TextEncoder,performance:{now:()=>now},crypto:require('node:crypto').webcrypto,
 location:{pathname:'/p/A/',search:'',origin:'https://www.instagram.com',href:'https://www.instagram.com/p/A/'},
 localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,String(v))},
 document:{querySelectorAll:()=>[],querySelector:()=>null,getElementById:()=>null,createTreeWalker:r=>{let used=false;return {nextNode:()=>used?null:(used=true,{nodeType:3,parentElement:r,textContent:r.textContent||''})}}},NodeFilter:{SHOW_TEXT:4},
 fetch:async(...a)=>{calls++;return fetchImpl(...a)},innerWidth:390,innerHeight:844,navigator:{},
 requestAnimationFrame:f=>{frames.set(++raf,f);return raf},cancelAnimationFrame:id=>frames.delete(id),setTimeout:()=>++raf,clearTimeout(){},setInterval:()=>++raf,clearInterval(){},queueMicrotask};
 vm.createContext(context);vm.runInContext(source.slice(0,initAt)+exposed,context);
 return {context,a:context.window.audit,store,frames,advance:ms=>now+=ms,calls:()=>calls};
}
function json(data){return {ok:true,status:200,json:async()=>data,headers:{get:()=>null}}}
function media(code='A',extra={}){return {code,pk:'123',media_type:2,user:{username:'owner'},play_count:1000,like_count:12345,comment_count:20,repost_count:0,taken_at:1749000000,video_versions:[{url:'https://media.example/video.mp4',width:1080,height:1920}],...extra}}
function turn(){return new Promise(ok=>setImmediate(ok))}
function nativeRoot(){return {closest:()=>null,querySelectorAll:()=>[{getAttribute:k=>k==='aria-label'?'좋아요 1.2만':null,querySelectorAll:()=>[],textContent:'1.2만'}],querySelector:()=>null}}
function box(type,...parts){const payload=Buffer.concat(parts);const head=Buffer.alloc(8);head.writeUInt32BE(payload.length+8);head.write(type,4);return Buffer.concat([head,payload])}
function mp4(kinds=['vide','soun']){const tracks=kinds.map(kind=>{const data=Buffer.alloc(12);data.write(kind,8);return box('trak',box('mdia',box('hdlr',data)))});return new Blob([box('ftyp',Buffer.from('isom0000')),box('moov',...tracks),box('mdat',Buffer.alloc(20))],{type:'video/mp4'})}

test('body, loader and SVG bridge parse as JavaScript',()=>{new vm.Script(source);new vm.Script(fs.readFileSync(path.join(root,'bookmarklet-url.txt'),'utf8').replace(/^javascript:/,''));new vm.Script(fs.readFileSync(path.join(root,'bridge-stable.svg'),'utf8').match(/<!\[CDATA\[([\s\S]*?)\]\]>/)[1])});
test('empty response tries fallback instead of caching a photo',async()=>{const h=make(async()=>h.calls()===1?json({data:{}}):json({data:{items:[media()]}}));assert.equal((await h.a.resolve('A')).type,'video');assert.equal(h.calls(),2)});
test('wrong shortcode is never accepted',async()=>{const h=make(async()=>json({data:{items:[media('B')]}}));await assert.rejects(h.a.resolve('A'));assert.equal(h.a.cache.size,0)});
test('403 stops fallback and triggers cooldown',async()=>{const h=make(async()=>({ok:false,status:403}));await assert.rejects(h.a.resolve('A'));await assert.rejects(h.a.resolve('A'));assert.equal(h.calls(),1)});
test('same content shares an in-flight request',async()=>{let release;const h=make(()=>new Promise(ok=>release=()=>ok(json({data:{items:[media()]}}))));const a=h.a.resolve('A'),b=h.a.resolve('A');await turn();release();assert.equal(await a,await b);assert.equal(h.calls(),1)});
test('cache refreshes after 10 minutes',async()=>{const h=make(async()=>json({data:{items:[media()]}}));await h.a.resolve('A');h.advance(599999);await h.a.resolve('A');assert.equal(h.calls(),1);h.advance(2);await h.a.resolve('A');assert.equal(h.calls(),2)});
test('late response is cached only for its own post and cannot update a new route',async()=>{let release;const h=make(()=>new Promise(ok=>release=()=>ok(json({data:{items:[media()]}}))));const work=h.a.resolveCurrent();const caught=assert.rejects(work,{name:'AbortError'});await turn();h.context.location.pathname='/p/B/';release();await caught;assert.equal(h.a.cache.has('A'),true);assert.equal(h.a.cache.has('B'),false)});
test('carousel child and commenter likes never become parent metrics',()=>{const h=make();const r=h.a.metricFromItem({code:'A',carousel_media:[{code:'B',play_count:999,like_count:777}],comments:[{like_count:9}],owner:{like_count:8}},'A','p');assert.equal(r.views,undefined);assert.equal(r.likes,undefined)});
test('GraphQL aggregate count keys and real zero are supported',()=>{const h=make();const r=h.a.metricFromItem({code:'A',edge_media_preview_like:{count:0},edge_media_to_parent_comment:{count:5}},'A','p');assert.equal(r.likes,0);assert.equal(r.comments,5)});
test('exact API value survives rounded native fallback',()=>{const h=make();h.a.persistMetric(h.a.metricFromItem(media(),'A','reel'));h.a.mergeNative('A',nativeRoot('좋아요 1.2만'));assert.equal(h.a.metricStore.A.likes,12345)});
test('24h uses verified actual observations',()=>{const h=make();h.a.persistMetric(h.a.metricFromItem(media(),'A','reel'));h.advance(24*3600000);h.a.persistMetric(h.a.metricFromItem(media('A',{play_count:1500}),'A','reel'));assert.equal(h.a.deriveMetric(h.a.metricStore.A).growth,50);
 const embed=make(),first=embed.context.Date.now(),snap=(n,t)=>embed.a.persistMetric({shortcode:'A',source:'embedded',observedAt:t,plays:n});
 snap(100,first);embed.advance(86400000);snap(100,first);
 assert.equal(embed.a.deriveMetric(embed.a.metricStore.A).growth,undefined);
 snap(150,embed.context.Date.now());snap(100,first);
 assert.equal(embed.a.metricStore.A.plays,150);assert.equal(embed.a.metricStore.A.history.length,2);
 assert.equal(embed.a.deriveMetric(embed.a.metricStore.A).growth,50);
});
test('legacy history is excluded',()=>{const h=make();const now=h.context.Date.now();assert.equal(h.a.deriveMetric({views:1500,viewsAt:now,history:[{t:now-86400000,v:1000}]}).growth,undefined)});
test('account baseline uses publication date, not fetch order',()=>{const h=make();for(let i=0;i<20;i++)h.a.metricStore['n'+i]={shortcode:'n'+i,schema:2,type:'video',username:'owner',views:100,postedAtMs:1749000000000+i,apiAt:1};for(let i=0;i<20;i++)h.a.metricStore['o'+i]={shortcode:'o'+i,schema:2,type:'video',username:'owner',views:1000,postedAtMs:1700000000000+i,apiAt:999999};assert.equal(h.a.deriveMetric({shortcode:'A',username:'owner',type:'video',postedAtMs:1750000000000,views:200}).multiple,2)});
test('valid video requires audio and video tracks',async()=>{const h=make();const result=await h.a.inspectMp4(mp4());assert.equal(result.video,true);assert.equal(result.audio,true);assert.equal((await h.a.inspectMp4(mp4(['vide']))).audio,false);
 const file=new Blob([fs.readFileSync(path.join(__dirname,'fixtures/instagram-ri/reel.mp4'))]),audio=await h.a.audioTrackFile(file);
 assert.deepEqual({...await h.a.inspectMp4(audio)},{video:false,audio:true});assert.ok(audio.size<file.size);
 await assert.rejects(h.a.audioTrackFile(mp4(['vide'])));
});
test('HTML and truncated MP4 are rejected',async()=>{const h=make();await assert.rejects(h.a.inspectMp4(new Blob(['<html>login error</html>'])));await assert.rejects(h.a.inspectMp4(new Blob([Buffer.from([0,0,0,100,109,111,111,118])])))});
test('photo picker is requested before media fetch',async()=>{const order=[];const h=make(async()=>{order.push('fetch');throw Error('expected fixture failure')},{riSaveMode:'prompt'});h.context.showSaveFilePicker=async()=>{order.push('picker');return {name:'IG_A.jpg'}};await assert.rejects(h.a.savePhoto({code:'A',item:{display_url:'https://media.example/photo.jpg'}}));assert.deepEqual(order,['picker','fetch'])});
function loaderHarness(){const h=make(),listeners=new Map(),nodes=new Map(),scripts=[];let popupURL;const popup={closed:false,close(){this.closed=true}};h.context.alert=()=>{};h.context.addEventListener=(k,fn)=>listeners.set(k,fn);h.context.removeEventListener=k=>listeners.delete(k);h.context.window.open=u=>{popupURL=u;return popup};h.context.document.getElementById=id=>nodes.get(id)||null;h.context.document.createElement=tag=>({tag,style:{setProperty(){}},remove(){},set id(v){this._id=v;nodes.set(v,this)},get id(){return this._id}});h.context.document.documentElement={appendChild:n=>{if(n.tag==='script')scripts.push(n)}};const loader=fs.readFileSync(path.join(root,'bookmarklet-url.txt'),'utf8').replace(/^javascript:/,'').replace(/\)\("[^"]+",true\)\s*$/,"\)('https://raw.githack.com/owner/repo/ref/bridge.svg',false)");vm.runInContext(loader,h.context);return {...h,listeners,popup,scripts,getToken:()=>new URL(popupURL).hash.slice(1)}}
test('loader rejects forged origin/source and keeps cache until ready',async()=>{const h=loaderHarness(),work=h.context.window.__RI_LOADER_REFRESH();const token=h.getToken(),data={type:'RI_STABLE_CODE',target:'current.js',token,sha:'a'.repeat(40),code:source};const on=h.listeners.get('message');on({origin:'https://evil.example',source:h.popup,data});on({origin:'https://raw.githack.com',source:{},data});assert.equal(h.scripts.length,0);on({origin:'https://raw.githack.com',source:h.popup,data});await turn();assert.equal(h.scripts.length,1);assert.equal(h.store.has('__RI_STABLE_BODY'),false);h.context.window.__RI_ACTIVE={ready:true,version:source.match(/\bV\s*=\s*['"](\d+\.\d+\.\d+)['"]/)[1]};h.scripts[0].onload();await work;assert.equal(h.store.get('__RI_STABLE_BODY'),source)});
test('loader runtime failure never caches broken code',async()=>{const h=loaderHarness(),work=h.context.window.__RI_LOADER_REFRESH();h.listeners.get('message')({origin:'https://raw.githack.com',source:h.popup,data:{type:'RI_STABLE_CODE',target:'current.js',token:h.getToken(),sha:'a'.repeat(40),code:source}});await turn();h.scripts[0].onload();await work;assert.equal(h.store.has('__RI_STABLE_BODY'),false)});
test('bridge rejects untrusted origin and pins source to the confirmed SHA',async()=>{
 const bridge=fs.readFileSync(path.join(root,'bridge-stable.svg'),'utf8').match(/<!\[CDATA\[([\s\S]*?)\]\]>/)[1],sha='b'.repeat(40);
 for(const origin of ['https://evil.example','https://www.instagram.com']){
 const messages=[],urls=[],element={setAttribute(){},appendChild(){},textContent:''};
 const ctx={opener:{postMessage:(m,to)=>messages.push({m,to})},location:{hash:'#'+'a'.repeat(32),search:'?origin='+encodeURIComponent(origin)},URLSearchParams,AbortController,setTimeout,clearTimeout,document:{getElementById:()=>element,documentElement:element},fetch:async url=>{urls.push(url);return {ok:true,json:async()=>({commit:{sha}}),text:async()=>source}}};
 await vm.runInNewContext(bridge,ctx);
 if(origin.includes('evil'))assert.equal(urls.length,0);else{assert.ok(urls[1].includes('/'+sha+'/'));assert.equal(messages[0].to,origin);assert.equal(messages[0].m.code,source)}
 }
});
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
test('selection, partial failure, retry and source slide numbering share one batch',async()=>{
 let failed=true;const fetched=[],written=[],h=make(async url=>{const p=new URL(url).pathname;fetched.push(p);return failed&&p==='/4.jpg'?{ok:false,status:503}:jpegFixture()},{riSaveMode:'prompt'});
 h.context.showDirectoryPicker=async()=>({getFileHandle:async name=>({createWritable:async()=>({write:async()=>written.push(name),close:async()=>{}})})});
 const m=slides();h.a.setCurrent(m);h.a.albumSelection(m).add(1);h.a.albumSelection(m).add(4);
 const result=await h.a.withSave(()=>h.a.saveCarousel(m,[...h.a.albumSelection(m)]));assert.equal(result.done,1);assert.equal(result.failed,1);
 assert.equal(h.a.pendingBatchItems(h.a.batchRecords.get('A')).length,1);failed=false;
 await h.a.withSave(()=>h.a.retryBatch());assert.deepEqual(written,['IG_A_02.jpg','IG_A_05.jpg']);assert.equal(fetched.filter(p=>p==='/1.jpg').length,1);
 assert.equal(h.a.albumSelection({...m,code:'B'}).size,0);
 assert.equal(h.a.albumSelection({...m,children:[...m.children].reverse()}).size,0);
});
test('navigation and incomplete lists prevent incorrect file writes',async()=>{
 const h=make();const m=slides();h.a.setCurrent(m);await assert.rejects(h.a.saveCarousel({...m,item:{carousel_media_count:6}}),/전체 목록/);
 await h.a.withSave(async()=>{h.context.location.pathname='/p/B/';assert.throws(()=>h.a.saveLive(),{name:'AbortError'})});
 assert.equal(h.calls(),0);
});
test('folder and file failures preserve bytes, isolated recovery, and save history',async()=>{
 const h=make(),blob=new Blob(['original']);
 for(const kind of ['file','folder']){
 const d=kind==='file'?{kind,handle:{name:'wrong.png'}}:{kind,error:Error('folder disconnected')};
 await assert.rejects(h.a.saveBlob(blob,kind+'.jpg',d,'A'));
 assert.equal(await h.a.preparedDownloads.get(kind+'.jpg').blob.text(),'original');
 }
 assert.equal(h.a.folderIssues.has('A'),true);assert.equal(h.a.preparedDownloads.get('file.jpg').awaiting,true);
 h.a.cacheFile(new Blob(['other']),'B.jpg','B');h.a.clearPreparedDownloads('B');
 assert.equal(h.a.preparedDownloads.size,2);
 const entry={name:'file.jpg'};let written;
 await h.a.writeEntry({code:'A'},{get(){throw Error('unexpected fetch')}},{kind:'file',handle:{name:'file.jpg',createWritable:async()=>({write:async b=>written=await b.text(),close:async()=>{}})}},entry);
 assert.equal(written,'original');assert.equal(h.a.saveHistory['p:A'].files[0].state,'written');
 h.a.recordSave('A','x.jpg','requested',4,'default');assert.equal(h.a.saveHistory['p:A'].files[0].state,'requested');
});
test('comment refresh preserves old rows and nested replies after a failed later page',async()=>{
 let phase=0;const h=make(async url=>{const p=new URL(url,'https://www.instagram.com');if(p.searchParams.has('min_id'))return phase?{ok:false,status:503}:json({comments:[{pk:'3',text:'old second'}]});return json({comments:[{pk:'1',text:'first',preview_child_comments:phase?[]:[{pk:'2',text:'reply'}]}],has_more_comments:true,next_min_id:'next'})});
 h.a.setCurrent({code:'A',item:{pk:'11'}});await h.a.collectComments();phase=1;await h.a.collectComments();
 const c=h.a.researchStore.A.comments;assert.equal(c.rows.length,2);assert.equal(c.rows.find(x=>x.id==='1').replies.length,1);assert.equal(c.hasMore,true);
});
test('ZIP preparation and material exports retain coverage and do not mix posts',async()=>{
 const h=make(),d=await h.a.destination('a.jpg',true);assert.equal(d.kind,'archive');await h.a.saveBlob(new Blob(['a']),'a.jpg',d,'A');assert.equal(h.a.saveHistory['p:A'],undefined);
 const zip=await h.a.makeStoredZip([{name:'a.jpg',blob:new Blob(['a'])}]);assert.equal(new DataView(await zip.slice(0,4).arrayBuffer()).getUint32(0,true),0x04034b50);
 h.a.researchStore.A={caption:'첫 줄\n둘째 줄',captionSource:'original',comments:{rows:[{username:'u',text:'댓글'}],hasMore:true}};h.a.researchStore.B={caption:'다른 게시물'};
 const p=h.a.postMaterial({code:'A',kind:'p'});assert.match(h.a.postMaterialText(p),/첫 줄\n둘째 줄/);assert.doesNotMatch(h.a.postMaterialText(p),/다른 게시물/);assert.equal(h.a.materialSections(p).comments,'partial');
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
test('feed target prefers its own timestamp over a related post link',()=>{
 const h=make(),link=(code,time=false)=>({href:'https://www.instagram.com/p/'+code+'/',getAttribute:()=>'/p/'+code+'/',querySelector:()=>time?{}:null});
 const a=link('A',true),b=link('B'),article={querySelectorAll:()=>[b,a]};
 assert.equal(h.a.feedPostId(article,{}).code,'A');
 assert.equal(h.a.feedPostId({querySelectorAll:()=>[link('A'),b]},{}),null);
 assert.equal(h.a.feedPostId({querySelectorAll:()=>[link('A'),b]},{closest:()=>b}).code,'B');
});

test('Korean TXT starts with UTF-8 BOM and JSON remains standards-compliant',async()=>{
 const h=make(),raw='한글 본문 🧡\n댓글 원문',txt=h.a.bundleText('자료.txt',raw).blob,bytes=Buffer.from(await txt.arrayBuffer());
 assert.deepEqual([...bytes.subarray(0,3)],[239,187,191]);assert.equal(bytes.subarray(3).toString('utf8'),raw);
 const jsonBytes=Buffer.from(await h.a.bundleText('자료.json',{raw},true).blob.arrayBuffer());assert.equal(JSON.parse(jsonBytes.toString('utf8')).raw,raw);
});
test('all comments follows the existing cursor beyond 500, without fake completion',async()=>{
 let page=0;const h=make(async()=>{const index=page++;return json({comments:Array.from({length:50},(_,i)=>({pk:String(index*50+i+1),text:'댓글 '+(index*50+i+1)})),has_more_comments:index<11,next_min_id:index<11?String(index+1):''})});
 h.a.setCurrent({code:'A',item:{pk:'11'}});h.a.setCommentLimit(0);await h.a.collectComments();
 assert.equal(page,12);assert.equal(h.a.researchStore.A.comments.rows.length,600);assert.equal(h.a.researchStore.A.comments.hasMore,false);
});
test('reel ID ambiguity, same-origin blob and tall explore card',()=>{
 const h=make(),link=(code,timed=false)=>({href:'https://www.instagram.com/reel/'+code+'/',querySelector:()=>timed?{}:null});
 const root=links=>({querySelectorAll:s=>s==='[data-shortcode]'?[]:links,querySelector:()=>null,getAttribute:()=>null});
 assert.equal(h.a.streamReelId(root([link('A'),link('B')])),null);
 assert.equal(h.a.streamReelId(root([link('A',true),link('B')])).code,'A');
 assert.equal(h.a.screenMediaUrl('blob:https://www.instagram.com/fixture',true),'blob:https://www.instagram.com/fixture');
 assert.equal(h.a.screenMediaUrl('blob:https://other.invalid/fixture',true),'');
 const tall={href:'https://www.instagram.com/reel/ABCDE/',offsetWidth:120,offsetHeight:290,querySelector:()=>({})};h.context.document.querySelectorAll=()=>[tall];assert.equal(h.a.gridAnchors().length,1);
});

test('comment identity preserves different IDs, merges matching screen text, and flags missing replies',()=>{
 const h=make(),a={username:'reader',text:'같은 댓글',replies:[]},b={...a,id:'10',replyCount:4,replies:[{id:'11',text:'답글'}]};
 const rows=h.a.mergeComments([a],[b]);assert.equal(rows.length,1);assert.equal(rows[0].id,'10');assert.equal(h.a.missingReplies(rows),true);
 assert.equal(h.a.mergeComments([b],[{...b,id:'20'}]).length,2);
 assert.equal(h.a.materialSections({comments:{rows,hasMore:false}}).comments,'partial');
 assert.equal(h.a.materialPart({},'comments'),'');
});
test('top liked comments are ranked across all returned pages, not the first page',async()=>{
 let page=0;const h=make(async()=>{const p=page++;return json({comments:[{pk:String(p+1),text:'댓글'+p,comment_like_count:p*100,child_comment_count:0}],next_min_id:p<2?String(p+1):'',has_more_comments:p<2})});
 h.a.setCurrent({code:'A',item:{pk:'11'}});h.a.setCommentLimit(1,'likes');await h.a.collectComments();const c=h.a.researchStore.A.comments;
 assert.equal(page,3);assert.equal(c.rows.length,1);assert.equal(c.rows[0].likes,200);assert.equal(c.scanComplete,true);assert.equal(c.limited,true);
});
test('embedded reel identity requires one exact playing CDN URL',()=>{
 const h=make(),u='https://scontent.qa.cdninstagram.com/reel.mp4',item=code=>({code,media_type:2,video_versions:[{url:u}]});
 const script={textContent:JSON.stringify({items:[item('AAAAA')]})};h.context.document.querySelectorAll=()=>[script];
 h.a.embeddedObjects();assert.equal(h.a.embeddedReelId({currentSrc:u}).code,'AAAAA');assert.equal(h.a.embeddedReelId({currentSrc:u+'?other=1'}),null);
 h.context.document.querySelectorAll=()=>[{textContent:JSON.stringify({items:[item('AAAAA'),item('BBBBB')]})}];h.a.embeddedObjects();assert.equal(h.a.embeddedReelId({currentSrc:u}),null);
});

test('views and shares are read independently from original metadata and retain exact field sources',async()=>{
 const h=make(async()=>{const n=h.calls();return json(n===1?{data:{items:[media('A')]}}:{data:{items:[{code:'A',metrics:{shareCount:72},video_metrics:{viewCount:2300}},{code:'B',share_count:999999}]}})});
 await h.a.resolve('A','reel',true,true);const r=h.a.metricStore.A;
 assert.equal(r.views,2300);assert.equal(r.plays,1000);assert.equal(r.shares,72);assert.equal(r.reposts,0);assert.equal(r.sources.shares.field,'metrics.shareCount');assert.equal(h.a.metricStore.B,undefined);
 const q=make(async()=>json({items:[{code:'A',view_count:123,share_count:0}]}));await q.a.resolve('A','reel',true,true);assert.equal(q.a.metricStore.A.views,123);assert.equal(q.a.metricStore.A.shares,0);assert.equal(q.a.cache.has('A'),false);
});
test('legacy exposure records retain their source, with mixed history excluded from comparisons',()=>{
 const seed={A:{schema:2,views:90,shares:5,sources:{views:{field:'play_count'},shares:{field:'send_count'}},history:[{t:1749913600000,v:20,source:'page'}]}};
 const h=make(undefined,{riMetricsV1:JSON.stringify(seed)}),r=h.a.metricStore.A;
 assert.equal(r.plays,90);assert.equal(r.views,undefined);assert.equal(r.shares,undefined);
 assert.equal(r.legacyShares.value,5);assert.equal(r.history.length,1);assert.equal(h.a.deriveMetric(r).growth,undefined);
});
test('native labeled views and shares are recognized, unlike unlabeled or ambiguous counts',()=>{
 const h=make(),el=(label,text='',testid='')=>({getAttribute:k=>k==='aria-label'?label:k==='data-testid'?testid:null,querySelectorAll:()=>[],textContent:text});
 const nodes=[el('조회수 1.2만'),el('공유 54'),el('재게시 9'),el('좋아요 259'),el('','123','unrelated-count'),el('Share')];
 const root={querySelectorAll:q=>q==='header a[href]'?[]:nodes,querySelector:()=>null};const r=h.a.nativeMetrics('A',root);
 assert.equal(r.views,12000);assert.equal(r.formatted.views,'1.2만');assert.equal(h.a.persistMetric(r).sources.views.approximate,true);assert.equal(r.shares,54);assert.equal(r.reposts,9);assert.equal(r.likes,259);assert.equal(r.comments,undefined);
 const noShares=h.a.nativeMetrics('A',{...root,querySelectorAll:q=>q==='header a[href]'?[]:[el('Share'),el('Repost 11')]});assert.equal(noShares.shares,undefined);assert.equal(noShares.reposts,11);
 const separate=h.a.metricFromItem({code:'A',reshare_count:20,share_count:3,repost_count:2},'A','reel');assert.equal(separate.shares,3);assert.equal(separate.reposts,2);
});

test('explicit grid selection remains bound to shortcode until route changes',()=>{const h=make();h.context.location.pathname='/explore/';const anchor={isConnected:true,href:'https://www.instagram.com/p/A/'};h.a.pin({id:{kind:'p',code:'A'},anchor,path:'/explore/'});anchor.href='https://www.instagram.com/p/B/';assert.equal(h.a.pinnedId().code,'A');anchor.isConnected=false;assert.equal(h.a.pinnedId().code,'A');h.context.location.pathname='/p/B/';assert.equal(h.a.pinnedId(),null)});

test('passive statistics-only containers are ingested without changing the known reel kind',()=>{const h=make();h.a.ingestItems([media('A')]);const items=h.a.pageItems({data:{items:[{code:'A',video_metrics:{viewCount:2300},engagement:{shareCount:72},media_stats:{repost_count:3}}]}});assert.equal(items.length,1);h.a.ingestItems(items);const r=h.a.metricStore.A;assert.equal(r.views,2300);assert.equal(r.shares,72);assert.equal(r.reposts,3);assert.equal(r.kind,'reel')});
test('smaller comment limit preserves old data separately and excludes stale rows on a complete scan',async()=>{let first=true;const h=make(async()=>json({comments:(first?[1,2,3]:[1,2]).map(n=>({pk:String(n),text:'comment '+n,comment_like_count:n,child_comment_count:0})),has_more_comments:false}));h.a.setCurrent({code:'A',item:{pk:'11'}});h.a.setCommentLimit(0);await h.a.collectComments();first=false;h.a.setCommentLimit(1,'likes');await h.a.collectComments();const r=h.a.researchStore.A;assert.deepEqual(Array.from(r.comments.rows,x=>x.id),['2']);assert.deepEqual(Array.from(r.commentArchive,x=>x.id).sort(),['1','3']);assert.equal(r.comments.scanComplete,true);assert.equal(h.a.postMaterial().comments.rows.length,1);assert.equal(h.a.postMaterial().commentArchive,undefined)});
test('public permalink summaries use exact, labeled counts from the header',()=>{
 const {descriptionMetrics:read}=make().a;
 assert.deepEqual({...read('12,345 likes, 0 comments - sample on May 1, 2026: "99 comments"')},{likes:12345,comments:0,postedAt:'2026-05-01'});
 assert.deepEqual({...read('좋아요 1,234개 · 댓글 8개 - sample')},{likes:1234,comments:8});
 assert.deepEqual({...read('1.2K likes, 9 comments - sample')},{comments:9});
 assert.deepEqual({...read('1,2 likes, 2.3K comments - sample')},{});
 assert.deepEqual({...read('sample - 10 likes, 82 comments')},{});
});

test('카드 썸네일은 큰 게시물 이미지 또는 영상 포스터에서 선택한다',()=>{
 const {a}=make(),base='https://scontent.cdninstagram.com/';
 const media=(tagName,size,src,poster='')=>({tagName,currentSrc:base+src,poster:poster&&base+poster,getBoundingClientRect:()=>({width:size,height:size})});
 const avatar=media('IMG',32,'avatar.jpg'),photo=media('IMG',160,'slide.jpg'),video=media('VIDEO',240,'clip.mp4','cover.jpg');
 const preview=(...nodes)=>a.cardPreview({querySelectorAll:()=>nodes});
 assert.equal(preview(avatar,photo),base+'slide.jpg');
 assert.equal(preview(avatar,video),base+'cover.jpg');
 video.poster='';
 assert.equal(a.mediaPreview(video),'');
 assert.equal(preview(avatar,video),'');
});
