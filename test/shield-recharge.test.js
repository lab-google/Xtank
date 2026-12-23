import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/simulation.js';
import {shieldRechargeStarted,shieldRechargeHud,SHIELD_RECHARGE_DELAY_SECONDS,SHIELD_RECHARGE_PER_SECOND} from '../src/shield-recharge.js';

const pilot={alive:true,shield:12,maxShield:52,lastDamage:10};
test('the passive timer resets with a new hit and only starts after the existing strict six-second boundary',()=>{
 assert.equal(SHIELD_RECHARGE_DELAY_SECONDS,6);
 assert.equal(SHIELD_RECHARGE_PER_SECOND,4);
 assert.equal(shieldRechargeStarted(16,10),false);
 assert.equal(shieldRechargeStarted(16.05,10),true);
 assert.deepEqual(shieldRechargeHud(pilot,10),{phase:'waiting',text:'6 秒後回充',label:'不再受傷，6 秒後開始回充'});
 assert.equal(shieldRechargeHud(pilot,15.2).text,'1 秒後回充');
 assert.equal(shieldRechargeHud(pilot,16).phase,'waiting');
 assert.equal(shieldRechargeHud(pilot,16.05).phase,'charging');
 assert.equal(shieldRechargeHud({...pilot,lastDamage:15.25},16.05).text,'6 秒後回充');
});
test('no badge appears for a full shield, dead tank or missing authoritative timestamp',()=>{
 for(const t of [{...pilot,shield:52},{...pilot,alive:false},{...pilot,lastDamage:undefined},{...pilot,lastDamage:17},null])
  assert.equal(shieldRechargeHud(t,16),null);
});
test('the existing game rate and cap remain exact across the passive recovery transition',()=>{
 const g=new Game({mode:'TDM',mapId:'desk',selectedTank:'S',size:2,killTarget:2});
 const own=g.tanks[0];
 assert(own.alive);
 function simulate() {g.update(.05,{dx:0,dz:0,aimYaw:0});}
 const before=g.tick;
 Object.assign(own,{shield:own.maxShield-1,lastDamage:before});
 g.tanks[1].alive=false;g.tanks[1].respawn=100;
 g.tick=before+5.95;simulate();
 assert(Math.abs(g.tick-(before+6))<1e-8);
 assert.equal(own.shield,own.maxShield-1);
 simulate();
 assert(Math.abs(own.shield-(own.maxShield-.8))<1e-7);
 for(let i=0;i<10;i++)simulate();
 assert.equal(own.shield,own.maxShield);
 assert.equal(shieldRechargeHud(own,g.tick),null);
});
