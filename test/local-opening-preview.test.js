import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,MAPS,initialTankLayout} from '../src/simulation.js';
import {localOpeningPreview,localRoomRoster} from '../src/local-room.js';
const place=({id,x,z,team})=>({id,x,z,team});
test('quick diagram matches every actual starting seat on all practice maps, modes and sizes',()=>{
 for(const mapId of Object.keys(MAPS))for(const mode of ['TDM','FLAG_HOLD'])for(let size=2;size<=8;size++){
  const p=localOpeningPreview({mode,size,teamCount:2,source:'quick',assignments:[1,0]});
  const m=new Game({mapId,mode,size,teamCount:2});
  assert.deepEqual(p.seats.map(place),m.tanks.map(place));
  assert.deepEqual(place(p.own),place(m.tanks[0]));
 }
});
test('draft and committed formation keep independent original seat ordering, including swapped sides',()=>{
 const shared={mode:'TDM',size:2,teamCount:2},draft=localOpeningPreview({...shared,source:'draft'});
 const d=localRoomRoster({mode:'TDM',capacity:2}).map(s=>s.team);
 assert.deepEqual(draft.seats.map(place),new Game({...shared,teamAssignments:d}).tanks.map(place));
 assert.equal(draft.own,null);
 const room=localOpeningPreview({...shared,source:'room',assignments:[1,0]});
 assert.deepEqual(place(room.own),place(new Game({...shared,teamAssignments:[1,0]}).tanks[0]));
 assert.ok(room.own.x>draft.seats[0].x);
 assert.throws(()=>localOpeningPreview({...shared,source:'room',assignments:[0,0]}),/INVALID_TEAM_ASSIGNMENTS/);
});
test('legacy diagrams and free-for-all drafts do not promise a personal seat',()=>{
 for(const source of ['legacy','draft']){
  const q={source,mode:'FFA',size:5,teamCount:2};const p=localOpeningPreview(q);
  assert.equal(p.own,null);assert.deepEqual(p.seats,initialTankLayout(q).seats);
 }
});
