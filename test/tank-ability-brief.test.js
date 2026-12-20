import test from 'node:test';
import assert from 'node:assert/strict';
import {ABILITY_ENERGY_PER_SECOND,SKILL_ENERGY_RESERVE,battleSkillEnergy,briefTankAbility,describeBattleSkill,describeTankAbility} from '../src/tank-ability-brief.js';

test('combat skill HUD describes the shared armor pool and existing automatic reserve across all briefs',()=>{
 for(const id of ['nitro','accel','defense','radar','invisible']){
  const brief=briefTankAbility(id);
  assert(brief);
  assert.match(describeTankAbility(brief),new RegExp(`每秒扣 ${ABILITY_ENERGY_PER_SECOND} 點能量／裝甲`));
  assert.match(describeBattleSkill(brief),new RegExp(`裝甲−${ABILITY_ENERGY_PER_SECOND}/秒；${SKILL_ENERGY_RESERVE}點自動關`));
 }
 assert.equal(describeBattleSkill(null),'');
});

test('skill HUD distinguishes low-but-manually-toggleable, auto-off, healed, and non-player scopes',()=>{
 const view=(hp,abilityTime,alive=true,ownsControls=true)=>battleSkillEnergy({hp,abilityTime,alive},ownsControls);
 assert.equal(view(90,0),'ready');
 assert.equal(view(90,1),'draining');
 assert.equal(view(11.01,1),'draining');
 assert.equal(view(11,1),'low');
 assert.equal(view(1.01,1),'low');
 assert.equal(view(1.01,0),'ready','manual off at low energy is not depletion');
 assert.equal(view(SKILL_ENERGY_RESERVE,0),'depleted');
 assert.equal(view(31,0),'ready','a heal does not visually turn on the skill');
 assert.equal(view(31,1),'draining','turning on again follows real sim flag');
 assert.equal(view(0,0,false),null);
 assert.equal(view(63,1,true,false),null);
 assert.equal(battleSkillEnergy(null,true),null);
});
