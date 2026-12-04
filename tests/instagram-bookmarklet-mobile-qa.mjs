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
 for(const w of (process.env.IG_QA_WIDTHS||'320,360,390,430').split(',').map(Number)){
  const ctx=await browser.newContext({viewport:{width:w,height:w>360?844:740},deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'ko-KR',acceptDownloads:true});
  const page=await ctx.newPage();await page.addInitScript(()=>{const click=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(window.__qaBlockAuto&&this.download)return;return click.call(this)}});page.on('pageerror',e=>console.error('page',e));let failed=false,freshSecond=false,commentRefresh=0;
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
    if(u.origin===url&&u.pathname==='/graphql/query/'){
       const post=JSON.parse(u.searchParams.get('variables')||'{}').shortcode||'A';if(post==='TRUNCATED')return route.fulfill({json:{items:[{code:post,media_type:8,carousel_media_count:3,carousel_media:[1,2].map(i=>({media_type:1,display_url:'https://qa.invalid/'+i+'.jpg'}))}]}});if(['DOM','NATIVE','SHORT','MISSING'].includes(post))return route.fulfill({status:403,body:'not available'});if(['R','Rwrong'].includes(post))return route.fulfill({json:{items:[{code:post,media_type:2,user:{username:'sample'},cover_url:'https://qa.invalid/1.jpg',video_dash_manifest:'<MPD><AdaptationSet mimeType="audio/mp4" contentType="audio"><Representation bandwidth="128000"><BaseURL>https://qa.invalid/reel.m4a</BaseURL></Representation></AdaptationSet></MPD>',video_versions:[{url:'https://qa.invalid/reel.mp4'}]}]}});
       return route.fulfill({json:{data:{items:[{code:post,pk:'11',media_type:8,caption:post==='LONG'?{text:'신청은 12000원이에요.'}:null,user:{username:'sample'},carousel_media:(post==='LONG'?Array.from({length:12},(_,i)=>i+1):[1,2,3,4,5]).map(i=>({media_type:1,display_url:'https://qa.invalid/'+i+'.jpg'}))}]}}});
    }
    if(u.hostname==='qa.invalid'||u.hostname==='scontent.qa.cdninstagram.com'){
      if(u.pathname==='/reel.m4a')return route.fulfill({status:200,contentType:'audio/mp4',headers:{'access-control-allow-origin':'*'},body:audioFixture});
      if(u.pathname==='/reel.mp4')return route.fulfill({status:200,contentType:'video/mp4',headers:{'access-control-allow-origin':'*'},body:reelFixture});
      if(failed&&u.pathname==='/5.jpg')return route.fulfill({status:404,headers:{'access-control-allow-origin':'*'},body:'not found'});
      return route.fulfill({status:200,contentType:'image/jpeg',headers:{'access-control-allow-origin':'*'},body:slideBytes(freshSecond&&u.pathname==='/2.jpg'?12:Number(u.pathname.slice(1).split('.')[0]))});
    }
    if(u.origin===url){const fixture=await fetch(local+u.pathname+u.search);return route.fulfill({status:fixture.status,contentType:fixture.headers.get('content-type'),body:Buffer.from(await fixture.arrayBuffer())})}
    return route.abort();
  });
  const box=page.locator('#ri98-sheet');
  await page.goto(url+'/p/A/');
  const launch=page.getByRole('button',{name:'인스타 저장 도구 열기'});
  assert.equal(await launch.textContent(),'저장 도구');
  assert.ok((await launch.boundingBox()).height>=44);
  await launch.tap();
  await page.getByRole('button',{name:'사진 골라 저장',exact:true}).waitFor();
  if(w===390)await page.screenshot({path:join(output,'첫화면_390.png')});const compact=await box.evaluate(analyze);assert.equal(compact.width,w);assert.equal(compact.left,8);assert.equal(w-compact.right,8);assert.ok(compact.bar-compact.bottom>=8);assert.equal(compact.overflow,false);
  const main=page.getByRole('button',{name:'사진 골라 저장',exact:true});
  const pos=await main.boundingBox(),other=await page.getByRole('button',{name:'전체 저장',exact:true}).boundingBox();assert.ok(pos.height>=44&&pos.width>=44&&pos.x>other.x+other.width);
  await page.getByRole('button',{name:'게시물 정보',exact:true}).tap();
  await page.getByRole('heading',{name:'게시물 정보',exact:true}).waitFor();
  const expectedTabs=['요약','본문','댓글','분석','저장'];
  const expectedHeadings=['게시물 한눈에 보기','본문과 인식 결과','댓글과 답글','문구 살펴보기','저장할 파일 고르기'];
  const tabList=box.getByRole('tablist',{name:'게시물 정보 메뉴'});
  const baseBox=await box.boundingBox();
  assert.deepEqual(await tabList.getByRole('tab').allTextContents(),expectedTabs);
  for(const [i,name] of expectedTabs.entries()){
    const tab=tabList.getByRole('tab',{name,exact:true});await tab.tap();
    const panel=box.getByRole('tabpanel',{name,exact:true});
    await panel.getByRole('heading',{name:expectedHeadings[i],exact:true}).waitFor();
    await box.getByRole('heading',{name:'게시물 정보',exact:true}).waitFor();
    assert.equal(await tab.getAttribute('aria-selected'),'true');
    assert.equal(await tabList.locator('[aria-selected="true"]').count(),1);
    assert.ok((await tab.boundingBox()).height>=44);
    assert.deepEqual(await box.boundingBox(),baseBox,'keep the exact panel rectangle across all tabs');
    assert.equal(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true,'no horizontal overflow in '+name);
    assert.equal(await panel.locator('.ri98-research-grid').count(),i===0?1:0,'metrics belong only on Summary');
    if(w===320)await page.screenshot({path:join(output,'탭_'+i+'_'+name+'.png')});
  }
  if(w===320){
    await tabList.getByRole('tab',{name:'저장',exact:true}).press('Home');
    assert.equal(await tabList.getByRole('tab',{name:'요약',exact:true}).getAttribute('aria-selected'),'true');
    await tabList.getByRole('tab',{name:'요약',exact:true}).press('ArrowRight');
    assert.equal(await tabList.getByRole('tab',{name:'본문',exact:true}).getAttribute('aria-selected'),'true');
    await tabList.getByRole('tab',{name:'분석',exact:true}).tap();
    await box.getByRole('heading',{name:'아직 분석할 글이 없어요'}).waitFor();
    await box.getByRole('button',{name:'본문 탭 열기'}).tap();
    await box.getByRole('tabpanel',{name:'본문',exact:true}).waitFor();
    await tabList.getByRole('tab',{name:'댓글',exact:true}).tap();
    await box.getByRole('button',{name:'댓글 가져오기',exact:true}).tap();
    await box.getByText(/확인했어요/).waitFor();
    await box.getByText('이전 페이지 댓글',{exact:true}).waitFor();
    await box.getByRole('button',{name:'댓글 다시 가져오기',exact:true}).tap();
    await box.getByText('댓글 일부만 가져왔어요.',{exact:true}).waitFor();
    await box.getByText('이전 페이지 댓글',{exact:true}).waitFor();
    assert.equal(await box.getByText(/가격이 궁금해요/).count(),1);

    await tabList.getByRole('tab',{name:'저장',exact:true}).tap();
    await box.getByRole('button',{name:'저장 위치 변경',exact:true}).tap();
    await box.getByRole('heading',{name:'저장 위치',exact:true}).waitFor();
    await box.getByRole('button',{name:'뒤로',exact:true}).tap();
    await box.getByRole('tabpanel',{name:'저장',exact:true}).waitFor();
  }
  await tabList.getByRole('tab',{name:'요약',exact:true}).tap();
  if(w===390)await page.screenshot({path:join(output,'상세_390.png')});const detail=await box.evaluate(analyze);for(const k of ['left','right','bottom'])assert.equal(detail[k],compact[k],k);
  assert.equal(detail.overflow,false);
  await page.getByRole('button',{name:'뒤로',exact:true}).tap();
  await page.getByRole('button',{name:'저장 위치 변경',exact:true}).tap();
  await page.getByRole('heading',{name:'저장 위치',exact:true}).waitFor();
  await page.getByRole('button',{name:'뒤로',exact:true}).tap();
  await page.getByRole('heading',{name:'게시물 저장',exact:true}).waitFor();
  await main.tap();
  const pick=await box.evaluate(analyze);for(const k of ['left','right','bottom'])assert.equal(pick[k],compact[k],k);
  assert.equal(pick.overflow,false);
  const disabled=page.getByRole('button',{name:'선택 저장',exact:true});
  assert.equal(await disabled.isDisabled(),true);
  await page.getByRole('button',{name:'2번 사진',exact:true}).tap();
  await page.getByRole('button',{name:'5번 사진',exact:true}).tap();
  const selected=page.getByRole('button',{name:'2장 저장',exact:true});
  const selBox=await selected.boundingBox();assert.ok(selBox.height>=44&&selBox.x>w/2);
  assert.equal(await page.locator('[aria-pressed="true"].ri98-slide-choice').count(),2);
  if(w===390)await page.screenshot({path:join(output,'선택_390.png')});
  if(w===360)await page.screenshot({path:join(output,'선택_360.png')});
  if(w===390||w===360){
    failed=w===360;
    const expected=failed?1:2,downloads=[];
    page.on('download',d=>downloads.push(d));
    await selected.tap();
    if(failed){
       await page.getByText('슬라이드 저장 실패',{exact:true}).waitFor();
       assert.equal(await page.getByRole('button',{name:'2번 사진',exact:true}).getAttribute('aria-pressed'),'false');
       assert.equal(await page.getByRole('button',{name:'5번 사진',exact:true}).getAttribute('aria-pressed'),'true');
    }else{
       await page.getByText('슬라이드 2개 다운로드 요청',{exact:true}).waitFor();
       assert.equal(await disabled.isDisabled(),true);
    }
    for(let i=0;i<24&&downloads.length<expected;i++) await new Promise(r=>setTimeout(r,75));
    assert.equal(downloads.length,expected,'actual chromium download count '+w);
    const names=downloads.map(d=>d.suggestedFilename());
    assert.ok(names[0].endsWith('_02.jpg'));
    if(!failed)assert.ok(names[1].endsWith('_05.jpg'));
    for(const [i,d] of downloads.entries()){
      const dest=join(output,w+'-'+i+'.jpg');await d.saveAs(dest);assert.deepEqual(await readFile(dest),slideBytes(i===0?2:5));
    }
    if(failed){
       failed=false;
       const retry=page.waitForEvent('download');
       await page.getByRole('button',{name:'1장 저장',exact:true}).tap();
       const recovered=await retry;assert.ok(recovered.suggestedFilename().endsWith('_05.jpg'));
       const filename=join(output,'360-retry.jpg');await recovered.saveAs(filename);assert.deepEqual(await readFile(filename),slideBytes(5));
       assert.equal(await disabled.isDisabled(),true);
    }
    await page.getByRole('link',{name:'2번 사진 받기',exact:true}).waitFor();
    await page.getByRole('link',{name:'5번 사진 받기',exact:true}).waitFor();
    const manual=page.waitForEvent('download');
    await page.getByRole('link',{name:'2번 사진 받기',exact:true}).tap();
    assert.ok((await manual).suggestedFilename().endsWith('_02.jpg'));
  }
  if(w===430){
    await page.getByRole('button',{name:'뒤로',exact:true}).tap();
    const whole=[];page.on('download',d=>whole.push(d));
    await page.getByRole('button',{name:'전체 저장',exact:true}).tap();
    await page.getByText('슬라이드 5개 다운로드 요청',{exact:true}).waitFor();
    for(let i=1;i<=5;i++)await page.getByRole('link',{name:i+'번 사진 받기',exact:true}).waitFor();
    assert.equal(await page.locator('[aria-label="파일 다시 받기"] a:not(.ri98-zip-download)').count(),5);
    for(let i=0;i<24&&whole.length<5;i++)await new Promise(r=>setTimeout(r,75));
    assert.equal(whole.length,5);
    for(const [i,d] of whole.entries()){
       const slot=Number(d.suggestedFilename().match(/_(\d+)\.jpg$/)[1]);
       const filename=join(output,'whole-'+i+'.jpg');await d.saveAs(filename);assert.deepEqual(await readFile(filename),slideBytes(slot));
    }
    const wholeZip=page.waitForEvent('download'); await page.getByRole('link',{name:'5개 한 번에 받기 (ZIP)',exact:true}).tap(); await (await wholeZip).saveAs(join(output,'whole.zip'));
    await page.getByRole('button',{name:'저장 옵션',exact:true}).tap();
    const single=page.waitForEvent('download');await page.locator('[data-a="slide-2"]').tap();
    assert.ok((await single).suggestedFilename().endsWith('_03.jpg'));
  }
  if(w===320){
    await page.evaluate(()=>window.__qaBlockAuto=true);
    const allReceived=[];page.on('download',d=>allReceived.push(d));
    await selected.tap();
    await page.getByText('슬라이드 2개 다운로드 요청',{exact:true}).waitFor();
    assert.equal(allReceived.length,0,'automatic attempts are blocked in this scenario');
    const selectedZip=page.waitForEvent('download'); await page.getByRole('link',{name:'2개 한 번에 받기 (ZIP)',exact:true}).tap(); await (await selectedZip).saveAs(join(output,'selected.zip'));
    for(const i of [2,5]){
      const dl=page.waitForEvent('download');
      await page.getByRole('link',{name:i+'번 사진 받기',exact:true}).tap();
      assert.ok((await dl).suggestedFilename().endsWith('_0'+i+'.jpg'));
    }
    await page.evaluate(()=>window.__qaBlockAuto=false);
  }
  await page.getByRole('button',{name:'접기',exact:true}).tap();
  assert.equal(await launch.isVisible(),true);
  assert.equal(await box.isVisible(),false);
  await launch.tap();await main.tap();
  assert.equal(await disabled.isDisabled(),true);
  if(w===390){
    const denied=page.waitForResponse(r=>r.url().includes('/graphql/query/')&&r.status()===403);
    await page.goto(url+'/sample/p/DOM/');
    await launch.tap();await denied;
    const visible=page.getByRole('button',{name:'현재 사진 저장',exact:true});
    await visible.waitFor();
    await page.getByRole('button',{name:'게시물 정보',exact:true}).tap();
    await box.getByText('조회·반응 같은 게시물 정보를 확인할 수 없어요.',{exact:true}).waitFor();
    await box.getByRole('button',{name:'게시물 정보 다시 확인',exact:true}).tap();
    await box.getByRole('status').getByText('게시물 정보를 확인할 수 없어요.',{exact:true}).waitFor();
    await box.getByRole('tab',{name:'저장',exact:true}).tap();
    assert.equal(await box.getByText(/게시물 정보를/).count(),0,'metadata failure must not show on a usable photos tab');
    await box.getByRole('button',{name:'화면 파일 저장',exact:true}).waitFor();
    await page.getByRole('button',{name:'뒤로',exact:true}).tap();
    assert.equal(await box.getByText(/게시물 정보를|저장할 파일을 찾지/).count(),0,'no general error if there is a saveable photo');
    assert.equal(await box.getByRole('button',{name:'다시 확인',exact:true}).count(),0);
    assert.equal(await visible.isEnabled(),true);
    await visible.tap();
    await page.getByText('화면에 보이는 파일 다운로드 요청',{exact:true}).waitFor();
    const dl=page.waitForEvent('download');
    await page.getByRole('link',{name:'사진 받기',exact:true}).tap();
    const d=await dl;const file=join(output,'real-structure-photo.jpg');await d.saveAs(file);
    assert.deepEqual(await readFile(file),slideBytes(1));
    assert.equal(await box.getByRole('status').getByText('화면 파일 · 원본 화질 미확인',{exact:true}).count(),1,'retain one quality disclosure for a screen file');
     assert.equal(await box.getByRole('status').getByText(/브라우저에 다운로드 요청/).count(),0,'do not repeat download request text');
    assert.equal(await box.getByText(/게시물 정보를/).count(),0);
    await page.evaluate(()=>{
      window.qaFolder={picks:0,aborts:0,writes:[],finalized:[]};
      window.showDirectoryPicker=async ()=>{
        const q=window.qaFolder,stale=++q.picks===1;
        return {name:stale?'이전 폴더':'새 폴더',queryPermission:async()=> 'granted',getFileHandle:async name=>({createWritable:async()=>({
          write:async blob=>q.writes.push({name,stale,bytes:[...new Uint8Array(await blob.arrayBuffer())]}),
          close:async()=>{if(stale)throw new DOMException('An operation that depends on state cached in an interface object was made but the state had changed since it was read from disk.','InvalidStateError');q.finalized.push(name)},
          abort:async()=>q.aborts++
        })})};
      };
    });
    await page.getByRole('button',{name:'저장 위치 변경',exact:true}).tap();
    await page.locator('[data-a="folder"]').tap();
    await page.getByRole('button',{name:'뒤로',exact:true}).tap();
    const unintended=[];page.on('download',d=>unintended.push(d));
    await visible.tap();
    await page.getByText('화면 미디어 저장 실패',{exact:true}).waitFor();
    assert.match(await page.getByRole('status').innerText(),/저장 확정: 저장 폴더를 다시 선택/);
    await page.getByRole('link',{name:'화면 사진 2 받기',exact:true}).waitFor();
    await page.locator('.slides').evaluate(el=>el.scrollLeft=el.clientWidth);
    await page.getByRole('button',{name:'폴더 다시 선택하고 저장',exact:true}).tap();
    await page.getByText('1개 파일 저장 완료',{exact:true}).waitFor();
    const q=await page.evaluate(()=>window.qaFolder);
    assert.deepEqual([q.picks,q.aborts,q.finalized.length,q.writes.length],[2,1,1,2]);
    assert.deepEqual(Buffer.from(q.writes[1].bytes),slideBytes(1));assert.equal(unintended.length,0);
    await visible.tap();
    await page.getByText('화면에 보이는 파일 저장 완료',{exact:true}).waitFor();
    const saved=await page.evaluate(()=>window.qaFolder);
    assert.equal(saved.finalized.length,2);assert.equal(new Set(saved.finalized).size,2,'distinct visible slides must never overwrite each other');
    assert.equal(saved.writes[0].name,saved.writes[1].name,'a folder retry must retain the original filename');
    assert.deepEqual(Buffer.from(saved.writes[1].bytes),slideBytes(1));
    assert.deepEqual(Buffer.from(saved.writes[2].bytes),slideBytes(2));assert.equal(unintended.length,0);
    await page.addInitScript(()=>{window.showDirectoryPicker=()=>navigator.storage.getDirectory()});
    await page.goto(url+'/p/OPFS/');
    // The old fake handle cannot survive navigation; saved mode is still "folder".
    const auto=[];page.on('download',d=>auto.push(d));
    await launch.tap();
    await page.getByRole('button',{name:'저장 옵션',exact:true}).tap();
    await page.getByRole('button',{name:'전체 저장',exact:true}).tap();
    await page.getByText('슬라이드 저장 실패',{exact:true}).waitFor();
    assert.match(await page.getByRole('status').innerText(),/0개 저장 · 5개 실패/);
    assert.equal(await page.locator('[aria-label="파일 다시 받기"] a').count(),5);
    await page.getByRole('button',{name:'폴더 다시 선택하고 저장',exact:true}).tap();
    await page.getByText('5개 파일 저장 완료',{exact:true}).waitFor();
    const files=await page.evaluate(async()=>{
      const dir=await navigator.storage.getDirectory();const out=[];
      for await(const [name,h] of dir.entries()){const file=await h.getFile();out.push({name,bytes:[...new Uint8Array(await file.arrayBuffer())]})}
      return out.sort((a,b)=>a.name.localeCompare(b.name));
    });
    assert.equal(files.length,5);
    for(let i=0;i<5;i++){assert.ok(files[i].name.endsWith('_0'+(i+1)+'.jpg'));assert.deepEqual(Buffer.from(files[i].bytes),slideBytes(i+1))}
    assert.equal(auto.length,0);
    await page.goto(url+'/p/RERETRY/');
    await page.evaluate(()=>{
      let picks=0;
      window.showDirectoryPicker=async()=>{
        if(++picks>1)return navigator.storage.getDirectory();
        // Simulate the disconnected folder twice without overwriting any real test files.
        return {name:'stale',queryPermission:async()=> 'granted',getFileHandle:async()=>{throw new DOMException('disk changed','InvalidStateError')}};
      };
    });
    await launch.tap();
    await page.getByRole('button',{name:'저장 위치 변경',exact:true}).tap();
    await page.locator('[data-a="folder"]').tap();
    await page.getByRole('button',{name:'뒤로',exact:true}).tap();
    await page.getByRole('button',{name:'사진 골라 저장',exact:true}).tap();
    await page.getByRole('button',{name:'2번 사진',exact:true}).tap();
    await page.getByRole('button',{name:'5번 사진',exact:true}).tap();
    await page.getByRole('button',{name:'2장 저장',exact:true}).tap();
    await page.getByText('슬라이드 저장 실패',{exact:true}).waitFor();
    await page.getByText('받아둔 파일 2개를 새로 고른 폴더에 저장해요.',{exact:true}).waitFor();
    await page.getByRole('button',{name:'뒤로',exact:true}).tap();
    await page.getByRole('button',{name:'저장 위치 변경',exact:true}).tap();
    await page.locator('[data-a="folder"]').tap();
    await page.getByRole('button',{name:'뒤로',exact:true}).tap();
    freshSecond=true;
    await page.getByRole('button',{name:'저장 옵션',exact:true}).tap();
    await page.locator('[data-a="slide-1"]').tap();
    await page.getByText('사진·영상 2번 저장 완료',{exact:true}).waitFor();
    await page.getByText('받아둔 파일 1개를 새로 고른 폴더에 저장해요.',{exact:true}).waitFor();
    assert.equal(await page.getByRole('link',{name:'2번 사진 받기',exact:true}).count(),0);
    await page.getByRole('button',{name:'폴더 다시 선택하고 저장',exact:true}).tap();
    await page.getByText('1개 파일 저장 완료',{exact:true}).waitFor();
    const verified=await page.evaluate(async()=>{
      const dir=await navigator.storage.getDirectory(),out=[];
      for await(const [name,handle] of dir.entries())if(name.includes('_RERETRY_'))out.push({name,bytes:[...new Uint8Array(await (await handle.getFile()).arrayBuffer())]});
      return out.sort((a,b)=>a.name.localeCompare(b.name));
    });
    assert.equal(verified.length,2);
    assert.ok(verified[0].name.endsWith('_02.jpg'));assert.deepEqual(Buffer.from(verified[0].bytes),slideBytes(12));
    assert.ok(verified[1].name.endsWith('_05.jpg'));assert.deepEqual(Buffer.from(verified[1].bytes),slideBytes(5));
    assert.equal(await page.getByRole('button',{name:'폴더 다시 선택하고 저장',exact:true}).count(),0);
    assert.equal(auto.length,0);freshSecond=false;
    await page.goto(url+'/p/MISSING/');
    await launch.tap();
    await box.getByText('저장할 파일을 찾지 못했어요.',{exact:true}).waitFor();
    assert.equal(await box.getByRole('button',{name:'다시 확인',exact:true}).isEnabled(),true);
    assert.equal(await box.getByRole('button',{name:'현재 사진 저장',exact:true}).count(),0);




  }
  if(w===360){
    await page.goto(url+'/p/NATIVE/?img_index=2');
    await launch.tap();
    await page.getByRole('button',{name:'전체 저장',exact:true}).tap();
    await page.getByText('화면에서 확인한 3개 다운로드 요청',{exact:true}).waitFor();
    assert.equal(new URL(page.url()).searchParams.get('img_index'),'2','restore the original slide');
    const d=page.waitForEvent('download');await page.getByRole('link',{name:'3개 한 번에 받기 (ZIP)',exact:true}).tap();
    await (await d).saveAs(join(output,'native-whole.zip'));
    await page.goto(url+'/p/TRUNCATED/?img_index=2');
    await launch.tap();
    await page.getByRole('button',{name:'저장 옵션',exact:true}).tap();
    await page.getByRole('button',{name:'전체 저장',exact:true}).tap();
    await page.getByText('화면에서 확인한 3개 다운로드 요청',{exact:true}).waitFor();
    const zip=page.waitForEvent('download');await page.getByRole('link',{name:'3개 한 번에 받기 (ZIP)',exact:true}).tap();
    await (await zip).saveAs(join(output,'truncated-metadata.zip'));
    await page.goto(url+'/p/SHORT/?img_index=1');
    await launch.tap();
    const bad=[];const record=d=>bad.push(d);page.on('download',record);
    await page.getByRole('button',{name:'전체 저장',exact:true}).tap();
    await page.getByText('전체 저장을 마치지 못했어요.',{exact:true}).waitFor();
    await page.getByRole('status').getByText(/뒤에 남은 항목/).waitFor();
    assert.equal(new URL(page.url()).searchParams.get('img_index'),'1');
    assert.equal(bad.length,0,'a missing next button mid-carousel must not start a partial download');
    page.off('download',record);
  }
  if(w===430||w===320){
    await page.goto(url+'/sample/reel/R/');
    const reel=page.getByRole('button',{name:'릴스 저장 도구 열기'});
    await reel.waitFor();
    const r=await reel.boundingBox(),native=await page.getByRole('button',{name:'Share'}).boundingBox();
    assert.ok(r.x+r.width+3<native.x);
    await reel.tap();
    await page.getByRole('heading',{name:'릴스 저장',exact:true}).waitFor();
    const dl=page.waitForEvent('download');await page.getByRole('button',{name:'릴스 저장',exact:true}).tap();
    const received=await dl;const file=join(output,'reel.mp4');await received.saveAs(file);assert.deepEqual(await readFile(file),reelFixture);
    await page.getByRole('button',{name:'음원·표지',exact:true}).tap();
    for(const name of ['영상 저장','음원 저장','표지 저장','3종 저장']){const item=page.getByRole('button',{name,exact:true});await item.waitFor();const dims=await item.evaluate(e=>({w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height,client:e.clientHeight,scroll:e.scrollHeight,wrap:getComputedStyle(e).whiteSpace}));assert.ok(dims.h>=44&&dims.w>=72&&dims.scroll<=dims.client+1&&dims.wrap==='nowrap',name+' '+JSON.stringify(dims))}
    if(w===320){
      let recognitionCalls=0;
      await ctx.route('https://raw.githack.com/sunsee83/open_lab/**',async route=>{
        const resultText='테스트 음성 인식 결과 '+(++recognitionCalls);
        await route.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><script>const token=location.hash.slice(1),target='https://www.instagram.com';
        addEventListener('message',e=>{if(e.origin!==target||e.data?.type!=='RI_RESEARCH_INPUT'||e.data.kind!=='stt'||e.data.token!==token||!(e.data.blob instanceof Blob))return;setTimeout(()=>opener.postMessage({type:'RI_RESEARCH_RESULT',token,kind:'stt',result:{text:'${resultText}',chunks:[{start:0,end:1,text:'${resultText}'}]}},target),150)});
        opener.postMessage({type:'RI_RESEARCH_READY',token},target);</script>`});
      });
      await box.getByRole('tab',{name:'본문',exact:true}).tap();
      for(let run=0;run<2;run++){
        await box.getByRole('button',{name:'음성 인식',exact:true}).tap();
        await box.getByText('인식 완료',{exact:true}).waitFor();
        try{await box.getByText('테스트 음성 인식 결과 '+(run+1),{exact:true}).first().waitFor()}catch(e){console.error(await box.innerText());throw e}
        assert.equal(await box.getByRole('button',{name:'음성 인식',exact:true}).isEnabled(),true,'button re-enables after result and can run again');
      }
      await box.getByRole('tab',{name:'저장',exact:true}).tap();
    }
    if(w===430){
      const dlAudio=page.waitForEvent('download');await page.getByRole('button',{name:'음원 저장',exact:true}).tap();
      const audio=join(output,'reel.m4a');await (await dlAudio).saveAs(audio);assert.deepEqual(await readFile(audio),audioFixture);
      const dlCover=page.waitForEvent('download');await page.getByRole('button',{name:'표지 저장',exact:true}).tap();
      const cover=join(output,'reel-cover.jpg');await (await dlCover).saveAs(cover);assert.deepEqual(await readFile(cover),slideBytes(1));
      const triple=[];page.on('download',d=>triple.push(d));await page.getByRole('button',{name:'3종 저장',exact:true}).tap();
      await page.getByText('3개 다운로드 요청',{exact:true}).waitFor();
      for(let i=0;i<24&&triple.length<3;i++)await new Promise(r=>setTimeout(r,75));
      assert.deepEqual(triple.map(d=>d.suggestedFilename().split('.').pop()).sort(),['jpg','m4a','mp4']);
    }
    await page.screenshot({path:join(output,'릴스_저장옵션_'+w+'.png')});
    if(w===430){
      await page.goto(url+'/reels/');
      await reel.tap();
      const saved=page.waitForEvent('download');
      await page.getByRole('button',{name:'릴스 저장',exact:true}).tap();
      assert.ok((await saved).suggestedFilename().includes('_R.mp4'),'select the centered Reel, not the taller adjacent Reel');
      await page.locator('#near').evaluate(e=>e.style.top='220px');
      await page.evaluate(()=>dispatchEvent(new Event('scroll')));
      await page.getByRole('button',{name:'저장할 릴스 없음',exact:true}).waitFor();
      assert.equal(await page.getByRole('button',{name:'저장할 릴스 없음',exact:true}).isDisabled(),true);
      await page.goto(url+'/sample/reel/R/');
      await reel.tap();
      await page.getByRole('button',{name:'음원·표지',exact:true}).tap();
    }
    await page.getByRole('button',{name:'뒤로',exact:true}).tap();
    await page.getByRole('heading',{name:'릴스 저장',exact:true}).waitFor();
  }
  if(w===320){
    await page.setViewportSize({width:320,height:560});
    await page.goto(url+'/p/LONG/');
    await launch.tap();
    await page.getByRole('button',{name:'사진 골라 저장',exact:true}).tap();
    const scroll=page.locator('.ri98-pick-scroll');
    const save=page.getByRole('button',{name:'선택 저장',exact:true});
    const noSelect=await save.boundingBox();
    await scroll.evaluate(e=>{e.scrollTop=e.scrollHeight});
    const y=await scroll.evaluate(e=>e.scrollTop);
    assert.ok(y>200,'long picker needs a scroll surface');
    await page.getByRole('button',{name:'12번 사진',exact:true}).tap();
    const active=page.getByRole('button',{name:'1장 저장',exact:true}),rect=await active.boundingBox();
    assert.ok(Math.abs(rect.y-noSelect.y)<=1&&rect.y+rect.height<=560-64&&rect.x>160,'save stays fixed at right, clear of bottom controls');
    assert.ok(await scroll.evaluate(e=>e.scrollTop)>=y-2,'toggling a photo does not jump the scroll');
    await page.getByRole('button',{name:'선택 해제',exact:true}).tap();
    assert.equal(await save.isDisabled(),true);
    assert.ok(await scroll.evaluate(e=>e.scrollTop)>=y-2,'clear does not jump the scroll');
    await page.getByRole('button',{name:'12번 사진',exact:true}).tap();
    const later=page.waitForEvent('download');
    await active.tap();
    assert.ok((await later).suggestedFilename().endsWith('_12.jpg'));
    await page.getByRole('status').getByText('슬라이드 1개 다운로드 요청',{exact:true}).waitFor();
    assert.equal(await scroll.evaluate(e=>e.scrollTop),0,'show the download result instead of leaving it off-screen');
    await page.screenshot({path:join(output,'좁은_화면_저장결과.png')});
    await page.getByRole('button',{name:'뒤로',exact:true}).tap();
    await page.getByRole('button',{name:'저장 옵션',exact:true}).tap();
    const body=page.locator('.ri98-detail-body');
    await body.evaluate(e=>{e.scrollTop=e.scrollHeight});
    assert.ok(await body.evaluate(e=>e.scrollTop)>150);
    assert.equal(await box.getByRole('tab',{name:'본문',exact:true}).count(),1);
    await box.getByRole('tab',{name:'본문',exact:true}).tap();
    assert.equal(await body.evaluate(e=>e.scrollTop),0,'tabs start at the top of the new tab');
    await box.locator('[data-tab="media"]').tap();
    assert.equal(await body.evaluate(e=>e.scrollTop),0);
    await box.getByRole('tab',{name:'분석',exact:true}).tap();
    await box.getByRole('tabpanel',{name:'분석'}).getByText('12000원',{exact:true}).last().waitFor();
    await box.getByRole('tab',{name:'본문',exact:true}).tap();
    const chooser=page.waitForEvent('filechooser');
    await box.getByRole('button',{name:'음성 결과 가져오기',exact:true}).tap();
    await (await chooser).setFiles({name:'example.srt',mimeType:'text/plain',buffer:Buffer.from('1\n00:00:00,500 --> 00:00:02,000\n링크를 확인하세요.\n')});
    await box.getByText('결과 파일을 가져왔어요.',{exact:true}).waitFor();
    await box.getByRole('tab',{name:'분석',exact:true}).tap();
    await box.getByRole('heading',{name:'첫 3초 음성'}).waitFor();
    assert.ok(await box.getByText('링크를 확인하세요.',{exact:true}).count()>=1);
    await box.getByRole('tab',{name:'본문',exact:true}).tap();
    const invalid=page.waitForEvent('filechooser');
    await box.getByRole('button',{name:'음성 결과 가져오기',exact:true}).tap();
    await (await invalid).setFiles({name:'bad.vtt',mimeType:'text/plain',buffer:Buffer.from('WEBVTT\nno cues')});
    await page.locator('#ri98-toast').getByText(/자막 시간이나 문장/).waitFor();
    assert.ok(await box.getByText('링크를 확인하세요.',{exact:true}).count()>=1,'invalid import must leave last good result');


  }
  measures.push({width:w,whole:w===430?5:null,manualWhenAutoBlocked:w===320?2:null,visibleUnderMetadata403:w===390?true:null,folderInvalidStateRecovered:w===390?true:null,distinctVisibleSlideFiles:w===390?2:null,earlyFolderFailureRecoveredFiles:w===390?5:null,nativeWhole:w===360?3:null,profileReel:w===430||w===320?true:null,reelAudioCoverBundle:w===430?true:null,button:Math.round(pos.height),pickButton:Math.round(selBox.height),bottomGap:compact.bar-compact.bottom,samePanel:true,layoutAndTouch:true,downloads:w===390?2:w===360?1:null,retry:w===360?true:null});
  await ctx.close();
 }
 console.log(JSON.stringify({measures,output}));
}finally{await browser.close();await new Promise(resolve=>host.close(resolve));}
