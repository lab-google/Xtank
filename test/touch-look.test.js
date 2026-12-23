import test from 'node:test';
import assert from 'node:assert/strict';
import {TouchLookTracker} from '../src/touch-look.js';
import {normalizeAimYaw} from '../src/camera-presets.js';
test('one canvas finger emits incremental look deltas, ignores unrelated controls and does not zoom',()=>{
 const look=new TouchLookTracker();
 assert.equal(look.begin(4,100,32),true);
 assert.equal(look.begin(4,130,37),false);
 assert.equal(look.move(5,560,24),0,'unrelated finger should not change camera');
 assert.equal(look.move(4,125,90),25);
 assert.equal(look.move(4,140,90),15,'deltas should not be measured from drag origin');
 assert.equal(look.takePinchLogScale(),0);
 assert.equal(look.end(5),false);
 assert.equal(look.move(4,110,90),-30);
 assert.equal(look.end(4),true);
 assert.equal(look.move(4,220,0),0);
});
test('large touch swipe is capped and repeated drags keep heading finite',()=>{
 const look=new TouchLookTracker();let yaw=0;
 look.begin(1,0,0);
 for(let i=1;i<=200;i++){yaw=normalizeAimYaw(yaw-look.move(1,220*i,0)*.006);assert.ok(yaw<=Math.PI&&yaw>=-Math.PI);}
 assert.equal(look.end(1),true);
});
test('spreading two canvas fingers pulls closer, contracting moves farther, and both freeze the aim',()=>{
 const look=new TouchLookTracker();
 look.begin(1,100,250);assert.equal(look.begin(2,200,250),true);
 assert.equal(look.begin(3,40,240),false);
 assert.equal(look.move(1,75,250),0);assert.equal(look.move(2,225,250),0);
 assert.ok(Math.abs(look.takePinchLogScale()-Math.log(100/150))<1e-9);
 assert.equal(look.takePinchLogScale(),0,'a frame cannot apply the same movement twice');
 assert.equal(look.move(1,100,250),0);assert.equal(look.move(2,200,250),0);
 assert.ok(Math.abs(look.takePinchLogScale()-Math.log(150/100))<1e-9);
});
test('sampling both translated points together does not oscillate zoom; vertical pinch works too',()=>{
 const look=new TouchLookTracker();
 look.begin(1,100,250);look.begin(2,100,350);
 look.move(1,135,270);look.move(2,135,370);
 assert.equal(look.takePinchLogScale(),0);
 look.move(1,135,250);look.move(2,135,390);
 assert.ok(look.takePinchLogScale()<0);
});
test('after one pinch finger lifts, normal jitter stays quiet and the retained finger can deliberately turn',()=>{
 const look=new TouchLookTracker();
 look.begin(1,100,250);look.begin(2,150,250);
 assert.equal(look.move(1,78,250),0);assert.equal(look.move(2,180,250),0);
 assert.ok(look.takePinchLogScale()<0);
 assert.equal(look.end(2),true);
 assert.equal(look.takePinchLogScale(),0);
 assert.equal(look.move(1,81,247),0,'release jitter stays in the dead zone');
 assert.equal(look.move(1,84,195),0,'vertical drift or 6 horizontal pixels do not turn');
 assert.equal(look.move(1,86,240),2,'only fresh motion past the dead zone turns');
 assert.equal(look.move(1,105,240),19,'ordinary one-finger deltas resume without lifting');
 assert.equal(look.end(1),true);
 assert.equal(look.begin(5,40,30),true);
 assert.equal(look.move(5,70,35),30);
});
test('either pinch contact can continue, a replacement finger starts a clean pinch, and cancel does not leak yaw',()=>{
 const look=new TouchLookTracker();
 look.begin(11,110,250);look.begin(12,160,250);
 look.move(11,85,250);look.move(12,183,250);look.takePinchLogScale();
 assert.equal(look.end(11),true);
 assert.equal(look.move(12,180,200),0);
 assert.equal(look.begin(14,100,190),true);
 assert.equal(look.takePinchLogScale(),0,'the replacement initializes from both current positions');
 assert.equal(look.move(12,170,215),0);assert.ok(Number.isFinite(look.takePinchLogScale()));
 assert.equal(look.end(14),true);
 assert.equal(look.move(12,150,215),-14);
 assert.equal(look.end(14),false,'a duplicate lost-capture event cannot reset the active contact');
 assert.equal(look.move(12,144,215),-6);
 look.reset();assert.equal(look.move(12,120,230),0);
});
test('when both pinch contacts lift, the next single finger starts from its own unmodified origin',()=>{
 const look=new TouchLookTracker();
 look.begin(4,15,20);look.begin(8,80,25);
 assert.equal(look.end(4),true);assert.equal(look.end(8),true);
 assert.equal(look.begin(9,140,30),true);
 assert.equal(look.move(9,144,30),4);
});
test('reset on blur discards both pointers and coincident contacts stay numerically bounded',()=>{
 const look=new TouchLookTracker();
 look.begin(1,10,20);look.begin(2,10,20);
 assert.equal(look.takePinchLogScale(),0);
 look.move(2,155,20);
 assert.ok(Number.isFinite(look.takePinchLogScale()));
 look.reset();assert.equal(look.move(1,20,10),0);assert.equal(look.move(2,200,25),0);
 assert.equal(look.takePinchLogScale(),0);
 assert.equal(look.begin(9,10),true);
 assert.equal(look.move(9,20),10);
});
