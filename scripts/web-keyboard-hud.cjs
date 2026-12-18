// Run against an XTANK build/preview URL with Playwright installed:
// node scripts/web-keyboard-hud.cjs http://127.0.0.1:4173/Xtank/
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');

(async()=>{
 const url=process.argv[2]||'http://127.0.0.1:4173/Xtank/';
 const browser=await chromium.launch({headless:true,executablePath:process.env.XTANK_CHROMIUM_EXECUTABLE,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage({viewport:{width:900,height:640}});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.locator('#xtankGuestContinue').click();
  await page.locator('#lobbyQuickStart').click({timeout:60000});
  await page.waitForFunction(()=>window.xtankDiagnostics()?.match?.tick>.25,null,{timeout:65000});
  const geometry=await page.evaluate(()=>{
   const bounds=selector=>Array.from(document.querySelectorAll(selector),el=>{
    const {left,top,right,bottom,width,height}=el.getBoundingClientRect();
    return {left,top,right,bottom,width,height,label:el.textContent.trim()};
   });
   return {meters:bounds('.classic-hud-wing'),weapons:bounds('#weaponList .slot'),
    items:bounds('#itemList .item-slot'),hint:bounds('#controlHint'),ability:bounds('#hudAbilityButton'),
    dock:bounds('.classic-weapon-console'),aim:bounds('#aimReticle')};
  });
  const overlap=(a,b)=>Math.min(a.right,b.right)>Math.max(a.left,b.left)&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top);
  const visible=(rects,count)=>{
   assert.equal(rects.length,count);
   assert.ok(rects.every(r=>r.width>0&&r.height>0&&r.left>=0&&r.right<=900&&r.top>=0&&r.bottom<=640),JSON.stringify(rects));
  };
  visible(geometry.meters,2);
  visible(geometry.weapons,7);visible(geometry.items,7);
  visible(geometry.hint,1);visible(geometry.ability,1);
  for(const meter of geometry.meters)for(const control of [...geometry.weapons,...geometry.items,...geometry.hint,...geometry.ability]){
   assert.ok(!overlap(meter,control),`meter covers ${control.label}`);
  }
  assert.ok(!overlap(geometry.dock[0],geometry.aim[0]),'the control dock must leave the aim clear');
  assert.deepEqual(errors,[]);
  console.log('PASS 900 × 640 guest battle: two meters, 7 weapons, 7 items, skill and keyboard help visible without overlap');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
