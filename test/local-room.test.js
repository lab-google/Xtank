import test from 'node:test';
import assert from 'node:assert/strict';
import {committedLocalRoom,completedLocalRoom,getLocalRoomSettings,localRoomFormation,localRoomRoster,localRoomSummary,setLocalRoomSettings,swapLocalRoomTeams} from '../src/local-room.js';

test('committed offline room options are immutable and scoped to that room panel',()=>{
 const panel={},nextPanel={};
 const defaults={mode:'TDM',mapId:'desk',capacity:4,teamCount:2,killTarget:'30'};
 setLocalRoomSettings(panel,defaults);
 const committed=getLocalRoomSettings(panel),draft={...committed,mapId:'chess',killTarget:'13'};
 assert.equal(committed.mapId,'desk');
 assert.throws(()=>{committed.mapId='circuit';},TypeError);
 setLocalRoomSettings(panel,draft);
 draft.mapId='circuit';
 assert.equal(getLocalRoomSettings(panel).mapId,'chess');
 assert.equal(defaults.mapId,'desk');
 assert.equal(getLocalRoomSettings(nextPanel),null);
 setLocalRoomSettings(panel,null);
 assert.equal(getLocalRoomSettings(panel),null);
});

test('only a finished offline AI room with committed settings can be restored from results',()=>{
 const panel={hidden:false}, state={panel,ended:true,online:null,spectating:false};
 assert.equal(completedLocalRoom(state),null,'quick play or a stale room has no committed settings');
 setLocalRoomSettings(panel,{mode:'TDM',mapId:'chess',teamColors:['#ff8b7b','#77b3fa']});
 assert.equal(completedLocalRoom(state),panel,'reuse the same room, not a clone of default inputs');
 assert.equal(completedLocalRoom({...state,ended:false}),null,'active and paused battles are not completed');
 assert.equal(completedLocalRoom({...state,online:{}}),null,'network matches use their own lobby');
 assert.equal(completedLocalRoom({...state,spectating:true}),null,'spectators do not own an AI room');
 panel.hidden=true;
 assert.equal(completedLocalRoom(state),null);
 panel.hidden=false;setLocalRoomSettings(panel,null);
 assert.equal(completedLocalRoom(state),null,'explicit exit cannot restore discarded settings');
});

test('offline 4-seat room stages one human plus three NPCs without any network',()=>{
 const rows=localRoomRoster({capacity:4,mode:'FLAG_HOLD',playerName:'Hero',tankKind:'D'});
 assert.equal(rows.length,4);
 assert.deepEqual(rows.map(r=>r.isHuman),[true,false,false,false]);
 assert.deepEqual(rows.map(r=>r.team),[0,0,1,1]);
 assert.equal(rows[0].tankKind,'D');
 assert.equal(rows[1].name,'電腦 AI 1');
});

test('local human-vs-AI room does not pretend that NPCs are real users',()=>{
 const rows=localRoomRoster({capacity:8,mode:'TDM',teamCount:8,playerName:'Pilot'});
 assert.equal(rows.filter(r=>r.isHuman).length,1);
 assert.deepEqual(rows.map(r=>r.team),[0,1,2,3,4,5,6,7]);
 assert.match(localRoomSummary({capacity:8,mode:'TDM',killTarget:30}),/1 真人＋7 電腦/);
});

test('FFA preview has no fabricated teams and clamps invalid capacity',()=>{
 const rows=localRoomRoster({capacity:100,mode:'FFA'});
 assert.equal(rows.length,8);
 assert.ok(rows.every(r=>r.team===null));
 assert.equal(localRoomRoster({capacity:1}).length,2);
});

test('actual headless TDM never creates empty phantom teams beyond its seat count',async()=>{
 const {Game}=await import('../src/simulation.js');
 const game=new Game({mode:'TDM',size:3,teamCount:8,selectedTank:'X'});
 assert.equal(game.tanks.length,3);
 assert.equal(game.teamCount,3);
 assert.deepEqual(game.tanks.map(t=>t.team),[0,1,2]);
 assert.equal(game.scores.length,3);
});

