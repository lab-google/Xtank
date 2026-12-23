// Standalone local acceptance. Build with npm run build:web before running.
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const port=process.env.XTANK_QA_PORT||'4188';
const url='http://127.0.0.1:'+port+'/Xtank/?qa_guest=1';

async function run(){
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
    const requested=process.env.XTANK_QA_SIZE;
    const sizes=requested?[requested.split('x').map(Number)]:[[568,320],[667,375],[844,390],[960,600]];
    for(const [width,height] of sizes){
      assert.ok(width>height,"mobile combat acceptance requires landscape");
      const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1});
      try{
        const errors=[];page.on('pageerror',e=>errors.push(e.message));
        await page.goto(url,{waitUntil:'domcontentloaded'});
        await page.selectOption('#graphicsQuality','low');
        await page.selectOption('#roomCapacity','2');
        await page.locator('#startButton').tap();
        await page.waitForFunction(()=>window.xtankDiagnostics?.().match?.tick>.4,null,{timeout:65000});
        const layout=await page.evaluate(()=>{
          const rects=s=>[...document.querySelectorAll(s)].map(n=>({name:n.id||n.dataset.touch||n.textContent,rect:n.getBoundingClientRect().toJSON()})).filter(e=>e.rect.width>0&&e.rect.height>0);
          const panels=rects('.classic-hud-health'),buttons=rects('#touchControls button');
          const weapon=rects('#weaponList .slot.selected'),aim=rects('#aimReticle');
          const sides=rects('.classic-hud-wing'),rails=rects('.touch-pad,.touch-actions');
          const railGap=Math.min(...rails.map(({rect})=>rect.top))-Math.max(...sides.map(({rect})=>rect.bottom));
          const overlaps=panels.flatMap(p=>[...buttons,...weapon,...aim].map(b=>{
            const a=p.rect,c=b.rect;
            const w=Math.min(a.right,c.right)-Math.max(a.left,c.left);
            const h=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top);
            return {meter:p.name,against:b.name,w,h};
          }).filter(o=>o.w>1&&o.h>1));
          return {panels,buttons,weapon,aim,railGap,overlaps,selector:getComputedStyle(document.querySelector('#hud')).display};
        });
        console.log('LAYOUT',width+'×'+height,'panel overlaps',JSON.stringify(layout.overlaps));
        assert.deepEqual(layout.overlaps,[],'HP/shield must not overlap any control, selected weapon or aim');
        assert.notEqual(layout.selector,'none','landscape combat HUD remains visible');
        assert.equal(layout.panels.length,2);
        assert.equal(layout.aim.length,1,'aim remains visible');
        if(height>450)assert.ok(layout.railGap>=8,'both side instruments stay above the touch rails: '+layout.railGap);
        assert.equal(await page.locator('#weaponList').isVisible(),false,'desktop weapon strip cannot obscure landscape touch aim');
        assert.equal(await page.locator('#itemList').isVisible(),false,'desktop item strip cannot obscure landscape touch aim');
        if(width>=480){
          const client=await page.context().newCDPSession(page);
          if(width>=540){
            const sight=await page.evaluate(()=>{
              const state=xtankDiagnostics(),pilot=state.screen.find(m=>m.id==='player');
              const rail=document.querySelector('.touch-actions');
              const point={x:Math.floor(pilot.x+23),y:Math.floor(pilot.y+6)};
              return {point,yaw:state.view.yaw,weapon:state.controls.selectedWeapon,
                gap:rail.getBoundingClientRect().left-pilot.x,
                actionWidths:[...rail.querySelectorAll('button')].map(button=>button.getBoundingClientRect().width),
                target:document.elementFromPoint(point.x,point.y)?.tagName};
            });
            assert.equal(sight.target,'CANVAS','the player-side steering gesture must hit canvas, not a thumb action');
            assert.ok(sight.gap>=46,'reserve a clear lane beside the player chassis: '+sight.gap);
            assert.ok(sight.actionWidths.every(w=>w>=48),'keeping aim clear cannot shrink the four-column actions below 48 CSS px');
            await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[sight.point]});
            try{
              for(const step of [12,25,38,49])await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:sight.point.x-step,y:sight.point.y}]});
            }finally{await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
            const after=await page.evaluate(()=>{const d=xtankDiagnostics();return {yaw:d.view.yaw,weapon:d.controls.selectedWeapon,paused:d.paused};});
            assert.ok(Math.atan2(Math.sin(after.yaw-sight.yaw),Math.cos(after.yaw-sight.yaw))>.23,'the normal canvas path turns the view');
            assert.equal(after.weapon,sight.weapon,'the same swipe must not activate any thumb action');
            assert.equal(after.paused,false);
            console.log('PILOT LANE',width+'×'+height,'clearance',sight.gap,'minimum action',Math.min(...sight.actionWidths));
          }
          const skill=page.locator('#touchAbilityButton');
          const bounds=await skill.boundingBox();
          const point={x:Math.ceil(bounds.x)+8,y:Math.round(bounds.y+bounds.height/2)};
          const actions=()=>page.locator('.touch-actions button').evaluateAll(buttons=>
            buttons.map(button=>button.getBoundingClientRect().toJSON()));
          const grid=await actions();
          const pulse=async id=>{
            await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...point,id}]});
            await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
          };
          await pulse(41);
          await page.waitForFunction(()=>document.getElementById('touchAbilityButton').getAttribute('aria-pressed')==='true'&&
            document.getElementById('touchItemState').textContent==='就緒 · ×999');
          assert.deepEqual(await actions(),grid,'a live availability label must not move any neighboring touch target');
          await pulse(42);
          await page.waitForFunction(()=>document.getElementById('touchAbilityButton').getAttribute('aria-pressed')==='false'&&
            xtankDiagnostics().match.tanks[0].abilityTime===0);
          assert.equal(await page.evaluate(()=>xtankDiagnostics().match.tanks[0].itemsRemaining.repair),999,
            'two taps on one stable skill target must not spend the adjacent repair');
          await page.locator('#touchUseItem').tap();
          await page.waitForFunction(()=>/^冷卻/.test(document.getElementById('touchItemState').textContent));
          assert.equal(await page.evaluate(()=>xtankDiagnostics().match.tanks[0].itemsRemaining.repair),998);
          assert.deepEqual(await actions(),grid,'repair cooldown and stock must not move any touch target');
          const status=page.locator('#touchItemState');
          assert(await status.evaluate(item=>item.scrollWidth<=item.clientWidth+1),'the compact label still fits its own column');
          await client.detach();
        }
        await page.locator('#touchWeaponPickerOpen').tap();
        await page.locator('#touchWeaponPicker').waitFor({state:'visible'});
        const picker=page.locator('#touchWeaponPicker');
        const end=page.locator('#touchWeaponPickerChoices [data-weapon-slot="6"]:enabled');
        const weaponKey=await end.getAttribute('data-weapon-key');
        assert.ok(weaponKey);
        if(height>=350&&height<=450&&width>=540){
          const fitted=await picker.evaluate(dialog=>{
            const rows=[...dialog.querySelectorAll('[data-weapon-slot]')];
            const list=dialog.querySelector('#touchWeaponPickerChoices');
            const bounds=list.getBoundingClientRect();
            return rows.length===7&&rows.every(row=>{
              const rect=row.getBoundingClientRect();
              return rect.height>=44&&rect.top>=bounds.top&&rect.bottom<=bounds.bottom;
            })&&list.scrollHeight<=list.clientHeight+1;
          });
          assert.equal(fitted,true,'all seven original choices fit in one landscape view with 44px minimum buttons');
        }
        await end.tap();
        await page.locator('#touchWeaponPicker').waitFor({state:'hidden'});
        await page.waitForFunction(weapon=>window.xtankDiagnostics().match.tanks[0].weapon===weapon,weaponKey);
        await page.locator('#touchWeaponPickerOpen').tap();
        await picker.waitFor({state:'visible'});
        assert.equal(await end.getAttribute('aria-pressed'),'true');
        assert.equal(await end.evaluate(node=>document.activeElement===node),true);
        await page.locator('#touchWeaponPickerClose').tap();
        await picker.waitFor({state:'hidden'});
        const initialItem=await page.evaluate(()=>window.xtankDiagnostics().controls.selectedItem);
        await page.locator('#touchItemButton').tap();
        await page.waitForFunction(index=>window.xtankDiagnostics().controls.selectedItem!==index,initialItem);
        assert.deepEqual(layout.buttons.map(({name})=>name).sort(),[
          'forward','left','backward','right','weapon','touchUseItem','touchAbilityButton',
          'fire','pause','touchCameraButton','touchItemButton','touchWeaponPickerOpen',
        ].sort(),'landscape keeps all first-class touch controls, including direct weapon selection');
        for(const {name,rect} of layout.buttons){
          const direction=['forward','left','backward','right'].includes(name);
          const minWidth=direction&&height<=450?42:44;
          const minHeight=direction?42:38;
          assert.ok(rect.width>=minWidth&&rect.height>=minHeight&&rect.left>=0&&rect.right<=width+1&&rect.top>=0&&rect.bottom<=height+1,
            name+' must stay in bounds and usable: '+JSON.stringify(rect));
        }
        await page.locator('#touchCameraButton').tap();
        await page.waitForFunction(()=>window.xtankDiagnostics().view.mode===4);
        await page.locator('#touchCameraButton').tap();
        await page.waitForFunction(()=>window.xtankDiagnostics().view.mode===2);
        const forward=page.getByRole('button',{name:'前進'});
        const center=rect=>({x:rect.x+rect.width/2,y:rect.y+rect.height/2});
        const point=center(await forward.boundingBox());
        const left=center(await page.getByRole('button',{name:'左移'}).boundingBox());
        const initial=await page.evaluate(()=>{const p=window.xtankDiagnostics().match.tanks[0];return {x:p.x,z:p.z};});
        const touch=await page.context().newCDPSession(page);
        await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
        try{
          await page.waitForFunction(({x,z})=>{const p=window.xtankDiagnostics().match.tanks[0];return Math.hypot(p.x-x,p.z-z)>.2;},initial,{timeout:20000});
          await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[left]});
          await page.waitForFunction(()=>document.querySelector('.touch-pad button.pressed')?.dataset.touch==='left');
          assert.equal(await page.locator('.touch-pad button.pressed').count(),1);
          await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:point.x,y:left.y}]});
          await page.waitForFunction(()=>!document.querySelector('.touch-pad button.pressed'));
        }
        finally{await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
        assert.deepEqual(errors,[]);
        console.log('PASS',width+'×'+height,'HP/shield clear; all 12 controls in bounds; aim, equipment selection, camera, Forward and no-lift direction slide work');
      }finally{await page.close();}
    }
  }finally{if(browser)await browser.close();server.kill('SIGTERM');}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
