import test from 'node:test';
import assert from 'node:assert/strict';
import {quickPracticeRules} from '../src/quick-practice.js';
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
