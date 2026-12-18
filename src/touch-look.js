const minimumPinchSpan=12; // CSS px; ignore unstable ratios at overlapping contacts.

// Only pointers that start on the 3D canvas take part. The virtual movement
// and fire buttons keep independent pointer capture.
export class TouchLookTracker{
 constructor(){this.reset();}
 begin(pointerId,x,y=0){
  if(this.points.size===2||this.points.has(pointerId)||!Number.isFinite(x)||!Number.isFinite(y))return false;
  this.points.set(pointerId,{x,y});
  if(this.points.size===2){
   this.pinchSpan=this.span();
   this.suppressDrag=true;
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
  if(this.suppressDrag)return 0;
  return Math.max(-150,Math.min(150,x-previous.x));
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
  if(!this.points.delete(pointerId))return false;
  this.pinchSpan=null;
  // Do not turn the tank with the finger that remains down after a pinch.
  if(this.points.size===0)this.suppressDrag=false;
  return true;
 }
 reset(){this.points=new Map();this.pinchSpan=null;this.suppressDrag=false;}
}
