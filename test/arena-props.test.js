import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {MAPS} from '../src/simulation.js';
import {createDeskLamp,createPencilVisual,createChipVisual,createCapacitorVisual,createResistorVisual} from '../src/arena-props.js';
import {createTankVisual,animateTankVisual,disposeTankVisual} from '../src/tank-visuals.js';
test('new desk and circuit models remain within actual obstacle envelopes',()=>{
 for(const [map,constructors] of [['desk',{lamp:createDeskLamp,pencil:createPencilVisual}],['circuit',{chip:createChipVisual,capacitor:createCapacitorVisual}]]){
  for(const o of MAPS[map].obstacles){
   const factory=Object.entries(constructors).find(([key])=>o.name.includes(key))?.[1];if(!factory)continue;
   const g=factory(o),bb=new THREE.Box3().setFromObject(g),circle=o.type==='circle';
   const x=circle?o.x:(o.x1+o.x2)/2,z=circle?o.z:(o.z1+o.z2)/2,rx=circle?o.r:(o.x2-o.x1)/2,rz=circle?o.r:(o.z2-o.z1)/2;
   assert.ok(bb.min.x>=x-rx-.025&&bb.max.x<=x+rx+.025,o.name+' x');
   assert.ok(bb.min.z>=z-rz-.025&&bb.max.z<=z+rz+.025,o.name+' z');
   assert.ok(bb.min.y>=-.025&&bb.max.y<=o.height+.025,o.name+' height');
   assert.ok(bb.max.y>=o.height*.95);
   if(o.name.includes('chip')){
    const batches=g.children.filter(m=>m.isInstancedMesh);
    assert.equal(batches.length,1);assert.equal(batches[0].count,60);
    const matrix=new THREE.Matrix4(),p=new THREE.Vector3(),normal=new THREE.Vector3(),q=new THREE.Quaternion(),scale=new THREE.Vector3();
    let i=0;const w=o.x2-o.x1,d=o.z2-o.z1,foot=Math.max(1.55,o.height*.32);
    for(const axis of ['x','z'])for(const side of [-1,1]){
     const span=axis==='x'?d:w,out=axis==='x'?w:d,count=axis==='x'?16:14;
     for(let n=0;n<count;n++){
      batches[0].getMatrixAt(i++,matrix);matrix.decompose(p,q,scale);
      const u=span*(-.43+.86*n/(count-1));
      const expected=new THREE.Vector3(axis==='x'?side*(out/2+.002):u,foot*.48,axis==='z'?side*(out/2+.002):u);
      assert.ok(p.distanceTo(expected)<1e-5);assert.ok(Math.abs(scale.x-span*.025)<1e-5&&Math.abs(scale.y-foot*.72)<1e-5);
      normal.set(0,0,1).applyQuaternion(q);assert.ok(normal.distanceTo(new THREE.Vector3(axis==='x'?side:0,0,axis==='z'?side:0))<1e-5);
     }
    }
   }
   const geo=new Set(),mat=new Set();g.traverse(m=>{if(m.isInstancedMesh)m.dispose();if(m.geometry)geo.add(m.geometry);if(m.material)mat.add(m.material);});geo.forEach(x=>x.dispose());mat.forEach(x=>x.dispose());
  }
 }
});
test('D track shoes circulate over both faces and return on reverse travel',()=>{
 const tank=createTankVisual('D'),links=tank.userData.treads;
 try{
  assert.equal(links.length,48);
  const batches=new Set(links.map(l=>l.userData.batch));assert.equal(batches.size,2);
  assert.ok([...batches].every(b=>b.isInstancedMesh&&b.count===24));
  assert.ok(links.some(l=>l.position.y<.12)&&links.some(l=>l.position.y>.34));
  const before=links.map(l=>l.position.clone());
  animateTankVisual(tank,{vx:0,vz:-10,yaw:0},.1,1);
  assert.ok(links.some((l,i)=>l.position.distanceTo(before[i])>.05));
  const matrix=new THREE.Matrix4();for(const link of links){link.userData.batch.getMatrixAt(link.userData.instanceIndex,matrix);assert.ok(new THREE.Vector3().setFromMatrixPosition(matrix).distanceTo(link.position)<1e-6);}
  animateTankVisual(tank,{vx:0,vz:10,yaw:0},.1,1.1);
  assert.ok(links.every((l,i)=>l.position.distanceTo(before[i])<1e-7));
 }finally{disposeTankVisual(tank);}
});

