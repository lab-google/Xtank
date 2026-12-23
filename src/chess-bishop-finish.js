import * as THREE from 'three';

const WIDTH=256,HEIGHT=128;
const smooth=(n,min,max)=>THREE.MathUtils.smoothstep(n,min,max);
const wrapped=(n,period)=>((n%period)+period)%period;
const mapByMarbleSource=new WeakMap();

function miterTexture(original){
 const reused=mapByMarbleSource.get(original.source);
 if(reused)return reused;
 const {data,width,height}=original.image;
 const out=new Uint8Array(WIDTH*HEIGHT*4);
 for(let y=0;y<HEIGHT;y++)for(let x=0;x<WIDTH;x++){
  const u=(x+.5)/WIDTH,v=(y+.5)/HEIGHT;
  const sy=Math.floor(wrapped(3*v,1)*height),sx=Math.floor(wrapped(2*u,1)*width);
  const source=(sy*width+sx)*4,to=(y*WIDTH+x)*4;
  // The head occupies the full lathe UV. Paint one optical cut across the
  // two opposite faces; taper the ends and light one edge so the incision
  // reads in a moving match, without opening the closed collision volume.
  const span=smooth(v,.39,.49)*(1-smooth(v,.74,.81));
  const center=.62+.35*(v-.60);
  const delta=wrapped(u-center+.25,.50)-.25;
  const recess=(1-smooth(Math.abs(delta),.014,.031))*span;
  const lip=(1-smooth(Math.abs(delta+.032),.004,.016))*span;
  const lowerRing=(1-smooth(Math.abs(v-.309),.006,.022));
  const topRing=(1-smooth(Math.abs(v-.335),.004,.012));
  const shade=1-.73*recess+.13*lip-.18*lowerRing+.08*topRing;
  for(let c=0;c<3;c++)out[to+c]=Math.min(255,Math.round(data[source+c]*shade));
  out[to+3]=255;
 }
 const map=new THREE.DataTexture(out,WIDTH,HEIGHT,THREE.RGBAFormat);
 map.name='chess-bishop-miter-marble';map.colorSpace=THREE.SRGBColorSpace;
 map.wrapS=THREE.RepeatWrapping;map.minFilter=THREE.LinearMipmapLinearFilter;
 map.magFilter=THREE.LinearFilter;map.generateMipmaps=true;
 mapByMarbleSource.set(original.source,map);
 return map;
}

export function applyBishopMiter(root){
 const heads=root.children.filter(m=>m.userData.solidPart?.role==='body'&&m.userData.solidPart.type==='profile');
 const crown=heads.reduce((highest,m)=>
  !highest||m.userData.solidPart.points.at(-1)[1]>highest.userData.solidPart.points.at(-1)[1]?m:highest,null);
 if(!crown)return root;
 const marble=crown.material;
 const map=miterTexture(marble.map).clone();map.needsUpdate=true;
 // Preserve the existing roughness, color, surface geometry and stone bump.
 crown.material=marble.clone();crown.material.map=map;
 return root;
}
