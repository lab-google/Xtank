import * as THREE from 'three';

const WIDTH=512,HEIGHT=256;
let atlas=null;
const frac=x=>x-Math.floor(x);
const light=x=>Math.exp(-(x*x));
const clamp=x=>Math.max(0,Math.min(255,Math.round(x)));
const stoneVariation=[0,6,-4];
function grain(x,y){
 let n=Math.imul(x+13,374761393)+Math.imul(y+27,668265263);
 n=Math.imul(n^(n>>>13),1274126177);
 return ((n^(n>>>16))>>>0)/4294967295-.5;
}
function source(){
 if(atlas)return atlas;
 const color=new Uint8Array(WIDTH*HEIGHT*4),height=new Uint8Array(color.length);
 for(let y=0;y<HEIGHT;y++){
  const v=(y+.5)/HEIGHT;
  const tier=v<.46?0:1;
  // Two low, continuous courses, not stairways or open window patterns.
  const blockFace=tier===0?v>.15&&v<.45:v>.54&&v<.82;
  const tone=v<.12?[123,126,118]:v<.46?[165,166,153]:v<.52?[198,199,184]:
   v<.54?[146,149,141]:v<.82?[178,180,167]:v<.89?[151,155,147]:[207,208,194];
  const course=light((v-.464)*126)*27+light((v-.90)*113)*24-light((v-.518)*112)*20;
  for(let x=0;x<WIDTH;x++){
   const u=(x+.5)/WIDTH,column=3*u+tier*.5;
   const random=grain(x,y),speckle=random*8+grain(x>>2,y>>2)*10;
   const joint=blockFace?light(Math.min(frac(column),1-frac(column))*75):0;
   const chamfer=blockFace?light((Math.min(frac(column),1-frac(column))-.038)*57):0;
   const age=blockFace?stoneVariation[Math.floor(column)%3]:0;
   const vary=2.8*Math.sin(u*Math.PI*12+v*19)+2*Math.sin(u*Math.PI*24-v*35);
   const at=(y*WIDTH+x)*4;
   for(let i=0;i<3;i++){
    color[at+i]=clamp(tone[i]+course+speckle+age+vary-joint*45+chamfer*11);
    height[at+i]=clamp(128+course*.95+speckle*.7-joint*54+chamfer*23);
   }
   color[at+3]=height[at+3]=255;
  }
 }
 return atlas={color,height};
}
function texture(bytes,name,colorSpace){
 const tex=new THREE.DataTexture(bytes,WIDTH,HEIGHT,THREE.RGBAFormat);
 tex.name=name;tex.colorSpace=colorSpace;tex.wrapS=THREE.RepeatWrapping;
 tex.minFilter=THREE.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
 return tex;
}
export function createSeoulHallPlatformMaterial(){
 const {color,height}=source();
 return new THREE.MeshStandardMaterial({name:'seoul-hall-woldae-stone',color:0xffffff,roughness:.91,metalness:0,
  map:texture(color,'seoul-hall-woldae-color',THREE.SRGBColorSpace),
  bumpMap:texture(height,'seoul-hall-woldae-relief',THREE.NoColorSpace),bumpScale:.065});
}
// One aspect-aware perimeter unwrap. The full loop covers a whole number
// of repeats, so the two stone tiers and the seams remain joined at corners.
export function applySeoulHallPlatformUV(geometry,w,d,h){
 const pos=geometry.getAttribute('position'),normal=geometry.getAttribute('normal'),uv=geometry.getAttribute('uv');
 const perimeter=2*(w+d),repeats=Math.max(1,Math.round(perimeter/22.5));
 const density=repeats/perimeter;
 for(let i=0;i<uv.count;i++){
  const x=pos.getX(i)+w*.5,z=pos.getZ(i)+d*.5,y=pos.getY(i)/h+.5;
  const nx=normal.getX(i),ny=normal.getY(i),nz=normal.getZ(i);
  // Top and underside remain the same opaque solid; no decorative geometry.
  if(Math.abs(ny)>.5){uv.setXY(i,x*density,ny>0?.947:.055);continue;}
  const around=nz<-.5?x:nx>.5?w+z:nz>.5?w+d+(w-x):2*w+d+(d-z);
  uv.setXY(i,around*density,y);
 }
}
