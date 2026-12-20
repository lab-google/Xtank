import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CHIP_SIDE_CONTACTS,chipContactOffset,circuitTerminalFanouts} from '../src/circuit-fanout.js';
import {MAPS,WIDTH,DEPTH} from '../src/simulation.js';
import {createChipVisual} from '../src/arena-props.js';
import {Matrix4,Vector3} from 'three';

test('board art joins twelve local test-pad runs to existing chip contacts',()=>{
 const obstacles=MAPS.circuit.obstacles;
 const routes=circuitTerminalFanouts(WIDTH,DEPTH,obstacles);
 assert.equal(routes.length,12);
 assert.deepEqual(routes,circuitTerminalFanouts(WIDTH,DEPTH,obstacles));
 for(const name of ['chip-sw','chip-ne']){
  const chip=obstacles.find(o=>o.name===name),rows=routes.filter(r=>r.chip===name);
  assert.equal(rows.length,6);
  const inlays=createChipVisual(chip).getObjectByName('chip-contact-inlays');
  assert.equal(inlays.count,2*(CHIP_SIDE_CONTACTS.x+CHIP_SIDE_CONTACTS.z));
  const matrix=new Matrix4(), translation=new Vector3();
  const center=(chip.z1+chip.z2)/2, span=chip.z2-chip.z1;
  for(const {index,side,path,contact,trackWidth,terminalSize} of rows){
   const edge=side<0?chip.x1:chip.x2;
   assert.equal(path.length,4);
   assert(trackWidth<terminalSize && terminalSize<2);
   assert(Math.abs(path[0][1]-(center+chipContactOffset('x',span,index)))<1e-8);
   inlays.getMatrixAt(index+(side>0?CHIP_SIDE_CONTACTS.x:0),matrix);
   translation.setFromMatrixPosition(matrix);
   assert(Math.abs((translation.z+center)-path[0][1])<2e-6);
   assert.equal(contact[1],path[0][1]);
   assert(side*(contact[0]-edge)>0);
   for(let j=1;j<4;j++){
    const a=path[j-1],b=path[j],dx=b[0]-a[0],dz=b[1]-a[1];
    assert(side*dx>0);
    assert(j===2?Math.abs(Math.abs(dx)-Math.abs(dz))<1e-8:dz===0);
    for(let i=0;i<=60;i++){
     const f=i/60,x=a[0]+f*dx,z=a[1]+f*dz;
     assert(x>0&&x<WIDTH&&z>0&&z<DEPTH);
     assert(!obstacles.some(o=>o.type==='box'
      ?x>=o.x1-.3&&x<=o.x2+.3&&z>=o.z1-.3&&z<=o.z2+.3
      :Math.hypot(x-o.x,z-o.z)<=o.r+.3));
    }
   }
   assert(rows.every(other=>other.index===index||
    Math.abs(other.path.at(-1)[1]-path.at(-1)[1])>terminalSize));
  }
 }
});

test('the decorative route is omitted for absent pads, invalid dimensions or an occupied corridor',()=>{
 assert.deepEqual(circuitTerminalFanouts(0,300,MAPS.circuit.obstacles),[]);
 assert.deepEqual(circuitTerminalFanouts(300,300,[]),[]);
 const blocking={type:'box',x1:35,x2:56,z1:80,z2:165,name:'mock obstructed corridor'};
 const routes=circuitTerminalFanouts(WIDTH,DEPTH,[...MAPS.circuit.obstacles,blocking]);
 assert.equal(routes.length,6);
 assert(routes.every(route=>route.chip==='chip-ne'));
});
