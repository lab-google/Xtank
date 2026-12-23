import test from 'node:test';
import assert from 'node:assert/strict';
import {requestedPracticeDistance as step,clampPracticeDistance as clamp} from '../src/pause-camera-distance.js';
import {cameraPose} from '../src/camera-presets.js';
test('each single activation works on the actual target, including non-round wheel targets',()=>{
 assert.equal(step(1,'far'),1.25);assert.equal(step(1.25,'far'),1.5);assert.equal(step(1.13,'near'),.88);assert.equal(step(1.13,'standard'),1);
});
test('bounds and fixed view are shared with the rendered camera pose',()=>{
 assert.equal(step(.55,'near'),.55);assert.equal(step(2,'far'),2);assert.equal(step(null,'near'),null);assert.equal(step(1,'typo'),null);
 const actor={x:40,z:40,aimYaw:0};for(const value of [.1,.55,1,1.5,2,4]){
  assert.ok(Math.abs(cameraPose(actor,2,null,value).position.y-(1.2+8.8*clamp(value)))<1e-8);
  assert.equal(cameraPose(actor,4,null,value).position.y,1.2);
 }
});
