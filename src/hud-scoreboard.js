import {localBattleRule} from './battle-rule-copy.js';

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

// This summary uses the rule captured from the initial simulation and the
// actual elapsed time. Never reconstruct the limit from the last countdown.
export function localMatchRecap(match,mapName,rule=localBattleRule(match??{})){
 const tick=match?.tick;
 if(!rule||typeof mapName!=='string'||!mapName.trim()||!Number.isFinite(tick)||tick<0)return null;
 const seconds=Math.floor(tick+1e-6);
 const elapsed=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
 return {identity:rule.modeLabel+' · '+mapName,elapsed,goal:rule.description};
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

export function matchScoreboard(match,player,showOwnTeam=true,localRule=null){
  const flagGoal=match.mode==='FLAG_HOLD'&&Number.isInteger(match.target)&&match.target>0?match.target:null;
  const teams=teamScoreRows(match.mode,match.scores,showOwnTeam?player?.team:null);
  const entries=match.mode==='FFA'
    ? [{text:'你的擊殺 '+player.kills,own:false},{text:'榜首 '+Math.max(...match.tanks.map(tank=>tank.score)),own:false}]
    : teams.map(({team,label,points,own})=>{
      if(flagGoal===null)return {text:label+' '+points,own,...(match.mode==='TDM'?{team}:{})};
      return {text:label+' '+points+'/'+flagGoal,own,
        captureProgress:{value:points,max:flagGoal,label:label+'奪旗進度'+(own?'（我方）':'')}};
    });
  const target=localRule?.hudTarget??(match.mode==='FFA'?'':flagGoal===null?'勝利目標 '+match.target:'先達 '+flagGoal+' 旗獲勝');
  const score={entries,target,clock:roundClockLabel(match.time)};
  if(match.mode==='TDM'&&teams.length>=5){
    // Keep identity and order stable; ranks never rearrange the live grid.
    // A zero-point opening has no useful leading team cue.
    const best=Math.max(...teams.map(team=>team.points));
    const shared=teams.filter(team=>team.points===best).length>1;
    score.teamGrid=teams.map(team=>({...team,lead:team.points===best&&best>0?
      (shared?'並列領先':'領先'):''}));
  }
  return score;
}

export function roundClockLabel(remaining){
 if(remaining===null)return '不限時';
 const seconds=Math.max(0,Math.ceil(remaining));
 return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}

// Result drill-down reads the final local roster, not the kill log. A log
// is bounded and can be empty; it must never be used to reconstruct a team.
export function localTeamContributors(match,team){
 if(!match?.ended||match.mode!=='TDM'||!Number.isInteger(team))return [];
 return match.tanks.filter(tank=>tank.team===team).map(tank=>({
  id:tank.id,name:tank.name,own:tank.id==='player',kills:tank.kills,deaths:tank.deaths,
  assists:tank.assists??0,damage:Math.round(tank.damage??0)
 }));
}