// Development-stage test cases; do not execute until feature development freezes.
test('manually assigned teams change live simulation and legal side spawns',async()=>{
 const {Game,WIDTH}=await import('../src/simulation.js');
 const selected=[1,0,0,1];
 const g=new Game({mode:'FLAG_HOLD',size:4,flagTarget:2,teamAssignments:selected});
 assert.deepEqual(g.tanks.map(t=>t.team),selected);
 assert.ok(g.tanks[0].x>WIDTH/2,'human on blue team should spawn on blue side');
 assert.ok(g.tanks[1].x<WIDTH/2,'red AI should spawn on red side');
 assert.equal(new Set(g.tanks.map(t=>t.x+':'+t.z)).size,4);
});

test('all eight independently assigned TDM teams use real simulation IDs',async()=>{
 const {Game}=await import('../src/simulation.js');
 const selected=[7,2,4,6,0,1,3,5];
 const g=new Game({mode:'TDM',size:8,teamCount:8,teamAssignments:selected});
 assert.deepEqual(g.tanks.map(t=>t.team),selected);
 assert.equal(g.scores.length,8);
});

test('invalid custom teams cannot create phantom or empty teams',async()=>{
 const {normalizeLocalRoomTeams}=await import('../src/local-room.js');
 const {Game}=await import('../src/simulation.js');
 assert.deepEqual(normalizeLocalRoomTeams(['1','0','0','1'],{capacity:4,mode:'FLAG_HOLD'}),[1,0,0,1]);
 assert.throws(()=>normalizeLocalRoomTeams([0,0,0,0],{capacity:4,mode:'FLAG_HOLD'}),/每一隊至少需要/);
 assert.throws(()=>normalizeLocalRoomTeams([0,1,1],{capacity:4,mode:'FLAG_HOLD'}),/席位/);
 assert.throws(()=>new Game({mode:'TDM',size:4,teamCount:3,teamAssignments:[0,0,0,1]}),/INVALID_TEAM_ASSIGNMENTS/);
});

// Full battle-spawn acceptance is deferred until the whole game feature freeze.
test('multi-team AI room spawns eight vehicles without stack and keeps respawn free',async()=>{
 const {Game}=await import('../src/simulation.js');
 const g=new Game({mode:'TDM',size:8,teamCount:8});
 assert.equal(g.tanks.length,8);
 for(const t of g.tanks)assert.equal(g.isWalkable(t.x,t.z),true);
 const player=g.tanks[0];
 player.alive=false;player.respawn=0;
 g.respawnTank(player);
 assert.equal(player.alive,true);
 assert.ok(g.tanks.every(t=>Number.isFinite(t.x)&&Number.isFinite(t.z)));
});

// Tests are authored now; execute only after the full feature freeze.
test('each AI seat may choose a tank, and its real health/shield stats follow that choice',async()=>{
 const {Game,TANKS}=await import('../src/simulation.js');
 const {normalizeLocalRoomBotKinds,localRoomRoster}=await import('../src/local-room.js');
 const list=localRoomRoster({capacity:8,tankKind:'M',mode:'FLAG_HOLD'});
 assert.equal(new Set(list.map(seat=>seat.tankKind)).size,8,'default lineup should showcase eight distinct tanks');
 const picked=normalizeLocalRoomBotKinds(['D','O','S','A','R','X','H'],{capacity:8});
 const sim=new Game({mode:'FLAG_HOLD',size:8,selectedTank:'M',teamAssignments:[0,0,0,0,1,1,1,1],botKinds:picked});
 assert.deepEqual(sim.tanks.slice(1).map(t=>t.kind),picked);
 assert.deepEqual(sim.tanks.map(t=>t.team),[0,0,0,0,1,1,1,1]);
 for(const bot of sim.tanks.slice(1)){
  assert.equal(bot.maxHp,TANKS[bot.kind].hp);
  assert.equal(bot.maxShield,TANKS[bot.kind].shield);
  assert.equal(sim.isWalkable(bot.x,bot.z),true);
 }
 assert.throws(()=>normalizeLocalRoomBotKinds(['X','D'],{capacity:8}),/席位/);
 assert.throws(()=>new Game({mode:'TDM',size:3,botKinds:['D','illegal']}),/INVALID_BOT_KINDS/);
});

test('FFA AI selection also controls all real computer vehicles',async()=>{
 const {Game}=await import('../src/simulation.js');
 const sim=new Game({mode:'FFA',size:4,selectedTank:'O',botKinds:['S','H','D']});
 assert.deepEqual(sim.tanks.map(t=>t.kind),['O','S','H','D']);
});


