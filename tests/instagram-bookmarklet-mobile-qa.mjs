import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import chromium from '@sparticuz/chromium';
import {chromium as pw} from 'playwright-core';
const f=(name)=>fileURLToPath(new URL('../'+name,import.meta.url));
const body=await readFile(process.env.IG_QA_BODY||f('bookmarklets/instagram/current.js'));
const image=await readFile(f('tests/fixtures/instagram-ri/image.jpg'));
const reelFixture=await readFile(f('tests/fixtures/instagram-ri/reel.mp4'));
const audioFixture=await readFile(f('tests/fixtures/instagram-ri/reel-audio.m4a'));
const slideBytes=i=>Buffer.concat([image.subarray(0,2),Buffer.from([0xff,0xfe,0,3,i]),image.subarray(2)]);
const host=createServer((req,res)=>{
 if(req.url==='/current.js'){res.writeHead(200,{'Content-Type':'application/javascript'});return res.end(body);}
 if(req.url==='/image.jpg'){res.writeHead(200,{'Content-Type':'image/jpeg'});return res.end(image);}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
 if(/^\/p\/(NATIVE|TRUNCATED|SHORT)\/\?/.test(req.url))return res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}.root{position:relative;width:100%;height:270px}.scroller{display:block;overflow:auto;width:100%;height:250px}ul{display:flex;list-style:none;padding:0;margin:0}li{flex:0 0 100%;height:250px}li img{width:100%;height:250px}.prev,.next{position:absolute;top:104px}.prev{left:12px}.next{right:12px}</style><main><div class="root"><div class="scroller" role="presentation"><ul>'+[1,2,3].map(i=>'<li><img alt="현재 게시물 사진 '+i+'" src="https://scontent.qa.cdninstagram.com/'+i+'.jpg"></li>').join('')+'</ul></div><button class="prev" aria-label="Go back">‹</button><button class="next" aria-label="Next">›</button></div></main><script>let i=Number(new URLSearchParams(location.search).get("img_index")||1);const sc=document.querySelector(".scroller"),p=document.querySelector(".prev"),n=document.querySelector(".next");const go=(j)=>{i=j;sc.scrollLeft=sc.clientWidth*(i-1);history.replaceState(null,"","?img_index="+i);p.hidden=i===1;n.hidden=i===3||(location.pathname.includes("SHORT")&&i===2)};p.onclick=()=>go(i-1);n.onclick=()=>go(i+1);go(i);</script><script src="/current.js"></script>');
 if(req.url==='/')return res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}article,[role=article]{margin-bottom:50px}img{display:block;width:100%;height:650px;object-fit:cover}header{height:50px}</style><header>Instagram</header><main><div role="article"><a href="/p/A/"><time>1일</time></a><div><img src="/image.jpg"></div><span aria-label="좋아요 259">259</span></div><article><div><img src="/image.jpg"></div><span aria-label="공유 54">54</span></article></main><script src="/current.js"></script>');
 if(req.url==='/passive-fixture/')return res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>article{display:flex;gap:2px}article a{width:30%;height:260px}img{width:100%;height:100%}</style><main><article><a href="/reel/PASSIVE/"><img src="https://scontent.qa.cdninstagram.com/1.jpg"></a><a href="/p/PASSIVEXHR/"><img src="/image.jpg"></a></article></main><script>localStorage.setItem("riAutoLookup","off");window.nativePresses=0;document.querySelector("article").addEventListener("click",e=>{if(e.target.closest(".ri98-card-ui")){window.nativePresses++;e.preventDefault();e.stopPropagation()}},true)</script><script src="/current.js"></script>');
 if(req.url==='/reel/TALL/')return res.end('<!doctype html><head><link rel="canonical" href="/reel/OTHER/"><meta name="description" content="99 likes, 81 comments - sample"></head>');
 if(['/explore/','/sampleprofile/','/sampleprofile/reels/','/sampleprofile/tagged/'].includes(req.url))return res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>main{display:flex;gap:2px}a{width:30%;height:260px}img{width:100%;height:100%}.byline,.caption{position:absolute;left:4px;right:4px;height:16px;font:12px/16px sans-serif}.byline{top:4px}.caption{bottom:4px}</style><main><a href="/reel/TALL/"><img src="/image.jpg"><span class="byline">작성자</span><span class="caption">제목</span></a><a href="/p/A/"><img src="/image.jpg"></a></main><script src="/current.js"></script>');
 if(req.url==='/reels/?unknown=1')return res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}video{width:100%;height:550px;background:#222}</style><main><section><video></video><div><button aria-label="Like"><svg></svg></button><span>259</span></div><button aria-label="Comment"></button><span aria-label="조회수 12,345">12,345</span><span aria-label="공유 54">54</span><span aria-label="재게시 7">7</span></section></main><script src="/current.js"></script>');
 if(req.url==='/reels/')return res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}section{position:absolute;inset:85px 0 auto;min-height:420px}video{width:100%;height:410px;background:#444}#near{top:-510px}#near video{height:670px}</style><main><section id="near"><a href="/sample/reel/Rwrong/">다른 릴스</a><video></video></section><section id="active"><a href="/sample/reel/R/">보고 있는 릴스</a><video></video></section></main><script src="/current.js"></script>`);
 if(req.url==='/p/MISSING/')return res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><main>미디어 없는 테스트 게시물</main><script src="/current.js"></script>');
 if(req.url==='/sample/reel/R/')return res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}video{width:100%;height:490px;background:#111}aside{position:fixed;right:10px;bottom:86px}button{width:44px;height:44px}</style><main><video controls></video><aside><button aria-label="Share">S</button></aside></main><script src="/current.js"></script>');
 if(req.url==='/sample/p/DOM/'){
  return res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}main{padding:15px}.slides{display:flex;overflow:auto;width:100%;height:280px}.slides img{flex:0 0 100%;width:100%;height:280px}.other img{width:100%;height:240px}</style><main><div class="slides" role="presentation"><img alt="현재 사진" src="https://scontent.qa.cdninstagram.com/1.jpg"><img alt="다음 사진" src="https://scontent.qa.cdninstagram.com/2.jpg"></div><a class="other" href="/sample/p/OTHER/"><img alt="추천 게시물" src="https://scontent.qa.cdninstagram.com/3.jpg"></a></main><script src="/current.js"></script>');
 }
 res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font:16px sans-serif;background:#fff} article{margin:24px;min-height:500px} img{width:100%;max-width:350px}nav{position:fixed;bottom:0;width:100%;height:56px;display:grid;place-items:center;background:#e5e9f3;z-index:99}</style><article><h1>테스트 게시물</h1><img alt="테스트 사진" src="/image.jpg"><p>공개 Instagram을 모사한 로컬 화면입니다.</p></article><nav>모의 브라우저 하단바</nav><script src="/current.js"></script>');
});
await new Promise(resolve=>host.listen(0,'127.0.0.1',resolve));
const local='http://127.0.0.1:'+host.address().port; const url='https://www.instagram.com';
// A system Chrome can use installed Korean fonts; retain the existing packaged Chromium fallback.
const systemChrome=process.env.IG_QA_CHROMIUM;
const browser=await pw.launch({args:systemChrome?['--no-sandbox','--disable-dev-shm-usage']:chromium.args,executablePath:systemChrome||await chromium.executablePath(),headless:true,...(systemChrome?{env:{...process.env,FONTCONFIG_PATH:'/etc/fonts',FONTCONFIG_FILE:'/etc/fonts/fonts.conf'}}:{})});
const output=await mkdtemp(join(tmpdir(),'instagram-mobile-qa-'));
function analyze(e){const p=e.getBoundingClientRect(),b=e.ownerDocument.querySelector('nav').getBoundingClientRect();return {left:Math.round(p.left),right:Math.round(p.right),bottom:Math.round(p.bottom),bar:Math.round(b.top),height:Math.round(p.height),width:e.ownerDocument.defaultView.innerWidth,overflow:e.scrollWidth>e.clientWidth+1};}
const measures=[];
try{
 for(const w of (process.env.IG_QA_WIDTHS||'320,390').split(',').map(Number)){
  const ctx=await browser.newContext({viewport:{width:w,height:w>360?844:740},deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'ko-KR',acceptDownloads:true});
  const page=await ctx.newPage();page.on('pageerror',e=>console.error('page',e));let failed=false,commentRefresh=0;
  page.setDefaultTimeout(4500);
  await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.origin===url&&u.pathname==='/api/v1/media/11/comments/'){
      const later=u.searchParams.get('min_id');
      if(later==='failed-page')return route.fulfill({status:503,body:'unavailable'});
      if(later==='next-page')return route.fulfill({json:{comments:[{pk:'1',text:'가격이 궁금해요',user:{username:'reader'}},{pk:'3',text:'이전 페이지 댓글',user:{username:'older'}}]}});
      const refresh=++commentRefresh>1;
      return route.fulfill({json:{comments:[{pk:'1',text:'가격이 궁금해요',user:{username:'reader'},preview_child_comments:[{pk:'2',text:'확인했어요',user:{username:'reply'}}]}],has_more_comments:true,next_min_id:refresh?'failed-page':'next-page'}});
    }
    if(u.origin===url&&['/graphql/query/','/api/graphql'].includes(u.pathname)){
       const post=JSON.parse(u.searchParams.get('variables')||'{}').shortcode||'A';if(['PASSIVE','PASSIVEXHR'].includes(post))return route.fulfill({json:{data:{items:[{code:post,media_type:2,play_count:post==='PASSIVE'?7946943:229535,like_count:18867,comment_count:151,repost_count:496,share_count:54,taken_at:1787270400,video_versions:[{url:'https://scontent.qa.cdninstagram.com/reel.mp4'}]}]}}});if(post==='TRUNCATED')return route.fulfill({json:{items:[{code:post,media_type:8,carousel_media_count:3,carousel_media:[1,2].map(i=>({media_type:1,display_url:'https://scontent.qa.cdninstagram.com/'+i+'.jpg'}))}]}});if(['DOM','NATIVE','SHORT','MISSING'].includes(post))return route.fulfill({status:403,body:'not available'});if(['R','Rwrong'].includes(post))return route.fulfill({json:{items:[{code:post,media_type:2,play_count:post==='R'?334:122,user:{username:'sample'},cover_url:'https://scontent.qa.cdninstagram.com/1.jpg',video_dash_manifest:'<MPD><AdaptationSet mimeType="audio/mp4" contentType="audio"><Representation bandwidth="128000"><BaseURL>https://scontent.qa.cdninstagram.com/reel.m4a</BaseURL></Representation></AdaptationSet></MPD>',video_versions:[{url:'https://scontent.qa.cdninstagram.com/reel.mp4'}]}]}});
       return route.fulfill({json:{data:{items:[{code:post,pk:'11',media_type:8,play_count:post==='TALL'?12345:2300,like_count:259,comment_count:12,repost_count:7,share_count:post==='TALL'?54:18,caption:post==='LONG'?{text:'신청은 12000원이에요.'}:null,user:{username:'sample'},carousel_media:(post==='LONG'?Array.from({length:12},(_,i)=>i+1):[1,2,3,4,5]).map(i=>({media_type:1,display_url:'https://scontent.qa.cdninstagram.com/'+i+'.jpg'}))}]}}});
    }
    if(u.hostname==='scontent.qa.cdninstagram.com'){
      if(u.pathname==='/reel.m4a')return route.fulfill({status:200,contentType:'audio/mp4',headers:{'access-control-allow-origin':'*'},body:audioFixture});
      if(u.pathname==='/reel.mp4')return route.fulfill({status:200,contentType:'video/mp4',headers:{'access-control-allow-origin':'*'},body:reelFixture});
      if(failed&&u.pathname==='/5.jpg')return route.fulfill({status:404,headers:{'access-control-allow-origin':'*'},body:'not found'});
      return route.fulfill({status:200,contentType:'image/jpeg',headers:{'access-control-allow-origin':'*'},body:slideBytes(Number(u.pathname.slice(1).split('.')[0]))});
    }
    if(u.origin===url){const fixture=await fetch(local+u.pathname+u.search);return route.fulfill({status:fixture.status,contentType:fixture.headers.get('content-type'),body:Buffer.from(await fixture.arrayBuffer())})}
    return route.abort();
  });
  const box=page.locator('#sheet'),button=name=>box.getByRole('button',{name,exact:true}),status=text=>box.locator('.notice').filter({hasText:text}).waitFor();
  const open=async path=>{await page.goto(url+path);await page.getByRole('button',{name:'RI',exact:true}).tap()};
  const save=async action=>{const pending=page.waitForEvent('download');await action();return pending};
  const verify=async(d,suffix,bytes)=>{assert.ok(d.suggestedFilename().endsWith(suffix));const path=join(output,d.suggestedFilename());await d.saveAs(path);assert.deepEqual(await readFile(path),bytes)};
  await page.addInitScript(()=>{if(!localStorage.getItem('riStatsSetup')){localStorage.setItem('riOverlay','off');localStorage.setItem('riAutoLookup','off')}});await page.goto(url+'/');assert.equal(await page.evaluate(()=>localStorage.getItem('riAutoLookup')),'on');const feed=page.locator('[role=article] .ri98-inline');await feed.locator('[data-metric="shares"]').filter({hasText:'공유 18'}).waitFor();assert.ok(await feed.evaluate(e=>{const r=e.getBoundingClientRect(),m=e.parentElement.querySelector('img').getBoundingClientRect();return r.top>=m.top&&r.bottom<=m.bottom&&r.bottom<=innerHeight&&r.width<=m.width&&r.height<=50}));assert.equal(await box.isVisible(),false);assert.equal(await page.locator('[role=article] .ri98-inline-save').count(),1);assert.ok(await page.locator('[role=article] .ri98-inline-save').evaluate(b=>b.getBoundingClientRect().width===44&&b.getBoundingClientRect().height===44));await page.screenshot({path:join(output,w+'-home-feed.png')});await page.locator('article').scrollIntoViewIfNeeded();await page.locator('article .ri98-inline').filter({hasText:'게시물 주소 미확인'}).waitFor();assert.equal(await page.locator('article .ri98-inline [data-metric="shares"]').textContent(),'공유 54');await open('/p/A/');await button('전체 다운로드').waitFor();await box.locator('.tile img').first().waitFor();await page.waitForFunction(()=>{const root=document.querySelector('[data-ri-root]')?.shadowRoot;const imgs=[...root?.querySelectorAll('.tile img')||[]];return imgs.length===5&&imgs.every(i=>i.complete&&i.naturalWidth>0)},{},{timeout:10000});
  const compact=await box.evaluate(analyze);assert.ok(!compact.overflow&&compact.bottom<=compact.bar&&compact.height===224);assert.ok(await box.locator('.header button,footer>button').evaluateAll(bs=>bs.every(b=>b.getBoundingClientRect().height>=44&&b.getBoundingClientRect().width>=44)));await page.screenshot({path:join(output,w+'-media.png')});assert.ok(await box.locator('footer').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  const baseline=await box.evaluate(e=>[...e.querySelectorAll('.header,.notice,footer')].map(n=>Math.round(n.getBoundingClientRect().top)));assert.equal(await button('정보').count(),0);for(const name of ['텍스트','설정','미디어']){await button(name).tap();assert.ok(await box.locator('main').evaluate(e=>e.scrollWidth<=e.clientWidth+1));assert.deepEqual(await box.evaluate(e=>[...e.querySelectorAll('.header,.notice,footer')].map(n=>Math.round(n.getBoundingClientRect().top))),baseline);assert.equal(await box.locator('.statsbar,.ri98-metrics').count(),0);assert.ok(await box.locator('footer').evaluate(e=>{const a=[...e.querySelectorAll(':scope>button')].map(b=>b.getBoundingClientRect());return a.every(b=>Math.abs(b.width-a[0].width)<=1&&Math.abs(b.height-a[0].height)<=1)}));if(name==='설정'){await button('브라우저').waitFor();await button('다시 확인').waitFor();await button('관리').tap();await button('진단 복사').waitFor();await page.screenshot({path:join(output,w+'-settings-manage.png')});await button('기록 백업').tap();await button('전체 JSON').waitFor();await button('← 돌아가기').tap();await button('← 돌아가기').tap();await button('관리').waitFor()}await page.screenshot({path:join(output,w+'-'+name+'.png')});const f=box.locator('footer');if(await f.count())assert.ok(await f.evaluate(e=>e.scrollWidth<=e.clientWidth+1))}
  await button('접기').tap();await box.waitFor({state:'hidden'});await page.locator('article .ri98-inline').waitFor();assert.equal(await page.locator('article .ri98-inline').evaluate(e=>getComputedStyle(e).position),'absolute');assert.ok(await page.locator('article .ri98-inline').evaluate(e=>e.getBoundingClientRect().top>=e.parentElement.querySelector('img').getBoundingClientRect().top));assert.equal(await page.locator('#metrics').count(),0);await page.screenshot({path:join(output,w+'-closed-feed.png')});await page.getByRole('button',{name:'RI',exact:true}).tap();await button('전체 다운로드').waitFor();
  if(w===320){
   await page.setViewportSize({width:320,height:560});await open('/p/LONG/');await button('전체 다운로드').waitFor();
   await button('선택 0개 저장').waitFor();const coords=()=>box.evaluate(e=>[...e.querySelectorAll('footer>button')].map(n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}));const before=await coords();assert.equal(before.length,2);assert.ok(before.every(r=>r[2]>0&&r[3]===44));assert.ok(await button('선택 0개 저장').isDisabled());await box.getByRole('button',{name:/^12번 사진/}).tap();
   await button('선택 1개 저장').waitFor();assert.deepEqual(await coords(),before);assert.ok(await button('전체 다운로드').isVisible());assert.ok(await box.locator('footer').evaluate(e=>e.scrollWidth<=e.clientWidth+1));await page.screenshot({path:join(output,w+'-selected.png')});
   await verify(await save(()=>button('선택 1개 저장').tap()),'_12.jpg',slideBytes(12));
   await status('1개 다운로드 요청');
   await button('텍스트').tap();const txt=await save(()=>button('TXT').tap());const txtPath=join(output,'korean.txt');await txt.saveAs(txtPath);const bytes=await readFile(txtPath);assert.deepEqual([...bytes.subarray(0,3)],[239,187,191]);assert.ok(bytes.subarray(3).toString('utf8').includes('신청은 12000원이에요.'));
   await button('댓글 수집').tap();await button('다시 수집').waitFor();
   const commentNotice=box.locator('.notice');const commentState=await commentNotice.getAttribute('data-state');assert.ok(['error','partial','success'].includes(commentState));assert.match(await commentNotice.innerText(),/확보/);
   await button('설정').tap();await button('텍스트').tap();assert.equal(await commentNotice.getAttribute('data-state'),commentState);
   await save(()=>button('JSON').tap());await status('텍스트 다운로드 요청');
   await button('미디어').tap();assert.equal(await box.locator('.notice').filter({hasText:'텍스트 다운로드 요청'}).count(),0);
  }else{
   await button('개별').tap();await box.getByRole('button',{name:/^2번 사진/}).tap();await box.getByRole('button',{name:/^5번 사진/}).tap();
   failed=true;await verify(await save(()=>button('선택 2개 저장').tap()),'_02.jpg',slideBytes(2));
   await status('1개 미완료');await page.screenshot({path:join(output,w+'-partial.png')});failed=false;
   await verify(await save(()=>button('1개 재시도').tap()),'_05.jpg',slideBytes(5));
   await status('2개 다운로드 요청');
   await button('전체 선택').tap();await button('선택 해제').tap();await button('ZIP').tap();const zip=await save(()=>button('전체 다운로드').tap());assert.ok(zip.suggestedFilename().endsWith('_전체.zip'));await zip.saveAs(join(output,'whole.zip'));
   await status('ZIP 다운로드 요청');
   await open('/sample/p/DOM/');await button('현재 사진 다운로드').waitFor();
   await verify(await save(()=>button('현재 사진 다운로드').tap()),'.jpg',slideBytes(1));
   await page.evaluate(()=>{let picks=0;window.qaWrites=[];window.showDirectoryPicker=async()=>{const stale=++picks===1;return {name:'folder',queryPermission:async()=> 'granted',getFileHandle:async name=>({createWritable:async()=>({write:async b=>window.qaWrites.push({name,bytes:[...new Uint8Array(await b.arrayBuffer())]}),close:async()=>{if(stale)throw new DOMException('disk changed','InvalidStateError')},abort:async()=>{}})})}}});
   await button('설정').tap();await button('폴더').tap();await button('미디어').tap();
   await button('현재 사진 다운로드').tap();await status('사진 저장 실패');await page.screenshot({path:join(output,w+'-folder-error.png')});
   await button('폴더 복구').tap();await status('1개 파일 저장 완료');
   const writes=await page.evaluate(()=>window.qaWrites);assert.equal(writes.length,2);assert.equal(writes[0].name,writes[1].name);assert.deepEqual(Buffer.from(writes[1].bytes),slideBytes(1));
   await button('설정').tap();await button('브라우저').tap();await button('미디어').tap();
   await open('/sample/reel/R/');await button('모두 다운로드').waitFor();await button('개별').tap();
   const files=[],collect=d=>files.push(d);page.on('download',collect);await button('모두 다운로드').tap();await status('3개 다운로드 요청');
   for(let i=0;i<24&&files.length<3;i++)await new Promise(r=>setTimeout(r,75));
   assert.deepEqual(files.map(d=>d.suggestedFilename().split('.').pop()).sort(),['jpg','m4a','mp4']);
   for(const d of files)await verify(d,d.suggestedFilename().split('.').pop(),d.suggestedFilename().endsWith('.mp4')?reelFixture:d.suggestedFilename().endsWith('.m4a')?audioFixture:slideBytes(1));
   page.off('download',collect);await page.screenshot({path:join(output,w+'-video.png')});
   await page.goto(url+'/passive-fixture/');const emptyStats=page.locator('a[href="/reel/PASSIVE/"] .ri98-metrics');await emptyStats.waitFor({state:'attached'});assert.equal(await emptyStats.isVisible(),false);assert.equal(await emptyStats.locator('[data-metric]').count(),0);await page.evaluate(async()=>{const target=code=>'/graphql/query/?variables='+encodeURIComponent(JSON.stringify({shortcode:code}));const r=await fetch(target('PASSIVE'));await r.json();await new Promise((resolve,reject)=>{const x=new XMLHttpRequest();x.open('GET',target('PASSIVEXHR').replace('/graphql/query/','/api/graphql'));x.onload=resolve;x.onerror=reject;x.send()})});const observed=page.locator('a[href="/reel/PASSIVE/"] .ri98-metrics'),xhr=page.locator('a[href="/p/PASSIVEXHR/"] .ri98-metrics');await observed.locator('[data-metric="shares"]').filter({hasText:'공유 54'}).waitFor();await xhr.locator('[data-metric="plays"]').waitFor();assert.ok((await observed.getAttribute('title')).includes('7,946,943 (페이지 로딩)'));assert.ok(await observed.evaluate(e=>[...e.children].every(n=>n.scrollWidth<=n.clientWidth+1)));assert.ok((await xhr.getAttribute('title')).includes('229,535 (페이지 로딩)'));assert.equal(await box.isVisible(),false);await page.screenshot({path:join(output,w+'-passive-card.png')});
   const picked=page.locator('a[href="/reel/PASSIVE/"]');
   await picked.getByRole('button',{name:'이 게시물 다운로드'}).tap();
   await button('영상 다운로드').waitFor();assert.equal(await page.evaluate(()=>window.nativePresses),0);
   await picked.evaluate(a=>a.setAttribute('href','/reel/RECYCLED/'));
   await button('대상·파일').tap();const thumb=await save(()=>button('카드 썸네일 저장').tap());
   await verify(thumb,'PASSIVE_thumb.jpg',slideBytes(1));
   await button('텍스트').tap();const saved=await save(()=>button('JSON').tap());
   const record=JSON.parse(await readFile(await saved.path(),'utf8'));
   assert.equal(record.code,'PASSIVE');assert.equal(record.metrics.plays,7946943);
   assert.equal(new URL(page.url()).pathname,'/passive-fixture/');await button('접기').tap();
   await page.locator('a[href="/p/PASSIVEXHR/"]').getByRole('button',{name:'이 게시물 다운로드'}).tap();
   await button('텍스트').tap();const second=await save(()=>button('JSON').tap());
   assert.equal(JSON.parse(await readFile(await second.path(),'utf8')).code,'PASSIVEXHR');await button('접기').tap();
   await page.evaluate(()=>localStorage.setItem('riAutoLookup','on'));await page.goto(url+'/explore/');const tall=page.locator('a[href="/reel/TALL/"] .ri98-metrics'),other=page.locator('a[href="/p/A/"] .ri98-metrics');await tall.locator('[data-metric="shares"]').filter({hasText:'공유 54'}).waitFor();await other.locator('[data-metric="shares"]').filter({hasText:'공유 18'}).waitFor();assert.equal(await tall.locator('[data-metric="plays"]').textContent(),'▶ 1.2만');assert.ok((await tall.getAttribute('title')).includes('12,345'));assert.equal(await box.isVisible(),false);assert.ok(await tall.evaluate(e=>{
    const a=e.closest('a'),r=e.getBoundingClientRect(),save=a.querySelector('.ri98-card-ui button').getBoundingClientRect();
    return e.querySelectorAll('svg').length===e.querySelectorAll('[data-metric]').length&&r.top>=a.querySelector('.byline').getBoundingClientRect().bottom&&save.width>=40&&save.bottom<=a.querySelector('.caption').getBoundingClientRect().top
   }));await page.screenshot({path:join(output,w+'-card-stats.png')});for(const [path,label] of [['/sampleprofile/','profile'],['/sampleprofile/reels/','profile-reels'],['/sampleprofile/tagged/','profile-tagged']]){await page.goto(url+path);await page.locator('a[href="/reel/TALL/"] .ri98-metrics [data-metric="plays"]').waitFor();await page.screenshot({path:join(output,w+'-'+label+'.png')})}await page.goto(url+'/explore/');await page.locator('a[href="/reel/TALL/"] .ri98-metrics [data-metric="plays"]').waitFor();await page.getByRole('button',{name:'RI',exact:true}).tap();await button('링크로 열기').waitFor();await page.locator('a[href="/reel/TALL/"] .ri98-card-ui button').waitFor({state:'hidden'});await button('접기').tap();await page.locator('a[href="/reel/TALL/"] .ri98-card-ui button').waitFor();await page.getByRole('button',{name:'RI',exact:true}).tap();await button('링크로 열기').waitFor();await page.screenshot({path:join(output,w+'-explore.png')});page.once('dialog',d=>d.accept(url+'/p/A/'));await button('링크로 열기').tap();await button('전체 다운로드').waitFor();assert.equal(new URL(page.url()).pathname,'/explore/');await button('대상·파일').tap();await button('현재 화면').tap();await button('링크로 열기').waitFor();
   await open('/reels/?unknown=1');await button('링크로 열기').waitFor();assert.equal(await box.locator('.statsbar,.ri98-metrics').count(),0);await button('텍스트').tap();assert.equal(await box.locator('.statsbar,.ri98-metrics').count(),0);await button('접기').tap();await box.waitFor({state:'hidden'});assert.equal(await page.locator('#metrics').count(),0);const reelStats=page.locator('.ri98-inline');await reelStats.locator('[data-metric="shares"]').filter({hasText:'공유 54'}).waitFor();assert.equal(await reelStats.locator('[data-metric="likes"]').textContent(),'♥ 259');assert.ok(await page.getByRole('button',{name:'RI',exact:true}).isVisible());await page.screenshot({path:join(output,w+'-reel-unknown.png')});
   await page.goto(url+'/reels/');await page.locator('#active .ri98-inline [data-metric="plays"]').filter({hasText:'334'}).waitFor();
   await page.evaluate(()=>{document.getElementById('near').style.top='85px';document.getElementById('active').style.top='-1500px';window.dispatchEvent(new Event('scroll'))});
   await page.locator('#near .ri98-inline [data-metric="plays"]').filter({hasText:'122'}).waitFor();
   assert.equal(await page.locator('#active .ri98-inline').count(),0);
  }
  measures.push({width:w,ok:true});await ctx.close();
 }
 console.log(JSON.stringify({measures,output}));
}finally{await browser.close();await new Promise(resolve=>host.close(resolve))}
