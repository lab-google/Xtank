import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS} from '../src/simulation.js';
import {createChipVisual} from '../src/arena-props.js';
import {legacySolidParts} from '../src/legacy-map-volumes.js';
import {chipPackageFinish,chipPackageStamp,chipPackageUV,chipPackageTile} from '../src/chip-package-finish.js';

const fixtures=MAPS.circuit.obstacles.filter(o=>o.name.includes('chip'));
test('all existing chips have unique fictional identifiers and a visibly distinct corner index',()=>{
 assert.deepEqual(fixtures.map(o=>chipPackageFinish(o.name).id),['U01','U02','U03']);
 const digests=fixtures.map(o=>{
  const finish=chipPackageFinish(o.name);let n=0,d=0,r=0;const glyph=[];
  for(let y=0;y<100;y++)for(let x=0;x<100;x++){
   const stamp=chipPackageStamp(finish,(y+.5)/100,(x+.5)/100);
   if(stamp==='number'){n++;glyph.push(y*100+x);}
   if(stamp==='dimple')d++;if(stamp==='index')r++;
  }
  assert(n>340&&d>45&&r>18);return glyph.join(',');
 });
 assert.equal(new Set(digests).size,3);
 assert.equal(chipPackageFinish('resistor-nw'),null);
});
test('the roof takes the stamp tile; all other faces use the padded plain tile',()=>{
 for(const o of fixtures){
  const model=createChipVisual(o),cap=model.getObjectByName('physical-metal');
  const {position,normal,uv}=cap.geometry.attributes;
  assert.equal(model.children.length,4);
  assert(!Array.isArray(cap.material));assert.equal(cap.material.emissive.getHex(),0);
  assert.equal(cap.userData.packageLabel,chipPackageFinish(o.name).id);
  const [{w,h,d}]=legacySolidParts(o).filter(p=>p.role==='metal');
  assert.deepEqual([cap.geometry.parameters.width,cap.geometry.parameters.height,cap.geometry.parameters.depth],[w,h,d]);
  let roof=0;
  for(let i=0;i<position.count;i++){
   const top=normal.getY(i)>.5,u=uv.getX(i),v=uv.getY(i);
   assert.equal(chipPackageTile(u,v).top,top);
   assert(u>.02&&u<.98&&v>.025&&v<.97);
   if(top)roof++;
  }
  assert.equal(roof,4);
  const sample=cap.material.map.image;
  assert.deepEqual([sample.width,sample.height],[256,256]);
  const valueAt=(u,v,top)=>{const [a,b]=chipPackageUV(u,v,top);return sample.data[(Math.floor(b*256)*256+Math.floor(a*256))*4];};
  let topSalient=0,sideSalient=0;
  for(let u=.1;u<.9;u+=.016)for(let v=.1;v<.9;v+=.016){
   if(valueAt(u,v,true)>115)topSalient++;
   if(valueAt(u,v,false)>115)sideSalient++;
  }
  assert(topSalient>35);assert.equal(sideSalient,0);
 }
});
