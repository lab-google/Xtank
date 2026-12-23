import * as THREE from 'three';

// One opaque finish on the existing three stepped surfaces. Both sides use
// object-space coordinates, so the grain/rims do not restart at a step.
const SIZE=128,HALF=96,PAD=4;
const palette=Object.freeze({wood:[220,168,109],graphite:[62,66,64],ferrule:[188,187,179]});
const blend=(a,b,f)=>a.map((n,i)=>THREE.MathUtils.lerp(n,b[i],f));
const smooth=(x,a,b)=>THREE.MathUtils.smoothstep(x,a,b);
const clamp=x=>THREE.MathUtils.clamp(x,0,1);
const textureSources=new Map();

function shade(role,u,v,end){
 const grain=3*Math.sin(34*v+5*u)+2*Math.sin(91*v-7*u);
 if(role==='wood'){
  const radial=end?Math.hypot((u-.5)*2,(v-.5)*2):Math.abs(v-.5)*2;
  const core=end?1-smooth(radial,.38,.48):(1-smooth(u,.24,.48))*(1-smooth(radial,.34,.45));
  const strata=end?3*Math.sin(41*radial):4*Math.sin(57*v+2.5*Math.sin(7*u));
  return blend(palette.wood,palette.graphite,core).map(k=>k+(1-core)*(grain+strata));
 }
 const groove=[.18,.28,.72,.82].reduce((sum,at)=>sum+Math.exp(-((u-at)**2)/.0009),0);
 const lip=Math.exp(-((u-.05)**2)/.001)+Math.exp(-((u-.95)**2)/.001);
 return palette.ferrule.map(k=>k+grain*(end ? .42 : .68)-groove*44+lip*19);
}
function texture(role){
 const height=HALF*2;
 if(!textureSources.has(role)){
  const pixels=new Uint8Array(SIZE*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<SIZE;x++){
   const end=y>=HALF;
   const u=clamp((x+.5-PAD)/(SIZE-PAD*2)),v=clamp(((y%HALF)+.5-PAD)/(HALF-PAD*2));
   const i=(y*SIZE+x)*4;
   shade(role,u,v,end).forEach((n,c)=>{pixels[i+c]=Math.round(THREE.MathUtils.clamp(n,0,255));});
   pixels[i+3]=255;
  }
  const source=new THREE.DataTexture(pixels,SIZE,height,THREE.RGBAFormat);
  source.name=role==='wood'?'desk-pencil-cedar-graphite':'desk-pencil-ribbed-ferrule';
  source.colorSpace=THREE.SRGBColorSpace;
  source.magFilter=THREE.LinearFilter;source.minFilter=THREE.LinearMipmapLinearFilter;
  source.generateMipmaps=true;
  textureSources.set(role,source);
 }
 // Independent disposable wrappers; siblings share the real WebGL source.
 const map=textureSources.get(role).clone();
 map.needsUpdate=true;
 return map;
}
function finishUv(mesh,fullDepth,fullHeight){
 const {geometry,position:part}=mesh,p=geometry.getAttribute('position'),normal=geometry.getAttribute('normal'),uv=geometry.getAttribute('uv');
 const width=mesh.userData.solidPart.w;
 for(let i=0;i<uv.count;i++){
  const x=p.getX(i),y=p.getY(i)+part.y,z=p.getZ(i),nz=normal.getZ(i),ny=normal.getY(i);
  const end=Math.abs(normal.getX(i))>.9;
  const u=end ? .5+z/(fullHeight*2) : .5+x/width;
  // y is shared by all vertical steps; top faces follow the same z band.
  const v=end ? y/fullHeight : Math.abs(ny)>.9 ? .5+z/fullDepth : (nz>0 ? y/fullHeight : 1-y/fullHeight);
  uv.setXY(i,(PAD+clamp(u)*(SIZE-2*PAD))/SIZE,(Number(end)*HALF+PAD+clamp(v)*(HALF-2*PAD))/(HALF*2));
 }
 uv.needsUpdate=true;
}
export function applyDeskPencilFinish(root,obstacle){
 const finished=new Set();
 for(const mesh of root.children){
  const role=mesh.userData.solidPart.role;
  if(role!=='wood'&&role!=='metal')continue;
  finishUv(mesh,obstacle.z2-obstacle.z1,obstacle.height);
  const {material}=mesh;
  if(finished.has(material))continue;
  finished.add(material);
  material.map?.dispose();material.bumpMap?.dispose();
  material.map=texture(role);material.bumpMap=null;
  material.color.setHex(0xffffff);
  material.roughness=role==='wood'?.83:.50;
  material.metalness=role==='wood'?.04:.56;
  material.needsUpdate=true;
 }
 return root;
}
