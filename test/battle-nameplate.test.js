import test from 'node:test';
import assert from 'node:assert/strict';
import {battleIdentity,fitOwnNameplate,plateWorldScale,tankLabelOccluded} from '../src/battle-nameplate.js';
test('relative colors work regardless of team assignment, FFA and spectators',()=>{
 const me={id:'player',team:1},ally={id:'a',team:1},enemy={id:'b',team:0};
 assert.equal(battleIdentity(me,me,'TDM').kind,'self');
 assert.equal(battleIdentity(ally,me,'TDM').color,0x6cbaff);
 assert.equal(battleIdentity(enemy,me,'TDM').color,0xff646c);
 assert.equal(battleIdentity(ally,me,'FFA').kind,'enemy');
 assert.equal(battleIdentity(enemy,me,'TDM',true,0x123456).color,0x123456);
});
test('pixel dimensions are stable at arbitrary perspective distances',()=>{
 for(const distance of [3,15,60,150]){const s=plateWorldScale(distance,60,1080,208,50);assert.ok(Math.abs(s.width*1080/(2*distance*Math.tan(Math.PI/6))-208)<1e-8);assert.ok(Math.abs(s.height*1080/(2*distance*Math.tan(Math.PI/6))-50)<1e-8);}
 assert.equal(plateWorldScale(-1,60,1080,208,50),null);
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
