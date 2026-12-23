import test from 'node:test';
import assert from 'node:assert/strict';
import {ITEMS,DEFAULT_ITEM_SLOTS} from '../src/simulation.js';
import {hudEquipmentItemRows} from '../src/hud-item-state.js';

test('direct choice reads all seven loadout slots and real item status without consuming anything',()=>{
 const pilot={hp:100,maxHp:100,repair:2,shield:20,maxShield:40,shieldCells:2,
  itemsRemaining:{repair:999,shield_cell:999,team_repair:998},itemCooldowns:{team_repair:57.3}};
 const before=structuredClone(pilot),rows=hudEquipmentItemRows(pilot,DEFAULT_ITEM_SLOTS,ITEMS,6);
 assert.equal(rows.length,7);
 assert.equal(rows[0].label,'生命已滿 · ×999');
 assert.equal(rows[5].label,'冷卻 58 秒 · ×998');
 assert.deepEqual(rows.filter(x=>x.selected).map(x=>x.slot),[6]);
 assert.equal(rows[5].locked,false,'cooldown inhibits use, not preview or direct selection');
 assert.equal(rows[1].label,'耗盡 · ×0');
 assert.deepEqual(pilot,before);
});

test('unconfigured or unknown slots remain visible but cannot be chosen from the item bank',()=>{
 const rows=hudEquipmentItemRows({itemCooldowns:{}},[null,'team_repair','__proto__'],ITEMS,2);
 assert.equal(rows.length,7);
 assert.equal(rows[0].label,'未裝備');
 assert.equal(rows[0].locked,true);
 assert.equal(rows[2].locked,true);
 assert.equal(rows[1].key,'team_repair');
 assert.equal(rows[1].label,'就緒');
 assert.equal(rows[1].locked,false);
});
