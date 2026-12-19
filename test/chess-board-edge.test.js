import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createChessBoardEdgeVisual} from '../src/chess-board-visual.js';

test('the visual border covers only the outer margin and has no simulated collider',()=>{
 for(const [width,depth] of [[300,300],[110,73]]){
  const border=createChessBoardEdgeVisual(width,depth),m=new THREE.Matrix4();
  assert.equal(border.userData.collidable,false);
  assert.equal(border.children.length,2);
  const levels=[];
  for(const strip of border.children){
   assert.equal(strip.count,4);
   assert.equal(strip.userData.collidable,false);
   assert.equal(strip.castShadow,false);
   const faces=[];
   for(let i=0;i<4;i++){
    strip.getMatrixAt(i,m);
    const [w,h,d]=[m.elements[0],m.elements[5],m.elements[10]], [x,y,z]=m.elements.slice(12,15);
    assert.ok(w>0&&h>0&&d>0);
    assert.ok(x-w/2>=-.0001&&x+w/2<=width+.0001);
    assert.ok(z-d/2>=-.0001&&z+d/2<=depth+.0001);
    assert.ok(y+h/2<=.25);
    const edge=z+d/2<=.8001?'north':z-d/2>=depth-.8001?'south':
     x+w/2<=.8001?'west':x-w/2>=width-.8001?'east':null;
    assert.ok(edge,'inlay may not enter the playable face of the board');
    faces.push(edge);
   }
   levels.push(m.elements[13]);
   assert.deepEqual(faces,['north','south','west','east']);
  }
  assert.ok(levels[1]>levels[0],'the contrasting line should be rendered above the wooden reveal');
  assert.ok(border.children[1].material.color.getHex()>border.children[0].material.color.getHex());
 }
});
