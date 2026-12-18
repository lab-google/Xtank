const teamName=(mode,index)=>mode==='FLAG_HOLD'?(index===0?'紅隊':'藍隊'):'第'+(index+1)+'隊';

// The HUD uses team order so positions never jump mid-fight. The finished
// match uses the same points/identity, ranked with equal points sharing a place.
export function teamScoreRows(mode,scores,ownTeam=null,ranked=false){
  if(mode==='FFA')return [];
  const rows=scores.map((points,team)=>({team,label:teamName(mode,team),points,own:team===ownTeam}));
  if(!ranked)return rows;
  rows.sort((a,b)=>b.points-a.points||a.team-b.team);
  let rank=0;
  return rows.map((row,i)=>{
    if(i===0||row.points!==rows[i-1].points)rank=i+1;
    return {...row,rank};
  });
}

export function localTeamResult(match,rows){
  if(!rows.length)return null;
  const leaders=rows.filter(row=>row.rank===1);
  const own=rows.find(row=>row.own);
  // A player below tied leaders still lost, but the scoreboard must not
  // invent a sole winner or turn the player's own loss into a draw.
  const title=leaders.length>1?(own?.rank===1?'平手':'我方未獲勝 · 最高分並列'):
    leaders[0].own?'我方獲勝！':leaders[0].label+'獲勝';
  const reached=Number.isInteger(match.target)&&leaders[0].points>=match.target;
  const timedOut=match.time!==null&&match.time<=0;
  const reason=[reached?'達到勝利目標 '+match.target+' 分':'',timedOut?'對戰時間到':''].filter(Boolean).join('、');
  const tied=own&&rows.some(row=>!row.own&&row.rank===own.rank);
  const placement=own?'我方'+(tied?'並列':'')+'第 '+own.rank+' 名':'';
  return {title,details:[reason,placement].filter(Boolean).join(' · ')};
}

export function matchScoreboard(match,player,showOwnTeam=true){
  const entries=match.mode==='FFA'
    ? [{text:'你的擊殺 '+player.kills,own:false},{text:'榜首 '+Math.max(...match.tanks.map(tank=>tank.score)),own:false}]
    : teamScoreRows(match.mode,match.scores,showOwnTeam?player?.team:null).map(row=>({text:row.label+' '+row.points,own:row.own}));
  const target=match.mode==='FFA'?'':'勝利目標 '+match.target;
  const seconds=Math.max(0,Math.ceil(match.time));
  const clock=match.time===null?'不限時':String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
  return {entries,target,clock};
}
