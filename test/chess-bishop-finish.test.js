import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {MAPS} from '../src/simulation.js';
import {legacySolidParts} from '../src/legacy-map-volumes.js';
import {createChessPieceVisual} from '../src/chess-piece-visuals.js';

function shadeAt(m,u,v){
 const {data,width,height}=m.image;
 const start=(Math.floor(v*height)*width+Math.floor(u*width))*4;
 return Array.from(data.slice(start,start+4));
}
function marked(root){return root.children.find(x=>x.material.map.name==='chess-bishop-miter-marble');}
test('both bishop heads have the beveled miter on the same original physical crown and share one opaque atlas',()=>{
 const bishops=MAPS.chess.obstacles.filter(o=>o.name.includes('bishop'));
 assert.equal(bishops.length,2);
 let map;
 for(const o of bishops){
  const root=createChessPieceVisual(o),head=marked(root);
  const originals=legacySolidParts(o);
  assert.deepEqual(root.children.map(m=>m.userData.solidPart),originals);
  assert.equal(head.geometry.type,'LatheGeometry');
  assert.equal(head.userData.solidPart,originals.filter(x=>x.role==='body').at(-1));
  assert.equal(head.material.transparent,false);
  assert.equal(head.material.map.colorSpace,THREE.SRGBColorSpace);
  assert.equal(head.material.bumpMap.source,root.children[0].material.bumpMap.source);
  for(const u of [.12,.62]){
   const core=shadeAt(head.material.map,u,.60),plain=shadeAt(head.material.map,u+.09,.60);
   const endOutside=shadeAt(head.material.map,u,.88);
   assert.ok(core[0]<90&&plain[0]>150&&endOutside[0]>150,[core,plain,endOutside].join('|'));
   assert.equal(core[3],255);
  }
  if(map){assert.notEqual(map,head.material.map);assert.equal(map.source,head.material.map.source);}
  map=head.material.map;
 }
 for(const o of MAPS.chess.obstacles.filter(o=>!o.name.includes('bishop')))
  assert.equal(marked(createChessPieceVisual(o)),undefined);
});
