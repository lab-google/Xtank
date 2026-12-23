'use strict';
// Run against a built local site: XTANK_QA_URL=http://127.0.0.1:4173/Xtank/ node scripts/web-local-pause-return.cjs
// Exercises real browser window minimization. Synthetic blur is not equivalent.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const site=process.env.XTANK_QA_URL||'http://127.0.0.1:4173/Xtank/';
 const desktopArgs=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--disable-dev-shm-usage'];
 // The headless shell in a serverless build needs its own matching native
 // launch flags. Desktop Chromium remains the default.
 const packaged=process.env.XTANK_HEADLESS_SHELL==='sparticuz'?(await import('@sparticuz/chromium')).default:null;
 const browser=await chromium.launch({headless:true,executablePath:process.env.XTANK_CHROMIUM_EXECUTABLE||undefined,
   args:packaged?[...packaged.args.filter(k=>k!=='--single-process'),'--num-raster-threads=1','--disable-dev-shm-usage']:desktopArgs});
 try{for(const [width,height] of [[667,375],[844,390],[1366,768]]){
  const p=await browser.newPage({viewport:{width,height},hasTouch:width<1000,isMobile:width<1000,deviceScaleFactor:1});
  try{
   await p.goto(site);const d=await p.context().newCDPSession(p);await d.send('Emulation.setFocusEmulationEnabled',{enabled:false});await p.locator('#xtankGuestContinue').click();await p.locator('#lobbyGameSettings').click();
   await p.locator('#graphicsQuality').selectOption('low');await p.locator('[data-view=battle]').click();await p.locator('[data-mode=TDM]').click();
   await p.locator('#quickPracticeBots').selectOption('1');await p.locator('#quickPracticeMinutes').selectOption('1');await p.locator('#lobbyQuickStart').click();
   await p.waitForFunction(()=>window.xtankDiagnostics()?.match?.tick>.5);
   const {windowId}=await d.send('Browser.getWindowForTarget');
   await p.evaluate(()=>{window.observedNativeBlur=false;window.addEventListener('blur',e=>{if(e.isTrusted&&e.target===window)window.observedNativeBlur=true;});});
   await d.send('Browser.setWindowBounds',{windowId,bounds:{windowState:'minimized'}});
   try{await new Promise(resolve=>setTimeout(resolve,600));}
   finally{await d.send('Browser.setWindowBounds',{windowId,bounds:{windowState:'normal'}});}
   await p.waitForFunction(()=>window.observedNativeBlur&&document.hasFocus(),null,{timeout:15000,polling:100});
   assert(await p.locator('#resumeButton').evaluate(e=>e===document.activeElement));
   assert.equal(await p.evaluate(()=>xtankDiagnostics().paused),true);
   await p.keyboard.press('Enter');await p.waitForFunction(()=>!xtankDiagnostics().paused);console.log('PASS',width,height,'native pause, focus, Enter resumes');
  }finally{await p.close();}
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
