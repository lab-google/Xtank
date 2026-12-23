'use strict';
// Ordinary guest paths: no qa_guest mode, simulation writes, or timing overrides.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
 const width=Number(process.env.XTANK_QA_WIDTH||1366),mobile=width===390||width===667||width===844;
 const base=process.env.XTANK_QA_URL||'http://127.0.0.1:4238/Xtank/';
 const remote=base.startsWith('https://lab-google.github.io/Xtank/');
 assert.ok(remote||/^http:\/\/127\.0\.0\.1:\d+\/Xtank\//.test(base));
 const old=process.env.XTANK_OLD_CREATE_FORM==='1',out=process.env.XTANK_QA_OUT||'test-results';
 fs.mkdirSync(out,{recursive:true});
 const launch={headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--disable-dev-shm-usage']};
 if(process.env.CHROMIUM_EXECUTABLE)launch.executablePath=process.env.CHROMIUM_EXECUTABLE;
 if(remote&&process.env.HTTPS_PROXY)launch.proxy={server:process.env.HTTPS_PROXY};
 const browser=await chromium.launch(launch);
 try{
  const page=await browser.newPage({viewport:mobile?{width:width===667?667:844,height:width===667?375:390}:{width,height:768},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block',
   ignoreHTTPSErrors:remote&&!!process.env.HTTPS_PROXY});
  page.setDefaultTimeout(45000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(base,{waitUntil:'domcontentloaded'});
  const continueBtn=page.locator('#xtankGuestContinue');
  mobile?await continueBtn.tap():await continueBtn.click();
  const open=page.locator('#lobbyCreateToggle'),build=page.locator('#makeRoomButton');
  const create=page.locator('.lobby-create'),mode=create.getByLabel('對戰模式'),map=create.getByLabel('對戰地圖');
  const flag=create.getByLabel('奪旗獲勝分數'),kills=create.getByLabel('先達擊殺數');
  await open.click();await create.waitFor({state:'visible'});
  await page.locator('#roomCapacity').selectOption('2');
  await create.getByLabel('建立房間名稱').fill('一分奪旗');
  assert.equal(await mode.isVisible(),!old);
  assert.equal(await map.isVisible(),!old);
  if(!old){
   // A mode change updates the room fields without overwriting Quick Play.
   await mode.selectOption('FLAG_HOLD');
   await flag.fill('1');
   await map.selectOption('chess');
   assert.equal(await page.locator('[data-mode="TDM"]').getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('#mapSelect').inputValue(),'desk');
   assert.ok(await page.locator('#lobbyQuickStart').isHidden());
   assert.match(await page.locator('#lobbyCreateMap #mapPreviewTitle').textContent(),/棋盤戰場/);
   await create.getByRole('button',{name:'返回',exact:true}).click();
   assert.ok(await page.locator('#lobbyQuickStart').isVisible());
   assert.match(await page.locator('.lobby-quick #mapPreviewTitle').textContent(),/巨型書桌/);
   assert.equal(await page.evaluate(()=>document.activeElement.dataset.mode),'TDM');
   await open.click();
   assert.equal(await mode.inputValue(),'TDM');assert.equal(await map.inputValue(),'desk');
   await mode.selectOption('FLAG_HOLD');await map.selectOption('chess');

   assert.equal(await flag.isVisible(),true);
   assert.equal(await kills.isVisible(),false);
   await mode.selectOption('TDM');assert.equal(await flag.isVisible(),false);assert.equal(await kills.isVisible(),true);
   const minutes=page.locator('#roomMinutes'),warning=page.locator('#lobbyCreateWarning');
   const waiting=page.locator('.lobby-local-room'),roomName=page.locator('#roomName');
   await minutes.fill('0');await build.click();
   assert.ok(await create.isVisible());assert.ok(await waiting.isHidden());
   assert.equal(await page.evaluate(()=>document.activeElement.id),'roomMinutes');
   assert.equal(await minutes.getAttribute('aria-describedby'),'lobbyCreateWarning');
   assert.match(await warning.innerText(),/1–60/);
   assert.equal(await roomName.inputValue(),'一分奪旗');assert.equal(await map.inputValue(),'chess');
   // Hidden TDM-only settings must not block a valid flag-match draft.
   await mode.selectOption('FLAG_HOLD');
   assert.equal(await flag.inputValue(),'1');assert.ok(await warning.isHidden());
   assert.equal(await minutes.getAttribute('aria-invalid'),null);
   await flag.fill('21');await build.click();
   assert.ok(await waiting.isHidden());
   assert.equal(await page.evaluate(()=>document.activeElement.id),'roomFlagTarget');
   assert.match(await warning.innerText(),/1–20/);
   await flag.fill('1');assert.ok(await warning.isHidden());
  }else{
   assert.equal(await flag.isVisible(),false);
   assert.equal(await kills.isVisible(),true);
  }
  const formText={mode:await mode.isVisible(),map:await map.isVisible(),flagTarget:await flag.isVisible()};
  await create.scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,'setup-'+width+'.png')});
  await build.click();const draft=page.locator('#localRoomInfo');
  assert.match(await draft.innerText(),old?/團隊人頭數.*30 擊殺/:/棋盤戰場.*奪旗.*先取得 1 旗分/);
  if(!old){
   assert.equal(await page.locator('#mapPreviewFlagLegend').isVisible(),true);
   const original=await draft.innerText();
   const team=page.locator('.lobby-local-room select[data-local-team]').first();
   const savedTeam=await team.inputValue(),close=page.locator('#lobbyCreateClose');
   await open.click();
   assert.equal(await close.innerText(),'返回原 AI 房間');
   assert.ok(await page.locator('#lobbyQuickStart').isHidden());
   await mode.selectOption('FLAG_HOLD');await flag.fill('21');await map.selectOption('desk');
   await build.click();
   assert.ok(await create.isVisible());
   assert.match(await page.locator('#lobbyCreateWarning').innerText(),/1–20/);
   await close.click();
   await page.locator('.lobby-local-room').waitFor({state:'visible'});
   assert.equal(await draft.innerText(),original);
   assert.equal(await team.inputValue(),savedTeam);
   assert.match(await page.locator('#mapPreviewTitle').innerText(),/棋盤戰場/);
  }
  await page.locator('#startButton').click();
  await page.waitForFunction(()=>window.xtankDiagnostics()?.match?.tick>.35);
  const observe=()=>page.evaluate(()=>{
   const {match,online}=window.xtankDiagnostics();return {mode:match.mode,map:match.mapId,target:match.target,tanks:match.tanks.length,time:match.time,online,scores:match.scores};
  });
  const info=await observe();console.log({width,formText,info});
  assert.equal(info.online,false);assert.equal(info.tanks,2);
  assert.deepEqual([info.mode,info.map,info.target],old?['TDM','desk',30]:['FLAG_HOLD','chess',1]);
  assert.equal(info.time===null,!old);
  await page.screenshot({path:path.join(out,'battle-'+width+'.png')});
  if(process.env.XTANK_QA_NATURAL==='1'&&!old){
   await page.locator('#resultMenu[open]').waitFor({state:'visible',timeout:220000});
   const result=await observe();assert.equal(Math.max(...result.scores),1);assert.equal(result.scores.reduce((a,b)=>a+b,0),1);
   assert.match(await page.locator('#resultTeamUnit').innerText(),/旗分/);
   assert.match(await page.locator('#resultTeamDetails').innerText(),/達到勝利目標 1 分/);
   console.log({width,finished:true,result});
   await page.screenshot({path:path.join(out,'result-'+width+'.png')});
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
