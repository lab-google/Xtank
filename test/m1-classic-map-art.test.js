import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Game,MAPS,WIDTH,DEPTH} from '../src/simulation.js';
import {createClassicObstacle,createClassicFloor,createClassicBackdrop} from '../src/classic-map-art.js';
import {classicSolidLayers,hasSteppedRoof,intersectsClassicRoof,hasContinuousRoof,continuousRoofRings,roofFrustumDistanceSquared} from '../src/classic-map-volumes.js';
for(const id of ['seoul','railway']){
 test(id+' every solid visual matches authoritative layer geometry',()=>{
  for(const o of MAPS[id].obstacles){
   const model=createClassicObstacle(id,o),bb=new THREE.Box3().setFromObject(model);
   assert.equal(model.userData.collidable,true);assert.equal(model.userData.obstacleName,o.name);
   assert.ok(Math.abs(bb.min.x-o.x1)<.01&&Math.abs(bb.max.x-o.x2)<.01);
   assert.ok(Math.abs(bb.min.z-o.z1)<.01&&Math.abs(bb.max.z-o.z2)<.01);
   assert.ok(Math.abs(bb.min.y)<.01&&Math.abs(bb.max.y-o.height)<.01);
   if(id==='railway'){
    const solid=model.children.find(m=>m.name==='railway-sloped-armor');assert.ok(solid?.userData.railwayProfile);
    assert.ok(solid.geometry.getAttribute('normal').count>0);continue;
   }
   const solid=model.children.filter(m=>m.userData.solidLayer),layers=classicSolidLayers(o).filter(l=>!hasContinuousRoof(o)||l.kind!=='roof');
   assert.equal(solid.length,layers.length);
   for(let i=0;i<layers.length;i++){
    const m=solid[i],l=layers[i],p=m.geometry.parameters;
    assert.equal(p.width,l.w);assert.equal(p.depth,l.d);assert.ok(Math.abs(p.height-(l.y1-l.y0))<.001);
    assert.ok(Math.abs(m.position.y-(l.y1+l.y0)/2)<.001);
   }
   if(hasContinuousRoof(o)){
    const roof=model.getObjectByName('solid-continuous-roof');assert.ok(roof?.userData.continuousRoof);
    const rings=continuousRoofRings(o),pos=roof.geometry.getAttribute('position'),cx=(o.x1+o.x2)/2,cz=(o.z1+o.z2)/2;
    assert.equal(pos.count,24*(rings.length-1)+12);
    for(let i=0;i<pos.count;i++)assert.equal(intersectsClassicRoof(o,cx+pos.getX(i),pos.getY(i),cz+pos.getZ(i),.001),true,'visible roof vertex must collide');
    for(let i=1;i<rings.length;i++){const a=rings[i-1],b=rings[i],y=(a.y+b.y)/2,x=(a.w+b.w)/4,z=(a.d+b.d)/4;assert.ok(roofFrustumDistanceSquared(x,y,z,a,b)<1e-12);assert.ok(roofFrustumDistanceSquared(x+1,y,z+1,a,b)>.001);}
   }
  }
 });
 test(id+' floor details are flat and background outside arena',()=>{
  const floor=createClassicFloor(id,WIDTH,DEPTH),back=createClassicBackdrop(id,WIDTH,DEPTH);
  for(const root of [floor,back])assert.equal(root.userData.collidable,false);
  assert.ok(floor.children.length>=3);assert.equal(back.children.length,4);
  const m=new THREE.Matrix4(),unit=new THREE.Box3(new THREE.Vector3(-.5,-.5,-.5),new THREE.Vector3(.5,.5,.5));
  for(const obj of floor.children)for(let i=0;i<obj.count;i++){obj.getMatrixAt(i,m);const bb=unit.clone().applyMatrix4(m);assert.ok(bb.min.y>=0&&bb.max.y<.08);}
  for(const obj of back.children)for(let i=0;i<obj.count;i++){obj.getMatrixAt(i,m);const bb=unit.clone().applyMatrix4(m);assert.ok(bb.max.x<0||bb.min.x>WIDTH||bb.max.z<0||bb.min.z>DEPTH);}
 });
}

