import {crossedLocalClockWarning,localClockUrgent,roundClockLabel} from '../src/hud-scoreboard.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/simulation.js';
import {localBattleRule} from '../src/battle-rule-copy.js';
import {localRoomSummary} from '../src/local-room.js';
import {localMatchRecap,localTeamResult,matchScoreboard,teamScoreRows} from '../src/hud-scoreboard.js';

test('the eight-team HUD stays in team order; the real team 8 is marked, not the first row',()=>{
  const match={mode:'TDM',scores:[0,8,0,3,4,5,0,7],target:30,time:44.1};
  const own={team:7};
  const s=matchScoreboard(match,own);
  assert.deepEqual(s.entries,match.scores.map((v,i)=>({text:'第'+(i+1)+'隊 '+v,own:i===7,team:i})));
  assert.equal(s.target,'勝利目標 30');
  assert.equal(s.clock,'00:45');
  assert.deepEqual(matchScoreboard(match,own,false).entries.map(r=>r.own),Array(8).fill(false));
  assert.equal(matchScoreboard(match,{team:3}).entries.findIndex(r=>r.own),3);
});

test('flag and free-for-all retain their scoring meanings and clocks; FFA has no teams',()=>{
  const flag=matchScoreboard({mode:'FLAG_HOLD',scores:[2,3],target:5,time:null},{team:1});
  assert.deepEqual(flag,{entries:[
    {text:'紅隊 2/5',own:false,captureProgress:{value:2,max:5,label:'紅隊奪旗進度'}},
    {text:'藍隊 3/5',own:true,captureProgress:{value:3,max:5,label:'藍隊奪旗進度（我方）'}}
  ],target:'先達 5 旗獲勝',clock:'不限時'});
  const ffa=matchScoreboard({mode:'FFA',tanks:[{score:2},{score:6}],time:63},{kills:2,team:0});
  assert.deepEqual(ffa,{entries:[{text:'你的擊殺 2',own:false},{text:'榜首 6',own:false}],target:'',clock:'01:03'});
  assert.deepEqual(teamScoreRows('FFA',[1,0],0,true),[]);
  assert.equal(localTeamResult({},[]),null);
});

test('flag HUD follows the actual capture count and capacity for short and long matches',()=>{
  for(const target of [1,2,20]){
    const game=new Game({mode:'FLAG_HOLD',size:2,flagTarget:target,teamAssignments:[1,0]});
    const atStart=matchScoreboard(game,game.tanks[0]);
    game.scores[1]=target;
    const scored=matchScoreboard(game,game.tanks[0]);
    assert.deepEqual(atStart.entries.map(e=>e.captureProgress.value),[0,0]);
    assert.deepEqual(scored.entries.map(e=>e.captureProgress.value),[0,target]);
    assert.deepEqual(scored.entries.map(e=>e.captureProgress.max),[target,target]);
    assert.equal(scored.entries[0].own,false);
    assert.equal(scored.entries[1].own,true);
    assert.equal(scored.clock,'不限時');
    const spectator=matchScoreboard(game,game.tanks[0],false);
    assert.ok(spectator.entries.every(e=>!e.own&&!e.captureProgress.label.includes('我方')));
  }
});

test('the score breakdown ranks eight teams from unmodified simulation scores and points',()=>{
  const game=new Game({mode:'TDM',teamCount:8,size:8,teamAssignments:[7,0,1,2,3,4,5,6]});
  const scores=[0,11,1,11,3,5,0,7];
  game.scores.splice(0,scores.length,...scores);
  const rows=teamScoreRows(game.mode,game.scores,game.tanks[0].team,true);
  assert.deepEqual(rows.map(({team,rank,points})=>[team,rank,points]),[[1,1,11],[3,1,11],[7,3,7],[5,4,5],[4,5,3],[2,6,1],[0,7,0],[6,7,0]]);
  assert.deepEqual(rows.filter(row=>row.own).map(row=>row.team),[7]);
  assert.deepEqual(game.scores,scores);
  assert.deepEqual(localTeamResult({...game,time:0},rows),{title:'我方未獲勝 · 最高分並列',details:'對戰時間到 · 我方第 3 名'});
  assert.equal(game.summary().title,'敵隊獲勝'); // Actual rule still records this player as defeated.
});

test('0:0 at time-out is a tie and both sides remain at rank 1',()=>{
  const match={mode:'TDM',scores:[0,0],target:30,time:0};
  const ranking=teamScoreRows(match.mode,match.scores,1,true);
  assert.deepEqual(ranking.map(row=>row.rank),[1,1]);
  assert.deepEqual(localTeamResult(match,ranking),{title:'平手',details:'對戰時間到 · 我方並列第 1 名'});
});

test('the unique flag winner is named, uses the flag limit rather than a timer, and marks the correct side',()=>{
  const match={mode:'FLAG_HOLD',scores:[1,3],target:3,time:null};
  const loss=teamScoreRows(match.mode,match.scores,0,true);
  assert.deepEqual(localTeamResult(match,loss),{title:'藍隊獲勝',details:'達到勝利目標 3 分 · 我方第 2 名'});
  assert.deepEqual(localTeamResult(match,teamScoreRows(match.mode,match.scores,1,true)),{title:'我方獲勝！',details:'達到勝利目標 3 分 · 我方第 1 名'});
  assert.ok(teamScoreRows(match.mode,match.scores,null,true).every(row=>!row.own));
});

