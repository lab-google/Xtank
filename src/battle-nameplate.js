// Relative allegiance, not absolute team paint. Keep spectator team colors.
export function battleIdentity(t,own,mode,spectating=false,teamColor=0xffffff){
 const team=Number.isInteger(t.team)?t.team+1:0;
 if(spectating)return {relation:'第'+team+'隊',color:teamColor,kind:'team',symbol:'■'};
 if(t.id===own?.id)return {relation:'自己',color:0xffdf65,kind:'self',symbol:'▼'};
 if(mode!=='FFA'&&t.team===own?.team)return {relation:'友軍',color:0x6cbaff,kind:'ally',symbol:'■'};
 return {relation:'敵軍',color:0xff646c,kind:'enemy',symbol:'◆'};
}
export const NAMEPLATE_TEXTURE_WIDTH=416;
export const PILOT_PLATE_HEIGHT=68;
export const COMPACT_PILOT_PLATE_HEIGHT=40;
const AIM_PLATE_GAP=3;
const AIM_PLATE_RECOVERY_GAP=10;

// Change detail before entering the sight, but recover it only with extra
// clearance so small camera movements cannot alternate between layouts.
// The existing gold pilot marker remains when there is no room for text.
export function fitOwnNameplate(x,y,fullWidth,aim,state=null,mode=null){
 const previous=state&&state.mode===mode?state.layout:'full';
 const fit=(width,textureHeight,compact,returning)=>{
  const height=width*textureHeight/NAMEPLATE_TEXTURE_WIDTH;
  const gap=returning?AIM_PLATE_RECOVERY_GAP:AIM_PLATE_GAP;
  if(aim&&x-width/2<aim.right+gap&&x+width/2>aim.left-gap&&
     y-height<aim.bottom+gap&&y>aim.top-gap)return null;
  return {width,height,compact};
 };
 return fit(fullWidth,PILOT_PLATE_HEIGHT,false,previous!=='full')||
  fit(Math.min(168,fullWidth),COMPACT_PILOT_PLATE_HEIGHT,true,previous==='hidden');
}

// Do not let an already-visible ally/opponent card paint across the pilot's
// sight. Keep its horizontal world bearing and the same sprite/depth test.
// Ease in near the sides without moving unrelated plates. If the only way
// to clear the sight would detach a label from its tank, omit that label
// rather than put it on another vehicle. No sight e.g. spectator: unchanged.
export function contactPlateSightLift(x,y,width,height,aim){
 if(!aim)return 0;
 if(![x,y,width,height,aim.left,aim.right,aim.top,aim.bottom].every(Number.isFinite)||width<=0||height<=0)return null;
 const gap=AIM_PLATE_GAP,feather=12;
 const sideGap=Math.max(aim.left-(x+width/2),(x-width/2)-aim.right);
 if(sideGap>=gap+feather||y-height>=aim.bottom+gap||y<=aim.top-gap)return 0;
 const lift=(y-(aim.top-gap))*Math.min(1,Math.max(0,(gap+feather-sideGap)/feather));
 if(lift>Math.min(26,height*.5)||y-height-lift<0)return null;
 return lift;
}

// Perspective projection gives a stable CSS-pixel plate height even when a tank
// is far away. Camera-space depth (not Euclidean distance) is required.
// Sprites are children of the individually normalized model. Three.js applies
// that parent's scale in the sprite shader, so convert our world size to local
// units once. Keep the existing world anchor, depth test, and layout footprint.
export function plateLocalScale(depth,fov,viewportHeight,widthPx,heightPx,parentX=1,parentY=1){
 if(!(depth>0&&viewportHeight>0&&parentX>0&&parentY>0)||
    !Number.isFinite(parentX)||!Number.isFinite(parentY))return null;
 const unitsPerPixel=2*depth*Math.tan(fov*Math.PI/360)/viewportHeight;
 return {width:widthPx*unitsPerPixel/parentX,height:heightPx*unitsPerPixel/parentY};
}
// Fast conservative camera-to-hull occlusion against authoritative map solids.
// No geometry traversal, GPU readback or hidden-enemy marker through buildings.
export function tankLabelOccluded(camera,target,obstacles){
 const d={x:target.x-camera.x,y:target.y-camera.y,z:target.z-camera.z};
 for(const o of obstacles||[]){
  if(!(o.height>0))continue;
  let lo=0,hi=1;
  const slab=(origin,delta,min,max)=>{
   if(Math.abs(delta)<1e-8)return origin>=min&&origin<=max;
   let a=(min-origin)/delta,b=(max-origin)/delta;if(a>b)[a,b]=[b,a];
   lo=Math.max(lo,a);hi=Math.min(hi,b);return lo<=hi;
  };
  if(!slab(camera.y,d.y,0,o.height))continue;
  if(o.type==='circle'){
   const ox=camera.x-o.x,oz=camera.z-o.z,A=d.x*d.x+d.z*d.z,B=2*(ox*d.x+oz*d.z),C=ox*ox+oz*oz-o.r*o.r;
   if(A<1e-8){if(C>0)continue;}
   else{const disc=B*B-4*A*C;if(disc<0)continue;const s=Math.sqrt(disc);lo=Math.max(lo,(-B-s)/(2*A));hi=Math.min(hi,(-B+s)/(2*A));}
  }else if(!slab(camera.x,d.x,o.x1,o.x2)||!slab(camera.z,d.z,o.z1,o.z2))continue;
  if(lo<=hi&&hi>.001&&lo<.985)return true;
 }
 return false;
}
