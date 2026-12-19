'use strict';
// Test only public guest or matching preview using the real UI and real combat.
const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
 const width=Number(process.env.XTANK_QA_WIDTH||1366),touch=width===390||width===844,old=process.env.XTANK_OLD_ABILITY_BRIEF==='1';
 const url=process.env.XTANK_QA_URL||'http://127.0.0.1:4257/Xtank/';
 const out=process.env.XTANK_QA_OUT||'test-results',remote=url.startsWith('https://lab-google.github.io/Xtank/');
 assert.ok(remote||/^http:\/\/127\.0\.0\.1:\d+\/Xtank\//.test(url));
 fs.mkdirSync(out,{recursive:true});
 const options={headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--disable-dev-shm-usage']};
 if(process.env.CHROMIUM_EXECUTABLE)options.executablePath=process.env.CHROMIUM_EXECUTABLE;
 if(remote&&process.env.HTTPS_PROXY)options.proxy={server:process.env.HTTPS_PROXY};
 const browser=await chromium.launch(options);
 try{
  const p=await browser.newPage({viewport:touch?{width:844,height:390}:{width,height:768},isMobile:touch,hasTouch:touch,
    serviceWorkers:'block',ignoreHTTPSErrors:remote&&!!process.env.HTTPS_PROXY});
  p.setDefaultTimeout(45000);
  const errors=[];p.on('pageerror',error=>errors.push(error.message));
  const press=locator=>touch?locator.tap():locator.click();
  await p.goto(url,{waitUntil:'domcontentloaded'});
  await press(p.locator('#xtankGuestContinue'));
  const ability=p.locator(touch?'#touchAbilityButton':'#hudAbilityButton');
  const status=p.locator('#statusText');
  const garage=async kind=>{
   await press(p.locator('#hubGarageButton'));
   const card=p.locator('[data-guest-tank="'+kind+'"]');
   await card.waitFor({state:'visible'});
   const backup=await card.locator('..').innerText();
   await press(card);
   await p.locator('#xtankGuestActiveTank').filter({hasText:kind+'-TANK'}).waitFor({state:'visible'});
   await press(p.locator('#xtankAccountClose'));
   return backup;
  };
  const monitor=()=>p.evaluate(()=>{
   const d=window.xtankDiagnostics(),t=d.match?.tanks[0];
   return t?{kind:t.kind,hp:t.hp,shield:t.shield,active:t.abilityTime>0,tick:d.match.tick}:null;
  });
  async function flip(on){
   if(touch)await press(ability); else await p.keyboard.press('KeyE');
   await p.waitForFunction(on=>Boolean(window.xtankDiagnostics()?.match?.tanks[0]?.abilityTime>0)===on,on);
   await p.waitForFunction(({selector,expected})=>document.querySelector(selector)?.getAttribute('aria-pressed')===expected,{
    selector:touch?'#touchAbilityButton':'#hudAbilityButton',expected:String(on)
   });
  }
  const cases=[
   {kind:'S',raw:'invisible',name:'隱形',benefit:/隱藏.*視野.*雷達/},
   {kind:'M',raw:'accel',name:'加速',benefit:/提升移動速度/}
  ];
  for(const {kind,raw,name,benefit} of cases){
   const card=await garage(kind);
   assert.match(card,old?new RegExp(raw):new RegExp(name));
   await p.locator('#quickPracticeBots').selectOption('1');
   await press(p.locator('#lobbyQuickStart'));
   await p.waitForFunction(kind=>window.xtankDiagnostics()?.match?.tick>.35&&window.xtankDiagnostics().match.tanks[0].kind===kind,kind);
   const before=await monitor();
   const hudBefore={button:await ability.innerText(),status:await status.innerText()};
   assert.match(hudBefore.button,old?/技能/:new RegExp(name));
   if(!old){
    const full=await p.locator('#hudAbilityGuide').innerText();
    assert.match(full,benefit);assert.match(full,/每秒扣 2 能量/);
   }
   await flip(true);
   await p.waitForFunction(hp=>window.xtankDiagnostics()?.match?.tanks[0]?.hp<hp-1.5,before.hp);
   const during=await monitor();
   assert.equal(during.active,true);
   assert.equal(during.shield,before.shield);
   const hudActive={button:await ability.innerText(),status:await status.innerText()};
   assert.match(hudActive.button,old?/關技能|關閉/:new RegExp(name));
   if(!old)assert.match(hudActive.button,/關閉|已開啟/);
   else assert.doesNotMatch(hudActive.button,new RegExp(name));
   if(!old){
    const layout=await p.evaluate(()=>{
     const guide=document.querySelector('#hudAbilityGuide').getBoundingClientRect();
     const stats=document.querySelector('#hud .stats').getBoundingClientRect();
     const score=document.querySelector('#scoreText').getBoundingClientRect();
     const overlap=rect=>Math.max(0,Math.min(rect.right,score.right)-Math.max(rect.left,score.left))*
       Math.max(0,Math.min(rect.bottom,score.bottom)-Math.max(rect.top,score.top));
     return {overlap:overlap(stats),inside:guide.left>=0&&guide.right<=innerWidth&&guide.top>=0&&guide.bottom<=innerHeight};
    });
    assert.deepEqual(layout,{overlap:0,inside:true});
   }
   await p.screenshot({path:path.join(out,'active-'+kind+'-'+width+'.png')});
   await flip(false);
   const off=await monitor();
   await p.waitForFunction(tick=>window.xtankDiagnostics()?.match?.tick>tick+.65,off.tick);
   const final=await monitor();assert.equal(final.hp,off.hp);assert.equal(final.active,false);
   if(touch)await press(p.locator('[data-touch="pause"]')); else await p.keyboard.press('Escape');
   await press(p.locator('#pauseHomeButton'));
   await press(p.locator('#pauseLeaveConfirm'));
   await p.locator('#lobbyQuickStart').waitFor({state:'visible'});
   console.log({width,kind,card:card.split('\n').filter(t=>t.includes('技能')),hudBefore,hudActive,before,during,off,final});
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