test('railway sleepers and rails have distinct physical surface layers',()=>{
 const root=createClassicFloor('railway',WIDTH,DEPTH),matrix=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),scale=new THREE.Vector3();
 for(const center of [WIDTH*.25,WIDTH*.75]){
  const layers=new Map();let rails=0,sleepers=0;
  for(const mesh of root.children)for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,matrix);matrix.decompose(p,q,scale);
   const offset=Math.abs(p.x-center),long=scale.z>DEPTH-3;
   const sleeper=offset<.001&&scale.x>14&&scale.z<1;
   const rail=Math.abs(offset-6)<.001&&long;
   const bed=offset<.001&&long&&scale.x>16;
   if(sleeper){layers.set('sleeper',p.y);sleepers++;}
   if(rail){layers.set('rail',p.y);rails++;}
   if(bed)layers.set('bed',p.y);
   if(sleeper||rail||bed)for(const o of MAPS.railway.obstacles){
    assert.ok(p.x+scale.x/2<=o.x1||p.x-scale.x/2>=o.x2||p.z+scale.z/2<=o.z1||p.z-scale.z/2>=o.z2,
      'track layer overlaps solid maze obstacle '+o.name);
   }
  }
  assert.equal(layers.size,3);assert.equal(rails,2);assert.ok(sleepers>90);
  assert.ok(layers.get('rail')>layers.get('sleeper')&&layers.get('sleeper')>layers.get('bed'));
 }
});
test('Seoul tile courses follow the actual slope on long faces and hips without ring seams',()=>{
 for(const obstacle of MAPS.seoul.obstacles.filter(hasContinuousRoof)){
  const roof=createClassicObstacle('seoul',obstacle).getObjectByName('solid-continuous-roof');
  const rings=continuousRoofRings(obstacle),uv=roof.geometry.getAttribute('uv');
  for(let face=0;face<4;face++){
   let prior=0;
   for(let k=1;k<rings.length;k++){
    const a=rings[k-1],b=rings[k],at=(k-1)*24+face*6;
    const rise=b.y-a.y,inward=(face%2===0?b.w-a.w:b.d-a.d)/2;
    const low=uv.getY(at),high=uv.getY(at+2);
    assert.ok(Math.abs(low-prior)<1e-6,'course discontinuity');
    assert.ok(Math.abs(Math.hypot(rise,inward)/(8*(high-low))-.70)<1e-5,'slope course is 0.70 world units');
    const span=face%2===0?a.d:a.w;
    assert.ok(Math.abs(span/(8*Math.abs(uv.getX(at+1)-uv.getX(at)))-.60)<1e-6,'across-course spacing is 0.60 world units');
    prior=high;
   }
  }
 }
});

test('classic facade inlays have separated depth bands and stay on collision surfaces',()=>{
 for(const id of ['seoul','railway'])for(const o of MAPS[id].obstacles){
  const model=createClassicObstacle(id,o),matrix=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),scale=new THREE.Vector3(),normal=new THREE.Vector3();
  const layers=new Set();
  for(const mesh of model.children.filter(m=>m.isInstancedMesh))for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,matrix);matrix.decompose(p,q,scale);normal.set(0,0,1).applyQuaternion(q);
   const gap=Math.abs(normal.y)>.9?p.y-o.height:Math.abs(normal.x)>.9?Math.abs(p.x)-(o.x2-o.x1)/2:Math.abs(p.z)-(o.z2-o.z1)/2;
   assert.ok(gap>.0005&&gap<.009,'surface inlay outside valid layer '+o.name+' '+gap);
   if(Math.abs(normal.y)>.9){const ridge=classicSolidLayers(o).at(-1);assert.ok(Math.abs(p.x)+scale.x/2<=ridge.w/2+.01);assert.ok(Math.abs(p.z)+scale.y/2<=ridge.d/2+.01);}
   else if(hasSteppedRoof(o))assert.ok(p.y+scale.y/2<=classicSolidLayers(o)[1].y1+.01,'facade must not float above wall');
   layers.add(Math.round(gap*10000));
  }
  if(id==='seoul'&&o.style!=='wall')assert.ok(layers.size>=2,'layered artwork '+o.name);
  if(id==='railway'){const body=model.children.find(m=>m.name==='railway-sloped-armor');assert.ok(body.material.map&&body.material.bumpMap,'railway steel panel surface '+o.name);}
 }
});

