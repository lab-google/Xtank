// Color still identifies the team. Different silhouettes identify its
// relationship to the player even on monochrome or color-deficient displays.
export const RADAR_SYMBOLS=Object.freeze([
  ['self','自己'],['ally','隊友'],['opponent','敵方'],['flag','旗幟'],
]);

const DESCRIPTIONS=Object.freeze({
  self:'三角形是自己，尖端表示車身朝向',
  ally:'圓形是隊友',
  opponent:'菱形是敵方',
  flag:'旗形是旗幟',
});
const radarLegendSymbols=mode=>RADAR_SYMBOLS.filter(([kind])=>
  (kind!=='ally'||mode!=='FFA')&&(kind!=='flag'||mode==='FLAG_HOLD'));
export function radarLegendLabel(mode){
  return '戰場雷達：'+radarLegendSymbols(mode).map(([kind])=>DESCRIPTIONS[kind]).join('、');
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
  if(kind==='flag')poly([[-3,-4],[4,-4],[1,0],[-1,0],[-1,4],[-3,4]]);
  ctx.fillStyle=color;ctx.fill();
  ctx.strokeStyle='#071018';ctx.lineWidth=1;ctx.stroke();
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
