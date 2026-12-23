// The presentation window follows the same local clock as the round. It pauses
// with play and does not prolong, shorten, or attribute any simulation event.
export const LOCAL_ELIMINATION_LIFE=6;
const LIMIT=2;

export function localEliminationRows(previous,events,match){
 const now=match?.tick;
 if(!Number.isFinite(now))return [];
 const available=previous.filter(row=>now>=row.at&&now-row.at<LOCAL_ELIMINATION_LIFE);
 // Do not infer the last hit or the scoreboard delta. Only the simulation's
 // death event identifies the participants; an unknown source is not a kill.
 for(const event of events){
  if(event.type!=='death')continue;
  const victim=match.tanks.find(tank=>tank.id===event.id);
  if(!victim)continue;
  const actor=match.tanks.find(tank=>tank.id===event.owner);
  const label=tank=>tank.id==='player'?'你':tank.name||tank.kind+'-TANK';
  const text=!actor?label(victim)+' 遭擊毀':actor===victim?label(victim)+' 自損擊毀':label(actor)+' 擊毀'+label(victim);
  available.push({text,at:now,own:victim.id==='player'?'loss':actor?.id==='player'?'win':'other'});
 }
 return available.length>LIMIT?available.slice(-LIMIT):available;
}

export function localDecisiveElimination(rows,match){
 if(!match?.ended||match.mode!=='TDM'||!match.scores.some(score=>score>=match.target))return '';
 const last=rows.at(-1);
 return last?.at===match.tick?last.text:'';
}
