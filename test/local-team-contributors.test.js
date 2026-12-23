import test from 'node:test';
import assert from 'node:assert/strict';
import {localTeamContributors,teamScoreRows} from '../src/hud-scoreboard.js';
const pilots=[{id:'player',team:1,name:'我方',kills:1,deaths:3,assists:2,damage:5.6},{id:'bot1',team:0,name:'電腦 1',kills:3,deaths:0,damage:0},{id:'bot2',team:1,name:'電腦 2',kills:0,deaths:0,assists:1,damage:12.3}];
const match={mode:'TDM',ended:true,scores:[3,1,0],tanks:pilots};
test('finished team result uses that team only, preserving its seat order and a real zero',()=>{
 const rows=localTeamContributors(match,1);assert.deepEqual(rows.map(x=>x.id),['player','bot2']);assert.deepEqual(rows.map(x=>x.damage),[6,12]);assert.deepEqual(rows.map(x=>x.own),[true,false]);assert.equal(rows[1].kills,0);assert.equal(localTeamContributors(match,0)[0].assists,0);
});
test('no live, flag, individual, spectator-roster reconstruction, or imaginary empty team',()=>{
 for(const x of [null,{...match,ended:false},{...match,mode:'FLAG_HOLD'},{...match,mode:'FFA'}])assert.deepEqual(localTeamContributors(x,0),[]);
 for(const team of [2,8,null,'1'])assert.deepEqual(localTeamContributors(match,team),[]);
});
test('opening a breakdown snapshots read-only counts, preserving scores, placement and team tie',()=>{
 const game=structuredClone(match);game.scores=[1,1,0];const before=JSON.stringify(game),ranking=teamScoreRows('TDM',game.scores,1,true);
 const result=localTeamContributors(game,1);result[0].name='改名';assert.equal(JSON.stringify(game),before);assert.deepEqual(teamScoreRows('TDM',game.scores,1,true),ranking);assert.deepEqual(ranking.map(r=>r.rank),[1,1,3]);
});
