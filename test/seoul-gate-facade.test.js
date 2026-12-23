import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {MAPS,isWalkable} from '../src/simulation.js';
import {classicSolidLayers} from '../src/classic-map-volumes.js';
import {createClassicObstacle} from '../src/classic-map-art.js';
import {createSeoulGateFacadeMaterial} from '../src/seoul-gate-facade.js';

test('four Seoul gate walls share one opaque face atlas, no upper-body depth overlaps or collision changes',()=>{
 const gates=MAPS.seoul.obstacles.filter(o=>o.style==='gate'),shared=createSeoulGateFacadeMaterial(),vectors={p:new THREE.Vector3(),q:new THREE.Quaternion(),s:new THREE.Vector3()},m=new THREE.Matrix4();
 assert.equal(gates.length,4);
 for(const gate of gates){
  const root=createClassicObstacle('seoul',gate,shared),model=root.getObjectByName('solid-body'),layer=classicSolidLayers(gate)[1],{width,depth,height}=model.geometry.parameters;
  assert.equal(model.material,shared);assert.deepEqual([width,depth,height],[layer.w,layer.d,layer.y1-layer.y0]);
  assert.equal(root.userData.collidable,true);
  const g=model.geometry,uv=g.getAttribute('uv'),norm=g.getAttribute('normal');
  for(let i=0;i<uv.count;i++){
   const u=uv.getX(i);
   assert(Math.abs(norm.getY(i))>.5?u>472/512:Math.abs(norm.getZ(i))>.5?u<272/512:u>272/512&&u<472/512);
  }
  for(const markings of root.children.filter(x=>x.isInstancedMesh)){
   for(let i=0;i<markings.count;i++){
    markings.getMatrixAt(i,m);m.decompose(vectors.p,vectors.q,vectors.s);
    assert(vectors.p.y+vectors.s.y/2<=layer.y0||vectors.p.y>layer.y1,'no plane floating over the textured wall');
   }
  }
  assert.equal(isWalkable((gate.x1+gate.x2)/2,(gate.z1+gate.z2)/2,undefined,MAPS.seoul.obstacles),false);
 }
 assert.equal(shared.transparent,false);assert.equal(shared.depthWrite,true);assert.equal(shared.map.generateMipmaps,true);
 const {data}=shared.map.image;
 for(let i=3;i<data.length;i+=4)assert.equal(data[i],255);
});

test('Seoul gate has continuous red bands and two painted door leaves, with separate short-side lattice artwork',()=>{
 const map=createSeoulGateFacadeMaterial().map,{width,height,data}=map.image;
 const rgb=(lo,hi,u,v)=>{const i=(Math.round(3+(height-6)*v)*width+Math.round(lo+3+(hi-lo-6)*u))*4;return [...data.slice(i,i+3)];};
 for(const [a,b] of [[0,272],[272,472]])for(let i=0;i<40;i++){
  const [r,g,bl]=rgb(a,b,i/39,.05);assert(r>120&&r>g*1.7&&r>bl*2.1);
 }
 const [left,,,]=rgb(0,272,.42,.50),[right]=rgb(0,272,.58,.50),[joint]=rgb(0,272,.5,.50);
 assert(left>joint+40&&right>joint+40&&Math.abs(left-right)<22);
 const [r,gr]=rgb(272,472,.30,.49);assert(gr>r+14,'dark green short-side lattice instead of painted opening');
});
