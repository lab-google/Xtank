import test from 'node:test';
import assert from 'node:assert/strict';
import {CAMERA_MODES,CAMERA_VIEWS,cameraPose,nextPilotCamera,localPauseCameraChoice} from '../src/camera-presets.js';

test('one ordered source defines the existing cycle, the three short labels and fixed cockpit zoom',()=>{
 assert.deepEqual(CAMERA_MODES,[3,4,2]);
 assert.deepEqual(CAMERA_MODES.map(mode=>CAMERA_VIEWS[mode].shortName),['追蹤','駕駛艙','俯視']);
 assert.deepEqual(CAMERA_MODES.map(mode=>CAMERA_VIEWS[mode].zoomable),[true,false,true]);
 assert.deepEqual(CAMERA_MODES.map(nextPilotCamera),[4,2,3]);assert.equal(nextPilotCamera(-1),3);
 const p={x:24,z:16,yaw:0,aimYaw:0};
 assert.deepEqual(cameraPose(p,4,null,.55),cameraPose(p,4,null,2));
 for(const mode of [3,2])assert.notDeepEqual(cameraPose(p,mode,null,.55),cameraPose(p,mode,null,2));
});
test('direct camera choice remains local and paused; it cannot run on an invalid, blocked or finished match',()=>{
 const ready={hasMatch:true,paused:true,online:false,resultShown:false,contextLost:false,rotationBlocked:false};
 for(const mode of CAMERA_MODES)assert.equal(localPauseCameraChoice(mode,ready),true);
 for(const mode of ['2',0,5,NaN])assert.equal(localPauseCameraChoice(mode,ready),false);
 for(const field of Object.keys(ready))assert.equal(localPauseCameraChoice(2,{...ready,[field]:!ready[field]}),false);
});
