const minimumPinchSpan=12; // CSS px; ignore unstable ratios at overlapping contacts.
const resumeDragDeadZone=6; // CSS px; ignore the small shift when the other finger lifts.

// Only pointers that start on the 3D canvas take part. The virtual movement
// and fire buttons keep independent pointer capture.
export class TouchLookTracker{
 constructor(){this.reset();}
 get active(){return this.points.size>0;}
 begin(pointerId,x,y=0){
  if(this.points.size===2||this.points.has(pointerId)||!Number.isFinite(x)||!Number.isFinite(y))return false;
  this.points.set(pointerId,{x,y});
  if(this.points.size===2){
   this.pinchSpan=this.span();
   this.resumeDragFromX=null;
  }
  return true;
 }
 span(){
  const [first,second]=this.points.values();
  return Math.max(minimumPinchSpan,Math.hypot(first.x-second.x,first.y-second.y));
 }
 move(pointerId,x,y=0){
  const previous=this.points.get(pointerId);
  if(!previous||!Number.isFinite(x)||!Number.isFinite(y))return 0;
  this.points.set(pointerId,{x,y});
  if(this.points.size!==1)return 0;
  let delta=x-previous.x;
  // Resume with the still-held contact's latest pinch coordinate, never the
  // removed finger or its pre-pinch origin. Only the drag past the dead zone
  // becomes yaw, so normal lift jitter and the release itself cannot jump.
  if(this.resumeDragFromX!==null){
   const travel=x-this.resumeDragFromX;
   if(Math.abs(travel)<=resumeDragDeadZone)return 0;
   delta=travel-Math.sign(travel)*resumeDragDeadZone;
   this.resumeDragFromX=null;
  }
  return Math.max(-150,Math.min(150,delta));
 }
 // Pointer events for the two fingers arrive separately, even when Chrome
 // reports them in a single physical gesture. Sample them together per frame
 // so translating both contacts does not alternate zoom-in and zoom-out.
 takePinchLogScale(){
  if(this.points.size!==2)return 0;
  const span=this.span(),change=Math.log(this.pinchSpan/span);
  this.pinchSpan=span;
  return change;
 }
 end(pointerId){
  const wasPinching=this.points.size===2;
  if(!this.points.delete(pointerId))return false;
  this.pinchSpan=null;
  this.resumeDragFromX=wasPinching?this.points.values().next().value.x:null;
  return true;
 }
 reset(){this.points=new Map();this.pinchSpan=null;this.resumeDragFromX=null;}
}
