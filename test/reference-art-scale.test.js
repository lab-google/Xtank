import * as THREE from 'three';
import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS,WIDTH,DEPTH} from '../src/simulation.js';
import {createReferenceBackdrop} from '../src/reference-arena-art.js';
import {mapTextureResolution,materialFinish} from '../src/map-materials.js';
import {legacySolidParts} from '../src/legacy-map-volumes.js';
test('reference props are taller than their ground radius and retain shared collision shapes',()=>{
 for(const o of MAPS.desk.obstacles.filter(o=>o.name.includes('cup'))){assert.ok(o.height>=o.r*2);assert.ok(legacySolidParts(o).length>0);}
 for(const o of MAPS.chess.obstacles){const width=o.type==='circle'?2*o.r:o.x2-o.x1;assert.ok(o.height>width);assert.ok(legacySolidParts(o).length>0);}
});
test('railway continuous walls stay outside the playable rectangle',()=>{
 const root=createReferenceBackdrop('railway',WIDTH,DEPTH);
 const walls=root.children.filter(m=>m.name.startsWith('railway-continuous-rock-wall-'));
 assert.equal(walls.length,4);
 for(const wall of walls){const p=wall.geometry.getAttribute('position');assert.ok(p.count>1500);for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);assert.ok(x<0||x>WIDTH||z<0||z>DEPTH);}}
 assert.equal(root.userData.collidable,false);
});
test('railway rocky surround closes every quarter with identical positions, normals and wrapped UVs',()=>{
 const root=createReferenceBackdrop('railway',WIDTH,DEPTH);
 const walls=root.children.filter(m=>m.name.startsWith('railway-continuous-rock-wall-'));
 assert.equal(walls.length,4);
 assert.equal(new Set(walls.map(w=>w.material)).size,1);
 const tuple=(a,i)=>[a.getX(i),a.getY(i),a.getZ(i)];
 for(let side=0;side<4;side++){
  const a=walls[side].geometry,b=walls[(side+1)%4].geometry,{rockRows:rows,rockCols:cols}=a.userData;
  assert.equal(a.index.count/3,2*144*12,'do not add terrain triangles to a side');
  const stride=cols+1;
  for(let row=0;row<=rows;row++){
   const l=row*stride+cols,r=row*stride;
   for(const k of ['position','normal','color'])assert.deepEqual(tuple(a.getAttribute(k),l),tuple(b.getAttribute(k),r),k);
   const u=a.getAttribute('uv'),v=b.getAttribute('uv');
   assert.equal(u.getY(l),v.getY(r));
   assert.equal(u.getX(l)-v.getX(r),side===3?12:0,'texture tiling must wrap seamlessly');
   assert.ok(Math.abs(new THREE.Vector3(...tuple(a.getAttribute('normal'),l)).length()-1)<1e-5);
  }
 }
});

test('exterior rock blocks background sightlines across all four seams without occupying the battle',()=>{
 const root=createReferenceBackdrop('railway',WIDTH,DEPTH);
 const walls=root.children.filter(m=>m.name.startsWith('railway-continuous-rock-wall-'));
 for(const [x,z] of [[0,0],[WIDTH,0],[WIDTH,DEPTH],[0,DEPTH]]){
  const ix=x? -1:1,iz=z? -1:1;
  for(const y of [1.2,3.7,8])for(const f of [-.08,0,.08]){
   const origin=new THREE.Vector3(x+16*ix,y,z+16*iz);
   const direction=new THREE.Vector3(-ix*(1+f),0,-iz*(1-f)).normalize();
   const ray=new THREE.Raycaster(origin,direction,0,90);
   const [hit]=ray.intersectObjects(walls,false);
   assert.ok(hit,'visible hole at '+[x,z,y,f].join(','));
   assert.ok(hit.point.x<0||hit.point.x>WIDTH||hit.point.z<0||hit.point.z>DEPTH);
  }
 }
 assert.equal(root.userData.collidable,false);
});

test('dark marble uses its own full-resolution colored mineral field',()=>{
 assert.equal(mapTextureResolution('marble-dark'),1024);
 const {map,bumpMap}=materialFinish('marble-dark');const data=map.image.data;
 let min=255,max=0,chromatic=false;
 for(let i=0;i<data.length;i+=4){min=Math.min(min,data[i+1]);max=Math.max(max,data[i+1]);chromatic ||= data[i]!==data[i+1];}
 assert.ok(chromatic&&max-min>55);map.dispose();bumpMap.dispose();
});
