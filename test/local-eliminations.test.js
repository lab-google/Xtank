import test from 'node:test';
import assert from 'node:assert/strict';
import {localDecisiveElimination,localEliminationRows} from '../src/local-eliminations.js';

const player={id:'player',name:'本機玩家',kind:'S'};
const bot={id:'bot3',name:'電腦 AI 1',kind:'D'};
const second={id:'bot6',name:'電腦 AI 2',kind:'R'};
const match={mode:'TDM',tick:4.5,tanks:[player,bot,second],ended:false,scores:[1,0],target:2};
const death=(id,owner)=>({type:'death',id,owner});

test('take actual death participants, not the hit or the score; distinguish missing and self sources',()=>{
 const sourceRows=localEliminationRows([],[
  {type:'hit',id:player.id,owner:bot.id},
  death(player.id,bot.id),
  death(bot.id,player.id)
 ],match);
 assert.deepEqual(sourceRows.map(r=>[r.text,r.own]),[['電腦 AI 1 擊毀你','loss'],['你 擊毀電腦 AI 1','win']]);
 assert.deepEqual(localEliminationRows([],[death('absent',player.id),death(bot.id,'unknown'),death(player.id,player.id)],match).map(r=>r.text),
 ['電腦 AI 1 遭擊毀','你 自損擊毀']);
});

test('at most the last two details, no mutations; same tick is stable and expired rows clear',()=>{
 const one=localEliminationRows([],[death(player.id,bot.id)],match);
 const two=localEliminationRows(one,[death(bot.id,second.id),death(second.id,player.id)],{...match,tick:5});
 assert.equal(one.length,1);
 assert.deepEqual(two.map(r=>r.text),['電腦 AI 2 擊毀電腦 AI 1','你 擊毀電腦 AI 2']);
 const same=localEliminationRows(two,[],{...match,tick:10.99});
 assert.equal(same[0],two[0]);
 assert.deepEqual(localEliminationRows(two,[],{...match,tick:11}),[]);
 assert.deepEqual(localEliminationRows(two,[],null),[]);
});

test('only a real decisive local TDM event supplies a result reason',()=>{
 const ended={...match,ended:true,scores:[0,2]};
 const rows=localEliminationRows([],[death(player.id,bot.id)],ended);
 assert.equal(localDecisiveElimination(rows,ended),'電腦 AI 1 擊毀你');
 assert.equal(localDecisiveElimination(rows,{...ended,tick:8}),'');
 assert.equal(localDecisiveElimination(rows,{...ended,scores:[0,1],time:0}),'');
 assert.equal(localDecisiveElimination(rows,{...ended,mode:'FLAG_HOLD'}),'');
});
