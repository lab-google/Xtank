'use strict';
// Start a real guest match after abandoning key capture; never change a signed-in profile.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const width=Number(process.env.XTANK_QA_WIDTH||1366),mobile=width===390||width===844,base=process.env.XTANK_QA_URL||'http://127.0.0.1:4189/Xtank/',remote=base.startsWith('https://lab-google.github.io/Xtank/');
 if(!remote&&!/^http:\/\/127\.0\.0\.1:\d+\/Xtank\//.test(base))throw Error('Expected XTANK Pages or the local preview');
 const baseline=process.env.XTANK_OLD_CAPTURE==='1',out=process.env.XTANK_QA_OUT||'test-results';
 fs.mkdirSync(out,{recursive:true});
 const opt={headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--disable-dev-shm-usage']};
 if(process.env.CHROMIUM_EXECUTABLE)opt.executablePath=process.env.CHROMIUM_EXECUTABLE;
 if(remote&&process.env.HTTPS_PROXY)opt.proxy={server:process.env.HTTPS_PROXY};
 const browser=await chromium.launch(opt);
 try{
  const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width,height:768},isMobile:mobile,hasTouch:mobile,
    serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(45000);
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.locator('#xtankGuestContinue').click();
  await page.locator('#lobbyGameSettings').click();if(!await page.locator('[data-binding-action="ability"]').isVisible())await page.locator('.control-settings summary').click();
  const control=action=>page.locator('[data-binding-action="'+action+'"]');
  await control('ability').click();assert.match(await control('ability').innerText(),/請按/);
  await page.locator('[data-view="battle"]').click();await page.locator('#quickPracticeBots').selectOption('1');
  await page.locator('#lobbyQuickStart').click();await page.waitForFunction(()=>window.xtankDiagnostics()?.match?.tick>.35);
  const diagnostics=()=>page.evaluate(()=>window.xtankDiagnostics());
  const start=await diagnostics();assert.equal(start.controls.bindings.ability,'KeyE');assert.equal(start.controls.bindings.forward,'KeyW');
  await page.keyboard.down('KeyW');await page.waitForTimeout(320);await page.keyboard.up('KeyW');
  const moved=await diagnostics(),after=moved.controls.bindings;
  console.log({width,before:[start.controls.bindings.forward,start.controls.bindings.ability],after:[after.forward,after.ability],
   displacement:Math.hypot(start.match.tanks[0].x-moved.match.tanks[0].x,start.match.tanks[0].z-moved.match.tanks[0].z)});
  assert.deepEqual([after.forward,after.ability],baseline?['KeyE','KeyW']:['KeyW','KeyE']);
  const displacement=Math.hypot(start.match.tanks[0].x-moved.match.tanks[0].x,start.match.tanks[0].z-moved.match.tanks[0].z);
  if(!baseline)assert.ok(displacement>.01,'the first W press actually moved the player');
  await page.keyboard.press('Escape');await page.locator('#pauseHomeButton').click();await page.locator('#pauseLeaveConfirm').click();
  await page.locator('#lobbyGameSettings').click();
  if(!await control('ability').isVisible())await page.locator('.control-settings summary').click();
  assert.equal(await control('ability').innerText(),baseline?'W':'E');
  await control('ability').scrollIntoViewIfNeeded();await page.screenshot({path:out+'/binding-'+width+'.png'});
  if(!baseline){
   // A same-control keyboard edit still works, even after capture previously ended.
   await control('ability').click();await page.keyboard.press('KeyZ');assert.equal(await control('ability').innerText(),'Z');
   // Collapsing by mouse and scrolling elsewhere must not consume/overwrite zoom.
   await control('zoomIn').click();await page.locator('.control-settings summary').click();
   await page.mouse.wheel(0,180);await page.locator('.control-settings summary').click();
   assert.match(await control('zoomIn').innerText(),/滾輪上/);
   await page.reload();await page.locator('#xtankGuestContinue').click();await page.locator('#lobbyGameSettings').click();
   if(!await control('ability').isVisible())await page.locator('.control-settings summary').click();assert.equal(await control('ability').innerText(),'Z');
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