test('original lamp profile has distinct rubber, enamel and rolled metal bands in the new texture',()=>{
 const lamp=MAPS.desk.obstacles.find(o=>o.name==='lamp'),group=createDeskLamp(lamp),foot=group.getObjectByName('physical-base');
 const points=foot.userData.solidPart.points,tex=foot.material.map;
 assert.equal(foot.userData.finish,'rubber-enamel-rolled-rim');
 assert.equal(tex.name,'desk-lamp-foot-finish');
 assert.equal(foot.geometry.parameters.points.length,points.length);
 const {width,height,data}=tex.image,top=Math.max(...points.map(([,y])=>y)),outerSide=points[2][1];
 const channelAverage=fraction=>{
  const v=(1+fraction*top/outerSide)/(points.length-1),row=Math.floor(v*height);
  return [0,1,2].map(c=>{
   let sum=0;for(let x=0;x<width;x++)sum+=data[(row*width+x)*4+c];
   return sum/width;
  });
 };
 const sole=channelAverage(.08),enamel=channelAverage(.50),rolled=channelAverage(.87);
 assert.ok(sole.every(x=>x<65));
 assert.ok(enamel[1]>enamel[0]&&enamel[2]>enamel[0]);
 assert.ok(rolled[0]>170&&rolled[0]-rolled[2]>40);
 assert.equal(tex.colorSpace,THREE.SRGBColorSpace);
 group.traverse(m=>{
  m.geometry?.dispose();
  if(m.material){m.material.map?.dispose();m.material.bumpMap?.dispose();m.material.dispose();}
 });
});


test('both PCB resistors retain the original box buffers and ten floor contacts without a coplanar shell',()=>{
 const shapes=MAPS.circuit.obstacles.filter(o=>o.name.startsWith('resistor-')),padMat=new THREE.MeshStandardMaterial();
 assert.equal(shapes.length,2);
 const generated=shapes.map(o=>createResistorVisual(o,padMat));
 try{
  for(let i=0;i<generated.length;i++){
   const o=shapes[i],g=generated[i],w=o.x2-o.x1,h=o.height,d=o.z2-o.z1;
   const block=g.getObjectByName('pcb-solid-resistor'),pads=g.getObjectByName('pcb-resistor-board-pads');
   assert.equal(g.children.length,2);
   assert.equal(block.isMesh,true);
   const original=new THREE.BoxGeometry(w,h,d);
   for(const attr of ['position','normal'])assert.deepEqual(block.geometry.getAttribute(attr).array,original.getAttribute(attr).array);
   assert.deepEqual(block.geometry.index.array,original.index.array);
   original.dispose();
   g.updateMatrixWorld(true);
   const bb=new THREE.Box3().setFromObject(block);
   assert.ok(bb.min.distanceTo(new THREE.Vector3(o.x1,0,o.z1))<1e-6);
   assert.ok(bb.max.distanceTo(new THREE.Vector3(o.x2,o.height,o.z2))<1e-6);
   const uv=block.geometry.getAttribute('uv'),normal=block.geometry.getAttribute('normal');
   for(let j=0;j<uv.count;j++){
    const band=Math.abs(normal.getX(j))>.5?2:Math.abs(normal.getY(j))>.5?1:0;
    assert.ok(uv.getX(j)>.04&&uv.getX(j)<.96);
    assert.equal(Math.floor(uv.getY(j)*3),band);
   }
   assert.equal(pads.count,10);assert.equal(pads.isInstancedMesh,true);
   assert.equal(pads.material,padMat);assert.equal(pads.castShadow,true);assert.equal(pads.receiveShadow,true);
   const matrix=new THREE.Matrix4(),p=new THREE.Vector3();let j=0;
   for(let x=-2;x<=2;x++)for(const side of [-1,1]){
    pads.getMatrixAt(j++,matrix);p.setFromMatrixPosition(matrix);
    assert.ok(p.distanceTo(new THREE.Vector3(x*.8,.019,side*(d*.5+.22)))<1e-6);
   }
  }
  const textures=generated.map(g=>g.children[0].material.map);
  assert.notEqual(textures[0],textures[1]);
  assert.equal(textures[0].image.data,textures[1].image.data,'re-use generated pixels across both assets');
 }finally{
  for(const g of generated)for(const m of g.children){
   m.geometry.dispose();if(m.material===padMat){m.dispose();continue;}
   m.material.map.dispose();m.material.bumpMap.dispose();m.material.dispose();
  }
  padMat.dispose();
 }
});

