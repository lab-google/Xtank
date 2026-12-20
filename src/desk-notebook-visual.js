import * as THREE from 'three';
import {notebookDimensions} from './desk-props.js';

const SIZE=512,GUTTER=4;
// Generated sRGB atlas, shared by both notebooks: cover, fore-edges, spine.
const AREAS=Object.freeze({
 cover:[0,0,256,512],
 pages:[256,0,256,256],
 cloth:[256,256,256,256],
});
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const fiber=(x,y)=>((Math.imul(73+x,11887)^Math.imul(17+y,34649))&255)/255-.5;
function paint(role,u,v,x,y){
 const grain=6*fiber(x,y)+1.6*Math.sin(x*.8)+1.1*Math.cos(y*1.7);
 if(role==='pages'){
  // Gathered sheets: uneven narrow lines, gentler broad shadows at the edge.
  const offset=.021*Math.sin(u*19)+.010*Math.sin(u*37+v*4);
  const sheet=(v*22+offset+Math.sin(v*21)*.11)%1;
  const compressed=sheet<.22?-17:sheet<.33?-4:0;
  const edge=-14*(1-Math.sin(Math.PI*v)**.4)-5*Math.sin(u*11+v*16);
  const ink=grain+compressed+edge;
  return [223+ink,210+ink,180+ink*.84];
 }
 const wear=grain+3*Math.sin(u*9+v*6)+2*Math.cos(v*17);
 const seam=role==='cloth'&&((v>.12&&v<.16)||(v>.83&&v<.87))?9:0;
 const cloth=[65+wear+seam,82+wear+seam,106+wear+seam];
 if(role==='cloth')return cloth;
 // The label is printed on the cover, not a second polygon above it.
 if(u>.244&&u<.756&&v>.595&&v<.875){
  const inset=Math.min(u-.244,.756-u,v-.595,.875-v);
  const tint=grain+(inset<.009?-26:0),margin=u>.306&&u<.315&&v>.618&&v<.847;
  const rule=u>.276&&u<.713&&v>.632&&v<.824&&Math.min((v-.632)%.044,.044-(v-.632)%.044)<.0025;
  if(margin)return [137+tint,99+tint,85+tint];
  if(rule)return [113+tint,130+tint,143+tint];
  return [231+tint,222+tint,191+tint];
 }
 const spine=u<.055?-17:0;
 return cloth.map(v=>v+spine);
}
let atlas;
export function createNotebookSurface(maxAnisotropy=1){
 if(!atlas){
  const bytes=new Uint8Array(SIZE*SIZE*4);
  for(const [role,[left,bottom,width,height]] of Object.entries(AREAS)){
   for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const sx=clamp(x,GUTTER,width-1-GUTTER),sy=clamp(y,GUTTER,height-1-GUTTER);
    const rgb=paint(role,(sx-GUTTER+.5)/(width-2*GUTTER),(sy-GUTTER+.5)/(height-2*GUTTER),sx,sy);
    const i=((y+bottom)*SIZE+x+left)*4;
    bytes[i]=clamp(Math.round(rgb[0]),0,255);bytes[i+1]=clamp(Math.round(rgb[1]),0,255);bytes[i+2]=clamp(Math.round(rgb[2]),0,255);bytes[i+3]=255;
   }
  }
  atlas=new THREE.DataTexture(bytes,SIZE,SIZE,THREE.RGBAFormat);
  atlas.name='desk-notebook-cloth-paper';
  atlas.colorSpace=THREE.SRGBColorSpace;atlas.generateMipmaps=true;
  atlas.minFilter=THREE.LinearMipmapLinearFilter;atlas.magFilter=THREE.LinearFilter;
 }
 // Each renderer owns its lifetime and can choose its own sampling budget.
 const map=atlas.clone();map.anisotropy=Math.max(1,Math.min(4,maxAnisotropy));map.needsUpdate=true;
 return new THREE.MeshStandardMaterial({map,roughness:.87,metalness:0});
}
function outerBox(w,h,d,roles,material){
 const geo=new THREE.BoxGeometry(w,h,d),uv=geo.getAttribute('uv');
 const indices=[];
 // BoxGeometry face order: +X, -X, +Y, -Y, +Z, -Z (four vertices each).
 // Null faces are internal interfaces and are never drawn.
 for(let f=0;f<roles.length;f++){
  if(!roles[f])continue;
  const [left,bottom,width,height]=AREAS[roles[f]];
  for(let i=f*4;i<f*4+4;i++)uv.setXY(i,
   (left+GUTTER+.5+uv.getX(i)*(width-2*GUTTER-1))/SIZE,
   (bottom+GUTTER+.5+uv.getY(i)*(height-2*GUTTER-1))/SIZE);
  for(let i=f*6;i<f*6+6;i++)indices.push(geo.index.getX(i));
 }
 geo.setIndex(indices);geo.clearGroups();
 const mesh=new THREE.Mesh(geo,material);mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
}
export function createDeskNotebookVisual(obstacle,material){
 const w=obstacle.x2-obstacle.x1,h=obstacle.height,d=obstacle.z2-obstacle.z1;
 const {cover,pagesHeight}=notebookDimensions(w,h,d);
 const notebook=new THREE.Group();notebook.name='desk-notebook-'+obstacle.name;
 notebook.position.set((obstacle.x1+obstacle.x2)/2,0,(obstacle.z1+obstacle.z2)/2);
 const bottom=outerBox(w,cover,d,['cloth','cloth',null,'cloth','cloth','cloth'],material);
 const block=outerBox(w,pagesHeight,d,['pages','cloth',null,null,'pages','pages'],material);
 const top=outerBox(w,cover,d,['cloth','cloth','cover',null,'cloth','cloth'],material);
 bottom.name='notebook-bottom-cover';bottom.position.y=cover/2;
 block.name='notebook-bound-pages';block.position.y=h/2;
 top.name='notebook-labelled-cover';top.position.y=h-cover/2;
 notebook.add(bottom,block,top);
 return notebook;
}
