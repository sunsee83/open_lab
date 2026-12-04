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
 for(const w of (process.env.IG_QA_WIDTHS||'320,390').split(',').map(Number)){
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
  const box=page.locator('#ri98-sheet'),launch=page.getByRole('button',{name:'인스타 저장 도구 열기'});
  const button=name=>page.getByRole('button',{name,exact:true}),status=text=>box.getByRole('status').getByText(text,{exact:true}).waitFor();
  const open=async path=>{await page.goto(url+path);await launch.tap()};
  await open('/p/A/');
  await button('사진 골라 저장').waitFor();
  const compact=await box.evaluate(analyze);assert.ok(!compact.overflow&&compact.bar-compact.bottom>=8);
  await button('게시물 정보').tap();const rect=await box.boundingBox();
  const tabs=box.getByRole('tab');for(const name of ['요약','본문','댓글','분석','저장']){
   await tabs.getByText(name,{exact:true}).tap();
   assert.deepEqual(await box.boundingBox(),rect);
   assert.ok(await box.getByRole('tabpanel').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  }
  await button('뒤로').tap();
  if(w===320){
   await page.setViewportSize({width:320,height:560});
   await open('/p/LONG/');await button('사진 골라 저장').tap();
   const scroll=box.locator('.ri98-pick-scroll'),before=await button('선택 저장').boundingBox();
   await scroll.evaluate(e=>e.scrollTop=e.scrollHeight);
   await button('12번 사진').tap();const active=await button('1장 저장').boundingBox();
   assert.ok(Math.abs(active.y-before.y)<=1&&active.height>=44&&active.x>160);
   const dl=page.waitForEvent('download');await button('1장 저장').tap();
   assert.ok((await dl).suggestedFilename().endsWith('_12.jpg'));
   await status('슬라이드 1개 다운로드 요청');
   await page.screenshot({path:join(output,'좁은_선택.png')});
  }else{
   await button('사진 골라 저장').tap();await button('2번 사진').tap();await button('5번 사진').tap();
   failed=true;const dl=page.waitForEvent('download');await button('2장 저장').tap();
   const first=await dl,firstPath=join(output,'02.jpg');await first.saveAs(firstPath);
   assert.ok(first.suggestedFilename().endsWith('_02.jpg'));assert.deepEqual(await readFile(firstPath),slideBytes(2));
   await status('슬라이드 저장 실패');failed=false;
   const retry=page.waitForEvent('download');await button('1장 저장').tap();
   const second=await retry,secondPath=join(output,'05.jpg');await second.saveAs(secondPath);
   assert.ok(second.suggestedFilename().endsWith('_05.jpg'));assert.deepEqual(await readFile(secondPath),slideBytes(5));
   await button('뒤로').tap();
   await page.evaluate(()=>window.__qaBlockAuto=true);
   await button('전체 저장').tap();await status('슬라이드 5개 다운로드 요청');
   const zip=page.waitForEvent('download');await box.getByRole('link',{name:'5개 한 번에 받기 (ZIP)',exact:true}).tap();await (await zip).saveAs(join(output,'whole.zip'));
   await page.evaluate(()=>window.__qaBlockAuto=false);
   await open('/sample/p/DOM/');await button('현재 사진 저장').waitFor();
   assert.equal(await box.getByText(/게시물 정보를/).count(),0);
   const photo=page.waitForEvent('download');await button('현재 사진 저장').tap();await photo;
   await status('화면에 보이는 파일 다운로드 요청');
   await page.evaluate(()=>{
    let picks=0;window.qaWrites=[];window.showDirectoryPicker=async()=>{const stale=++picks===1;return {name:'folder',queryPermission:async()=> 'granted',getFileHandle:async name=>({createWritable:async()=>({write:async b=>window.qaWrites.push({name,bytes:[...new Uint8Array(await b.arrayBuffer())]}),close:async()=>{if(stale)throw new DOMException('disk changed','InvalidStateError')},abort:async()=>{}})})}};
   });
   await button('저장 위치 변경').tap();await box.locator('[data-a="folder"]').tap();await button('뒤로').tap();
   await button('현재 사진 저장').tap();await status('화면 미디어 저장 실패');
   await button('폴더 다시 선택하고 저장').tap();await status('1개 파일 저장 완료');
   const writes=await page.evaluate(()=>window.qaWrites);
   assert.equal(writes.length,2);assert.equal(writes[0].name,writes[1].name);assert.deepEqual(Buffer.from(writes[1].bytes),slideBytes(1));
   await button('저장 위치 변경').tap();await box.locator('[data-a="default"]').tap();await button('뒤로').tap();
   await page.goto(url+'/sample/reel/R/');await page.getByRole('button',{name:'릴스 저장 도구 열기'}).tap();
   await button('음원·표지').tap();
   const files=[];const collect=d=>files.push(d);page.on('download',collect);await button('3종 저장').tap();await status('3개 다운로드 요청');
   for(let i=0;i<24&&files.length<3;i++)await new Promise(r=>setTimeout(r,75));
   assert.deepEqual(files.map(d=>d.suggestedFilename().split('.').pop()).sort(),['jpg','m4a','mp4']);
   for(const d of files){const name=d.suggestedFilename(),path=join(output,name);await d.saveAs(path);assert.deepEqual(await readFile(path),name.endsWith('.mp4')?reelFixture:name.endsWith('.m4a')?audioFixture:slideBytes(1))}
   page.off('download',collect);await page.screenshot({path:join(output,'릴스_저장.png')});
  }
  measures.push({width:w,ok:true});await ctx.close();
 }
 console.log(JSON.stringify({measures,output}));
}finally{await browser.close();await new Promise(resolve=>host.close(resolve))}
