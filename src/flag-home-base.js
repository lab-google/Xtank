// Shared by the capture rule, AI, and client markers. Coordinates are ratios
// of the arena, while the nine-world-unit capture radius is fixed.
export const FLAG_CAPTURE_RADIUS=9;
export const FLAG_RADAR_LABEL='戰場雷達：三角形是自己、圓形是隊友、菱形是敵方、旗形是旗幟';
export function flagHomeBase(team,width,depth){
  if(team!==0&&team!==1)return null;
  return {x:width*(team===0?4:44)/48,z:depth*13/32,radius:FLAG_CAPTURE_RADIUS};
}
export function flagHomeGuidance(match,player){
  if(match?.mode!=='FLAG_HOLD'||(player?.team!==0&&player?.team!==1))return null;
  return {carrying:player.alive&&match.flag.holder===player.id,
    name:player.team===0?'紅隊':'藍隊'};
}
export function drawFlagHomeMarker(ctx,x,z,carrying){
  // A house, not a second flag or a unit marker. A dark border keeps it
  // readable even where the capture zone overlaps light scenery.
  ctx.beginPath();
  ctx.moveTo(x,z-6);ctx.lineTo(x+6,z-1);ctx.lineTo(x+4,z-1);
  ctx.lineTo(x+4,z+5);ctx.lineTo(x-4,z+5);ctx.lineTo(x-4,z-1);ctx.lineTo(x-6,z-1);
  ctx.closePath();
  ctx.fillStyle=carrying?'#ffda57':'#f2f6fc';ctx.fill();
  ctx.strokeStyle='#092239';ctx.lineWidth=1.5;ctx.stroke();
}
