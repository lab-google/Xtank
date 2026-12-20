import {NEUTRAL_FLAG_COLOR,NEUTRAL_FLAG_HEM} from './flag-home-base.js';

// Color still identifies the team. Different silhouettes identify its
// relationship to the player even on monochrome or color-deficient displays.
export const RADAR_SYMBOLS=Object.freeze([
  ['self','自己'],['ally','隊友'],['opponent','敵方'],['flag','旗幟'],
]);

const DESCRIPTIONS=Object.freeze({
  self:'三角形是自己，尖端表示車身朝向',
  ally:'圓形是隊友',
  opponent:'菱形是敵方',
  flag:'紅布白邊的三角形是中立旗幟',
});
const radarLegendSymbols=mode=>RADAR_SYMBOLS.filter(([kind])=>
  (kind!=='ally'||mode!=='FFA')&&(kind!=='flag'||mode==='FLAG_HOLD'));
export function radarLegendLabel(mode,hasForwardCue=false){
  const navigation=hasForwardCue?'、方向不同時，白箭頭代表按前進會往哪裡':'';
  return '戰場雷達：'+radarLegendSymbols(mode).map(([kind])=>DESCRIPTIONS[kind]).join('、')+navigation;
}

export function radarContact(own,t,mode){
  if(!t.alive)return null;
  if(t.id==='player')return 'self';
  if(mode!=='FFA'&&t.team===own.team)return 'ally';
  if(Math.hypot(t.x-own.x,t.z-own.z)>60&&own.radarTime<=0&&!(own.kind==='A'&&own.abilityTime>0))return null;
  if(t.kind==='S'&&t.abilityTime>0)return null;
  return 'opponent';
}

export function drawRadarSymbol(ctx,kind,x,y,color,yaw=0){
  if(kind==='flag'){drawRadarFlag(ctx,x,y+3);return;}
  ctx.beginPath();
  const poly=points=>{
    ctx.moveTo(x+points[0][0],y+points[0][1]);
    for(let i=1;i<points.length;i++)ctx.lineTo(x+points[i][0],y+points[i][1]);
    ctx.closePath();
  };
  if(kind==='self'){
    // North is -z (up on this canvas); hull forward is (-sin(yaw), -cos(yaw)).
    const heading=Number.isFinite(yaw)?yaw:0;
    const s=Math.sin(heading),c=Math.cos(heading);
    poly([[-5*s,-5*c],[3*s+4*c,3*c-4*s],[3*s-4*c,3*c+4*s]]);
  }
  if(kind==='ally')ctx.arc(x,y,3,0,Math.PI*2);
  if(kind==='opponent')poly([[0,-4],[3.8,0],[0,4],[-3.8,0]]);
  ctx.fillStyle=color;ctx.fill();
  ctx.strokeStyle='#071018';ctx.lineWidth=1;ctx.stroke();
}

// World pole and cloth keep their original silhouette. In radar space the
// carried pole starts outside the tank symbol, so both remain visible.
export function radarFlagGeometry(x,y,{width=Infinity,height=Infinity,carried=false}={}){
  const side=x>=9||x+9>width?-1:1;
  const rise=y>=(carried?15:10)||y+(carried?15:10)>height?-1:1;
  const poleBase=y+rise*(carried?5:0);
  const poleTop=y+rise*(carried?13:8);
  return {base:[x,poleBase],top:[x,poleTop],tip:[x+7*side,poleTop-3*rise],hem:[x,poleTop-6*rise]};
}

export function drawRadarFlag(ctx,x,y,bounds){
  const {base,top,tip,hem}=radarFlagGeometry(x,y,bounds);
  ctx.save();
  ctx.lineJoin=ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(...base);ctx.lineTo(...top);
  ctx.lineWidth=3.1;ctx.strokeStyle='#071018';ctx.stroke();
  ctx.lineWidth=1.35;ctx.strokeStyle=NEUTRAL_FLAG_HEM;ctx.stroke();
  ctx.beginPath();ctx.moveTo(...top);ctx.lineTo(...tip);ctx.lineTo(...hem);ctx.closePath();
  ctx.lineWidth=3.1;ctx.strokeStyle='#071018';ctx.stroke();
  ctx.fillStyle=NEUTRAL_FLAG_COLOR;ctx.fill();
  ctx.lineWidth=1.35;ctx.strokeStyle=NEUTRAL_FLAG_HEM;ctx.stroke();
  ctx.restore();
}

