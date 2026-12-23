import {initialTankLayout,TANKS} from './simulation.js';
import {localBattleRule} from './battle-rule-copy.js';

// This is a PREVIEW of an offline AI match, not a network player lobby.
// Real tank kinds and their spawn locations are decided by Game at start.
export const LOCAL_TANK_KINDS=Object.freeze(Object.keys(TANKS));
// Keep committed AI-room settings out of the shared lobby creation controls.
// Those controls also feed multiplayer Create and Quick Match.
const localRoomSettings=new WeakMap();
export function setLocalRoomSettings(panel,settings){
 if(settings===null)localRoomSettings.delete(panel);
 else localRoomSettings.set(panel,Object.freeze({...settings}));
}
export function getLocalRoomSettings(panel){return localRoomSettings.get(panel)??null;}

// Results and a confirmed early exit may reuse the committed AI room from
// which the match was launched. Quick practice and network play have none.
export function committedLocalRoom({panel,online,spectating}){
 return !online&&!spectating&&panel&&!panel.hidden&&getLocalRoomSettings(panel)?panel:null;
}
export function completedLocalRoom({ended,...state}){
 return ended?committedLocalRoom(state):null;
}

function localRoomShape({capacity=8,mode='TDM',teamCount=2}={}){
 const count=Math.max(2,Math.min(8,Math.trunc(Number(capacity))||8));
 const teams=mode==='TDM'?Math.max(2,Math.min(count,Math.trunc(Number(teamCount))||2)):2;
 return {count,teams,mode};
}
export const localRoomTeamName=(mode,index)=>mode==='FLAG_HOLD'?(index===0?'紅隊':'藍隊'):'第'+(index+1)+'隊';

export function localRoomRoster({capacity=8,mode='TDM',teamCount=2,playerName='玩家',tankKind='X'}={}){
 const {count,teams}=localRoomShape({capacity,mode,teamCount});
 const aiKinds=LOCAL_TANK_KINDS.filter(kind=>kind!==tankKind);
 const assigned=(seat)=>{
  if(mode==='FFA')return null;
  if(mode==='TDM'&&teams>2)return seat%teams;
  return seat<Math.ceil(count/2)?0:1;
 };
 return Array.from({length:count},(_,seat)=>({
  seat:seat+1,
  isHuman:seat===0,
  name:seat===0?String(playerName||'玩家').slice(0,32):'電腦 AI '+seat,
  tankKind:seat===0?tankKind:aiKinds[(seat-1)%aiKinds.length],
  team:assigned(seat)
 }));
}
// Quick practice launches with Game's default seat order. Only a room
// creation draft projects custom assignments; a committed room owns its seats.
export function localOpeningPreview({mode,size,teamCount,source,assignments=null}){
 const teamAssignments=source==='room'?assignments:
  source==='draft'&&mode!=='FFA'?localRoomRoster({capacity:size,mode,teamCount}).map(seat=>seat.team):null;
 const {seats}=initialTankLayout({mode,size,teamCount,teamAssignments});
 const own=source==='quick'||source==='room'?seats.find(seat=>seat.id==='player'):null;
 return {seats,own};
}
export function localRoomSummary({capacity=8,mode='TDM',mapName='巨型書桌',minutes=10,killTarget=30,flagTarget=5,teamCount=2}={}){
 const roster=localRoomRoster({capacity,mode,teamCount});
 const rule=localBattleRule({mode,target:Number(mode==='FLAG_HOLD'?flagTarget:killTarget),initialSeconds:Number(minutes)*60});
 const modeLabel=rule?.modeLabel??'對戰',finish=rule?.description??'請確認房間規則';
 return `${mapName} · ${modeLabel} · ${roster.length} 台（1 真人＋${roster.length-1} 電腦） · ${finish}`;
}

export function localRoomFormation(seats,settings={}){
 const {count,teams,mode}=localRoomShape(settings);
 if(mode==='FFA')return {rows:[],assignments:null,error:''};
 const rows=Array.from({length:teams},(_,team)=>({team,name:localRoomTeamName(mode,team),count:0,own:false}));
 if(!Array.isArray(seats)||seats.length!==count)return {rows,assignments:null,error:'房間席位與分隊資料不一致'};
 let invalid='';
 const assignments=seats.map((value,i)=>{
  if(value===null||value===undefined||(typeof value==='string'&&!value.trim())){
   invalid||='請先為第 '+(i+1)+' 席分配隊伍。';return null;
  }
  const team=Number(value);
  if((typeof value!=='number'&&typeof value!=='string')||!Number.isInteger(team)||!rows[team]){
   invalid||='第 '+(i+1)+' 席的房間隊伍編號無效。';return null;
  }
  rows[team].count++;
  if(i===0)rows[team].own=true;
  return team;
 });
 if(invalid)return {rows,assignments:null,error:invalid};
 const empty=rows.filter(row=>row.count===0);
 if(empty.length)return {rows,assignments:null,error:'每一隊至少需要一台坦克；尚未分配：'+empty.map(row=>row.name).join('、')+'。'};
 // Confirm the submitted configuration against the same constructor input
 // that the real match and the map preview consume.
 try{initialTankLayout({mode,size:count,teamCount:teams,teamAssignments:assignments});}
 catch{return {rows,assignments:null,error:'目前無法配置開局出生位，請檢查分隊。'};}
 return {rows,assignments,error:''};
}

/** Ordered by visible seat with human in seat 1; drives actual local combat. */
export function normalizeLocalRoomTeams(seats,settings){
 const {assignments,error}=localRoomFormation(seats,settings);
 if(error)throw Error(error);
 return assignments;
}

/** Exchange whole team assignments without going through an overfull side. */
export function swapLocalRoomTeams(seats,settings,first,second){
 const assignments=normalizeLocalRoomTeams(seats,settings);
 if(!assignments||!Number.isInteger(first)||!Number.isInteger(second)||
    first<1||second<1||first>assignments.length||second>assignments.length||
    assignments[first-1]===assignments[second-1])return null;
 [assignments[first-1],assignments[second-1]]=[assignments[second-1],assignments[first-1]];
 return assignments;
}

/** Tank type selections are seat-ordered, excluding the human in seat 1. */
export function normalizeLocalRoomBotKinds(kinds,{capacity=8}={}){
 const count=Math.max(2,Math.min(8,Math.trunc(Number(capacity))||8));
 if(!Array.isArray(kinds)||kinds.length!==count-1)throw Error('AI 坦克席位數量不一致');
 if(kinds.some(kind=>typeof kind!=='string'||!Object.hasOwn(TANKS,kind)))throw Error('AI 坦克型號無效');
 return [...kinds];
}
