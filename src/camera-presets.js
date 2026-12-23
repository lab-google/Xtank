import {clampPracticeDistance} from './pause-camera-distance.js';
// Keep turn input within the authoritative WebSocket validator's ±2π bounds.
export function normalizeAimYaw(angle){
 if(!Number.isFinite(angle))return 0;
 return Math.atan2(Math.sin(angle),Math.cos(angle));
}
// Aim from the actual spawn at the populated arena, not out toward a bare wall.
// Both first-person clients and the authoritative combat core share the yaw
// convention: forward is (-sin(yaw), -cos(yaw)).
export function headingToward(x,z,targetX,targetZ){
 if(![x,z,targetX,targetZ].every(Number.isFinite))throw Error('INVALID_HEADING_TARGET');
 if(Math.hypot(x-targetX,z-targetZ)<1e-5)return 0;
 return normalizeAimYaw(Math.atan2(-(targetX-x),-(targetZ-z)));
}
// Classic chase camera is the default; existing two modes remain available.
export const CAMERA_MODES=Object.freeze([3,4,2]);
export const CAMERA_VIEWS=Object.freeze({
 3:Object.freeze({name:'第三人稱・原版追蹤',shortName:'追蹤',zoomable:true,distance:7,height:3.7}),
 4:Object.freeze({name:'第一人稱・近距',shortName:'駕駛艙',zoomable:false,distance:-.3,height:1.2}),
 2:Object.freeze({name:'第三人稱・俯視',shortName:'俯視',zoomable:true,distance:8,height:10})
});
export function nextPilotCamera(current){
 return CAMERA_MODES[(CAMERA_MODES.indexOf(current)+1)%CAMERA_MODES.length];
}
export function localPauseCameraChoice(mode,{hasMatch,paused,online,resultShown,contextLost,rotationBlocked}){
 return CAMERA_MODES.includes(mode)&&hasMatch&&paused&&!online&&!resultShown&&!contextLost&&!rotationBlocked;
}
export function shiftCameraZoom(scale,logDelta){
 return clampPracticeDistance(Math.min(Number.MAX_VALUE,scale*Math.exp(logDelta)));
}

// The two zoomable views have distinct jobs. Keep their targets AND current
// eased distance separate; returning mid-transition must not inherit the
// size of the other view. A cockpit has no zoom state to contaminate.
export function createPracticeCameraZoom(){
 const values=new Map();
 function view(mode){
  if(!CAMERA_MODES.includes(mode)||mode===4)return null;
  if(!values.has(mode))values.set(mode,{current:1,target:1});
  return values.get(mode);
 }
 return {
  target(mode){return view(mode)?.target??null;},
  setTarget(mode,distance){const state=view(mode);if(state)state.target=clampPracticeDistance(distance);},
  adjust(mode,logDelta){
   const state=view(mode);
   if(state)state.target=shiftCameraZoom(state.target,logDelta);
  },
  sample(mode,blend){
   const state=view(mode);
   if(!state)return 1;
   state.current+=(state.target-state.current)*blend;
   return state.current;
  }
 };
}

