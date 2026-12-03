import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import chromium from '@sparticuz/chromium';
import {chromium as pw} from 'playwright-core';
const f=(name)=>fileURLToPath(new URL('../'+name,import.meta.url));
const body=await readFile(f('bookmarklets/instagram/current.js'));
const image=await readFile(f('tests/fixtures/instagram-ri/image.jpg'));
const slideBytes=i=>Buffer.concat([image.subarray(0,2),Buffer.from([0xff,0xfe,0,3,i]),image.subarray(2)]);
const host=createServer((req,res)=>{
 if(req.url==='/current.js'){res.writeHead(200,{'Content-Type':'application/javascript'});return res.end(body);}
 if(req.url==='/image.jpg'){res.writeHead(200,{'Content-Type':'image/jpeg'});return res.end(image);}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
 if(req.url==='/sample/p/DOM/'){
  return res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}main{padding:15px}.slides{display:flex;overflow:auto;width:100%;height:280px}.slides img{flex:0 0 100%;width:100%;height:280px}.other img{width:100%;height:240px}</style><main><div class="slides" role="presentation"><img alt="현재 사진" src="https://scontent.qa.cdninstagram.com/1.jpg"><img alt="다음 사진" src="https://scontent.qa.cdninstagram.com/2.jpg"></div><a class="other" href="/sample/p/OTHER/"><img alt="추천 게시물" src="https://scontent.qa.cdninstagram.com/3.jpg"></a></main><script src="/current.js"></script>');
 }
 res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font:16px sans-serif;background:#fff} article{margin:24px;min-height:500px} img{width:100%;max-width:350px}nav{position:fixed;bottom:0;width:100%;height:56px;display:grid;place-items:center;background:#e5e9f3;z-index:99}</style><article><h1>테스트 게시물</h1><img alt="테스트 사진" src="/image.jpg"><p>공개 Instagram을 모사한 로컬 화면입니다.</p></article><nav>모의 브라우저 하단바</nav><script src="/current.js"></script>');
});
await new Promise(resolve=>host.listen(0,'127.0.0.1',resolve));
const local='http://127.0.0.1:'+host.address().port; const url='https://www.instagram.com';
const browser=await pw.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
const output=await mkdtemp(join(tmpdir(),'instagram-mobile-qa-'));
function analyze(e){const p=e.getBoundingClientRect(),b=e.ownerDocument.querySelector('nav').getBoundingClientRect();return {left:Math.round(p.left),right:Math.round(p.right),bottom:Math.round(p.bottom),bar:Math.round(b.top),height:Math.round(p.height),width:e.ownerDocument.defaultView.innerWidth,overflow:e.scrollWidth>e.clientWidth+1};}
const measures=[];
try{
 for(const w of [320,360,390,430]){
  const ctx=await browser.newContext({viewport:{width:w,height:w>360?844:740},deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'ko-KR',acceptDownloads:true});
  const page=await ctx.newPage();await page.addInitScript(()=>{const click=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(window.__qaBlockAuto&&this.download)return;return click.call(this)}});page.on('pageerror',e=>console.error('page',e));let failed=false;
  page.setDefaultTimeout(4500);
  await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.origin===url&&u.pathname==='/graphql/query/'){
       const post=JSON.parse(u.searchParams.get('variables')||'{}').shortcode||'A';if(post==='DOM')return route.fulfill({status:403,body:'not available'});
       return route.fulfill({json:{data:{items:[{code:post,pk:'11',media_type:8,user:{username:'sample'},carousel_media:[1,2,3,4,5].map(i=>({media_type:1,display_url:'https://qa.invalid/'+i+'.jpg'}))}]}}});
    }
    if(u.hostname==='qa.invalid'||u.hostname==='scontent.qa.cdninstagram.com'){
      if(failed&&u.pathname==='/5.jpg')return route.fulfill({status:404,headers:{'access-control-allow-origin':'*'},body:'not found'});
      return route.fulfill({status:200,contentType:'image/jpeg',headers:{'access-control-allow-origin':'*'},body:slideBytes(Number(u.pathname.slice(1).split('.')[0]))});
    }
    if(u.origin===url){const fixture=await fetch(local+u.pathname);return route.fulfill({status:fixture.status,contentType:fixture.headers.get('content-type'),body:Buffer.from(await fixture.arrayBuffer())})}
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
  const pos=await main.boundingBox(),other=await page.getByRole('button',{name:'저장 옵션',exact:true}).boundingBox();assert.ok(pos.height>=44&&pos.width>=44&&pos.x>other.x+other.width);
  await page.getByRole('button',{name:'게시물 정보',exact:true}).tap();
  await page.getByRole('heading',{name:'게시물 정보',exact:true}).waitFor();
  if(w===390)await page.screenshot({path:join(output,'상세_390.png')});const detail=await box.evaluate(analyze);for(const k of ['left','right','bottom'])assert.equal(detail[k],compact[k],k);
  assert.equal(detail.overflow,false);
  await page.getByRole('button',{name:'뒤로',exact:true}).tap();
  await page.getByRole('button',{name:'저장 위치 변경',exact:true}).tap();
  await page.getByRole('heading',{name:'저장 방식',exact:true}).waitFor();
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
    await page.getByRole('button',{name:'저장 옵션',exact:true}).tap();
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
    await page.goto(url+'/sample/p/DOM/');
    await launch.tap();
    const visible=page.getByRole('button',{name:'화면에 보이는 파일 저장',exact:true});
    await visible.waitFor();await visible.tap();
    await page.getByText('화면에 보이는 파일 다운로드 요청',{exact:true}).waitFor();
    const dl=page.waitForEvent('download');
    await page.getByRole('link',{name:'사진 받기',exact:true}).tap();
    const d=await dl;const file=join(output,'real-structure-photo.jpg');await d.saveAs(file);
    assert.deepEqual(await readFile(file),slideBytes(1));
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
    assert.match(await page.getByRole('status').innerText(),/폴더 연결 확인/);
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



  }
  measures.push({width:w,whole:w===430?5:null,manualWhenAutoBlocked:w===320?2:null,visibleUnderMetadata403:w===390?true:null,folderInvalidStateRecovered:w===390?true:null,distinctVisibleSlideFiles:w===390?2:null,earlyFolderFailureRecoveredFiles:w===390?5:null,button:Math.round(pos.height),pickButton:Math.round(selBox.height),bottomGap:compact.bar-compact.bottom,samePanel:true,layoutAndTouch:true,downloads:w===390?2:w===360?1:null,retry:w===360?true:null});
  await ctx.close();
 }
 console.log(JSON.stringify({measures,output}));
}finally{await browser.close();await new Promise(resolve=>host.close(resolve));}
