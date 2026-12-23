import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CLASSIC_MAPS} from '../src/classic-maps.js';
import {classicSolidLayers} from '../src/classic-map-volumes.js';
import {createClassicObstacle} from '../src/classic-map-art.js';

const near=(a,b)=>Math.abs(a-b)<.0001;
const layout=CLASSIC_MAPS.seoul.obstacles;

test('only both Seoul hall bases get the opaque stone terrace and keep exact solid dimensions',()=>{
 for(const o of layout){
  const root=createClassicObstacle('seoul',o),base=root.getObjectByName('solid-base');
  assert.equal(root.userData.collidable,true);
  assert.equal(base.material.name==='seoul-hall-woldae-stone',o.style==='hall');
  if(o.style!=='hall')continue;
  root.updateMatrixWorld(true);
  const layer=classicSolidLayers(o)[0],box=new THREE.Box3().setFromObject(base);
  assert.ok(near(box.min.x,layer.x1)&&near(box.max.x,layer.x2)&&near(box.min.z,layer.z1)&&near(box.max.z,layer.z2));
  assert.ok(near(box.min.y,0)&&near(box.max.y,layer.y1));
  assert.equal(base.receiveShadow,true);assert.equal(base.material.transparent,false);
  assert.equal(base.material.emissive.getHex(),0);
  assert.notEqual(root.getObjectByName('solid-body').material.name,base.material.name);
  assert.equal(root.getObjectByName('solid-continuous-roof').userData.continuousRoof,true);
 }
});

test('stone cap, body and lower foot differ visibly; joints are offset and wrap continuously',()=>{
 const o=layout.find(o=>o.style==='hall'),base=createClassicObstacle('seoul',o).getObjectByName('solid-base');
 const map=base.material.map.image,relief=base.material.bumpMap.image;
 assert.deepEqual([map.width,map.height],[512,256]);assert.equal(base.material.map.wrapS,THREE.RepeatWrapping);
 const pixel=(im,u,v)=>im.data[(Math.floor(v*im.height)*im.width+Math.floor(u*im.width))*4];
 assert.ok(pixel(map,.11,.95)-pixel(map,.11,.05)>61);
 assert.ok(pixel(map,.12,.26)-pixel(map,.001,.26)>25);
 assert.ok(pixel(map,.12,.63)-pixel(map,.167,.63)>25);
 assert.ok(pixel(relief,.12,.26)-pixel(relief,.001,.26)>27);
 const pos=base.geometry.getAttribute('position'),norm=base.geometry.getAttribute('normal'),uv=base.geometry.getAttribute('uv');
 const corners=new Map();
 for(let i=0;i<uv.count;i++){
  if(Math.abs(norm.getY(i))>.5)continue;
  const key=pos.getX(i)+':'+pos.getY(i)+':'+pos.getZ(i);
  if(!corners.has(key))corners.set(key,[]);
  corners.get(key).push([uv.getX(i),uv.getY(i)]);
 }
 assert.equal(corners.size,8);
 for(const values of corners.values()){
  assert.equal(values.length,2);
  const diff=Math.abs(values[0][0]-values[1][0]);
  assert.ok(near(diff,Math.round(diff))&&near(values[0][1],values[1][1]));
 }
});
