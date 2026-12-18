import test from 'node:test';
import assert from 'node:assert/strict';
import {movePracticeItem,normalizePracticeGear,readPracticeGear,savePracticeGear,GUEST_ITEMS} from '../src/guest-gear.js';
test('practice defaults are playable and bounded to seven equipped slots among known items',()=>{
 const g=normalizePracticeGear(null);assert.equal(g.weapon,'hurricane');
 assert.equal(Object.keys(g.items).length,11);assert.equal(g.slots.length,7);assert.ok(Object.values(g.items).every(Boolean));
});
test('saved practice gear is applied after a reload',()=>{
 const saved=new Map();const store={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
 const g=savePracticeGear(store,{weapon:'plasma',items:{smoke:false,repair:true}});
 assert.deepEqual(readPracticeGear(store),g);assert.equal(g.items.smoke,false);
});
test('malformed data cannot activate imaginary weapons or items',()=>{
 assert.equal(readPracticeGear({getItem:()=>'{bad'}).weapon,'hurricane');
 const g=normalizePracticeGear({weapon:'imaginary_weapon',items:{nuke:true,repair:false}});
 assert.equal(g.weapon,'hurricane');assert.equal(g.items.repair,false);
 assert.equal(Object.keys(g.items).length,GUEST_ITEMS.length);
});

test('empty shortcut positions survive save/reload without moving slot seven to slot one',()=>{
 const saved=new Map();const store={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
 const gear=savePracticeGear(store,{slots:['',null,'repair','repair','','','shield_cell']});
 assert.deepEqual(gear.slots,[null,null,'repair',null,null,null,'shield_cell']);
 assert.deepEqual(readPracticeGear(store).slots,gear.slots);
});

test('moving an equipped item onto an occupied hotkey swaps the two draft slots without persisting',()=>{
 const stored=new Map(),storage={getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v)};
 const original=readPracticeGear(storage);
 const changed=movePracticeItem(original.slots,3,'speed_boost');
 assert.equal(changed.movedFrom,1);
 assert.equal(changed.displaced,'radar_ping');
 assert.deepEqual(changed.slots,['repair','radar_ping','shield_cell','speed_boost','smoke','team_repair','battlefield']);
 assert.deepEqual(readPracticeGear(storage).slots,original.slots);
 assert.equal(original.slots[1],'speed_boost');
 assert.equal(stored.size,0,'draft swaps must not write storage');
 savePracticeGear(storage,{...original,slots:changed.slots});
 assert.deepEqual(readPracticeGear(storage).slots,changed.slots);
});
test('draft hotkeys can move into vacant slots, replace a unique item, or clear a slot',()=>{
 const before=['repair','speed_boost',null,'radar_ping',null,null,null];
 const moved=movePracticeItem(before,2,'speed_boost');
 assert.deepEqual(moved.slots,['repair',null,'speed_boost','radar_ping',null,null,null]);
 assert.equal(moved.movedFrom,1);assert.equal(moved.displaced,null);
 const replaced=movePracticeItem(moved.slots,2,'smoke');
 assert.equal(replaced.movedFrom,null);assert.equal(replaced.slots[2],'smoke');
 const cleared=movePracticeItem(replaced.slots,2,null);
 assert.equal(cleared.movedFrom,null);assert.equal(cleared.slots[2],null);
 assert.notEqual(cleared.slots,replaced.slots);
 assert.equal(movePracticeItem(before,7,'repair'),null);
 assert.equal(movePracticeItem(before,0,'fake'),null);
});
