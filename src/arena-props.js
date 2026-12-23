import {createCapacitorLidMaterial} from './capacitor-lid.js';
import {legacySolidParts} from './legacy-map-volumes.js';
import {CHIP_SIDE_CONTACTS,chipContactOffset} from './circuit-fanout.js';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {renderLegacySolid} from './legacy-map-render.js';
import {applyMapFinish} from './map-materials.js';
import {chipPackageFinish,chipPackageUV} from './chip-package-finish.js';
import {applyDeskPencilFinish} from './desk-pencil-finish.js';

// Self-authored recognizable objects, built to the current collision envelope.
// Shape detail does not add obstacles, change height, or change ray rules.
const material=(color,roughness=.54,metalness=.05)=>applyMapFinish(new THREE.MeshStandardMaterial({color,roughness,metalness}),metalness>.35?'steel':'paint',{repeatX:3,repeatY:2,bump:.022});
function rootFor(o,type){
 const group=new THREE.Group();group.name='arena-prop-'+type;group.userData.collidable=false;
 group.position.set(o.type==='box'?(o.x1+o.x2)/2:o.x,0,o.type==='box'?(o.z1+o.z2)/2:o.z);
 return group;
}
function add(group,geometry,mat,x=0,y=0,z=0){
 const mesh=new THREE.Mesh(geometry,mat);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
}
function box(group,mat,w,h,d,x,y,z,bevel=.06){
 return add(group,new RoundedBoxGeometry(w,h,d,2,Math.max(.001,Math.min(bevel,w*.2,h*.2,d*.2))),mat,x,y,z);
}
function lathe(group,mat,profile){
 return add(group,new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),48),mat);
}
function ring(group,mat,r,t,y){const m=add(group,new THREE.TorusGeometry(r,t,8,48),mat,0,y,0);m.rotation.x=-Math.PI/2;return m;}
// Work directly in the original lathe's UVs. That makes the rubber foot,
// enamel and rolled rim easy to separate at tank height without changing
// even one vertex of the support, or adding an overlay object.
function finishLampFoot(mesh){
 const points=mesh.userData.solidPart.points;
 const supportHeight=Math.max(...points.map(([,y])=>y)),outerRadius=Math.max(...points.map(([r])=>r));
 const palette=[
  [0,0x243036],[.15,0x293238],[.19,0x3b4649],[.24,0x839393],
  [.31,0x657b7d],[.67,0x5d7375],[.74,0x3f5357],[.78,0x8a7551],
  [.85,0xc5af85],[.93,0xb1a17d],[.96,0x6e6858],[1,0xb1ad9a],
 ].map(([height,color])=>[height*supportHeight,[(color>>16)&255,(color>>8)&255,color&255]]);
 const width=256,height=192,pixels=new Uint8Array(width*height*4);
 for(let row=0;row<height;row++){
  // Three.js gives each adjacent lathe profile point the same UV span.
  const v=(row+.5)/height,section=v*(points.length-1),i=Math.floor(section),t=section-i;
  const a=points[i],b=points[i+1],y=THREE.MathUtils.lerp(a[1],b[1],t),r=THREE.MathUtils.lerp(a[0],b[0],t);
  const upper=Math.max(1,palette.findIndex(([limit])=>limit>=y));
  const [lowerY,c0]=palette[upper-1],[upperY,c1]=palette[upper];
  const percent=(y-lowerY)/(upperY-lowerY);
  const color=c0.map((value,j)=>THREE.MathUtils.lerp(value,c1[j],percent));
  for(let x=0;x<width;x++){
   const angle=(x+.5)/width*Math.PI*2;
   const brush=1.5*Math.sin(angle*37+row*1.3)+2.5*Math.sin(angle*7-row*.47);
   const stamped=r>outerRadius*.99&&y>supportHeight*.28&&y<supportHeight*.72
    ?9*Math.max(0,Math.cos(angle*12))**14*Math.sin(Math.PI*(y/supportHeight-.28)/.44):0;
   const index=(row*width+x)*4;
   for(let channel=0;channel<3;channel++)pixels[index+channel]=THREE.MathUtils.clamp(Math.round(color[channel]+brush-stamped),0,255);
   pixels[index+3]=255;
  }
 }
 const diffuse=new THREE.DataTexture(pixels,width,height,THREE.RGBAFormat);
 diffuse.name='desk-lamp-foot-finish';diffuse.colorSpace=THREE.SRGBColorSpace;
 diffuse.wrapS=THREE.RepeatWrapping;diffuse.minFilter=THREE.LinearMipmapLinearFilter;
 diffuse.magFilter=THREE.LinearFilter;diffuse.generateMipmaps=true;diffuse.needsUpdate=true;
 mesh.material.map.dispose();mesh.material.map=diffuse;mesh.material.needsUpdate=true;
 mesh.userData.finish='rubber-enamel-rolled-rim';
}
export function createDeskLamp(o){
 const g=rootFor(o,'lamp');
 renderLegacySolid(g,o,{base:material(0xffffff,.66,.29),trim:material(0x9b9f9e,.3,.78),shade:material(0x56787d,.38,.28),light:new THREE.MeshStandardMaterial({color:0xffd6a0,emissive:0xffd6a0,emissiveIntensity:.65,roughness:.55})});
 finishLampFoot(g.getObjectByName('physical-base'));
 return g;
}
export function createPencilVisual(o){
 const root=renderLegacySolid(rootFor(o,'pencil'),o,{body:material(0xe7b348,.39,.12),wood:new THREE.MeshStandardMaterial(),metal:new THREE.MeshStandardMaterial(),rubber:material(0xb76c76,.87)});
 return applyDeskPencilFinish(root,o);
}
export function createChipVisual(o){
 const g=rootFor(o,'chip'),w=o.x2-o.x1,d=o.z2-o.z1,h=o.height,foot=Math.max(1.55,h*.32);
 const finish=chipPackageFinish(o.name);
 const mold=applyMapFinish(new THREE.MeshStandardMaterial({color:finish?0xffffff:0x3e4448,roughness:.81,metalness:.09}),finish?.kind??'chip-mold',{bump:.035});
 renderLegacySolid(g,o,{base:material(0x273841,.7),body:material(0x25292c,.72,.09),metal:mold});
 if(finish){
  const cap=g.getObjectByName('physical-metal'),{normal,uv}=cap.geometry.attributes;
  for(let i=0;i<uv.count;i++)uv.setXY(i,...chipPackageUV(uv.getX(i),uv.getY(i),normal.getY(i)>.5));
  uv.needsUpdate=true;
  cap.userData.packageLabel=finish.id;
 }
 // Electrical contact markings follow the actual solid base faces. They
 // are shallow surface inlays, never freestanding collidable-looking pins.
 const pin=material(0xc0a678,.32,.8),tmp=new THREE.Object3D();
 const m=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),pin,2*(CHIP_SIDE_CONTACTS.x+CHIP_SIDE_CONTACTS.z));
 let index=0;
 for(const axis of ['x','z'])for(const side of [-1,1]){
  const span=axis==='x'?d:w,out=axis==='x'?w:d,count=CHIP_SIDE_CONTACTS[axis];
  for(let i=0;i<count;i++){
   const u=chipContactOffset(axis,span,i);
   tmp.position.set(axis==='x'?side*(out/2+.002):u,foot*.48,axis==='z'?side*(out/2+.002):u);
   tmp.scale.set(span*.025,foot*.72,1);
   tmp.rotation.set(0,axis==='x'?side*Math.PI/2:side>0?0:Math.PI,0);
   tmp.updateMatrix();m.setMatrixAt(index++,tmp.matrix);
  }
 }
 m.name='chip-contact-inlays';m.instanceMatrix.setUsage(THREE.StaticDrawUsage);m.computeBoundingBox();m.computeBoundingSphere();g.add(m);
 return g;
}
export function createCapacitorVisual(o){
 // The two trim boxes are buried within the sealed cap. Their coplanar tops
 // were trying to draw the cross over the metal and fight for the same depth.
 // Keep the source solid volumes intact; draw the stamp in the lid itself.
 const visibleParts=legacySolidParts(o).filter(part=>part.type!=='box');
 return renderLegacySolid(rootFor(o,'capacitor'),o,{body:material(0x263944,.58,.16),metal:createCapacitorLidMaterial(),trim:material(0x30343a,.72)},visibleParts);
}


