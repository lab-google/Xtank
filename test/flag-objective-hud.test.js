import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,WIDTH,DEPTH} from '../src/simulation.js';
import {NEUTRAL_FLAG_COLOR,flagScenePhase,flagHomeBase,flagObjectiveHud} from '../src/flag-home-base.js';

test('flag information distinguishes self, ally, enemy and an unassigned viewer without showing carrier location or identity',()=>{
 const player={id:'player',team:0,alive:true};
 const ally={id:'teammate',team:0,alive:true,name:'Non-public name'};
 const enemy={id:'opponent',team:1,alive:true,name:'Invisible opposing name',x:101,z:202,kind:'S',abilityTime:3};
 const match={mode:'FLAG_HOLD',flag:{holder:null,respawn:0},tanks:[player,ally,enemy]};
 assert.deepEqual(flagObjectiveHud(match,player),{phase:'ground',label:'旗幟在場上',detail:'找雷達紅白旗，取旗回我方房子'});
 assert.deepEqual(flagObjectiveHud(match),{phase:'ground',label:'旗幟在場上',detail:'小地圖的紅白旗可拾取'});
 match.flag.holder='player';
 assert.deepEqual(flagObjectiveHud(match,player),{phase:'self',label:'你持旗',detail:'回金色房子得分'});
 match.flag.holder='teammate';
 assert.deepEqual(flagObjectiveHud(match,player),{phase:'ally',label:'隊友持旗',detail:'掩護旗手回基地'});
 match.flag.holder='opponent';
 assert.deepEqual(flagObjectiveHud(match,player),{phase:'enemy',label:'敵方持旗',detail:'阻止旗手回基地'});
 assert.deepEqual(flagObjectiveHud(match),{phase:'held',label:'藍隊持旗',detail:''});
 enemy.alive=false;
 assert.deepEqual(flagObjectiveHud(match,player),{phase:'taken',label:'旗幟已被取得',detail:''});
 assert.equal(flagObjectiveHud({...match,mode:'TDM'},player),null);
 assert.equal(flagObjectiveHud({...match,mode:'FFA'},player),null);
});

test('the real return-to-base rule produces a visible reset for two seconds, then the neutral flag returns',()=>{
 const match=new Game({mode:'FLAG_HOLD',size:2,flagTarget:2});
 match.humanIds=new Set(match.tanks.map(tank=>tank.id));
 const [player,enemy]=match.tanks,home=flagHomeBase(enemy.team,WIDTH,DEPTH);
 // Unit-test fixture only: the Browser journey reaches the base normally.
 Object.assign(enemy,{x:home.x,z:home.z});
 match.flag.holder=enemy.id;
 const events=match.update(.05,{},{});
 assert.ok(events.some(e=>e.type==='flagScore'&&e.team===enemy.team));
 assert.equal(match.scores[enemy.team],1);
 assert.equal(match.flag.respawn,2);
 assert.deepEqual(flagObjectiveHud(match,player),{phase:'reset',label:'旗幟重置中',detail:'2 秒後再出現'});
 for(let i=0;i<23;i++)match.update(.05,{},{});
 assert.deepEqual(flagObjectiveHud(match,player),{phase:'reset',label:'旗幟重置中',detail:'1 秒後再出現'});
 for(let i=0;i<20;i++)match.update(.05,{},{});
 assert.equal(match.flag.respawn,0);
 assert.equal(flagObjectiveHud(match,player).phase,'ground');
 assert.equal(match.ended,false);
});

test('a dropped flag can be claimed immediately; a death does not score a capture',()=>{
 const match=new Game({mode:'FLAG_HOLD',size:2});
 match.humanIds=new Set(match.tanks.map(tank=>tank.id));
 const [player,enemy]=match.tanks;
 Object.assign(enemy,{x:90,z:90,shield:0,hp:1});
 Object.assign(player,{x:90,z:91});
 match.flag.holder=enemy.id;
 match.hit(enemy,10,player.id);
 assert.equal(flagObjectiveHud(match,player).phase,'ground');
 assert.deepEqual(match.scores,[0,0]);
 match.update(.05,{},{});
 assert.equal(match.flag.holder,player.id);
 assert.equal(flagObjectiveHud(match,player).phase,'self');
 assert.deepEqual(match.scores,[0,0]);
});


test('a winning capture does not announce another flag after the match has stopped',()=>{
 const match=new Game({mode:'FLAG_HOLD',size:2,flagTarget:1});
 match.humanIds=new Set(match.tanks.map(tank=>tank.id));
 const [player,enemy]=match.tanks,home=flagHomeBase(enemy.team,WIDTH,DEPTH);
 Object.assign(enemy,{x:home.x,z:home.z});
 match.flag.holder=enemy.id;
 assert.ok(match.update(.05,{},{}).some(e=>e.type==='flagScore'));
 assert.equal(match.ended,true);
 assert.equal(match.flag.respawn,2);
 assert.equal(flagObjectiveHud(match,player),null);
});

test('neutral scene pennant retains the original red identity and only marks a free pickup',()=>{
 const flag={holder:null,respawn:0,x:150,z:120};
 const match={mode:'FLAG_HOLD',ended:false,flag};
 assert.equal(NEUTRAL_FLAG_COLOR,'#c21f2d');
 assert.equal(flagScenePhase(match),'ground');
 assert.equal(flagScenePhase({...match,flag:{...flag,holder:'player'}}),'carried');
 assert.equal(flagScenePhase({...match,flag:{...flag,holder:'bot3'}}),'carried');
 assert.equal(flagScenePhase({...match,flag:{...flag,respawn:2}}),'hidden');
 assert.equal(flagScenePhase({...match,ended:true}),'hidden');
 assert.equal(flagScenePhase({...match,mode:'TDM'}),'hidden');
 assert.equal(flagScenePhase({...match,flag:null}),'hidden');
 assert.equal(flagScenePhase(null),'hidden');
 assert.equal(flagScenePhase(match),'ground');
});
