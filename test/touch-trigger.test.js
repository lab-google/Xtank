import test from 'node:test';
import assert from 'node:assert/strict';
import {TouchTriggerTracker} from '../src/touch-trigger.js';

test('a held touch uses a 4px deadzone and then the normal bounded CSS-pixel deltas',()=>{
 const t=new TouchTriggerTracker();
 assert.equal(t.begin(4,600),true);
 assert.equal(t.begin(4,900),false);
 assert.equal(t.move(4,598),0);
 assert.equal(t.move(4,596),0);
 assert.equal(t.move(4,584),-12);
 assert.equal(t.move(4,565),-19);
 assert.equal(t.move(4,580),15);
 assert.equal(t.move(4,900),150);
 assert.equal(t.size,1);
});
test('simultaneous trigger contacts only steer from their owner and transfer without a jump',()=>{
 const t=new TouchTriggerTracker();
 t.begin(1,null);t.begin(2,600);t.begin(3,400);
 assert.equal(t.move(1,640),0);
 assert.equal(t.move(2,540),-56);
 assert.equal(t.move(3,380),0);
 assert.equal(t.release(2),true);
 assert.equal(t.size,2);
 assert.equal(t.move(3,378),0);
 assert.equal(t.move(3,350),-26);
 assert.equal(t.release(25),false);
 assert.equal(t.release(3),true);
 assert.equal(t.size,1);
 assert.equal(t.move(1,710),0);
});
test('canvas look has priority without phantom turns when it ends; clear/cancel invalidates held contacts',()=>{
 const t=new TouchTriggerTracker();
 t.begin(5,600);assert.equal(t.move(5,580),-16);
 assert.equal(t.move(5,515,true),0);
 assert.equal(t.move(5,510,true),0);
 assert.equal(t.move(5,508),0);
 assert.equal(t.move(5,495),-11);
 assert.equal(t.move(5,NaN),0);
 assert.equal(t.release(5),true);
 assert.equal(t.move(5,405),0);
 t.begin(5,600);t.clear();assert.equal(t.size,0);
 assert.equal(t.move(5,440),0);
 t.begin(5,460);assert.equal(t.move(5,450),-6);
});
