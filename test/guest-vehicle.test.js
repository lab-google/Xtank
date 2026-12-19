import test from 'node:test';
import assert from 'node:assert/strict';
import {TANKS} from '../src/simulation.js';
import {readGuestVehicle,saveGuestVehicle} from '../src/guest-vehicle.js';

test('every real guest tank round-trips in its browser profile; a new profile has no selection',()=>{
 const values=new Map(), storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
 assert.equal(readGuestVehicle(storage),null);
 for(const kind of Object.keys(TANKS)){
  assert.equal(saveGuestVehicle(storage,kind),true);
  assert.equal(readGuestVehicle({...storage}),kind);
 }
 assert.equal(readGuestVehicle({getItem:()=>null}),null);
 assert.deepEqual([...values.keys()],['xtankGuestVehicleV1']);
});
test('invalid, legacy object names and arbitrary stored values do not change the selected vehicle',()=>{
 const writes=[];
 for(const value of ['',null,'d','D-TANK','constructor','__proto__','{"kind":"D"}',42]){
  assert.equal(readGuestVehicle({getItem:()=>value}),null);
  assert.equal(saveGuestVehicle({setItem:(...args)=>writes.push(args)},value),false);
 }
 assert.deepEqual(writes,[]);
});
test('denied or missing storage neither throws nor reports a saved guest vehicle',()=>{
 const blocked={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}};
 for(const storage of [null,blocked]){
  assert.equal(readGuestVehicle(storage),null);
  assert.equal(saveGuestVehicle(storage,'D'),false);
 }
});
