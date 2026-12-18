import test from 'node:test';
import assert from 'node:assert/strict';
import {isFreshBattleKey,pilotCanAct,pilotRecoveryHud} from '../src/pilot-recovery.js';

const match=(pilot,tick=27,ended=false)=>({tanks:pilot?[pilot]:[],tick,ended});
const local=(alive,respawn=0)=>({id:'player',alive,respawn});
test('pilot recovery HUD follows the actual authority countdown and never enables a dead pilot',()=>{
 for(const [time,label] of [[4,'約 4 秒後重返戰場'],[1.01,'約 2 秒後重返戰場'],[.25,'約 1 秒後重返戰場'],[0,'即將重返戰場']]){
  const battle=match(local(false,time));
  assert.equal(pilotCanAct(battle,false),false);
  assert.deepEqual(pilotRecoveryHud(battle,false,0),{phase:'waiting',label:'坦克被擊毀',detail:label});
 }
});
test('re-entering opens combat only with live authority; the returning message expires with simulation time',()=>{
 for(const [tick,phase] of [[26,null],[27,'returned'],[28.75,'returned'],[29,null]]){
  const battle=match(local(true),tick);
  assert.equal(pilotCanAct(battle,false),true);
  assert.equal(pilotRecoveryHud(battle,false,27)?.phase??null,phase);
 }
 assert.equal(pilotRecoveryHud(match(local(true)),false,null),null);
});
test('no recovery panel or input from a winning death, a spectator, an inactive room or a remote slot',()=>{
 for(const [battle,spectating] of [[null,false],[match(),false],[match(local(false,4),27,true),false],[match(local(false,4)),true],[match({id:'remote-host',alive:true}),false]]){
  assert.equal(pilotCanAct(battle,spectating),false);
  assert.equal(pilotRecoveryHud(battle,spectating,27),null);
 }
});
test('an existing held key may repeat in the same life but not after the previous inputs were cleared',()=>{
 assert.equal(isFreshBattleKey(true,true),true);
 assert.equal(isFreshBattleKey(true,false),false);
 assert.equal(isFreshBattleKey(false,false),true);
});