// A cut replaces only the presentation transition between two existing
// player views. Continuous follow, zoom and collision shaping keep their
// original behavior; a legacy spectator view is not a pilot preset.
export function cutPilotCameraTransition(previous,next,reduceMotion){
 return reduceMotion===true&&previous!==next&&CAMERA_MODES.includes(previous)&&CAMERA_MODES.includes(next);
}
// Shorten only the overhead camera's backward offset at the board edge.
// Keep the target, height and horizontal heading unchanged: clipping one
// axis independently would yaw the view away from the aim near a corner.
function overheadDistance(player,dx,dz,distance,arena){
 const margin=.5;
 const room=(center,direction,extent)=>direction>0
  ? (extent-margin-center)/direction
  : direction<0?(margin-center)/direction:Infinity;
 return Math.max(0,Math.min(distance,room(player.x,dx,arena.width),room(player.z,dz,arena.depth)));
}
// Conservative obstacle sweep: the chase lens may approach the tank but
// cannot cross a solid footprint. Existing aim direction is unchanged.
function chaseDistance(player,dx,dz,distance,arena,height){
 if(!Array.isArray(arena?.obstacles))return distance;
 const margin=.28;
 for(let d=.25;d<=distance+.25;d+=.25){
  const s=Math.min(d,distance),x=player.x+dx*s,z=player.z+dz*s,y=1.5+(height-1.5)*s/Math.max(distance,.01);
  if(arena.obstacles.some(o=>o.height+margin>=y&&(o.type==='circle'
    ?Math.hypot(x-o.x,z-o.z)<o.r+margin
    :x>o.x1-margin&&x<o.x2+margin&&z>o.z1-margin&&z<o.z2+margin)))return Math.max(0,s-.5);
 }
 return distance;
}
// A third-person overhead lens needs a little volume, not just a point:
// test a horizontal arm to the actual rendered position. Keeping the sweep
// at the already interpolated height lets the camera clear low scenery.
const OVERHEAD_LENS_CLEARANCE=.36;
function lensObstacleEntry(x,z,dx,dz,obstacle){
 const p=OVERHEAD_LENS_CLEARANCE;
 if(obstacle.type==='circle'){
  const a=dx*dx+dz*dz,qx=x-obstacle.x,qz=z-obstacle.z;
  const b=qx*dx+qz*dz,r=obstacle.r+p,c=qx*qx+qz*qz-r*r;
  if(c<=0)return 0;
  const d=b*b-a*c;
  if(b>=0||d<0)return 1;
  return Math.min(1,(-b-Math.sqrt(d))/a);
 }
 let entry=0,exit=1;
 for(const [origin,delta,low,high] of [[x,dx,obstacle.x1-p,obstacle.x2+p],[z,dz,obstacle.z1-p,obstacle.z2+p]]){
  if(Math.abs(delta)<1e-8){if(origin<low||origin>high)return 1;continue;}
  const a=(low-origin)/delta,b=(high-origin)/delta;
  entry=Math.max(entry,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));
  if(entry>exit)return 1;
 }
 return entry;
}
export function clipOverheadCamera(player,position,obstacles){
 const dx=position.x-player.x,dz=position.z-player.z;
 if(!obstacles?.length||Math.hypot(dx,dz)<1e-8)return position;
 let max=1;
 for(const obstacle of obstacles){
  if(position.y>obstacle.height+OVERHEAD_LENS_CLEARANCE)continue;
  max=Math.min(max,lensObstacleEntry(player.x,player.z,dx,dz,obstacle));
 }
 return max===1?position:{x:player.x+max*dx,y:position.y,z:player.z+max*dz};
}
export function cameraPose(player,mode,arena=null,zoom=1){
 if(!CAMERA_MODES.includes(mode))throw Error('INVALID_CAMERA_MODE');
 const base=CAMERA_VIEWS[mode],scale=mode===4?1:clampPracticeDistance(zoom);
 const preset={...base,distance:base.distance*scale,height:1.2+(base.height-1.2)*scale},angle=normalizeAimYaw(player.aimYaw||0);
 const dx=Math.sin(angle),dz=Math.cos(angle);
 const bounded=mode!==4&&arena?overheadDistance(player,dx,dz,preset.distance,arena):preset.distance;
 const distance=mode===3?chaseDistance(player,dx,dz,bounded,arena,preset.height):bounded;
 return {
  position:{x:player.x+dx*distance,y:preset.height,z:player.z+dz*distance},
  target:mode===4?{x:player.x-dx*15,y:1.2,z:player.z-dz*15}:mode===3?{x:player.x-dx*14,y:2.1,z:player.z-dz*14}:{x:player.x-dx*5,y:0,z:player.z-dz*5}
 };
}
