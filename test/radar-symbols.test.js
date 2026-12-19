import {test} from 'node:test';
import assert from 'node:assert/strict';
import {radarContact,drawRadarSymbol,drawRadarLegend,radarLegendLabel,RADAR_SYMBOLS} from '../src/radar-symbols.js';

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
    const ctx=Object.fromEntries(['beginPath','moveTo','lineTo','arc','closePath','fill','stroke'].map(method=>[method,(...args)=>calls.push([method,...args])]));
    drawRadarSymbol(ctx,id,10,10,'#ffffff');
    assert.ok(calls.some(([m])=>m==='stroke'));
    return JSON.stringify(calls);
  });
  assert.equal(new Set(outlines).size,4);
});

function symbolPath(kind,yaw){
  const calls=[];
  const ctx=Object.fromEntries(['beginPath','moveTo','lineTo','arc','closePath','fill','stroke'].map(method=>[method,(...args)=>calls.push([method,...args])]));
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
    const ctx=Object.fromEntries(['fillRect','beginPath','moveTo','lineTo','arc','closePath','fill','stroke'].map(method=>[method,()=>{}]));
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
