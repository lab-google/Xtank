// Owns trigger contacts separately from the direction pad and canvas look.
// Only the first held touch can steer; another held trigger cannot add a
// second yaw. Rebase when ownership returns from an ordinary canvas gesture.
const triggerDeadzone=4, maxDragStep=150;
export class TouchTriggerTracker{
 constructor(){this.holds=new Map();this.owner=null;}
 get size(){return this.holds.size;}
 begin(id,x){
  if(this.holds.has(id))return false;
  const touch=Number.isFinite(x);
  this.holds.set(id,touch?{x,origin:x,engaged:false}:null);
  if(touch&&this.owner===null)this.owner=id;
  return true;
 }
 move(id,x,canvasOwnsLook=false){
  const contact=this.holds.get(id);
  if(!contact||!Number.isFinite(x))return 0;
  const previous=contact.x;
  contact.x=x;
  if(id!==this.owner||canvasOwnsLook){
   contact.origin=x;contact.engaged=false;
   return 0;
  }
  if(!contact.engaged){
   const span=x-contact.origin;
   if(Math.abs(span)<=triggerDeadzone)return 0;
   contact.engaged=true;
   return this.cap(span-Math.sign(span)*triggerDeadzone);
  }
  return this.cap(x-previous);
 }
 cap(delta){return Math.max(-maxDragStep,Math.min(maxDragStep,delta));}
 release(id){
  if(!this.holds.delete(id))return false;
  if(id===this.owner){
   this.owner=null;
   for(const [next,contact] of this.holds)if(contact){
    this.owner=next;contact.origin=contact.x;contact.engaged=false;break;
   }
  }
  return true;
 }
 clear(){this.holds.clear();this.owner=null;}
}
