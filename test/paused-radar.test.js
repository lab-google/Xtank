import test from 'node:test';
import assert from 'node:assert/strict';
import {paintPausedRadar} from '../src/paused-radar.js';
test('paused radar only copies the currently displayed frame, dimensions, and accessible legend',()=>{
 const calls=[],label='戰場雷達、白色箭頭是移動方向';
 const source={width:192,height:144,getAttribute:name=>name==='aria-label'?label:null};
 const context={clearRect:(...args)=>calls.push(['clear',...args]),drawImage:(...args)=>calls.push(['copy',...args])};
 const preview={width:300,height:150,getContext:type=>type==='2d'?context:null,setAttribute:(...args)=>calls.push(args)};
 assert(paintPausedRadar(source,preview));
 assert.deepEqual([preview.width,preview.height],[192,144]);
 assert.deepEqual(calls,[['clear',0,0,192,144],['copy',source,0,0],['aria-label',label]]);
});
test('an unavailable radar source or preview cannot show an empty copied map',()=>{
 const source={width:192,height:144};
 assert.equal(paintPausedRadar(null,source),false);
 assert.equal(paintPausedRadar({width:0,height:144},source),false);
 assert.equal(paintPausedRadar(source,source),false);
 assert.equal(paintPausedRadar(source,{getContext:()=>null}),false);
});
