import test from 'node:test';
import assert from 'node:assert/strict';
import {guestGaragePracticePlan,isGarageTryout,quickPracticeRules,quickRematchPlan} from '../src/quick-practice.js';
import {Game,TANKS} from '../src/simulation.js';
import {briefTankAbility,skillToggleRule,ABILITY_ENERGY_PER_SECOND,SKILL_ENERGY_RESERVE} from '../src/tank-ability-brief.js';

test('default quick practice keeps eight vehicles, ten minutes and the same match rules',()=>{
 assert.deepEqual(quickPracticeRules('7','10'),{capacity:8,minutes:10,teamCount:2,flagTarget:5,killTarget:30,ruleClass:'growth'});
 assert.deepEqual(quickPracticeRules('99','bad'),quickPracticeRules('7','10'));
});
test('all seven bot counts work as player plus AI; short practice and flag timing use real match rules',()=>{
 for(let n=1;n<=7;n++){
  const rules=quickPracticeRules(String(n),'1');
  const duel=new Game({...rules,mode:'TDM',size:rules.capacity});
  assert.equal(duel.tanks.length,n+1);
  assert.equal(duel.time,60);
  const flags=new Game({...rules,mode:'FLAG_HOLD',size:rules.capacity});
  assert.equal(flags.time,null,'flag practice still has no timer');
  assert.equal(flags.target,5);
 }
});

test('the guest garage tryout reuses a real one-minute duel without overwriting the normal practice draft or selected tank',()=>{
 const draft=Object.freeze({...quickPracticeRules('2','3'),mode:'FLAG_HOLD',mapId:'chess'});
 const trial=guestGaragePracticePlan(draft.mapId);
 assert.deepEqual(trial,{...quickPracticeRules(1,1),mode:'TDM',mapId:'chess',entry:'garage'});
 const game=new Game({...trial,size:trial.capacity,selectedTank:'D'});
 assert.equal(game.time,60);assert.equal(game.tanks.length,2);assert.equal(game.tanks[0].kind,'D');
 assert.equal(game.mode,'TDM');assert.equal(game.mapId,'chess');
 assert.deepEqual(draft,{...quickPracticeRules('2','3'),mode:'FLAG_HOLD',mapId:'chess'});
 assert.equal(guestGaragePracticePlan('__proto__').mapId,'desk');
 assert.equal(guestGaragePracticePlan(undefined).mapId,'desk');
});

test('changing a rematch tank preserves all quick practice rules and uses the actual vehicle stats',()=>{
 const draft=Object.freeze({...quickPracticeRules('1','1'),mode:'TDM',mapId:'chess',selectedTank:'D'});
 const {current,next,config,changed,persistVehicle}=quickRematchPlan(draft,'X');
 assert.deepEqual(current,{kind:'D',hp:140,shield:85,speed:7.5,ability:briefTankAbility('nitro')});
 assert.deepEqual(next,{kind:'X',hp:100,shield:65,speed:10,ability:briefTankAbility('nitro')});
 assert.deepEqual(config,{...draft,selectedTank:'X'});assert.equal(draft.selectedTank,'D');assert.equal(changed,true);assert.equal(persistVehicle,true);
 for(const choice of [null,'__proto__','no-tank','D']){
  const same=quickRematchPlan(draft,choice);
  assert.equal(same.changed,false);assert.equal(same.persistVehicle,false);assert.deepEqual(same.config,draft);
 }
 assert.equal(quickRematchPlan(null,'X'),null);
 const g=new Game({...config,size:config.capacity});
 assert.equal(g.tanks[0].kind,'X');assert.equal(g.tanks.length,2);assert.equal(g.time,60);assert.equal(g.mapId,'chess');
});

test('garage tryout rematches remember the entry while leaving the selected lobby tank untouched',()=>{
 const trial=Object.freeze({...guestGaragePracticePlan('desk'),selectedTank:'D'});
 assert.equal(isGarageTryout(trial),true);
 assert.equal(isGarageTryout(null),false);
 assert.equal(isGarageTryout({...trial,entry:'quick'}),false);
 const compare=quickRematchPlan(trial,'X');
 assert(compare.changed);assert.equal(compare.persistVehicle,false);
 assert.equal(trial.selectedTank,'D');
 assert.equal(isGarageTryout(compare.config),true);
 const further=quickRematchPlan(compare.config,'S');
 assert(further.changed);assert.equal(further.persistVehicle,false);
 const match=new Game({...further.config,size:further.config.capacity});
 assert.deepEqual([match.tanks[0].kind,match.mapId,match.mode,match.time,match.tanks.length],['S','desk','TDM',60,2]);
});

test('all 64 local rematch pairs show their own actual ability and preview never changes the completed match',()=>{
 for(const [from,old] of Object.entries(TANKS))for(const [to,next] of Object.entries(TANKS)){
  const original=Object.freeze({...quickPracticeRules(1,1),selectedTank:from,mapId:'desk',mode:'TDM'});
  const plan=quickRematchPlan(original,to);
  assert.equal(plan.current.ability,briefTankAbility(old.ability));assert.equal(plan.next.ability,briefTankAbility(next.ability));
  assert.ok(plan.current.ability?.name&&plan.next.ability?.effect);
  assert.equal(original.selectedTank,from);assert.equal(plan.config.selectedTank,to);
 }
 assert.equal(quickRematchPlan({selectedTank:'M'},'__proto__').next.ability.name,'加速');
 assert.match(skillToggleRule(),new RegExp('每秒消耗 '+ABILITY_ENERGY_PER_SECOND+' 點裝甲'));
 assert.match(skillToggleRule(),new RegExp('剩 '+SKILL_ENERGY_RESERVE+' 點會自動關閉'));
});
