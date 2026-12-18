'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

(async()=>{
 const port=process.env.XTANK_QA_PORT||'4264';
 const url='http://127.0.0.1:'+port+'/Xtank/?qa_guest=1';
 const evidenceDir=process.env.XTANK_ABILITY_EVIDENCE_DIR;
 if(evidenceDir)fs.mkdirSync(evidenceDir,{recursive:true});
 const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',port,'--strictPort','--base','/Xtank/'],{stdio:'ignore'});
 let browser;
 try{
  for(let i=0;;i++){
   try{if((await fetch(url)).ok)break;}catch{}
   if(i===59)throw Error('Build the web app before running this test');
   await new Promise(resolve=>setTimeout(resolve,250));
  }
  browser=await chromium.launch({headless:true,executablePath:process.env.XTANK_CHROMIUM_EXECUTABLE,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-compositing','--disable-dev-shm-usage']});
  const errors=[];
  for(const mobile of [true,false]){
   const view=mobile?'390':'1366';
   const page=await browser.newPage(mobile?{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}:{viewport:{width:1366,height:768}});
   page.on('pageerror',error=>errors.push(error.message));
   await page.goto(url,{waitUntil:'domcontentloaded'});
   await page.selectOption('#graphicsQuality','low');
   await page.selectOption('#tankSelect','S');
   await page.selectOption('#roomCapacity','2');
   if(mobile)await page.locator('#startButton').tap();
   else await page.locator('#startButton').click();
   await page.waitForFunction(()=>window.xtankDiagnostics?.().match?.tick>.25);
   const id=mobile?'touchAbilityButton':'hudAbilityButton';
   const button=page.locator('#'+id);
   assert.equal(await button.isVisible(),true);
   assert.equal(await button.isEnabled(),true);
   assert.equal(await button.getAttribute('aria-pressed'),'false');
   if(mobile)assert.equal(await button.getAttribute('aria-label'),'隱形，開啟');
   const getTank=()=>page.evaluate(()=>window.xtankDiagnostics().match.tanks[0]);
   const before=await getTank();
   const waitActive=active=>page.waitForFunction(({id,active})=>{
    const t=window.xtankDiagnostics().match.tanks[0];
    return t.alive&&(t.abilityTime>0)===active&&t.abilityCooldown===0&&
     document.getElementById(id).getAttribute('aria-pressed')===String(active);
   },{id,active});
   const screenshot=name=>evidenceDir&&page.screenshot({path:path.join(evidenceDir,view+'-'+name+'.png'),timeout:20000,animations:'disabled'});
   if(mobile)await button.tap();
   else await page.keyboard.press('e');
   await waitActive(true);
   await page.waitForFunction(hp=>window.xtankDiagnostics().match.tanks[0].hp<hp,before.hp);
   if(mobile)assert.equal(await button.getAttribute('aria-label'),'隱形，關閉');
   await screenshot('enabled');
   if(mobile)await button.tap();
   else await button.press('Space'); // native control, not a shot
   await waitActive(false);
   if(mobile)assert.equal(await button.getAttribute('aria-label'),'隱形，開啟');
   assert.equal(await page.evaluate(()=>window.xtankDiagnostics().events.some(e=>e.type==='fire'&&e.owner==='player')),false);
   await screenshot('off');
   if(mobile)await button.tap();
   else await page.keyboard.press('e');
   await waitActive(true);
   if(mobile){
    const startTick=await page.evaluate(()=>window.xtankDiagnostics().match.tick);
    await page.waitForFunction(tick=>window.xtankDiagnostics().match.tick>=tick+7,startTick,{timeout:90000});
    assert.equal(await button.getAttribute('aria-pressed'),'true','no six-second timer');
    // Reach real exhaustion without injecting clock, energy or simulation state.
    await page.waitForFunction(()=>{
     const t=window.xtankDiagnostics().match.tanks[0],button=document.getElementById('touchAbilityButton');
     return t.alive&&t.hp===1&&t.abilityTime===0&&button.disabled&&button.getAttribute('aria-label')==='隱形，能量不足';
    },null,{timeout:150000});
    assert.equal(await button.getAttribute('aria-pressed'),'false');
    await screenshot('energy-low');
   }
   await page.close();
   console.log(view+': skill input, HUD state, no cooldown and immediate reactivation passed'+(mobile?'; continued past six seconds and disabled naturally at minimum energy':''));
  }
  assert.deepEqual(errors,[]);
 }finally{
  if(browser)await browser.close();
  server.kill('SIGTERM');
 }
})().catch(error=>{console.error(error);process.exitCode=1});
