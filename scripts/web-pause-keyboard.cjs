// Standalone local acceptance (not invoked by Pages).
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const port=process.env.XTANK_QA_PORT||'4180';
const url='http://127.0.0.1:'+port+'/Xtank/?qa_guest=1';

async function assertLocalPauseTabLoop(page){
 const read=()=>page.evaluate(()=>({id:document.activeElement.id,tick:window.xtankDiagnostics().match.tick,paused:window.xtankDiagnostics().paused}));
 const entry=await read();
 assert.equal(entry.id,'resumeButton');
 await page.keyboard.press('Shift+Tab');
 assert.deepEqual(await read(),{...entry,id:'pauseHomeButton'},'reverse Tab from Resume stays in the actual pause actions');
 await page.keyboard.press('Tab');
 assert.deepEqual(await read(),entry,'forward Tab from Exit returns to Resume without running combat');
}

async function assertNativeGraphicsRecovery(page, mobile){
 const initial=await page.evaluate(()=>{
  const canvas=document.querySelector('#viewport canvas'),gl=canvas.getContext('webgl2');
  const extension=gl.getExtension('WEBGL_lose_context');
  if(!extension)throw Error('Testing native graphics recovery requires WEBGL_lose_context');
  const events=[];
  for(const k of ['webglcontextlost','webglcontextrestored']){
   canvas.addEventListener(k,event=>events.push({type:k,trusted:event.isTrusted}));
  }
  // It is the browser's real loss/restore event, not a dispatchEvent stand-in.
  window.xtankQaGraphics={extension,gl,events};
  extension.loseContext();
  return window.xtankDiagnostics().match.mapId;
 });
 await page.waitForFunction(()=>{
  const d=window.xtankDiagnostics(),q=window.xtankQaGraphics;
  return d.contextLost&&d.paused&&q.gl.isContextLost()&&q.events.some(e=>e.type==='webglcontextlost'&&e.trusted);
 });
 const resume=page.locator('#resumeButton');
 assert.equal(await resume.isDisabled(),true);
 assert.equal(await resume.innerText(),'等待 3D 恢復');
 assert.equal(await resume.evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(41, 55, 74)');
 assert.match(await page.locator('#pausePilotHint').innerText(),/恢復後再繼續/);
 assert.equal(await page.locator('#startupWarning').isVisible(),false);
 assert.equal(await page.locator('#pauseHomeButton').isVisible(),true);
 const stalled=await page.evaluate(()=>window.xtankDiagnostics().match.tick);
 await page.waitForTimeout(250);
 assert.equal(await page.evaluate(()=>window.xtankDiagnostics().match.tick),stalled);
 await page.evaluate(()=>window.xtankQaGraphics.extension.restoreContext());
 await page.waitForFunction(()=>{
  const d=window.xtankDiagnostics(),q=window.xtankQaGraphics;
  return !d.contextLost&&d.paused&&!q.gl.isContextLost()&&d.render.calls>0&&q.events.some(e=>e.type==='webglcontextrestored'&&e.trusted);
 });
 assert.equal(await resume.isEnabled(),true);
 assert.equal(await resume.innerText(),'繼續對戰');
 assert.equal(await page.evaluate(()=>window.xtankDiagnostics().match.tick),stalled);
 assert.equal(await page.evaluate(()=>window.xtankDiagnostics().match.mapId),initial);
 if(mobile)await resume.tap();else await resume.click();
 await page.waitForFunction(old=>!window.xtankDiagnostics().paused&&window.xtankDiagnostics().match.tick>old,stalled);
 console.log('PASS native WebGL loss, local resume guard and same-match manual restoration',mobile?'touch':'desktop');
}

async function assertPauseActionsReachable(page){
 await page.locator('#pauseSettings > summary').click();
 await page.locator('#pauseSettingsContent .control-settings > summary').click();
 await page.locator('#pauseSettingsContent #resetControlBindings').scrollIntoViewIfNeeded();
 const measured=await page.evaluate(()=>{
  const reachable=id=>{
   const node=document.getElementById(id),rect=node.getBoundingClientRect();
   const x=rect.left+rect.width/2,y=rect.top+rect.height/2;
   const hit=document.elementFromPoint(x,y);
   return Boolean(hit&&node.contains(hit));
  };
  return {
   scrollTop:document.getElementById('pauseScrollContent')?.scrollTop??0,
   settings:reachable('resetControlBindings'),paused:reachable('pauseTitle'),
   resume:reachable('resumeButton'),exit:reachable('pauseHomeButton'),
  };
 });
 assert.ok(measured.scrollTop>0,JSON.stringify(measured));
 assert.ok(measured.settings&&measured.paused&&measured.resume&&measured.exit,JSON.stringify(measured));
 console.log('PAUSE-SCROLL',JSON.stringify(measured));
}

async function run(){
 const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',port,'--strictPort','--base','/Xtank/'],{stdio:'ignore'});
 let browser;
 try{
  for(let i=0;;i++){
   if(server.exitCode!==null)throw Error('Vite preview exited');
   try{if((await fetch(url)).ok)break;}catch{}
   if(i===59)throw Error('Preview unavailable; build with npm run build:web first');
   await new Promise(r=>setTimeout(r,200));
  }
  browser=await chromium.launch({
   headless:true,executablePath:process.env.XTANK_CHROMIUM_EXECUTABLE||undefined,
   args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--disable-dev-shm-usage'],
  });
  const page=await browser.newPage({viewport:{width:1366,height:768}});
  await page.addInitScript(()=>localStorage.setItem('xtank_practice_gear_v1',JSON.stringify({
   slots:['radar_ping'],
  })));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.selectOption('#graphicsQuality','low');
  await page.selectOption('#roomCapacity','2');
  await page.locator('#startButton').click();
  await page.waitForFunction(()=>window.xtankDiagnostics?.().match?.tick>.4,null,{timeout:65000});
  await page.keyboard.press('Escape');
  await page.locator('#pauseBadge').waitFor({state:'visible'});
  const initialFocus=await page.evaluate(()=>document.activeElement?.id||document.activeElement?.tagName);
  await assertLocalPauseTabLoop(page);
  // Put the actual Resume action in focus even in the broken prior version,
  // so the result isolates the swallowed Space key from the missing focus.
  await page.locator('#resumeButton').focus();
  await page.keyboard.press('Space');
  try{await page.waitForFunction(()=>!window.xtankDiagnostics().paused,null,{timeout:3500});}catch{}
  const firstResume=await page.evaluate(()=>({paused:window.xtankDiagnostics().paused,focus:document.activeElement?.id||document.activeElement?.tagName}));
  console.log('PAUSE-KEYBOARD',JSON.stringify({initialFocus,afterSpace:firstResume}));
  assert.equal(firstResume.paused,false,'Space should activate focused Resume while paused');
  assert.equal(initialFocus,'resumeButton','opening menu should focus the resume action');
  const role=page.getByRole('dialog',{name:/暫停中/});
  await page.keyboard.press('Escape');
  await role.waitFor({state:'visible'});
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'fullscreenPause');
  await assertPauseActionsReachable(page);
  await page.keyboard.press('Escape');
  await role.waitFor({state:'hidden'});
  const itemKey=await page.evaluate(()=>window.xtankDiagnostics().controls.bindings.useItem);
  await page.keyboard.press(itemKey);
  await page.waitForFunction(()=>window.xtankDiagnostics().events.some(e=>e.type==='radar'&&e.id==='player'),null,{timeout:10000});
  console.log('PASS focus, Space resume, Tab navigation, Escape, and unchanged in-match item input:',itemKey);
  await assertNativeGraphicsRecovery(page,false);
  await page.close();

  const touch=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await touch.goto(url,{waitUntil:'domcontentloaded'});
  await touch.selectOption('#graphicsQuality','low');
  await touch.selectOption('#roomCapacity','2');
  await touch.locator('#startButton').tap();
  await touch.waitForFunction(()=>window.xtankDiagnostics?.().match?.tick>.4,null,{timeout:65000});
  await touch.locator('[data-touch="pause"]').tap();
  const menu=touch.getByRole('dialog',{name:/暫停中/});
  await menu.waitFor({state:'visible'});
  await assertLocalPauseTabLoop(touch);
  const tick=await touch.evaluate(()=>window.xtankDiagnostics().match.tick);
  await touch.waitForTimeout(300);
  assert.equal(await touch.evaluate(()=>window.xtankDiagnostics().match.tick),tick,'solo match remains paused');
  await assertPauseActionsReachable(touch);
  await menu.getByRole('button',{name:'繼續對戰'}).tap();
  await touch.waitForFunction(t=>!window.xtankDiagnostics().paused&&window.xtankDiagnostics().match.tick>t,tick);
  console.log('PASS touch Pause, real click Resume, and solo simulation freeze/resume');
  await assertNativeGraphicsRecovery(touch,true);
 }finally{if(browser)await browser.close();server.kill('SIGTERM');}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