test('local result context shows the played map and rules, and elapsed simulation time rather than the expired countdown',()=>{
  const chess=new Game({mode:'TDM',mapId:'chess',size:2,minutes:1,killTarget:13});
  const rule=localBattleRule({mode:chess.mode,target:chess.target,initialSeconds:chess.time});
  const waiting=localRoomSummary({mode:'TDM',minutes:'1',killTarget:'13',mapName:'棋盤戰場'});
  assert.ok(waiting.endsWith(rule.description));
  assert.equal(matchScoreboard(chess,chess.tanks[0],true,rule).target,'先達 13 擊殺');
  assert.equal(matchScoreboard(chess,chess.tanks[0]).target,'勝利目標 13','online display stays unchanged');
  chess.tick=59.9999999999987;chess.time=0;
  assert.deepEqual(localMatchRecap(chess,'棋盤戰場',rule),
    {identity:'團隊死鬥 · 棋盤戰場',elapsed:'01:00',goal:'先達 13 擊殺；1 分鐘到時擊殺數較高者勝'});
  const next=new Game({mode:'TDM',minutes:1,killTarget:1});
  assert.notEqual(localBattleRule({mode:next.mode,target:next.target,initialSeconds:next.time}).description,rule.description);
  const flags=new Game({mode:'FLAG_HOLD',mapId:'desk',size:2,flagTarget:2});
  flags.tick=77.4;
  assert.equal(flags.time,null);
  assert.deepEqual(localMatchRecap(flags,'巨型書桌'),
    {identity:'奪旗 · 巨型書桌',elapsed:'01:17',goal:'先取得 2 旗分'});
  assert.deepEqual(localMatchRecap({mode:'FFA',tick:20.5,target:null},'巨型書桌'),
    {identity:'個人死鬥 · 巨型書桌',elapsed:'00:20',goal:'時間到依擊殺、死亡與傷害排名'});
  assert.equal(localMatchRecap({...chess,target:null},'棋盤戰場'),null);
  assert.equal(localMatchRecap({...chess,tick:NaN},'棋盤戰場'),null);
  assert.equal(localMatchRecap({...chess,mode:'__proto__'},'棋盤戰場'),null);
  assert.equal(localMatchRecap(chess,undefined),null);
});

test('final ten seconds have a single edge from the local clock and stop before results',()=>{
 assert.equal(localClockUrgent(null),false);
 for(const invalid of [undefined,Infinity,NaN,0,-1,'9',10.001])assert.equal(localClockUrgent(invalid),false);
 assert.equal(localClockUrgent(10),true);assert.equal(localClockUrgent(.05),true);
 const chain=[11,10.1,10.05,9.99999,9.99999,9.9,9.75,.05,0];
 const transitions=chain.slice(1).filter((time,i)=>crossedLocalClockWarning(chain[i],time));
 assert.deepEqual(transitions,[9.99999]);
 for(const [old,now] of [[null,9],[10,9],[20,0],[11,null],[Infinity,9]])assert.equal(crossedLocalClockWarning(old,now),false);
 assert.equal(crossedLocalClockWarning(10.05,10),true,'exact edge also reports once');
 assert.deepEqual([null,60,10.05,10,9.80,.05,0,-.05].map(roundClockLabel),
  ['不限時','01:00','00:11','00:10','00:10','00:01','00:00','00:00']);
});

test('crowded TDM live scores keep positions, label genuine leaders and distinguish ties',()=>{
 const m={mode:'TDM',scores:[0,0,0,0,0,0,0,0],target:200,time:60};
 const order=Array.from({length:8},(_,i)=>i);
 const opening=matchScoreboard(m,{team:5}).teamGrid;
 assert.deepEqual(opening.map(r=>r.team),order);
 assert.deepEqual(opening.map(r=>r.lead),Array(8).fill(''));
 assert.equal(opening.find(r=>r.own).team,5);
 m.scores=[9,10,0,2,17,16,5,0];
 const one=matchScoreboard(m,{team:5}).teamGrid;
 assert.deepEqual(one.map(r=>r.team),order);
 assert.deepEqual(one.filter(r=>r.lead).map(r=>[r.team,r.lead]),[[4,'領先']]);
 m.scores[5]=17;
 const shared=matchScoreboard(m,{team:5}).teamGrid;
 assert.deepEqual(shared.filter(r=>r.lead).map(r=>r.team),[4,5]);
 assert.ok(shared.filter(r=>r.lead).every(r=>r.lead==='並列領先'));
 assert.equal(shared.find(r=>r.own).team,5);
 assert.ok(matchScoreboard(m,{team:5},false).teamGrid.every(r=>!r.own));
 assert.equal(matchScoreboard({...m,scores:[0,1,2,3]},{team:0}).teamGrid,undefined);
 assert.equal(matchScoreboard({...m,mode:'FLAG_HOLD',scores:[1,2],target:5},{team:0}).teamGrid,undefined);
});
