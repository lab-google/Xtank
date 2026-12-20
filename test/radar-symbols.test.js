import {test} from 'node:test';
import assert from 'node:assert/strict';
import {radarFlagGeometry,radarContact,drawRadarSymbol,drawRadarForwardCue,radarForwardCuePath,drawRadarLegend,radarLegendLabel,RADAR_SYMBOLS} from '../src/radar-symbols.js';

const player={id:'player',alive:true,team:0,x:0,z:0,kind:'X',radarTime:0,abilityTime:0};
const other={...player,id:'bot',x:60,team:1};
test('radar distinguishes ally from opponent without exposing hidden contacts',()=>{
  assert.equal(radarContact(player,player,'TDM'),'self');
  assert.equal(radarContact(player,{...other,team:0,x:200},'TDM'),'ally');
  assert.equal(radarContact(player,{...other,team:0,x:30},'FFA'),'opponent');
  assert.equal(radarContact(player,{...other,alive:false},'TDM'),null);
  assert.equal(radarContact(player,other,'TDM'),'opponent');
  assert.equal(radarContact(player,{...other,x:61},'TDM'),null);
  assert.equal(radarContact({...player,radarTime:1},{...other,x:200},'TDM'),'opponent');
  assert.equal(radarContact({...player,kind:'A',abilityTime:1},{...other,x:200},'TDM'),'opponent');
  assert.equal(radarContact({...player,radarTime:1},{...other,kind:'S',abilityTime:1},'TDM'),null);
});
test('rendered radar symbols have distinct silhouettes even with the same fill color',()=>{
  const outlines=RADAR_SYMBOLS.map(([id])=>{
    const calls=[];
    const ctx=Object.fromEntries(['save','restore','beginPath','moveTo','lineTo','arc','closePath','fill','stroke'].map(method=>[method,(...args)=>calls.push([method,...args])]));
    drawRadarSymbol(ctx,id,10,10,'#ffffff');
    assert.ok(calls.some(([m])=>m==='stroke'));
    return JSON.stringify(calls);
  });
  assert.equal(new Set(outlines).size,4);
});

function symbolPath(kind,yaw){
  const calls=[];
  const ctx=Object.fromEntries(['save','restore','beginPath','moveTo','lineTo','arc','closePath','fill','stroke'].map(method=>[method,(...args)=>calls.push([method,...args])]));
  drawRadarSymbol(ctx,kind,20,30,'#aaa',yaw);
  return calls;
}
test('self triangle faces its hull on the north-up map and keeps its shape',()=>{
  for(const [yaw,dx,dz] of [[0,0,-1],[-Math.PI/2,1,0],[Math.PI,0,1],[Math.PI/2,-1,0],[-Math.PI/4,Math.SQRT1_2,-Math.SQRT1_2]]){
    const [tip,a,b]=symbolPath('self',yaw).filter(([m])=>m==='moveTo'||m==='lineTo').map(([,x,y])=>[x-20,y-30]);
    assert.ok(Math.hypot(tip[0]-5*dx,tip[1]-5*dz)<1e-9,`wrong tip at yaw ${yaw}`);
    assert.ok(Math.abs(Math.hypot(a[0]-b[0],a[1]-b[1])-8)<1e-9);
    assert.ok(Math.hypot((a[0]+b[0])/2+3*dx,(a[1]+b[1])/2+3*dz)<1e-9);
  }
});
test('legend and missing hull heading retain upright self; other radar symbols never rotate',()=>{
  for(const yaw of [undefined,NaN,Infinity])assert.deepEqual(symbolPath('self',yaw),symbolPath('self',0));
  for(const kind of ['ally','opponent','flag'])assert.deepEqual(symbolPath(kind,Math.PI/2),symbolPath(kind,0));
});

