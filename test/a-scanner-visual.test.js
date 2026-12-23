import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3} from 'three';
import {createTankVisual,disposeTankVisual,syncPilotScannerVisual} from '../src/tank-visuals.js';
import {batchBattleTank} from '../src/battle-tank-batch.js';

test('A scanner lights its own existing opaque lip exactly with active pilot ability, not item radar',()=>{
 const model=createTankVisual('A'),other=createTankVisual('A'),cap=model.userData.scannerCap;
 try{
  const idle={kind:'A',alive:true,hp:110,abilityTime:0,radarTime:12};
  assert.ok(cap && !cap.material.transparent);assert.equal(cap.material.emissiveIntensity,0);
  const geometry=cap.geometry,box=new Box3().setFromObject(model),nodes=[];
  model.traverse(m=>{if(m.isMesh)nodes.push(m);});
  syncPilotScannerVisual(model,idle,true);assert.equal(cap.material.emissiveIntensity,0);
  const active={...idle,hp:109.8,abilityTime:1,radarTime:0};
  syncPilotScannerVisual(model,active,true);assert.ok(cap.material.emissiveIntensity>0);
  const lit=cap.material.emissiveIntensity;
  syncPilotScannerVisual(model,{...active,hp:2},true);assert.equal(cap.material.emissiveIntensity,lit);
  assert.equal(other.userData.scannerCap.material.emissiveIntensity,0,'no light on a sibling cosmetic model');
  const now=[];model.traverse(m=>{if(m.isMesh)now.push(m);});
  assert.deepEqual(nodes,now);assert.equal(cap.geometry,geometry);assert.ok(box.equals(new Box3().setFromObject(model)));
  for(const [state,owns] of [[active,false],[{...active,alive:false},true],[{...active,kind:'X'},true],[idle,true],[{...idle,hp:1},true],[null,false]]){
   syncPilotScannerVisual(model,active,true);
   syncPilotScannerVisual(model,state,owns);
   assert.equal(cap.material.emissiveIntensity,0);
  }
  batchBattleTank(model);
  assert.equal(model.getObjectByName('A-scanner-status-lip'),cap);
  syncPilotScannerVisual(model,active,true);assert.ok(cap.material.emissiveIntensity>0);
 }finally{disposeTankVisual(model);disposeTankVisual(other);}
});

test('the other seven tank silhouettes expose no A scanner cap',()=>{
 for(const kind of ['X','D','M','R','H','O','S']){
  const model=createTankVisual(kind);
  try{
   assert.equal(model.userData.scannerCap,null);
   syncPilotScannerVisual(model,{kind,alive:true,abilityTime:1},true);
   assert.equal(model.getObjectByName('A-scanner-status-lip'),undefined);
  }finally{disposeTankVisual(model);}
 }
});
