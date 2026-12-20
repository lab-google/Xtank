// Standalone local acceptance; it is not part of the Pages publication flow.
// Build first with npm run build:web, then run node scripts/web-touch-item-status.cjs.
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const port='4180',url='http://127.0.0.1:'+port+'/Xtank/?qa_guest=1';

async function main(){
  const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',port,'--strictPort','--base','/Xtank/'],{stdio:'ignore'});
  let browser;
  try{
    for(let i=0;;i++){
      if(server.exitCode!==null)throw Error('Vite preview exited');
      try{if((await fetch(url)).ok)break;}catch{}
      if(i===59)throw Error('Vite preview unavailable; run npm run build:web first');
      await new Promise(resolve=>setTimeout(resolve,200));
    }
    browser=await chromium.launch({
      headless:true,executablePath:process.env.XTANK_CHROMIUM_EXECUTABLE||undefined,
      args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--disable-dev-shm-usage'],
    });
    for(const [width,height] of [[844,390],[667,375]]){
      const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1});
      try{
        const errors=[];page.on('pageerror',e=>errors.push(e.message));
        await page.addInitScript(()=>localStorage.setItem('xtank_practice_gear_v1',JSON.stringify({
          slots:[null,null,null,null,null,null,'radar_ping'],
        })));
        await page.goto(url,{waitUntil:'domcontentloaded'});
        await page.selectOption('#graphicsQuality','low');
        await page.selectOption('#roomCapacity','2');
        await page.locator('#startButton').tap();
        await page.waitForFunction(()=>window.xtankDiagnostics?.().match?.tick>.4,null,{timeout:65000});
        const select=page.locator('#touchItemButton'),use=page.locator('#touchUseItem');
        assert.equal(await page.evaluate(()=>window.xtankDiagnostics().controls.selectedItem),7,
          'guest opening selects the stocked F7 without moving it or requiring a selection tap');
        assert.match(await select.innerText(),/7 雷達/);
        assert.equal(await use.isEnabled(),true);
        await select.tap();
        await page.waitForFunction(()=>window.xtankDiagnostics().controls.selectedItem===7&&
          document.querySelector('#touchItemState').textContent==='就緒 · ×999');
        await use.tap();
        await page.waitForFunction(()=>{
          const {match,events}=window.xtankDiagnostics();
          const stock=match.tanks[0].itemsRemaining.radar_ping;
          const status=document.querySelector('#touchItemState').textContent;
          return events.some(e=>e.type==='radar'&&e.id==='player')&&stock===998&&
            /^冷卻 \d+ 秒 · ×998$/u.test(status)&&document.querySelector('#touchUseItem').disabled;
        });
        // Cooldown refuses activation, but this part of the HUD must not
        // become a gesture target belonging to the 3D arena underneath it.
        const blocked=await use.boundingBox();
        const at=await page.evaluate(({x,y,width,height})=>
          document.elementFromPoint(x+width/2,y+height/2)?.id,blocked);
        assert.equal(at,'touchUseItem');
        const yaw=()=>page.evaluate(()=>window.xtankDiagnostics().view.yaw);
        const difference=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
        const client=await page.context().newCDPSession(page);
        async function swipe(x,y,direction,id){
          await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id}]});
          for(let i=1;i<=3;i++)await client.send('Input.dispatchTouchEvent',
            {type:'touchMove',touchPoints:[{x:x+22*i*direction,y,id}]});
          await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        }
        const before=await yaw();
        await swipe(blocked.x+blocked.width/2,blocked.y+blocked.height/2,-1,6);
        assert.ok(difference(before,await yaw())<.01,'swipe starting on cooldown cannot move the camera');
        assert.equal(await page.evaluate(()=>window.xtankDiagnostics().match.tanks[0].itemsRemaining.radar_ping),998);
        await swipe(width*.5,height*.40,1,7);
        assert.ok(difference(before,await yaw())>.2,'the same input starting on actual arena still aims');
        await client.detach();
        const state=await select.innerText(),rect=await select.boundingBox();
        assert.ok(rect&&rect.x>=0&&rect.x+rect.width<=width&&rect.y>height/2&&rect.y+rect.height<=height);
        assert.deepEqual(errors,[]);
        console.log('PASS',width+'×'+height,state.replace(/\n/g,' / '));
      }finally{await page.close();}
    }
  }finally{if(browser)await browser.close();server.kill('SIGTERM');}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