// One wraparound finish on the authoritative box. The old decorative side
// boxes placed their outer face exactly on it, producing z-fighting.
const resistorSize=256, resistorRows=96;
const resistorInset=.045;
const resistorUV=(band,u,v)=>[
 resistorInset+(1-resistorInset*2)*u,
 (band+resistorInset+(1-resistorInset*2)*v)/3
];
let resistorSurface=null;
function resistorFinish(){
 const width=resistorSize,height=resistorRows*3;
 if(!resistorSurface){
  const color=new Uint8Array(width*height*4),relief=new Uint8Array(color.length);
  const copper=[181,166,123],ceramic=[88,110,120],recess=[36,57,67],
    enamel=[121,142,150],contact=[212,191,137];
  const clamp=v=>Math.max(0,Math.min(1,v));
  for(let row=0;row<height;row++){
   const band=Math.floor(row/resistorRows);
   const v=clamp(((row%resistorRows+.5)/resistorRows-resistorInset)/(1-resistorInset*2));
   for(let col=0;col<width;col++){
    const u=clamp(((col+.5)/width-resistorInset)/(1-resistorInset*2));
    const end=Math.min(u,1-u),base=band===0&&v<.125;
    const seam=Math.exp(-((end-.173)**2)/.00013);
    const bandEdge=Math.exp(-((end-.146)**2)/.00020);
    const grain=2.4*Math.sin(col*1.74+row*1.82)+2.1*Math.sin(col*.36+row*.49);
    const innerBand=band===1&&Math.abs(v-.5)<.34,verticalCode=band===0&&v>.31&&v<.74;
    const marker=innerBand||verticalCode?Math.max(0,1-Math.min(
      Math.abs(u-.38),Math.abs(u-.46),Math.abs(u-.54),Math.abs(u-.62))/.017):0;
    const terminal=band===2||end<.173;
    const solder=terminal&&(band===1?Math.abs(v-.5)<.4:v>.19&&v<.46);
    // Side, top and end share metallic terminations, subtly inset marks and
    // the lower contact shadow are part of the material, not extra planes.
    const rgb=terminal?(solder?contact:copper):base?recess:band===1?enamel:ceramic;
    const sheen=(terminal?bandEdge*18:0)-seam*(band===2?0:28)-marker*22;
    const widthwise=band===0?Math.max(0,v-.12)*18:band===2?13*v:0;
    const pixel=(row*width+col)*4;
    for(let i=0;i<3;i++){
     color[pixel+i]=Math.round(rgb[i]+widthwise+sheen+grain);
     relief[pixel+i]=Math.round(128+grain+bandEdge*(terminal?10:0)-seam*17-marker*29);
    }
    color[pixel+3]=relief[pixel+3]=255;
   }
  }
  resistorSurface={color,relief};
 }
 const texture=(data,name,colorSpace)=>{
  const t=new THREE.DataTexture(data,width,height,THREE.RGBAFormat);
  t.name=name;t.colorSpace=colorSpace;t.minFilter=THREE.LinearMipmapLinearFilter;
  t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
 };
 return new THREE.MeshStandardMaterial({
   color:0xffffff,roughness:.71,metalness:.19,bumpScale:.052,
   map:texture(resistorSurface.color,'pcb-resistor-solder-ceramic',THREE.SRGBColorSpace),
   bumpMap:texture(resistorSurface.relief,'pcb-resistor-relief',THREE.NoColorSpace)
 });
}

