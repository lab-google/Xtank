import test from 'node:test';
import assert from 'node:assert/strict';
import {battleIdentity,fitOwnNameplate,contactPlateSightLift,plateLocalScale,tankLabelOccluded} from '../src/battle-nameplate.js';
test('relative colors work regardless of team assignment, FFA and spectators',()=>{
 const me={id:'player',team:1},ally={id:'a',team:1},enemy={id:'b',team:0};
 assert.equal(battleIdentity(me,me,'TDM').kind,'self');
 assert.equal(battleIdentity(ally,me,'TDM').color,0x6cbaff);
 assert.equal(battleIdentity(enemy,me,'TDM').color,0xff646c);
 assert.equal(battleIdentity(ally,me,'FFA').kind,'enemy');
 assert.equal(battleIdentity(enemy,me,'TDM',true,0x123456).color,0x123456);
});
test('pixel dimensions are stable at arbitrary perspective distances',()=>{
 for(const distance of [3,15,60,150]){const s=plateLocalScale(distance,60,1080,208,50);assert.ok(Math.abs(s.width*1080/(2*distance*Math.tan(Math.PI/6))-208)<1e-8);assert.ok(Math.abs(s.height*1080/(2*distance*Math.tan(Math.PI/6))-50)<1e-8);}
 assert.equal(plateLocalScale(-1,60,1080,208,50),null);
});
test('solid box and cylinder hide labels only on blocked camera rays',()=>{
 const camera={x:0,y:2,z:0},target={x:10,y:1,z:0};
 assert.equal(tankLabelOccluded(camera,target,[{type:'box',x1:4,x2:6,z1:-1,z2:1,height:3}]),true);
 assert.equal(tankLabelOccluded(camera,target,[{type:'box',x1:4,x2:6,z1:-1,z2:1,height:.2}]),false);
 assert.equal(tankLabelOccluded(camera,target,[{type:'circle',x:5,z:0,r:1,height:3}]),true);
 assert.equal(tankLabelOccluded(camera,target,[{type:'circle',x:5,z:5,r:1,height:3}]),false);
});

test('own nameplate has one compact line instead of crossing the active reticle',()=>{
 const phone667={left:316.5,right:350.5,top:170.5,bottom:204.5};
 const phone844={left:405,right:439,top:178,bottom:212};
 const a=fitOwnNameplate(333.5,225.4078242,208,phone667);
 const b=fitOwnNameplate(422,234.42413717,208,phone844);
 for(const [layout,anchor,sight] of [[a,225.4078242,phone667],[b,234.42413717,phone844]]){
  assert.equal(layout.compact,true);
  assert.equal(layout.width,168);
  assert(anchor-layout.height>=sight.bottom+3);
 }
 assert.equal(fitOwnNameplate(333.5,321,208,phone667).compact,false,'overhead need not shrink');
 assert.equal(fitOwnNameplate(333.5,205,208,phone667),null,'fallback does not put the own plate over the sight');
 assert.equal(fitOwnNameplate(600,205,208,phone667).compact,false,'off-sight pilot keeps full marker');
 assert.equal(fitOwnNameplate(333.5,205,208,null).compact,false,'without an active sight use the usual plate');
});

test('sight clearance must grow before an own marker is restored, without changing the world anchor',()=>{
 const aim={left:316.5,right:350.5,top:170.5,bottom:204.5},x=333.5;
 const hidden={mode:2,layout:'hidden'},compact={mode:2,layout:'compact'};
 assert.equal(fitOwnNameplate(x,224,208,aim,hidden,2),null,'a small oscillation cannot bring back a hidden marker');
 assert.equal(fitOwnNameplate(x,232,208,aim,hidden,2).compact,true,'enough clearance restores the compact marker');
 assert.equal(fitOwnNameplate(x,242,208,aim,compact,2).compact,true,'do not repeatedly expand near the full size threshold');
 assert.equal(fitOwnNameplate(x,249,208,aim,compact,2).compact,false,'expansion is safe once there is room');
 assert.equal(fitOwnNameplate(x,205,208,aim,compact,2),null,'shrinking the gap hides immediately, never over the sight');
 assert.equal(fitOwnNameplate(x,224,208,aim,hidden,3).compact,true,'switching cameras does not carry over the hidden state');
 assert.equal(fitOwnNameplate(x,242,208,aim,compact,3).compact,false,'switching to a clear view does not carry over the compact state');
});