// The triangle still tracks the physical tank. Look/movement heading can
// differ while the tank is stopped, strafing or reversing. Draw the local
// intended forward direction without changing the contact list or the map.
export function radarForwardCuePath(x,y,lookYaw,hullYaw,{width,height,home=null}){
  if(![x,y,lookYaw,hullYaw,width,height].every(Number.isFinite)||
     Math.cos(lookYaw-hullYaw)>=Math.cos(Math.PI/12))return null;
  const dx=-Math.sin(lookYaw),dy=-Math.cos(lookYaw);
  const pathAt=(tx,ty)=>[
    [tx-4*dx+3.2*dy,ty-4*dy-3.2*dx],
    [tx,ty],
    [tx-4*dx-3.2*dy,ty-4*dy+3.2*dx],
  ];
  // Keep the chevron fully inside the playable field, with the house and
  // the tank itself having priority near the edges and at the spawn/base.
  const padded=2.2;
  const usable=path=>{
    const minX=Math.min(...path.map(p=>p[0]))-padded,maxX=Math.max(...path.map(p=>p[0]))+padded;
    const minY=Math.min(...path.map(p=>p[1]))-padded,maxY=Math.max(...path.map(p=>p[1]))+padded;
    const excludes=(cx,cy,r)=>cx+r<minX||cx-r>maxX||cy+r<minY||cy-r>maxY;
    return minX>=0&&minY>=0&&maxX<=width&&maxY<=height
      &&excludes(x,y,4.5)&&(!home||excludes(home.x,home.y,7));
  };
  for(const distance of [13,16,-10,-14]){
    const route=pathAt(x+dx*distance,y+dy*distance);
    if(usable(route))return route;
  }
  // At a map corner the two in-line anchors can both leave the clip.
  // Move only the anchor inward, preserving the direction and shape.
  if(width<22||height<22)return null;
  const clamp=(a,max)=>Math.max(9,Math.min(max-9,a));
  for(const distance of [14,-14]){
    const path=pathAt(clamp(x+dx*distance,width),clamp(y+dy*distance,height));
    if(usable(path))return path;
  }
  return null;
}

export function drawRadarForwardCue(ctx,x,y,lookYaw,hullYaw,bounds){
  const path=radarForwardCuePath(x,y,lookYaw,hullYaw,bounds);
  if(!path)return;
  ctx.save();ctx.beginPath();ctx.moveTo(...path[0]);ctx.lineTo(...path[1]);ctx.lineTo(...path[2]);
  ctx.lineJoin=ctx.lineCap='round';
  ctx.lineWidth=4.1;ctx.strokeStyle='#081725';ctx.stroke();
  ctx.lineWidth=2.2;ctx.strokeStyle='#f6fcff';ctx.stroke();ctx.restore();
}

export function drawRadarLegend(ctx,w,y,mode){
  const symbols=radarLegendSymbols(mode);
  ctx.fillStyle='#0b1c2b';ctx.fillRect(0,y,w,16);
  ctx.font='15px system-ui,sans-serif';
  ctx.textBaseline='middle';
  const step=w/symbols.length;
  symbols.forEach(([kind,label],i)=>{
    const x=i*step+9;
    drawRadarSymbol(ctx,kind,x,y+8,'#e3effb');
    // Four two-glyph labels already fit at 15px in a 192px canvas;
    // constrain each to its own cell instead of shrinking every flag label.
    ctx.fillStyle='#e3effb';ctx.fillText(label,x+7,y+8,step-18);
  });
}
