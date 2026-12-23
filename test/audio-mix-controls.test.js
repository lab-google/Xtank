import test from 'node:test';
import assert from 'node:assert/strict';
import {battleAudio} from '../src/audio.js';
import {normalizeChannelVolume} from '../src/input-preferences.js';
const param=value=>({value,cancelScheduledValues(){},setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v;}});
test('local mix restores unity on absent or corrupt records, retaining exact zero and intermediate levels',()=>{
 for(const v of [null,'',NaN,Infinity,'bad'])assert.equal(normalizeChannelVolume(v),1);
 for(const [v,n] of [[0,0],['0.25',.25],[1.2,1],[-2,0]])assert.equal(normalizeChannelVolume(v),n);
});
test('per-channel settings survive pre-unlock and never touch master or sibling; invalid writes are ignored',()=>{
 const mix={...battleAudio,engineBus:null,effectsBus:null,engineLevel:1,effectsLevel:1,ctx:null};
 mix.setChannelVolume('effects',0);assert.equal(mix.effectsLevel,0);
 mix.ctx={currentTime:0};mix.engineBus={gain:param(1)};mix.effectsBus={gain:param(0)};mix.master={gain:param(.4)};
 mix.setChannelVolume('engine',.25);assert.equal(mix.engineBus.gain.value,.25);
 mix.setChannelVolume('effects',2);assert.equal(mix.effectsBus.gain.value,1);
 for(const [k,v] of [['master',0],['__proto__',1],['engine',NaN],['engine',null]])mix.setChannelVolume(k,v);
 assert.equal(mix.engineLevel,.25);assert.equal(mix.master.gain.value,.4);assert.equal(mix.effectsBus.gain.value,1);
});
