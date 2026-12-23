import test from 'node:test';
import assert from 'node:assert/strict';
import {activePilotItemEffects} from '../src/pilot-item-effects.js';

const pilot={id:'player',alive:true};
test('item effects use their remaining active durations separately from the selected slot and cooldown',()=>{
 assert.deepEqual(activePilotItemEffects({...pilot,boostTime:4.95,radarTime:1.05,selectedItem:5,itemCooldowns:{speed_boost:28,radar_ping:34}}),[
  {key:'speed_boost',label:'加速',seconds:5},{key:'radar_ping',label:'雷達',seconds:2},
 ]);
 assert.deepEqual(activePilotItemEffects({...pilot,boostTime:0,radarTime:.08,itemCooldowns:{speed_boost:18}}),[
  {key:'radar_ping',label:'雷達',seconds:1},
 ]);
 assert.deepEqual(activePilotItemEffects({...pilot,boostTime:0,radarTime:0,itemCooldowns:{speed_boost:21,radar_ping:30}}),[]);
});
test('missing, dead, non-player, spectator and finished state never show active player timers',()=>{
 assert.deepEqual(activePilotItemEffects(null),[]);
 assert.deepEqual(activePilotItemEffects({...pilot,alive:false,boostTime:4}),[]);
 assert.deepEqual(activePilotItemEffects({...pilot,id:'ai',radarTime:3}),[]);
 assert.deepEqual(activePilotItemEffects({...pilot,boostTime:3},false),[]);
 assert.deepEqual(activePilotItemEffects({...pilot,boostTime:Number.NaN,radarTime:.00000001}),[]);
});
