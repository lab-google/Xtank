import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {MAPS} from '../src/simulation.js';
import {createPencilVisual} from '../src/arena-props.js';
import {legacySolidParts} from '../src/legacy-map-volumes.js';

const pencils=MAPS.desk.obstacles.filter(o=>o.name.endsWith('-pencil'));
function sample(map,u,v){
 const {data,width,height}=map.image;
 return data.slice((Math.floor(v*height)*width+Math.floor(u*width))*4).slice(0,4);
}

test('the pencil reveals graphite and a ribbed ferrule in its original real solid mesh',()=>{
 assert.equal(pencils.length,4);
 const firstSources=[],createdWrappers=new Set();
 for(const o of pencils){
  const root=createPencilVisual(o),parts=legacySolidParts(o);
  assert.deepEqual(root.children.map(m=>m.userData.solidPart),parts);
  assert.equal(root.children.length,12);
  const map1=root.getObjectByName('physical-wood').material.map;
  const map2=root.getObjectByName('physical-metal').material.map;
  if(!firstSources.length)firstSources.push(map1.source,map2.source);
  assert.deepEqual([map1.source,map2.source],firstSources);
  assert.ok(!createdWrappers.has(map1)&&!createdWrappers.has(map2));
  createdWrappers.add(map1);createdWrappers.add(map2);
  assert.equal(map1.name,'desk-pencil-cedar-graphite');assert.equal(map2.name,'desk-pencil-ribbed-ferrule');
  assert.equal(map1.colorSpace,THREE.SRGBColorSpace);assert.equal(map2.colorSpace,THREE.SRGBColorSpace);
  const graphite=sample(map1,.5,.75),wood=sample(map1,.16,.75);
  assert.ok(graphite[0]<85&&wood[0]>200&&wood[0]-graphite[0]>110);
  assert.equal(graphite[3],255);assert.equal(wood[3],255);
  const groove=sample(map2,.20,.25),hump=sample(map2,.48,.25);
  assert.ok(hump[0]-groove[0]>32);
  const side=root.children.find(m=>m.userData.solidPart.role==='wood'),uv=side.geometry.getAttribute('uv'),n=side.geometry.getAttribute('normal');
  for(let i=0;i<uv.count;i++){
   assert.ok(uv.getX(i)>0&&uv.getX(i)<1&&uv.getY(i)>0&&uv.getY(i)<1);
   assert.equal(uv.getY(i)>.5,Math.abs(n.getX(i))>.9);
  }
  assert.ok(root.getObjectByName('physical-wood').material.roughness>root.getObjectByName('physical-metal').material.roughness);
  const mats=new Set();
  for(const mesh of root.children){mesh.geometry.dispose();mats.add(mesh.material);}
  for(const mat of mats){mat.map?.dispose();mat.bumpMap?.dispose();mat.dispose();}
 }
});
