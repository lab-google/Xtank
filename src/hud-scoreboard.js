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

const localResultModes=Object.freeze({TDM:'團隊死鬥',FLAG_HOLD:'奪旗',FFA:'個人死鬥'});

// This summary is for the finished local simulation, never the lobby draft
// or the countdown's remaining time. A paused interval does not add to tick.
export function localMatchRecap(match,mapName){
 const {mode,target,tick}=match??{};
 if(!Object.hasOwn(localResultModes,mode)||typeof mapName!=='string'||!mapName.trim()||
   !Number.isFinite(tick)||tick<0)return null;
 if(mode!=='FFA'&&(!Number.isInteger(target)||target<1))return null;
 const seconds=Math.floor(tick+1e-6);
 const elapsed=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
 const goal=mode==='FFA'?'時間到依擊破、死亡與傷害排名':
   '先達 '+target+(mode==='FLAG_HOLD'?' 旗分':' 擊破分');
 return {identity:localResultModes[mode]+' · '+mapName,elapsed,goal};
}

export const ROUND_WARNING_SECONDS=10;
// Local simulation runs on a monotonic clock. Null is timed-off, and zero
// belongs to results. Re-reading or resuming the same timer cannot replay it.
export function localClockUrgent(remaining){
 return Number.isFinite(remaining)&&remaining>0&&remaining<=ROUND_WARNING_SECONDS;
}
export function crossedLocalClockWarning(previous,remaining){
 return Number.isFinite(previous)&&previous>ROUND_WARNING_SECONDS&&localClockUrgent(remaining);
}

export function matchScoreboard(match,player,showOwnTeam=true){
  const flagGoal=match.mode==='FLAG_HOLD'&&Number.isInteger(match.target)&&match.target>0?match.target:null;
  const entries=match.mode==='FFA'
    ? [{text:'你的擊殺 '+player.kills,own:false},{text:'榜首 '+Math.max(...match.tanks.map(tank=>tank.score)),own:false}]
    : teamScoreRows(match.mode,match.scores,showOwnTeam?player?.team:null).map(({label,points,own})=>{
      if(flagGoal===null)return {text:label+' '+points,own};
      return {text:label+' '+points+'/'+flagGoal,own,
        captureProgress:{value:points,max:flagGoal,label:label+'奪旗進度'+(own?'（我方）':'')}};
    });
  const target=match.mode==='FFA'?'':flagGoal===null?'勝利目標 '+match.target:'先達 '+flagGoal+' 旗獲勝';
  return {entries,target,clock:roundClockLabel(match.time)};
}

export function roundClockLabel(remaining){
 if(remaining===null)return '不限時';
 const seconds=Math.max(0,Math.ceil(remaining));
 return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}
