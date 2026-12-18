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

// Show the objective separately from temporary hit/stun/ability messages.
// Only describe possession and relationship; no identity or extra location
// data is shown for a carrier, including carriers hidden by other rules.
export function flagObjectiveHud(match,viewer=null){
 const flag=match?.flag;
 if(match?.mode!=='FLAG_HOLD'||match.ended||!flag)return null;
 if(flag.respawn>0)return {phase:'reset',label:'旗幟重置中',detail:Math.ceil(flag.respawn)+' 秒後再出現'};
 if(!flag.holder)return {phase:'ground',label:'旗幟在場上',detail:'看小地圖搶旗'};
 const carrier=match.tanks?.find(tank=>tank.id===flag.holder);
 if(!carrier?.alive)return {phase:'taken',label:'旗幟已被取得',detail:''};
 if(viewer?.id===carrier.id)return {phase:'self',label:'你持旗',detail:'回金色房子得分'};
 if(viewer?.team===0||viewer?.team===1){
  if(carrier.team===viewer.team)return {phase:'ally',label:'隊友持旗',detail:'掩護旗手回基地'};
  if(carrier.team===0||carrier.team===1)return {phase:'enemy',label:'敵方持旗',detail:'阻止旗手回基地'};
 }
 if(carrier.team===0||carrier.team===1)return {phase:'held',label:carrier.team===0?'紅隊持旗':'藍隊持旗',detail:''};
 return {phase:'taken',label:'旗幟已被取得',detail:''};
}
