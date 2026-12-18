import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/simulation.js';
import {battleWeaponKeys,battleWeaponRows,LEGACY_WEAPON_KEYS} from '../src/weapon-loadout.js';

test('official battle shortcuts display only weapons carried by the selected vehicle',()=>{
 assert.deepEqual(battleWeaponKeys(new Set(['plasma']),'hurricane'),['plasma']);
 assert.deepEqual(battleWeaponKeys(new Set(['chemical','plasma','chemical']),'hurricane'),['chemical','plasma']);
 assert.deepEqual(battleWeaponKeys(new Set(['not-a-weapon']),'hurricane'),[]);
});

test('local practice retains its independent legacy shortcuts',()=>{
 const keys=battleWeaponKeys(null,'flak');
 assert.equal(keys.length,LEGACY_WEAPON_KEYS.length);
 assert.equal(keys[4],'flak');
 assert.ok(keys.includes('hurricane'));
});

test('ammo double affects only finite ammunition of carried weapons',()=>{
 const game=new Game({mode:'FFA',selectedTank:'X',size:2});
 const player=game.tanks[0];
 player.itemSlots=['ammo_double'];
 player.equippedWeapons=['chemical','hurricane'];
 player.ammo.chemical=4;
 player.ammo.flak=5;
 const unchangedFlak=player.ammo.flak;
 assert.equal(game.useItem(player,1),true);
 assert.equal(player.ammo.chemical,8);
 assert.equal(player.ammo.flak,unchangedFlak,'unowned or unequipped weapon must not receive ammo');
 assert.equal(player.itemCooldowns.ammo_double,25);
});

test('ammo double is not consumed when no carried finite ammunition can increase',()=>{
 const game=new Game({mode:'FFA',selectedTank:'X'});
 const player=game.tanks[0];
 player.itemSlots=['ammo_double'];
 player.equippedWeapons=['hurricane','chemical'];
 player.ammo.chemical=0;
 assert.equal(game.useItem(player,1),false);
 assert.equal(player.itemCooldowns.ammo_double,undefined);
});


test('battle weapon rows retain the actual slot, name, and live ammo for both HUDs',()=>{
 const keys=battleWeaponKeys(null,'hurricane');
 const first=battleWeaponRows(keys,{mine:5});
 assert.equal(first.length,7);
 assert.deepEqual(first[0],{key:'hurricane',index:0,name:'颶風飛彈',ammo:'∞',locked:false});
 assert.deepEqual(first[6],{key:'mine',index:6,name:'接觸地雷',ammo:5,locked:false});
 assert.equal(battleWeaponRows(keys,{mine:4})[6].ammo,4);
 assert.equal(battleWeaponRows(keys,{mine:0})[6].ammo,0);
 assert.equal(battleWeaponRows(keys,{mine:0})[6].locked,false);
});

test('direct list never invents an equipped weapon or changes slot numbering',()=>{
 const allowed=new Set(['vulcan']);
 const keys=battleWeaponKeys(allowed,'hurricane');
 assert.deepEqual(battleWeaponRows(keys,{},allowed),[{key:'vulcan',index:0,name:'火神機炮',ammo:'∞',locked:false}]);
 assert.deepEqual(battleWeaponRows([],{},allowed),[]);
 assert.equal(battleWeaponRows(['missing','mine'],{},allowed)[0].index,1);
 assert.equal(battleWeaponRows(['missing','mine'],{},allowed)[0].locked,true);
});
