import {test} from 'node:test';
import assert from 'node:assert/strict';
import {WIDTH,DEPTH,Game} from '../src/simulation.js';
import {flagHomeBase,flagHomeGuidance,drawFlagHomeMarker,drawFlagPreviewBase} from '../src/flag-home-base.js';

test('both bases remain at the original capture centers and radius',()=>{
  assert.deepEqual(flagHomeBase(0,WIDTH,DEPTH),{x:25,z:121.875,radius:9});
  assert.deepEqual(flagHomeBase(1,WIDTH,DEPTH),{x:275,z:121.875,radius:9});
  assert.equal(flagHomeBase('',WIDTH,DEPTH),null);
  assert.equal(flagHomeBase(2,WIDTH,DEPTH),null);
  for(const team of [0,1]){
    const g=new Game({mode:'FLAG_HOLD',size:2,flagTarget:1,teamAssignments:[team,1-team]});
    const own=g.tanks[0],other=g.tanks[1];
    Object.assign(other,{alive:false,respawn:20});
    g.flag.holder=own.id;
    const enemyHome=flagHomeBase(1-team,WIDTH,DEPTH);
    Object.assign(own,{x:enemyHome.x,z:enemyHome.z});
    g.update(.05,{});
    assert.deepEqual(g.scores,[0,0],'the opposing base never captures');
    const home=flagHomeBase(team,WIDTH,DEPTH);
    Object.assign(own,{x:home.x,z:home.z-home.radius-.01});
    g.update(.05,{});
    assert.deepEqual(g.scores,[0,0],'just outside the marker does not count');
    own.z=home.z-home.radius;
    g.update(.05,{});
    assert.equal(g.scores[team],1,'the marked capture boundary counts');
    assert.equal(g.ended,true);
  }
});
test('only a living self-carrier highlights the appropriate home',()=>{
  const own={id:'player',alive:true,team:1};
  const match={mode:'FLAG_HOLD',flag:{holder:'npc'}};
  assert.deepEqual(flagHomeGuidance(match,own),{carrying:false,name:'藍隊'});
  match.flag.holder=own.id;
  assert.deepEqual(flagHomeGuidance(match,own),{carrying:true,name:'藍隊'});
  assert.deepEqual(flagHomeGuidance(match,{...own,alive:false}),{carrying:false,name:'藍隊'});
  assert.equal(flagHomeGuidance({...match,mode:'TDM'},own),null);
});
test('the carried state changes the map house color, not its location or shape',()=>{
  const draws=carrying=>{
    const points=[];
    const ctx={beginPath(){},moveTo(...p){points.push(p)},lineTo(...p){points.push(p)},closePath(){},fill(){},stroke(){}};
    drawFlagHomeMarker(ctx,30,40,carrying);
    return {points,fill:ctx.fillStyle,outline:ctx.strokeStyle};
  };
  const base=draws(false),carrying=draws(true);
  assert.deepEqual(carrying.points,base.points);
  assert.deepEqual(base.points[0],[30,34]);
  assert.notEqual(base.fill,carrying.fill);
  assert.equal(base.outline,carrying.outline);
});

test('preview houses point to measured score centers without covering their spawn markers',()=>{
  for(const [team,direction,own] of [[0,1,true],[1,-1,false]]){
    const home=flagHomeBase(team,WIDTH,DEPTH),x=home.x*160/300,z=home.z*160/300;
    let path=[];const paints=[];
    const ctx={beginPath(){path=[]},moveTo(...p){path.push(p)},lineTo(...p){path.push(p)},closePath(){},
      fill(){paints.push({path:[...path],color:this.fillStyle})},stroke(){}};
    drawFlagPreviewBase(ctx,x,z,direction,own);
    assert.equal(paints.length,1);
    assert.equal(paints[0].color,own?'#ffda57':'#f2f6fc');
    assert.deepEqual(paints[0].path[0],[x+direction*18,z-6]);
    assert.ok(paints[0].path.every(([px])=>Math.abs(px-x)>=12),'house clears the 9px spawn diamond');
  }
});
