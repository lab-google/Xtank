// Timed effects are read from the current pilot, not from the highlighted
// equipment slot or its reuse cooldown. No view-side clock is kept.
const TIMED_PILOT_ITEMS=Object.freeze([
 Object.freeze({key:'speed_boost',label:'加速',clock:'boostTime'}),
 Object.freeze({key:'radar_ping',label:'雷達',clock:'radarTime'}),
]);
export function activePilotItemEffects(pilot,visible=true){
 if(!visible||pilot?.id!=='player'||!pilot.alive)return [];
 return TIMED_PILOT_ITEMS.flatMap(({key,label,clock})=>{
  const left=pilot[clock];
  return Number.isFinite(left)&&left>1e-6?[{key,label,seconds:Math.ceil(left-1e-8)}]:[];
 });
}
