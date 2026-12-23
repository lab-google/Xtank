import * as THREE from 'three';

const W=512,H=256;
const regions=Object.freeze({front:[0,272],side:[272,472],hidden:[472,512]});
let atlasPixels=null;
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const between=(v,a,b)=>v>=a&&v<=b;
const hash=(x,y)=>((Math.imul(x+117,374761393)^Math.imul(y+73,668265263))>>>0)%127/126-.5;
function wallTexel(kind,u,v,x,y){
 let tone=[174,150,111],grain=hash(x,y)*2.5;
 const end=Math.min(u,1-u);
 if(kind==='hidden')return [125,83,60];
 if(v<.102)tone=v<.026||v>.082?[118,52,42]:[151,73,54];
 if(v>.84){
  tone=v>.965?[37,69,64]:v>.931?[65,104,85]:v>.900?[183,151,81]:v>.876?[132,61,46]:[60,70,59];
  // Small repeated bracket marks, kept to the opaque painted lintel.
  if(between(v,.907,.930)&&between((u*25)%1,.22,.46))tone=[115,85,51];
 }
 if(end<.052&&between(v,.098,.875)){
  tone=end<.015?[109,56,44]:end<.041?[161,77,58]:[104,49,40];
 }
 if(kind==='front'){
  if(between(u,.254,.746)&&between(v,.107,.849)){
   const d=Math.min(u-.254,.746-u,v-.107,.849-v);
   tone=d<.012?[96,42,36]:[154,72,49];
  }
  if(between(u,.287,.713)&&between(v,.146,.814)){
   const d=Math.min(u-.287,.713-u,v-.146,.814-v),seam=Math.abs(u-.5);
   tone=d<.016?[109,57,43]:[119,55,43];
   if(seam<.009)tone=[54,34,29];
   else if(d>.016){
    const plank=(u-.287)/.426*8,split=plank-Math.floor(plank);
    grain+=3*Math.sin(plank*2.51+v*.31)+3*Math.sin((x+Math.sin(y*.12)*.65)*.77);
    if(split<.036)tone=[88,45,36];
    if(between(v,.242,.282)||between(v,.664,.708))tone=[144,74,50];
   }
   // Two small bronze pulls on closed leaves, not a transparent arch.
   const handle=Math.hypot((Math.abs(u-.5)-.037)*2.05,v-.478);
   if(handle<.031)tone=handle<.021?[192,143,71]:[126,88,51];
  }
  if(between(v,.137,.792)&&((u>.105&&u<.197)||(u>.803&&u<.895))){
   const s=u<.5?(u-.105)/.092:(u-.803)/.092;
   tone=s<.14||s>.86?[104,50,39]:[137,68,47];
  }
 }else if(between(v,.224,.790)&&between(u,.12,.88)){
  const half=(u-.12)/.38,s=half-Math.floor(half);
  if(between(s,.055,.945)){
   tone=[139,66,48];
   if(between(s,.192,.808)&&between(v,.311,.729)){
    const q=(s-.192)/.616,bar=(q*5)%1;
    tone=(bar<.11||Math.abs(v-.449)<.012||Math.abs(v-.591)<.012)?[131,144,95]:[53,86,72];
   }
  }
 }
 const shade=grain+(v-.5)*2;
 return tone.map(n=>clamp(Math.round(n+shade),0,255));
}
function facadePixels(){
 if(atlasPixels)return atlasPixels;
 const a=new Uint8Array(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const kind=x<regions.front[1]?'front':x<regions.side[1]?'side':'hidden',[lo,hi]=regions[kind];
  const u=clamp((x+.5-lo-3)/(hi-lo-6)),v=clamp((y+.5-3)/(H-6));
  const rgba=(y*W+x)*4,color=wallTexel(kind,u,v,x,y);
  a.set(color,rgba);a[rgba+3]=255;
 }
 return atlasPixels=a;
}

export function createSeoulGateFacadeMaterial(){
 const map=new THREE.DataTexture(facadePixels(),W,H,THREE.RGBAFormat);
 map.name='seoul-gate-opaque-facade';map.colorSpace=THREE.SRGBColorSpace;
 map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;map.needsUpdate=true;
 return new THREE.MeshStandardMaterial({map,color:0xffffff,roughness:.76,metalness:.025});
}

export function applySeoulGateFacadeUV(geometry,width,depth){
 const uv=geometry.getAttribute('uv'),normal=geometry.getAttribute('normal');
 for(let i=0;i<uv.count;i++){
  const n=normal.getY(i),spansX=Math.abs(normal.getZ(i))>.5;
  const kind=Math.abs(n)>.5?'hidden':((width>=depth)===spansX?'front':'side');
  const [lo,hi]=regions[kind];
  uv.setXY(i,(lo+3+(hi-lo-6)*uv.getX(i))/W,(3+(H-6)*uv.getY(i))/H);
 }
 uv.needsUpdate=true;
 return geometry;
}
