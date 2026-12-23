import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CLASSIC_MAPS} from '../src/classic-maps.js';
import {createClassicFloor} from '../src/classic-map-art.js';
import {railTurnoutMarkings} from '../src/rail-turnout-markings.js';

const walls=CLASSIC_MAPS.railway.obstacles,dim=300;
const near=(a,b)=>Math.abs(a-b)<.0001;
const layout=()=>railTurnoutMarkings(walls,dim,dim);

test('outer railway dashes surround all eight actual openings and remain outside every solid',()=>{
 const d=layout();assert.equal(d.length,96);
 assert.ok(d.every(a=>d.some(b=>near(a.x+b.x,dim)&&near(a.z+b.z,dim)&&a.w===b.w&&a.d===b.d)));
 assert.deepEqual([...new Set(d.filter(a=>a.x<100&&a.z>45&&a.z<63).map(a=>a.z))],[47.35,60.65]);
 for(const a of d)for(const o of walls){
  assert.ok(a.x+a.w/2<=o.x1||a.x-a.w/2>=o.x2||a.z+a.d/2<=o.z1||a.z-a.d/2>=o.z2,o.name);
 }
});

test('a narrowed or later blocked west opening never receives misleading paint',()=>{
 const block={type:'box',name:'closed-gate',x1:54,x2:66,z1:51,z2:57};
 const narrowed=walls.map(o=>o.name==='rail-outer-upper'?{...o,z1:55}:o);
 for(const changed of [[...walls,block],narrowed]){
  const ds=railTurnoutMarkings(changed,dim,dim);
  assert.equal(ds.length,84);
  assert.ok(!ds.some(a=>a.x<100&&a.z>45&&a.z<63));
 }
});

test('all turnout paint is one flat static batch independent of collision and Seoul',()=>{
 const rail=createClassicFloor('railway',dim,dim),seoul=createClassicFloor('seoul',dim,dim);
 assert.equal(rail.userData.collidable,false);
 const [batch,...extra]=rail.children.filter(m=>m.material.name==='rail-outer-turnout-matte-paint');
 assert.ok(batch?.isInstancedMesh);assert.equal(extra.length,0);assert.equal(batch.count,96);
 assert.equal(batch.castShadow,false);assert.equal(batch.material.emissive.getHex(),0);
 const transform=new THREE.Matrix4(),origin=new THREE.Vector3();
 for(let i=0;i<batch.count;i++){
  batch.getMatrixAt(i,transform);origin.setFromMatrixPosition(transform);
  assert.ok(near(origin.y,.049));assert.ok(origin.x>40&&origin.x<260);
 }
 assert.ok(seoul.children.every(m=>m.material.name!==batch.material.name));
});
