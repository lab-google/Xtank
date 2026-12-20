import * as THREE from 'three';
import {applyMapFinish} from './map-materials.js';
// The supplied original screenshots show dark negative space around the
// tabletop and chessboard, not a bright room or collectible diorama.
// The railway reference instead has cold metallic terrain and a blue sky.
let skyAtlas;
function railwaySkyTexture(){
 if(!skyAtlas){
  const W=512,H=256,pixels=new Uint8Array(W*H*4);
  const clamp=v=>Math.max(0,Math.min(255,Math.round(v*255)));
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
   const u=(i+.5)/W,v=(j+.5)/H,phi=u*Math.PI*2,theta=v*Math.PI;
   // THREE SphereGeometry uses x=-cos(phi)*sin(theta), z=sin(phi)*sin(theta).
   const a=Math.atan2(Math.sin(phi),-Math.cos(phi)),y=Math.cos(theta);
   const haze=Math.exp(-1*((y-.12)*5.2)**2),band=(.5+.5*Math.sin(a*7+Math.sin(a*3)*2+y*5))**5;
   const core=Math.exp(-1*((y-.14)*13)**2)*(.5+.5*Math.cos(a+.22))**45;
   const halo=Math.exp(-1*((y-.14)*7)**2)*(.5+.5*Math.cos(a+.22))**14;
   const wisp=(.5+.5*Math.sin(a*17+y*21+Math.sin(a*9)*2))**7*haze;
   const p=(j*W+i)*4;
   pixels[p]=clamp(.006+.025*band*haze+.22*core+.06*halo+.013*wisp);
   pixels[p+1]=clamp(.012+.12*band*haze+.48*core+.18*halo+.038*wisp);
   pixels[p+2]=clamp(.045+.43*band*haze+.72*core+.28*halo+.10*wisp);
   pixels[p+3]=255;
  }
  skyAtlas=new THREE.DataTexture(pixels,W,H,THREE.RGBAFormat);
  // Sphere UV v=1 at north; byte row zero above is north, so flip upload.
  skyAtlas.flipY=true;skyAtlas.colorSpace=THREE.SRGBColorSpace;
  skyAtlas.wrapS=THREE.RepeatWrapping;skyAtlas.magFilter=THREE.LinearFilter;skyAtlas.minFilter=THREE.LinearFilter;
 }
 const copy=skyAtlas.clone();copy.needsUpdate=true;return copy;
}
export function createReferenceBackdrop(mapId,width,depth){
 const g=new THREE.Group();g.name='reference-exterior-'+mapId;g.userData={collidable:false,theme:mapId};
 if(mapId!=='railway')return g;
 // Bake the sky glow in a small equirectangular texture once. The old
 // fragment shader evaluated trig/pow/exp for every sky pixel every frame.
 // Reuse an identical sky atlas across map rebuilds, but give each mesh a
 // disposable texture clone so level cleanup does not break the next game.
 const sky=new THREE.Mesh(new THREE.SphereGeometry(Math.max(width,depth)*1.65,32,16),
  new THREE.MeshBasicMaterial({map:railwaySkyTexture(),side:THREE.BackSide,depthWrite:false,fog:false,toneMapped:false}));
 sky.position.set(width/2,0,depth/2);sky.renderOrder=-100;g.add(sky);
 // One connected exterior rock ring, kept in the same four cullable
 // draw sectors. The toe remains outside the actual battle rectangle.
 const stone=applyMapFinish(new THREE.MeshStandardMaterial({color:0x72776f,roughness:.94,vertexColors:true,side:THREE.DoubleSide}),'gravel',{repeatX:7,repeatY:3,bump:.16});
 const sectors=railwayRockSectors(width,depth);
 sectors.forEach((geo,side)=>{
  const wall=new THREE.Mesh(geo,stone);wall.name='railway-continuous-rock-wall-'+side;wall.receiveShadow=true;g.add(wall);
 });
 g.userData.surround={sideSpans:sectors.length,corners:sectors.length,closed:true,collidable:false};
 return g;
}