test('exterior skyline uses genuine pitched roof geometry, still outside the arena',()=>{
 for(const id of ['seoul']){
  const back=createClassicBackdrop(id,WIDTH,DEPTH);
  const roof=back.children.find(m=>m.geometry.type==='BufferGeometry');
  assert.ok(roof&&roof.count===48);
  const pos=roof.geometry.getAttribute('position'),ridge=new Set();
  for(let i=0;i<pos.count;i++)if(pos.getY(i)>.49)ridge.add(pos.getZ(i));
  assert.equal(ridge.size,1,'roof has a narrow ridge rather than a flat slab');
 }
});

test('profiled roofs block real roof solids and let high rounds clear empty eave space',()=>{
 for(const id of ['seoul'])for(const o of MAPS[id].obstacles.filter(hasSteppedRoof)){
  const layers=classicSolidLayers(o),last=layers.at(-1),cx=(o.x1+o.x2)/2,cz=(o.z1+o.z2)/2,y=(last.y0+last.y1)/2;
  assert.ok(layers.length>3);assert.ok(last.w<layers[0].w&&last.d<layers[0].d);
  assert.equal(intersectsClassicRoof(o,cx,y,cz,.05),true,o.name+' ridge');
  assert.equal(intersectsClassicRoof(o,o.x1+.1,y,o.z1+.1,.05),false,o.name+' empty upper corner');
  assert.equal(intersectsClassicRoof(o,o.x1+.1,1,o.z1+.1,.05),true,o.name+' ground solid');
  assert.equal(intersectsClassicRoof(o,cx,o.height+1,cz,.05),false,o.name+' clear above roof');
 }
});

test('actual artillery clears empty roof eaves but detonates on the occupied ridge',()=>{
 const o={type:'box',name:'profile-test',style:'hall',x1:90,x2:110,z1:90,z2:110,height:17};
 for(const [z,expected] of [[90.1,'range'],[100,'obstacle']]){
  const g=new Game({mapId:'seoul',mode:'TDM',size:2,selectedTank:'X',botKinds:['X']});
  g.humanIds=new Set(g.tanks.map(t=>t.id));g.obstacles=[o];
  const [p,e]=g.tanks;Object.assign(p,{x:45,z,aimYaw:-Math.PI/2,weapon:'napalm'});Object.assign(e,{x:200,z:200});
  assert.ok(g.fire(p));let impact;
  for(let i=0;i<100&&!impact;i++)impact=g.update(.05).find(v=>v.type==='explosion');
  assert.ok(impact);assert.equal(impact.cause,expected);
  if(expected==='obstacle')assert.ok(impact.y>14&&impact.x>=90&&impact.x<=110);
  else assert.ok(impact.x>110);
 }
});

// Railway no longer uses the station-roof backdrop in actual play. Check the
// reference rock wall geometry instead of requiring palace-like roof ridges.
test('railway reference rock walls stay outside collision arena',async()=>{
 const {createReferenceBackdrop}=await import('../src/reference-arena-art.js');
 const root=createReferenceBackdrop('railway',WIDTH,DEPTH),walls=root.children.filter(m=>m.name.startsWith('railway-continuous-rock-wall-'));
 assert.equal(walls.length,4);
 for(const wall of walls){const bb=new THREE.Box3().setFromObject(wall);assert.ok(bb.max.x<0||bb.min.x>WIDTH||bb.max.z<0||bb.min.z>DEPTH);assert.ok(bb.max.y-bb.min.y>16);assert.ok(wall.geometry.getAttribute('normal').count>0);}
});

