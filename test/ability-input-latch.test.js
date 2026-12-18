import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createToggleLatch} from '../src/controls.js';
import {Game} from '../src/simulation.js';

test('only the net intentional toggle is consumed inside one input sample',()=>{
 const latch=createToggleLatch();
 latch.press();latch.press();
 assert.equal(latch.consume(),false);
 latch.press();latch.press();latch.press();
 assert.equal(latch.consume(),true);
 assert.equal(latch.consume(),false,'consuming cannot replay the previous press');
 latch.press();latch.clear();
 assert.equal(latch.consume(),false,'pause/blur/new round clears pending input');
});

test('the real local simulation stays off after two coalesced presses and can restart without cooldown',()=>{
 const match=new Game({mode:'TDM',size:2,selectedTank:'S'});
 match.humanIds=new Set(match.tanks.map(tank=>tank.id));
 const pilot=match.tanks[0],latch=createToggleLatch();
 const step=()=>match.update(.05,{}, {[pilot.id]:{ability:latch.consume()}});
 const startingHp=pilot.hp;
 latch.press();latch.press();step();
 assert.equal(pilot.abilityTime,0);assert.equal(pilot.hp,startingHp);
 latch.press();step();
 assert.ok(pilot.abilityTime>0);assert.equal(pilot.abilityCooldown,0);
 for(let n=0;n<40;n++)step();
 assert.ok(Math.abs(pilot.hp-(startingHp-4))<1e-6);
 latch.press();latch.press();step();
 assert.ok(pilot.abilityTime>0,'a pair also preserves an already enabled skill');
 latch.press();step();
 assert.equal(pilot.abilityTime,0);
 const disabledHp=pilot.hp;
 latch.press();step();
 assert.ok(pilot.abilityTime>0);
 assert.equal(pilot.abilityCooldown,0);
 assert.equal(pilot.hp,disabledHp);
});
