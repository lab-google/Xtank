// Procedural GAME ART, not an electrical layout: the broad copper only
// describes the board surface and does not participate in collision/nav.
// The floor and the component mesh share the same physical inlay spacing.
export const CHIP_SIDE_CONTACTS=Object.freeze({x:16,z:14});
export const chipContactOffset=(axis,span,index)=>
 span*(-.43+.86*index/(CHIP_SIDE_CONTACTS[axis]-1));
const FANOUT_WIDTH=.50;
const TERMINAL_SIZE=1.55;

export function circuitTerminalFanouts(width,depth,obstacles=[]){
 if(![width,depth].every(v=>Number.isFinite(v)&&v>0))return [];
 const unit=Math.min(width,depth)/300;
 const clearance=.37*unit, trackWidth=FANOUT_WIDTH*unit, terminalSize=TERMINAL_SIZE*unit;
 const safe=([x,z],p)=>{
  if(x<p||z<p||x>width-p||z>depth-p)return false;
  return !obstacles.some(o=>o.type==='box'
   ?x>=o.x1-p&&x<=o.x2+p&&z>=o.z1-p&&z<=o.z2+p
   :o.type==='circle'&&Math.hypot(x-o.x,z-o.z)<=o.r+p);
 };
 const lineSafe=(a,b)=>{
  const steps=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/(.25*unit)));
  for(let i=0;i<=steps;i++){
   const f=i/steps;
   if(!safe([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f],clearance))return false;
  }
  return true;
 };
 const branches=[];
 for(const [name,side,direction,firstContact] of [
  ['chip-sw',-1,1,CHIP_SIDE_CONTACTS.x-6], ['chip-ne',1,-1,0],
 ]){
  const chip=obstacles.find(o=>o.type==='box'&&o.name===name);
  if(!chip)continue;
  const edge=side<0?chip.x1:chip.x2, span=chip.z2-chip.z1, center=(chip.z1+chip.z2)/2;
  for(let lane=0;lane<6;lane++){
   const index=firstContact+lane;
   const z=center+chipContactOffset('x',span,index);
   const elbow=(7.25+lane*.55)*unit,shift=12*unit;
   const path=[
    [edge+side*.85*unit,z],
    [edge+side*elbow,z],
    [edge+side*(elbow+shift),z+direction*shift],
    [edge+side*29*unit,z+direction*shift],
   ];
   const contact=[edge+side*.70*unit,z];
   if(!safe(path.at(-1),terminalSize*.75)||!safe(contact,clearance)||
      path.slice(1).some((point,i)=>!lineSafe(path[i],point)))continue;
   branches.push({chip:name,side,index,path,contact,trackWidth,terminalSize});
  }
 }
 return branches;
}
