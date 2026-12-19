'use strict';
// Standalone public-guest garage comparison, not a release condition.
const {spawn}=require('node:child_process'),{chromium}=require('playwright'),assert=require('node:assert/strict');
const port=process.env.XTANK_QA_PORT||'4265',url='http://127.0.0.1:'+port+'/Xtank/';
(async()=>{
 const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',port,'--strictPort','--base','/Xtank/'],{stdio:'ignore'});
 let browser;
 try{
  for(let n=0;;n++){try{if((await fetch(url)).ok)break}catch{}if(n>=60)throw Error('Build the web app first');await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch({headless:true,executablePath:process.env.XTANK_CHROMIUM_EXECUTABLE||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--disable-dev-shm-usage']});
  const result=[];
  for(const viewport of [{width:1366,height:768},{width:390,height:844}]){
   const mobile=viewport.width===390, p=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,reducedMotion:mobile?'reduce':'no-preference',deviceScaleFactor:1});
   p.setDefaultTimeout(55000);
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(url,{waitUntil:'domcontentloaded'});
   await p.locator('#xtankGuestContinue').click();
   await p.locator('#lobbyGameSettings').click();
   await p.locator('#graphicsQuality').selectOption('low');
   await p.locator('[data-view="battle"]').click();
   await p.locator('#hubGarageButton').click();
   await p.locator('#xtankGaragePreview select').waitFor();
   console.log(viewport.width+'px guest garage ready');
   const card=p.locator('[data-guest-tank="M"]'), rear=p.locator('#xtankGaragePreview button[data-preview-angle="rear"]');
   // Inspect an arbitrary body detail, including while changing vehicles.
   const root=p.locator('#xtankGaragePreview'),canvas=root.locator('canvas');
   // Read the actual preserved WebGL picture, not a compositor screenshot
   // that can stall indefinitely while software WebGL redraws the preview.
   const capture=async()=>{
    const image=await p.waitForFunction(async()=>{
     const node=document.querySelector('#xtankGaragePreview canvas');
     if(!node||node.width<100||node.height<100)return false;
     await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
     if(!node.isConnected||node.getContext('webgl2')?.isContextLost())return false;
     const png=node.toDataURL('image/png');
     return png.startsWith('data:image/png;base64,')&&png.length>2000?png:false;
    },null,{timeout:45000});
    return image.jsonValue();
   };
   const angle=root.getByRole('slider',{name:'模型水平角度'});
   const spin=root.getByRole('button',{name:'自動旋轉'});
   assert.equal(await spin.getAttribute('aria-pressed'),String(!mobile));
   await root.locator('select').selectOption('D');
   assert.equal(await p.locator('#tankSelect').inputValue(),'X','comparison must not silently change the next tank');
   await p.locator('#xtankGuestUsePreview').click();
   assert.equal(await p.locator('#tankSelect').inputValue(),'D','applying the preview must change the next tank');
   await root.locator('select').selectOption('S');
   assert.equal(await p.locator('#tankSelect').inputValue(),'D','subsequent comparisons must preserve that choice');
   await root.locator('select').selectOption('D');
   await rear.click();
   assert.equal(await angle.inputValue(),'180');
   const before=await capture();
   await canvas.scrollIntoViewIfNeeded();
   const box=await canvas.boundingBox(),sx=box.x+box.width*.40,sy=box.y+box.height*.50;
   if(mobile){
    const cdp=await p.context().newCDPSession(p);
    for(const [type,x] of [['touchStart',sx],['touchMove',sx+18],['touchMove',sx+48],['touchEnd',0]]){
     await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:sy}]});
    }
   }else{
    await p.mouse.move(sx,sy);await p.mouse.down();await p.mouse.move(sx+48,sy,{steps:4});await p.mouse.up();
   }
   await p.waitForFunction(()=>document.querySelector('#xtankGaragePreview input[type=range]').value!=='180');
   const held=await angle.inputValue();
   assert.equal(await spin.getAttribute('aria-pressed'),'false');
   assert.equal(await rear.getAttribute('aria-pressed'),'false');
   const after=await capture();
   assert.notDeepEqual(after,before,'actual D model changed after the drag');
   await p.waitForTimeout(450);
   assert.deepEqual(await capture(),after,'released D model stays visibly still');
   await card.click();
   assert.equal(await angle.inputValue(),held,'custom comparison angle survives selecting a card');
   await angle.focus();await p.keyboard.press('ArrowRight');
   assert.equal(Number(await angle.inputValue()),Number(held)+1);
   const manual=await angle.inputValue();
   await spin.click();
   await p.waitForFunction(value=>document.querySelector('#xtankGaragePreview input[type=range]').value!==value,manual);
   await spin.click();
   const paused=await angle.inputValue();await p.waitForTimeout(400);
   assert.equal(await angle.inputValue(),paused,'spin toggle pauses without jumping');
   if(mobile){await rear.tap();}
   else{await rear.focus();await p.keyboard.press('Enter');}
   await p.locator('#xtankGaragePreview select').selectOption('D');
   assert.equal(await rear.getAttribute('aria-pressed'),'true','native preview selection is the comparison baseline');
   await p.evaluate(()=>{window.qaGarageCanvas=document.querySelector('#xtankGaragePreview canvas');});
   if(mobile)await card.tap();
   else{await card.focus();await p.keyboard.press('Enter');}
   await p.waitForFunction(()=>document.querySelector('#tankSelect').value==='M');
   const comparison=await p.evaluate(()=>{
    const r=document.getElementById('xtankGaragePreview'),v=r.querySelector('canvas');
    return {angle:r.dataset.previewAngle||null,pressed:r.querySelector('button[data-preview-angle="rear"]').getAttribute('aria-pressed'),
      selector:r.querySelector('select').value,focused:document.activeElement?.dataset.guestTank||null,
      sameCanvas:v===window.qaGarageCanvas,canvasCount:r.querySelectorAll('canvas').length,
      vwidth:v.width,vheight:v.height};
   });
   await p.locator('#xtankAccountClose').click();
   await p.locator('#hubGarageButton').click();
   await p.locator('#xtankGaragePreview select').waitFor();
   const reset=await p.evaluate(()=>{
    const r=document.getElementById('xtankGaragePreview');
    return {angle:r.dataset.previewAngle||null,selector:r.querySelector('select').value,
      oldCanvasConnected:window.qaGarageCanvas.isConnected,count:r.querySelectorAll('canvas').length};
   });
   console.log(viewport.width+'px preview, compare, explicit selection, and reopen passed');
   await p.locator('#xtankAccountClose').click();
   await p.locator('[data-mode="TDM"]').click();
   await p.locator('#lobbyCreateToggle').click();
   await p.locator('#roomCapacity').selectOption('2');
   await p.locator('#makeRoomButton').click();
   await p.locator('#localRoomSeats .local-seat').first().waitFor();
   await p.locator('#startButton').click();
   await p.waitForFunction(()=>window.xtankDiagnostics()?.match?.tick>.3);
   const played=await p.evaluate(()=>window.xtankDiagnostics().match.tanks.find(t=>t.id==='player').kind);
   // Reload after an actual match: a comparison is not a save, while an
   // explicitly selected guest type must still drive the next real battle.
   await p.reload({waitUntil:'domcontentloaded'});
   await p.locator('#xtankGuestContinue').click();
   await p.locator('#lobbyVehicleName').filter({hasText:'M-TANK'}).waitFor();
   await p.locator('#hubGarageButton').click();
   await p.locator('#xtankGaragePreview select').waitFor();
   assert.match(await p.locator('#xtankGuestActiveTank').innerText(),/M-TANK/);
   await p.locator('#xtankGaragePreview select').selectOption('S');
   assert.match(await p.locator('#xtankGuestActiveTank').innerText(),/M-TANK/);
   await p.locator('#xtankGuestGaragePractice').click();
   await p.waitForFunction(()=>window.xtankDiagnostics()?.match?.tick>.3);
   const replayed=await p.evaluate(()=>window.xtankDiagnostics().match.tanks.find(t=>t.id==='player').kind);
   assert.equal(await p.evaluate(()=>localStorage.getItem('xtank_auth_session_v1')),null);
   assert.deepEqual(errors,[]);
   result.push({width:viewport.width,comparison,reset,played,replayed});
   console.log(viewport.width+'px actual battle tanks '+played+' → '+replayed+' after reload');
   await p.close();
  }
  console.log(JSON.stringify(result));
  for(const {width,comparison,reset,played,replayed} of result){
   assert.equal(comparison.angle,'rear');assert.equal(comparison.pressed,'true');
   assert.equal(comparison.selector,'M');assert.equal(comparison.sameCanvas,true);assert.equal(comparison.canvasCount,1);
   assert.ok(comparison.vwidth>100&&comparison.vheight>100);
   if(width===1366)assert.equal(comparison.focused,'M');
   assert.deepEqual(reset,{angle:null,selector:'M',oldCanvasConnected:false,count:1});
   assert.equal(played,'M');assert.equal(replayed,'M');
  }
  console.log('PASS fixed angle, guest keyboard focus, one unchanged canvas, normal reopen reset and actual tank in play across reload');
 }finally{await browser?.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