const ROCK_ROWS=12,ROCK_COLS=144,CORNER_COLUMNS=8;
const lerp=(a,b,t)=>a+(b-a)*t;
const smoothstep=x=>{const a=Math.min(1,Math.max(0,x));return a*a*(3-2*a);};
function rockSideSample(side,u,v){
 // Keep each face's original silhouette, strata and stone palette.
 if(side>=2)u=1-u;
 const height=24+7*Math.sin(u*13+side)+4.2*Math.sin(u*31+side*1.7)+2.8*Math.cos(u*79);
 const strata=Math.sin(u*68+v*16+Math.sin(u*9)*2)*2.3+Math.sin(u*173-v*31)*1.15;
 const out=2+v*18+Math.max(0,strata)*v;
 const y=-.2+height*v+strata*Math.sin(v*Math.PI)*.72;
 const tint=.61+.20*Math.sin(u*29+v*15)+.14*Math.cos(u*113-v*25)+.09*Math.sin(u*61-v*9);
 return [.13+(out-.13)*smoothstep(v/.14),y,tint];
}
function railwayRockSectors(width,depth){
 const corners=[[0,0],[width,0],[width,depth],[0,depth]];
 const circumference=4*ROCK_COLS, pos=[],colors=[],indices=[];
 for(let row=0;row<=ROCK_ROWS;row++)for(let i=0;i<circumference;i++){
  const side=Math.floor(i/ROCK_COLS),col=i%ROCK_COLS,v=row/ROCK_ROWS;
  const straight=(col-CORNER_COLUMNS)/(ROCK_COLS-2*CORNER_COLUMNS);
  let x,z,angle=side*Math.PI/2-Math.PI/2,out,y,tint;
  if(straight>=0&&straight<1){
   const [a,b]=corners[side],[c,d]=corners[(side+1)%4];
   x=lerp(a,c,straight);z=lerp(b,d,straight);
   [out,y,tint]=rockSideSample(side,straight,v);
  }else{
   // Each corner arc is split across two sectors, with the same profile
   // and coordinate samples on their boundary rather than independent ends.
   const beginning=straight<0,corner=beginning?side:(side+1)%4;
   const q=beginning?.5+col/(2*CORNER_COLUMNS):(col-(ROCK_COLS-CORNER_COLUMNS))/(2*CORNER_COLUMNS);
   [x,z]=corners[corner];
   angle=(corner-1+q)*Math.PI/2-Math.PI/2;
   const a=rockSideSample((corner+3)%4,1,v),b=rockSideSample(corner,0,v);
   [out,y,tint]=a.map((value,j)=>lerp(value,b[j],smoothstep(q)));
  }
  pos.push(x+Math.cos(angle)*out,y,z+Math.sin(angle)*out);
  colors.push(tint,tint,tint*1.04);
 }
 for(let row=0;row<ROCK_ROWS;row++)for(let i=0;i<circumference;i++){
  const a=row*circumference+i,b=a+circumference;
  const c=row*circumference+(i+1)%circumference,d=c+circumference;
  indices.push(a,b,c,c,b,d);
 }
 // Compute normals on the periodic surface. The four spatial batches
 // and the repeated UV wrap then get the same position/normal/color at
 // each shared boundary, without smoothing a disconnected decorative patch.
 const ring=new THREE.BufferGeometry();
 ring.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 ring.setIndex(indices);ring.computeVertexNormals();
 const normals=ring.getAttribute('normal').array;
 const sectors=[];
 for(let side=0;side<4;side++){
  const xyz=[],normal=[],uv=[],color=[],idx=[],stride=ROCK_COLS+1;
  for(let row=0;row<=ROCK_ROWS;row++)for(let col=0;col<=ROCK_COLS;col++){
   const i=(side*ROCK_COLS+col)%circumference,j=3*(row*circumference+i);
   xyz.push(...pos.slice(j,j+3));normal.push(...normals.slice(j,j+3));color.push(...colors.slice(j,j+3));
   const u=col<CORNER_COLUMNS?.10*col/CORNER_COLUMNS:col>ROCK_COLS-CORNER_COLUMNS
    ?3-.10*(ROCK_COLS-col)/CORNER_COLUMNS:.10+2.80*(col-CORNER_COLUMNS)/(ROCK_COLS-2*CORNER_COLUMNS);
   uv.push(side*3+u,row/ROCK_ROWS);
  }
  for(let row=0;row<ROCK_ROWS;row++)for(let col=0;col<ROCK_COLS;col++){
   const a=row*stride+col,b=a+stride;idx.push(a,b,a+1,a+1,b,b+1);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geo.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);
  geo.userData.rockRows=ROCK_ROWS;geo.userData.rockCols=ROCK_COLS;
  sectors.push(geo);
 }
 ring.dispose();
 return sectors;
}

// Seoul needs a readable daylight horizon, not a uniform gray-blue void.
// Vertex colors are baked once; no procedural per-pixel sky effects.
export function createSeoulSky(width,depth){
 const geo=new THREE.SphereGeometry(Math.max(width,depth)*1.55,24,12);
 const pos=geo.getAttribute('position'),colors=[];
 const horizon=new THREE.Color(0xc5d0d1),zenith=new THREE.Color(0x557fa7);
 for(let i=0;i<pos.count;i++){
  const y=pos.getY(i)/geo.parameters.radius,t=Math.max(0,Math.min(1,y*1.5));
  const c=horizon.clone().lerp(zenith,Math.sqrt(t));colors.push(c.r,c.g,c.b);
 }
 geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,depthWrite:false,fog:false,toneMapped:false}));
 mesh.name='seoul-daylight-sky';mesh.position.set(width/2,0,depth/2);mesh.renderOrder=-100;return mesh;
}