test('an already visible battle card preserves size and bearing but clears the cockpit reticle',()=>{
 const aim={left:666,right:700,top:367,bottom:401},y=382.25667395965854;
 const lift=contactPlateSightLift(739.469,y,208,50,aim);
 assert.ok(lift>18&&lift<19);assert.equal(y-lift,aim.top-3);
 assert.equal(contactPlateSightLift(739.469,y,208,50,null),0);
 assert.equal(contactPlateSightLift(900,y,208,50,aim),0);
 assert.equal(contactPlateSightLift(739.469,500,208,50,aim),0);
 assert.equal(contactPlateSightLift(739.469,343,208,50,aim),0);
 assert.equal(contactPlateSightLift(700,400,208,50,aim),null,'reject a card that would detach');
});
test('side approach is continuous; every retained overlapping-X label clears the whole active sight',()=>{
 const a={left:316.5,right:350.5,top:170.5,bottom:204.5};
 const xs=[468.5,465.5,462.5,459.5,456.5,453.5];
 const lifts=xs.map(x=>contactPlateSightLift(x,183.5,208,50,a));
 for(let i=1;i<lifts.length;i++)assert.ok(lifts[i]>=lifts[i-1]&&lifts[i]-lifts[i-1]<=4.01);
 for(const x of [312,333,370,443])for(let y=150;y<300;y+=.5){
  const lift=contactPlateSightLift(x,y,208,50,a);
  if(lift!==null)assert.ok(y-lift<=a.top-3||y-lift-50>=a.bottom+3);
 }
 assert.equal(contactPlateSightLift(NaN,14,200,50,a),null);
 assert.equal(contactPlateSightLift(9,12,30,10,{left:3,right:12,top:8,bottom:18}),null);
});

test('rendered sprite columns project to the reserved pixels on every actual vehicle model',async()=>{
 const THREE=await import('three');
 const {createTankVisual,disposeTankVisual,TANK_VISUALS}=await import('../src/tank-visuals.js');
 for(const kind of Object.keys(TANK_VISUALS)){
  const model=createTankVisual(kind);
  const plate=new THREE.Sprite(),parent=new THREE.Vector3();
  try{
   model.add(plate);model.rotation.y=.74;model.getWorldScale(parent);
   for(const [cssWidth,cssHeight] of [[168,168*40/416],[208,34],[208,50]]){
    for(const depth of [3,26,112]){
     const fov=55,viewport=375,local=plateLocalScale(depth,fov,viewport,cssWidth,cssHeight,parent.x,parent.y);
     plate.scale.set(local.width,local.height,1);plate.updateWorldMatrix(true,false);
     // Actual modelMatrix column lengths, as used by Three.js SpriteMaterial.
     const m=plate.matrixWorld.elements,pixel=viewport/(2*depth*Math.tan(fov*Math.PI/360));
     assert.ok(Math.abs(Math.hypot(m[0],m[1],m[2])*pixel-cssWidth)<1e-6,kind+' width');
     assert.ok(Math.abs(Math.hypot(m[4],m[5],m[6])*pixel-cssHeight)<1e-6,kind+' height');
    }
   }
  }finally{model.remove(plate);plate.material.dispose();disposeTankVisual(model);}
 }
});
test('an unrenderable parent cannot produce an infinite label',()=>{
 assert.equal(plateLocalScale(5,60,375,168,16,0,1),null);
 assert.equal(plateLocalScale(5,60,375,168,16,1,NaN),null);
});
