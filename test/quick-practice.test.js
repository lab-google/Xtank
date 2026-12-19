import test from 'node:test';
import assert from 'node:assert/strict';
import {guestGaragePracticePlan,quickPracticeRules,quickRematchPlan} from '../src/quick-practice.js';
import {Game} from '../src/simulation.js';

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
 assert.deepEqual(trial,{...quickPracticeRules(1,1),mode:'TDM',mapId:'chess'});
 const game=new Game({...trial,size:trial.capacity,selectedTank:'D'});
 assert.equal(game.time,60);assert.equal(game.tanks.length,2);assert.equal(game.tanks[0].kind,'D');
 assert.equal(game.mode,'TDM');assert.equal(game.mapId,'chess');
 assert.deepEqual(draft,{...quickPracticeRules('2','3'),mode:'FLAG_HOLD',mapId:'chess'});
 assert.equal(guestGaragePracticePlan('__proto__').mapId,'desk');
 assert.equal(guestGaragePracticePlan(undefined).mapId,'desk');
});

test('changing a rematch tank preserves all quick practice rules and uses the actual vehicle stats',()=>{
 const draft=Object.freeze({...quickPracticeRules('1','1'),mode:'TDM',mapId:'chess',selectedTank:'D'});
 const {current,next,config,changed}=quickRematchPlan(draft,'X');
 assert.deepEqual(current,{kind:'D',hp:140,shield:85,speed:7.5});
 assert.deepEqual(next,{kind:'X',hp:100,shield:65,speed:10});
 assert.deepEqual(config,{...draft,selectedTank:'X'});assert.equal(draft.selectedTank,'D');assert.equal(changed,true);
 for(const choice of [null,'__proto__','no-tank','D']){
  const same=quickRematchPlan(draft,choice);
  assert.equal(same.changed,false);assert.deepEqual(same.config,draft);
 }
 assert.equal(quickRematchPlan(null,'X'),null);
 const g=new Game({...config,size:config.capacity});
 assert.equal(g.tanks[0].kind,'X');assert.equal(g.tanks.length,2);assert.equal(g.time,60);assert.equal(g.mapId,'chess');
});