export function createResistorVisual(o,padMaterial){
 const g=rootFor(o,'resistor'),w=o.x2-o.x1,d=o.z2-o.z1,h=o.height;
 const shape=new THREE.BoxGeometry(w,h,d);
 const pos=shape.getAttribute('position'),normal=shape.getAttribute('normal'),uv=shape.getAttribute('uv');
 for(let i=0;i<uv.count;i++){
  const x=pos.getX(i)/w+.5,y=pos.getY(i)/h+.5,z=pos.getZ(i)/d+.5;
  const band=Math.abs(normal.getX(i))>.5?2:Math.abs(normal.getY(i))>.5?1:0;
  uv.setXY(i,...resistorUV(band,band===2?z:x,band===1?z:y));
 }
 const block=add(g,shape,resistorFinish(),0,h/2,0);block.name='pcb-solid-resistor';
 // These are the original ten tiny board pads, now a single batch.
 const pads=new THREE.InstancedMesh(new THREE.BoxGeometry(.12,.018,.38),padMaterial,10);
 pads.name='pcb-resistor-board-pads';pads.castShadow=true;pads.receiveShadow=true;
 const transform=new THREE.Matrix4();let i=0;
 for(let x=-2;x<=2;x++)for(const side of [-1,1]){
  transform.makeTranslation(x*.8,.019,side*(d*.5+.22));pads.setMatrixAt(i++,transform);
 }
 pads.instanceMatrix.setUsage(THREE.StaticDrawUsage);pads.computeBoundingBox();pads.computeBoundingSphere();
 g.add(pads);
 return g;
}
