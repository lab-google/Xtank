import test from 'node:test';
import assert from 'node:assert/strict';
import {incomingDamageNotice} from '../src/incoming-damage.js';
test('incoming damage HUD describes only the actual shield and armor losses',()=>{
 assert.deepEqual(incomingDamageNotice({damage:23,shieldDamage:16.099999999999998,hpDamage:6.900000000000006}),{kind:'mixed',label:'護盾 −16.1 · 裝甲 −6.9'});
 assert.deepEqual(incomingDamageNotice({shieldDamage:5,hpDamage:0}),{kind:'shield',label:'護盾 −5'});
 assert.deepEqual(incomingDamageNotice({shieldDamage:0,hpDamage:8.99}),{kind:'armor',label:'裝甲 −9'});
 assert.deepEqual(incomingDamageNotice({shieldDamage:.01}),{kind:'shield',label:'護盾 微量'});
});
test('a legacy or malformed hit never invents shield versus armor damage or an attacker',()=>{
 assert.equal(incomingDamageNotice({damage:23,owner:'npc',weapon:'test'}),null);
 assert.equal(incomingDamageNotice({shieldDamage:NaN,hpDamage:Infinity}),null);
 assert.equal(incomingDamageNotice({shieldDamage:'16.1',hpDamage:-2}),null);
 assert.equal(incomingDamageNotice(null),null);
});