test('battle radar paint and accessible labels show only symbols relevant to the mode',()=>{
  const fixture=[
    ['TDM',['自己','隊友','敵方'],15],
    ['FLAG_HOLD',['自己','隊友','敵方','旗幟'],15],
    ['FFA',['自己','敵方'],15],
  ];
  for(const [mode,expected,fontPx] of fixture){
    const drawn=[];
    const ctx=Object.fromEntries(['save','restore','fillRect','beginPath','moveTo','lineTo','arc','closePath','fill','stroke'].map(method=>[method,()=>{}]));
    ctx.fillText=(label,x,_y,maxWidth)=>drawn.push([label,x,maxWidth]);
    drawRadarLegend(ctx,192,128,mode);
    assert.deepEqual(drawn.map(([label])=>label),expected);
    assert.equal(ctx.font,fontPx+'px system-ui,sans-serif');
    const slotWidth=192/expected.length;
    assert.ok(drawn.every(([,x,maxWidth],i)=>maxWidth>=2*fontPx&&x+maxWidth<=(i+1)*slotWidth));
    const label=radarLegendLabel(mode);
    assert.match(label,/尖端表示車身朝向/);
    for(const text of ['自己','隊友','敵方','旗幟'])assert.equal(label.includes(text),expected.includes(text));
  }
});


test('forward chevron follows camera direction; do not duplicate an aligned hull triangle',()=>{
 const room={width:128,height:128};
 for(const [look,hull] of [[0,0],[Math.PI-.01,-Math.PI+.01],[.24,0],[NaN,0],[0,Infinity]]){
  assert.equal(radarForwardCuePath(64,64,look,hull,room),null);
 }
 for(const look of [Math.PI,Math.PI/2,-Math.PI/2,Math.PI/4]){
  const dir=[-Math.sin(look),-Math.cos(look)];
  const hull=look+Math.PI/2;
  const [a,tip,b]=radarForwardCuePath(64,64,look,hull,room);
  const dx=tip[0]-(a[0]+b[0])/2,dy=tip[1]-(a[1]+b[1])/2;
  assert.ok(Math.hypot(dx-dir[0]*4,dy-dir[1]*4)<1e-9);
 }
 assert.match(radarLegendLabel('FLAG_HOLD',true),/尖端表示車身朝向.*白箭頭代表按前進/);
 assert.doesNotMatch(radarLegendLabel('FLAG_HOLD',false),/白箭頭/);
});

test('white cue stays inside all thin map margins and leaves the original home icon clear',()=>{
 const room={width:128,height:128};
 for(const [x,y,angle] of [[1,16,Math.PI/2],[60,1,0],[127,60,-Math.PI/2],[60,127,Math.PI],[1,1,Math.PI/4]]){
  const path=radarForwardCuePath(x,y,angle,angle+Math.PI/2,room);
  assert.ok(path);
  assert.ok(path.every(([px,py])=>px>=2.2&&py>=2.2&&px<=125.8&&py<=125.8));
  const [a,tip,b]=path;
  const dx=tip[0]-(a[0]+b[0])/2,dy=tip[1]-(a[1]+b[1])/2;
  assert.ok(Math.hypot(dx+Math.sin(angle)*4,dy+Math.cos(angle)*4)<1e-8,'moving the cue inside its clip must not turn it');
 }
 const playerX=64,home={x:77,y:64};
 const path=radarForwardCuePath(playerX,64,-Math.PI/2,0,{...room,home});
 assert.ok(path);
 assert.ok(path.every(([x])=>x<playerX-6),'occluded east anchor moves to the left but still points east');
 assert.ok(path[1][0]>path[0][0]);
});

test('radar guide strokes an opaque white chevron over a dark border, without adding a new contact',()=>{
 const calls=[];
 const ctx=Object.fromEntries(['save','restore','beginPath','moveTo','lineTo'].map(key=>[key,(...args)=>calls.push([key,...args])]));
 ctx.stroke=()=>calls.push(['stroke',ctx.strokeStyle,ctx.lineWidth]);
 drawRadarForwardCue(ctx,60,60,-Math.PI/2,0,{width:128,height:128});
 assert.deepEqual(calls.filter(call=>call[0]==='stroke'),[['stroke','#081725',4.1],['stroke','#f6fcff',2.2]]);
 assert.equal(calls[0][0],'save');assert.equal(calls.at(-1)[0],'restore');
});

test('the outlined pennant stays distinct from the hull and flips inward at radar edges',()=>{
 const field={width:128,height:128};
 assert.deepEqual(radarFlagGeometry(64,64,field),
  {base:[64,64],top:[64,56],tip:[57,59],hem:[64,62]});
 assert.deepEqual(radarFlagGeometry(64,64,{...field,carried:true}),
  {base:[64,59],top:[64,51],tip:[57,54],hem:[64,57]});
 assert.deepEqual(radarFlagGeometry(4,4,{...field,carried:true}),
  {base:[4,9],top:[4,17],tip:[11,14],hem:[4,11]});
});