test('coherent PCB solder/ceramic wraps occupy distinct padded atlas bands',()=>{
 const padMat=new THREE.MeshStandardMaterial(),o=MAPS.circuit.obstacles.find(o=>o.name.startsWith('resistor-'));
 const g=createResistorVisual(o,padMat),m=g.children[0].material;
 function sample(texture,band,u,v){
  const {data,width,height}=texture.image;
  const x=Math.floor((.045+.91*u)*width),y=Math.floor((band+.045+.91*v)*height/3);
  return data[(y*width+x)*4];
 }
 try{
  assert.equal(m.map.colorSpace,THREE.SRGBColorSpace);
  assert.equal(m.bumpMap.colorSpace,THREE.NoColorSpace);
  assert.equal(m.emissive.getHex(),0);
  for(const band of [0,1]){
   const solder=sample(m.map,band,.05,.54),middle=sample(m.map,band,.5,.54);
   assert.ok(solder-middle>=48,[band,solder,middle].join(' / '));
  }
  assert.ok(sample(m.map,2,.55,.52)-sample(m.map,0,.5,.52)>=65,'short face continues the same terminal instead of a blue box edge');
  assert.ok(sample(m.map,0,.50,.57)-sample(m.map,0,.50,.05)>=40,'ceramic wall and lower bed are distinct');
  assert.ok(sample(m.bumpMap,0,.50,.52)-sample(m.bumpMap,0,.54,.52)>=17,'etched code is baked into relief rather than overlaid');
 }finally{
  for(const obj of g.children)obj.geometry.dispose();
  g.children[1].dispose();padMat.dispose();m.map.dispose();m.bumpMap.dispose();m.dispose();
 }
});

test('D uses rendered world displacement for belt and wheel contact, including turns and stops',()=>{
 const tank=createTankVisual('D'),[left,right]=tank.userData.trackDrives,s=tank.scale.z;
 try{
  const state={vx:0,vz:0,yaw:0},wheel=left.wheels[0],q=wheel.quaternion.clone();
  const distance=.18;
  animateTankVisual(tank,state,.06,1,{distance,turn:0});
  for(const drive of [left,right]){
   assert.ok(Math.abs(drive.localTravel*s-distance)<1e-9);
   assert.ok(Math.abs(drive.wheelAngle*drive.wheelRadius*s-distance)<1e-9);
  }
  const expected=q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),distance/(left.wheelRadius*s)));
  assert.ok(wheel.quaternion.angleTo(expected)<1e-6);
  animateTankVisual(tank,state,.001,1.5,{distance,turn:0});
  assert.ok(Math.abs(left.localTravel*s-2*distance)<1e-9,'same displayed displacement, independent frame interval');
  const phase=left.localTravel,version=left.batch.instanceMatrix.version;
  animateTankVisual(tank,{vx:8,vz:-8,yaw:0},.06,2,{distance:0,turn:0});
  assert.equal(left.localTravel,phase);assert.equal(left.batch.instanceMatrix.version,version);
  const turn=.31;
  animateTankVisual(tank,state,.06,2.1,{distance:0,turn});
  assert.ok(left.localTravel<phase&&right.localTravel>phase);
  assert.ok(Math.abs((right.localTravel-left.localTravel)-turn*(right.x-left.x))<1e-9);
  animateTankVisual(tank,state,.06,2.2,{distance:-.36,turn:-turn});
  assert.ok(Math.abs(left.localTravel)<1e-9&&Math.abs(right.localTravel)<1e-9);
 }finally{disposeTankVisual(tank);}
});
