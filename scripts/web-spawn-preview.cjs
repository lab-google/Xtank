'use strict';
// Public guest workflows against the real local production build. This is
// independent browser acceptance, not part of the Pages deployment workflow.
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const port=process.env.XTANK_QA_PORT||'4245';
const url='http://127.0.0.1:'+port+'/Xtank/';

async function run(){
 let browser,server;
 try{
  server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',port,'--strictPort','--base','/Xtank/'],{stdio:'ignore'});
  for(let attempt=0;;attempt++){
   try{if((await fetch(url)).ok)break;}catch{}
   if(attempt===60)throw Error('Build the web app before running this check');
   await new Promise(resolve=>setTimeout(resolve,200));
  }
  browser=await chromium.launch({
   ...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),
   args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--disable-dev-shm-usage']
  });
  for(const viewport of [{width:1366,height:768},{width:844,height:390}]){
   for(const [mapId,mode,capacity,teams,swapSeat] of [['desk','TDM',2,2,2],['desk','TDM',8,2,5],['chess','TDM',4,4,4],['chess','TDM',8,8,8],['circuit','FLAG_HOLD',4,2,3],['circuit','FLAG_HOLD',8,2,5]]){
    const page=await browser.newPage({viewport,isMobile:viewport.width===844,hasTouch:viewport.width===844});
    const $=selector=>page.locator(selector);
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=>{
     const proto=CanvasRenderingContext2D.prototype,fill=proto.fillRect,text=proto.fillText;
     window.qaSpawnLabels=[];
     proto.fillRect=function(x,y,w,h){
      const m=this.getTransform();
      if(this.canvas.id==='mapPreview'&&x===0&&y===0&&w*m.a===this.canvas.width&&h*m.d===this.canvas.height)window.qaSpawnLabels=[];
      return fill.apply(this,arguments);
     };
     proto.fillText=function(label,x,y){
      if(this.canvas.id==='mapPreview'&&/^[1-8]$/.test(String(label))){
       const point=this.getTransform().transformPoint({x,y});
       window.qaSpawnLabels.push([String(label),point.x,point.y]);
      }
      return text.apply(this,arguments);
     };
     document.addEventListener('click',event=>{
      if(!event.target.closest('#startButton'))return;
      const m=window.xtankDiagnostics()?.match;
      if(m&&m.tick===0)window.qaInitialSpawn={mode:m.mode,mapId:m.mapId,
       tanks:m.tanks.map(({id,x,z,team,kind})=>({id,x,z,team,kind}))};
     });
    });
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await $('#xtankGuestContinue').click();await $('#lobbyGameSettings').click();await $('#graphicsQuality').selectOption('low');await $('[data-view=battle]').click();await $('[data-mode="'+mode+'"]').click();
    await $('#mapSelect').selectOption(mapId);
    const inspect=()=>$('#mapPreview').evaluate(canvas=>{
     const b=canvas.getBoundingClientRect(),legend=document.getElementById('mapPreviewOwnLegend');
     const width=canvas.width,height=canvas.height,data=canvas.getContext('2d').getImageData(0,0,width,height).data;
     let n=0,x=0,y=0;
     for(let i=0;i<data.length;i+=4){
      if(data[i]!==255||data[i+1]!==206||data[i+2]!==101)continue;
      n++;const pixel=i/4;x+=pixel%width;y+=Math.floor(pixel/width);
     }
     return {labels:window.qaSpawnLabels,w:width,h:height,own:n?[x/n,y/n]:null,
      ownLegend:legend.hidden?null:legend.textContent,legendId:legend.id,
      spawnLegend:document.getElementById('mapPreviewSpawnLegend').textContent,
      description:canvas.getAttribute('aria-describedby'),inRoom:!!canvas.closest('.lobby-local-room'),
      clipped:b.left<-1||b.right>innerWidth+1};
    });
    const quick=await inspect();
    assert.equal(quick.inRoom,false);assert.ok(quick.own&&quick.ownLegend);
    const scaleQuick=Math.min(quick.w,quick.h)/300,defaultOpening=(await import('../src/simulation.js')).initialTankLayout({mode,size:8}).seats[0];
    assert.ok(Math.hypot(quick.own[0]-(quick.w-300*scaleQuick)/2-defaultOpening.x*scaleQuick,
     quick.own[1]-(quick.h-300*scaleQuick)/2-defaultOpening.z*scaleQuick)<1);
    await $('#lobbyCreateToggle').click();await $('#modeSelect').selectOption(mode);await $('#lobbyRoomMapPicker').selectOption(mapId);await $('#roomCapacity').selectOption(String(capacity));
    if(mode==='TDM')await $('#roomTeamCount').selectOption(String(teams));
    if(mapId==='desk'&&capacity===2){
     // A typed address alone must not promise predetermined online spawns.
     // We only type and clear it here, never submit or make a connection.
     await $('#advancedNetworkSetup summary').click();
     await $('#serverAddress').fill('ws://127.0.0.1:4289');
     const network=await inspect();
     assert.equal(network.labels.length,0);assert.equal(network.own,null);assert.match(network.spawnLegend,/伺服器/);
     await $('#serverAddress').fill('');
    }
    await $('#makeRoomButton').click();await $('#localRoomSeats .local-seat').first().waitFor();
    const seat=i=>$('select[data-local-team="'+i+'"]');
    if(teams>2&&teams===capacity){
     await seat(1).selectOption('1');
     const missing=await inspect();
     assert.equal(missing.labels.length,0);assert.equal(missing.own,null);
     assert.equal(await $('#startButton').isEnabled(),false);
     assert.match(await $('#localTeamWarning').textContent(),/尚未分配：第1隊/);
     await seat(1).selectOption('0');
    }else await seat(2).selectOption('1'); // Deliberately preserve an uneven 3:5 or 1:3 room.
    await $('select[data-local-tank="2"]').selectOption('M');
    const readTeams=()=> $('select[data-local-team]').evaluateAll(group=>group.map(node=>+node.value));
    const initial=await readTeams(),countByTeam=a=>[...a].sort((a,b)=>a-b);
    const oldMarker=await inspect();
    assert.ok(oldMarker.inRoom&&oldMarker.ownLegend&&oldMarker.own);
    await $('#localTeamSwap summary').click();
    await $('#localSwapSecond').selectOption(String(swapSeat));await $('#localSwapApply').click();
    const next=await readTeams(),expected=[...initial];
    [expected[0],expected[swapSeat-1]]=[expected[swapSeat-1],expected[0]];
    assert.deepEqual(next,expected);assert.deepEqual(countByTeam(next),countByTeam(initial));
    const ready=await inspect();
    assert.ok(ready.inRoom&&ready.own&&ready.ownLegend&&!ready.clipped);
    assert.equal(ready.labels.length,capacity);
    assert.ok(ready.description.split(' ').includes(ready.legendId));
    if(teams===2)assert.ok(ready.own[0]>oldMarker.own[0],'both side-based modes move the gold marker across the map');
    else assert.ok(Math.hypot(ready.own[0]-oldMarker.own[0],ready.own[1]-oldMarker.own[1])<1,'multi-team starts are tied to seats, not team side');
    await $('#startButton').click();
    const live=await page.evaluate(()=>window.qaInitialSpawn);
    assert.ok(live,'observe the actual opening coordinates before the first frame of movement');
    assert.equal(live.mapId,mapId);assert.equal(live.mode,mode);
    assert.equal(live.tanks[1].kind,'M');assert.deepEqual(live.tanks.map(t=>t.team),next);
    const scale=Math.min(ready.w,ready.h)/300,xPad=(ready.w-300*scale)/2,yPad=(ready.h-300*scale)/2;
    for(const tank of live.tanks){
     const x=xPad+tank.x*scale,y=yPad+tank.z*scale;
     assert.ok(ready.labels.some(([label,px,py])=>label===String(tank.team+1)&&Math.hypot(px-x,py-y)<.01));
     if(tank.id==='player')assert.ok(Math.hypot(ready.own[0]-x,ready.own[1]-y)<1);
    }
    // Return the real map to its original lobby, without stale room marks.
    if(viewport.width===844)await $('[data-touch=pause]').tap();else await page.keyboard.press('Escape');
    await $('#pauseHomeButton').click();await $('#pauseLeaveConfirm').click();
    if(await $('#localRoomBack').isVisible())await $('#localRoomBack').click();
    await $('#lobbyQuickStart').waitFor();
    const after=await inspect();
    assert.equal(after.inRoom,false);assert.equal(after.ownLegend,quick.ownLegend);
    assert.ok(after.own&&Math.hypot(after.own[0]-quick.own[0],after.own[1]-quick.own[1])<1,'restored quick opening within 1 canvas pixel, not the last swapped room seat');
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({viewport:viewport.width,mapId,mode,capacity,teams,initial,next,own:live.tanks[0],pixels:ready.own}));
    await page.close();
   }
  }
  console.log('PASS: 12 public guest browser journeys for real room formations and launch coordinates');
 }finally{await browser?.close();server?.kill();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
