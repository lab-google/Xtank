import test from 'node:test';
import assert from 'node:assert/strict';
import {battleAudio} from '../src/audio.js';
const param=(value)=>({value,setTargetAtTime(next){this.value=next;}});
const node=()=>({frequency:param(0),type:'sine'});

test('engine-only mute gates a moving engine, including a mute set before driving, without muting or changing the master',()=>{
 const audio={...battleAudio,ctx:{state:'running',currentTime:1},volume:.65,master:{gain:param(.65)},engine:null};
 audio.setEngineMuted(true);
 assert.equal(audio.engineMuted,true);
 assert.doesNotThrow(()=>audio.drive('S',6,9),'silent startup avoids an engine oscillator while muted');
 assert.equal(audio.engine,null);
 audio.engine={main:node(),secondary:node(),filter:node(),gain:{gain:param(.06)}};
 audio.setEngineMuted(true);
 assert.equal(audio.engine.gain.gain.value,0);
 audio.drive('S',8,9);
 assert.equal(audio.engine.gain.gain.value,0);
 assert.equal(audio.master.gain.value,.65);
 assert.equal(audio.volume,.65);
 audio.setEngineMuted(false);
 audio.drive('S',8,9);
 assert(audio.engine.gain.gain.value>.04);
 assert.equal(audio.master.gain.value,.65);
 audio.drive('S',0,9);
 assert.equal(audio.engine.gain.gain.value,0);
});
