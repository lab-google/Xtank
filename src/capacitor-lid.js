import * as THREE from 'three';

const size=256,capStart=.75;
const rgb=[188,191,185],recess=[49,58,61];
let sharedAlbedo;
const smooth=(n,min,max)=>THREE.MathUtils.smoothstep(n,min,max);
function capColor(u,v){
 const a=u*Math.PI*2;
 const brushed=2.7*Math.sin(a*23+v*21)+1.7*Math.sin(a*57-v*47);
 if(v<=capStart){
  const collar=1-smooth(Math.abs(v-.67),.020,.040);
  return rgb.map((n,i)=>n-8+brushed+collar*[7,9,12][i]);
 }
 // Lathe UV band .75–1 is the original metal disc, going rim to centre.
 const radius=(1-v)/(1-capStart),x=radius*Math.sin(a),z=radius*Math.cos(a);
 const minor=Math.min(Math.abs(x),Math.abs(z)),major=Math.max(Math.abs(x),Math.abs(z));
 const trim=1-smooth(major,.64,.71);
 const groove=(1-smooth(minor,.021,.041))*trim;
 const shoulder=Math.exp(-Math.pow((minor-.055)/.016,2))*trim;
 const turned=1.8*Math.sin(radius*159+.5*Math.sin(a*7))+1.1*Math.sin(265*radius);
 const edge=1-smooth(Math.abs(radius-.925),.018,.052);
 const blend=smooth(v,capStart,.81);
 return rgb.map((n,i)=>THREE.MathUtils.lerp(n-8+brushed,n+turned,blend)*(1-groove)+recess[i]*groove+shoulder*17-edge*15);
}
function source(){
 if(sharedAlbedo)return sharedAlbedo;
 const data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const shade=capColor((x+.5)/size,(y+.5)/size),i=(y*size+x)*4;
  shade.forEach((value,c)=>{data[i+c]=Math.round(THREE.MathUtils.clamp(value,0,255));});
  data[i+3]=255;
 }
 const texture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
 texture.name='capacitor-stamped-brushed-lid';texture.colorSpace=THREE.SRGBColorSpace;
 texture.wrapS=THREE.RepeatWrapping;texture.minFilter=THREE.LinearMipmapLinearFilter;
 texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=true;
 sharedAlbedo=texture;return texture;
}
export function createCapacitorLidMaterial(){
 // Each arena prop owns a disposable wrapper, not another GPU upload.
 const map=source().clone();map.needsUpdate=true;
 return new THREE.MeshStandardMaterial({map,color:0xffffff,metalness:.58,roughness:.42});
}
