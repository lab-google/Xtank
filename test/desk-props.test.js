import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createNotebookSurface,createDeskNotebookVisual} from '../src/desk-notebook-visual.js';
import {MAPS} from '../src/simulation.js';
import {ceramicDimensions,notebookDimensions} from '../src/desk-props.js';
test('ceramic print maps equal horizontal and vertical world lengths on actual desk obstacle',()=>{
 for(const cup of MAPS.desk.obstacles.filter(o=>o.name.includes('cup'))){
  const d=ceramicDimensions(cup.r,cup.height);
  const worldX=d.inkScale/d.textureWidth*2*Math.PI*(cup.r+d.baseRadius)/2;
  const worldY=d.slant/d.textureHeight;
  assert.ok(Math.abs(worldX/worldY-1)<1e-9);
  assert.ok(d.textureWidth<=8192&&d.baseRadius<=cup.r&&d.thickness>0);
 }
});
test('notebook covers and page block stay inside authoritative obstacle height and footprint',()=>{
 for(const o of MAPS.desk.obstacles.filter(o=>o.name.includes('notebook'))){
  const w=o.x2-o.x1,d=o.z2-o.z1,p=notebookDimensions(w,o.height,d);
  assert.equal(p.pagesHeight+2*p.cover,o.height);
  assert.ok(p.pagesWidth<w&&p.pagesDepth<d&&p.pagesHeight>0);
 }
});

test('desk notebook artwork uses one filtered atlas and never draws coplanar internal faces',()=>{
 const mat=createNotebookSurface(16);
 assert.equal(mat.map.image.width,512);assert.equal(mat.map.image.height,512);
 assert.equal(mat.map.colorSpace,THREE.SRGBColorSpace);assert.equal(mat.map.generateMipmaps,true);
 assert.equal(mat.map.minFilter,THREE.LinearMipmapLinearFilter);assert.equal(mat.map.anisotropy,4);
 for(const o of MAPS.desk.obstacles.filter(o=>o.name.includes('notebook'))){
  const book=createDeskNotebookVisual(o,mat);
  assert.deepEqual(book.children.map(mesh=>mesh.geometry.index.count),[30,24,30]);
  assert.ok(book.children.every(mesh=>mesh.material===mat&&mesh.castShadow&&mesh.receiveShadow));
  const bound=new THREE.Box3().setFromObject(book);
  const actual=[bound.min.x,bound.min.y,bound.min.z,bound.max.x,bound.max.y,bound.max.z];
  [o.x1,0,o.z1,o.x2,o.height,o.z2].forEach((value,i)=>assert.ok(Math.abs(value-actual[i])<1e-6));
  // The binding's UVs are on the existing west page-block face, not a decal mesh in front of it.
  const pages=book.children[1].geometry,uv=pages.getAttribute('uv');
  assert.ok(uv.getY(4)>.5&&uv.getY(0)<.5);
 }
});