// Exact closest points on tapered side, cap and outside corner.
test('continuous frustum has no invisible stepped collision',()=>{
 const a={y:0,w:10,d:10},b={y:5,w:4,d:4};
 assert.equal(roofFrustumDistanceSquared(0,2,0,a,b),0);
 assert.ok(roofFrustumDistanceSquared(3.5,2.5,0,a,b)<1e-12);
 assert.ok(Math.abs(roofFrustumDistanceSquared(0,6,0,a,b)-1)<1e-12);
 assert.ok(roofFrustumDistanceSquared(4.9,4.9,4.9,a,b)>1);
});


test('Seoul courtyard walls retain every original solid vertex with a continuous opaque skin',()=>{
 const walls=MAPS.seoul.obstacles.filter(o=>o.style==='wall');
 assert.equal(walls.length,2);
 const models=walls.map(o=>createClassicObstacle('seoul',o));
 try{
  for(let j=0;j<walls.length;j++){
   const o=walls[j],g=models[j],layers=classicSolidLayers(o);
   assert.equal(g.children.length,layers.length,'no overlay that reads as a false opening');
   assert.equal(new Set(g.children.map(m=>m.material)).size,1);
   for(let i=0;i<layers.length;i++){
    const layer=layers[i],mesh=g.children[i],original=new THREE.BoxGeometry(layer.w,layer.y1-layer.y0,layer.d);
    assert.equal(mesh.name,'solid-'+layer.kind);
    assert.equal(mesh.position.y,(layer.y0+layer.y1)/2);
    assert.equal(mesh.castShadow,true);assert.equal(mesh.receiveShadow,true);
    for(const a of ['position','normal'])assert.deepEqual(mesh.geometry.getAttribute(a).array,original.getAttribute(a).array);
    assert.deepEqual(mesh.geometry.index.array,original.index.array);
    const uv=mesh.geometry.getAttribute('uv'),pos=mesh.geometry.getAttribute('position'),normal=mesh.geometry.getAttribute('normal'),corners=new Map();
    for(let k=0;k<uv.count;k++){
     const u=uv.getX(k),v=uv.getY(k),py=pos.getY(k);
     assert.equal(Math.floor(v*3),i);
     if(Math.abs(normal.getY(k))>.5)continue;
     const key=[pos.getX(k),py,pos.getZ(k)].join('/');
     const other=corners.get(key);
     if(other!==undefined)assert.ok(Math.abs((u-other)-Math.round(u-other))<1e-5,'same mortar phase at the corner');
     corners.set(key,u);
    }
    assert.equal(corners.size,8);
    original.dispose();
   }
   const {map,bumpMap,transparent,alphaTest,depthWrite,emissive}=g.children[0].material;
   assert.equal(transparent,false);assert.equal(alphaTest,0);assert.equal(depthWrite,true);assert.equal(emissive.getHex(),0);
   assert.equal(map.image.width,512);assert.equal(map.image.height,512);
   assert.equal(map.wrapS,THREE.RepeatWrapping);
   assert.equal(map.colorSpace,THREE.SRGBColorSpace);assert.equal(bumpMap.colorSpace,THREE.NoColorSpace);
   const {data,width,height}=map.image;
   const reds=[0,1,2].map(i=>data[(Math.floor((i+.53)*height/3)*width+Math.floor(width*.46))*4]);
   assert.ok(reds[1]-reds[0]>=30&&reds[1]-reds[2]>=65,'stone plinth, wall and blue-grey tile cap are distinct');
   assert.ok(data.every((value,i)=>i%4!==3||value===255));
  }
  assert.notEqual(models[0].children[0].material.map,models[1].children[0].material.map);
  assert.equal(models[0].children[0].material.map.image.data,models[1].children[0].material.map.image.data);
 }finally{
  for(const g of models){
   for(const obj of g.children)obj.geometry.dispose();
   const material=g.children[0].material;material.map.dispose();material.bumpMap.dispose();material.dispose();
  }
 }
});
