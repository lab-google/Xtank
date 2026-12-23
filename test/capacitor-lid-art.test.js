import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {MAPS} from '../src/simulation.js';
import {createCapacitorVisual} from '../src/arena-props.js';
import {legacySolidParts} from '../src/legacy-map-volumes.js';

function pixel(map,u,v){
 const {data,width,height}=map.image;
 const i=(Math.floor(v*height)*width+Math.floor(u*width))*4;
 return Array.from(data.subarray(i,i+4));
}

test('the twin capacitor vents occupy a single opaque lid without changing the shared cap solids',()=>{
 let shared;
 const cases=MAPS.circuit.obstacles.filter(o=>o.name.startsWith('capacitor-'));
 assert.equal(cases.length,2);
 for(const o of cases){
  const parts=legacySolidParts(o),root=createCapacitorVisual(o);
  const metal=parts.find(p=>p.role==='metal'),stamp=parts.filter(p=>p.type==='box');
  const top=metal.points.filter(([r,y])=>y===o.height).reduce((r,p)=>Math.max(r,p[0]),0);
  const bevelY=metal.points[2][1];
  assert.equal(stamp.length,2);
  for(const p of stamp){
   assert.ok(p.y-p.h*.5>=bevelY&&p.y+p.h*.5<=o.height+1e-10);
   assert.ok(Math.hypot(Math.abs(p.x)+p.w*.5,Math.abs(p.z)+p.d*.5)<top);
  }
  assert.equal(root.children.length,3);
  assert.deepEqual(root.children.map(m=>m.userData.solidPart),parts.filter(p=>p.type!=='box'));
  const lid=root.getObjectByName('physical-metal'),map=lid.material.map;
  assert.equal(lid.geometry.type,'LatheGeometry');
  assert.equal(lid.userData.solidPart,metal);
  assert.equal(lid.material.transparent,false);
  assert.equal(map.colorSpace,THREE.SRGBColorSpace);
  assert.equal(map.name,'capacitor-stamped-brushed-lid');
  const recess=pixel(map,.25,.875),plain=pixel(map,.125,.875),side=pixel(map,.25,.52);
  assert.ok(recess[0]<85&&plain[0]>150&&side[0]>150);
  assert.equal(recess[3],255);assert.equal(plain[3],255);
  if(shared){
   assert.notEqual(map,shared);
   assert.equal(map.source,shared.source);
  }
  shared=map;
  root.traverse(m=>{
   if(m.isMesh){m.geometry.dispose();m.material.map?.dispose();m.material.bumpMap?.dispose();m.material.dispose();}
  });
 }
});