test('uneven 3:5 and 1:7 lineups use real legal spawn pools in TDM and flag',async()=>{
 const {Game,WIDTH}=await import('../src/simulation.js');
 for(const mode of ['TDM','FLAG_HOLD'])for(const left of [1,3,7]){
  const roles=[1,...Array(left).fill(0),...Array(7-left).fill(1)];
  const settings={mode,capacity:8,teamCount:2};
  const plan=localRoomFormation(roles,settings);
  assert.equal(plan.error,'');
  assert.deepEqual(plan.rows.map(row=>[row.count,row.own]),[[left,false],[8-left,true]]);
  const game=new Game({mode,size:8,teamAssignments:plan.assignments});
  assert.deepEqual(game.tanks.map(t=>t.team),roles);
  assert.ok(game.tanks.every(t=>(t.x>WIDTH/2)===(t.team===1)));
  assert.equal(new Set(game.tanks.map(t=>t.x+' '+t.z)).size,8);
 }
});

test('one explicit swap changes just those assignments and keeps an uneven formation and tank models',async()=>{
 const {Game}=await import('../src/simulation.js');
 const roles=[0,1,0,0,1,1,1,1],original=[...roles];
 const settings={mode:'TDM',capacity:8,teamCount:2};
 const next=swapLocalRoomTeams(roles,settings,1,5);
 assert.deepEqual(next,[1,1,0,0,0,1,1,1]);assert.deepEqual(roles,original);
 assert.deepEqual(localRoomFormation(next,settings).rows.map(row=>row.count),[3,5]);
 const botKinds=['M','R','S','O','A','H','D'];
 const make=(teamAssignments)=>new Game({mode:'TDM',size:8,teamAssignments,botKinds});
 const start=make(roles),finish=make(next);
 assert.deepEqual(start.tanks.map(t=>t.kind),finish.tanks.map(t=>t.kind));
 assert.notEqual(start.tanks[0].x,finish.tanks[0].x);
 assert.equal(swapLocalRoomTeams(roles,settings,1,3),null);
 assert.equal(swapLocalRoomTeams(roles,settings,1,9),null);
});

test('all 8 team IDs survive a swap and incomplete rooms explain the exact missing choice',()=>{
 const eight={capacity:8,mode:'TDM',teamCount:8};
 const roles=[0,1,2,3,4,5,6,7],next=swapLocalRoomTeams(roles,eight,1,8);
 assert.deepEqual(next,[7,1,2,3,4,5,6,0]);
 assert.equal(localRoomFormation(next,eight).rows.find(row=>row.own).team,7);
 assert.match(localRoomFormation([0,1,2,3,4,5,6,6],eight).error,/尚未分配：第8隊/);
 assert.match(localRoomFormation([0,1,2,3,' ',5,6,7],eight).error,/第 5 席分配隊伍/);
 assert.match(localRoomFormation([0,1,2,3,4,5,6,99],eight).error,/第 8 席.*無效/);
 assert.match(localRoomFormation([0,0,0,0],{mode:'FLAG_HOLD',capacity:4}).error,/尚未分配：藍隊/);
 assert.deepEqual(localRoomFormation(null,{mode:'FFA'}),{rows:[],assignments:null,error:''});
});

test('ending an active practice can return its committed room without treating it as a completed match',()=>{
 const original={hidden:false},other={hidden:false},state={panel:original,online:null,spectating:false,ended:false};
 setLocalRoomSettings(original,{mode:'TDM',mapId:'desk'});
 setLocalRoomSettings(other,{mode:'TDM',mapId:'chess'});
 assert.equal(committedLocalRoom(state),original);
 assert.equal(completedLocalRoom(state),null);
 assert.equal(committedLocalRoom({...state,panel:undefined}),null);
 assert.equal(committedLocalRoom({...state,online:{}}),null);
 assert.equal(committedLocalRoom({...state,spectating:true}),null);
 original.hidden=true;
 assert.equal(committedLocalRoom(state),null);
 original.hidden=false;setLocalRoomSettings(original,null);
 assert.equal(committedLocalRoom(state),null,'does not substitute a newly created room');
});
