// Run against a local XTANK dev/preview server. No account or external API calls.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {mkdir}=require('node:fs/promises');
const path=require('node:path');
(async()=>{
 const url=new URL(process.argv[2]||'http://127.0.0.1:5173/');
 assert.ok(['127.0.0.1','localhost','[::1]'].includes(url.hostname),'local acceptance only');
 const dir=process.argv[3],browser=await chromium.launch({executablePath:process.env.XTANK_CHROMIUM_EXECUTABLE,
   args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  for(const [width,height] of [[844,390],[1366,768]]){
   const ctx=await browser.newContext({viewport:{width,height},hasTouch:width===844,isMobile:width===844});
   try{
    await ctx.route(/^https?:/,r=>new URL(r.request().url()).origin===url.origin?r.continue():r.abort());
    await ctx.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage denied','SecurityError');}}));
    const page=await ctx.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.locator('#xtankGuestContinue').click();
    await page.locator('#hubEquipmentButton').click();
    const gear=page.locator('#xtankGuestGearForm'),weapon=gear.locator('[name="weapon"]');
    await weapon.selectOption({index:1});const draft=await weapon.inputValue();
    await gear.locator('[type="submit"]').click();
    assert.match(await page.locator('#xtankAccountStatus').innerText(),/無法儲存/);
    assert.equal(await weapon.inputValue(),draft);
    await page.locator('#xtankAccountClose').click();
    await page.locator('#lobbyQuickStart').click();
    await page.waitForFunction(()=>window.xtankDiagnostics?.().match?.tick>.25,null,{timeout:60000});
    assert.equal(await page.evaluate(()=>xtankDiagnostics().graphics.quality),'balanced');
    assert.deepEqual(errors,[]);
    if(dir){await mkdir(dir,{recursive:true});await page.screenshot({path:path.join(dir,'xt1550-storage-'+width+'.png')});}
    console.log('PASS denied localStorage: genuine guest gear rejection and AI practice',width,height);
   }finally{await ctx.close();}
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
