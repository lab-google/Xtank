function ownPilot(match,spectating){
 if(!match||match.ended||spectating)return null;
 const pilot=match.tanks?.[0];
 return pilot?.id==='player'?pilot:null;
}
export function pilotCanAct(match,spectating){
 return ownPilot(match,spectating)?.alive===true;
}
export function isFreshBattleKey(repeating,alreadyHeld){
 // An OS repeat from the previous life must not count as a new press.
 return !repeating||alreadyHeld;
}
export function pilotRecoveryHud(match,spectating,lastRespawnTick){
 const pilot=ownPilot(match,spectating);
 if(!pilot)return null;
 if(!pilot.alive){
  const seconds=Math.max(0,Math.ceil(pilot.respawn||0));
  return {phase:'waiting',label:'坦克被擊毀',detail:seconds?'約 '+seconds+' 秒後重返戰場':'即將重返戰場'};
 }
 const since=match.tick-lastRespawnTick;
 return Number.isFinite(lastRespawnTick)&&since>=0&&since<1.8?
  {phase:'returned',label:'已重返戰場',detail:'重新按下移動或射擊，即可操作'}:null;
}
