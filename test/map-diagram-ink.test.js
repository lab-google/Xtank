import test from 'node:test';
import assert from 'node:assert/strict';
import {mapDiagramInk} from '../src/map-diagram-ink.js';
function luminance(c){
 const v=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 return v[0]*.2126+v[1]*.7152+v[2]*.0722;
}
const contrast=(x,y)=>(Math.max(luminance(x),luminance(y))+.05)/(Math.min(luminance(x),luminance(y))+.05);
test('standard preview artwork keeps every arena palette, and the normal radar remains unchanged',()=>{
 const expected=[['desk','#735844','#293d50'],['chess','#e1d5bc','#293d50'],['circuit','#183b3c','#74d4bb'],['seoul','#422d37','#dfa883'],['railway','#243948','#abc6d8']];
 for(const [m,g,s] of expected){const p=mapDiagramInk('preview',m,false);assert.equal(p.ground,g);assert.equal(p.structure,s);}
 assert.deepEqual(mapDiagramInk('radar','desk',false),{margin:'#131c20',ground:'#10293b',structure:'#526078'});
});
test('high contrast shares solid/ground semantics across both diagrams without losing the chessboard grid',()=>{
 for(const m of ['desk','chess','circuit','seoul','railway']){
  const p=mapDiagramInk('preview',m,true);assert.equal(mapDiagramInk('radar',m,true),p);
  for(const k of ['ground','darkTile','lightTile','grid'])assert(contrast(p.structure,p[k])>=4.5,k);
  assert.notEqual(p.darkTile,p.lightTile);
  assert.notEqual(p, mapDiagramInk('preview',m,false));
 }
});
