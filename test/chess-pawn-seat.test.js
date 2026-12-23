import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS,isWalkable} from '../src/simulation.js';
import {legacySolidParts,intersectsLegacySolid} from '../src/legacy-map-volumes.js';
import {createChessPieceVisual} from '../src/chess-piece-visuals.js';
import {setArenaProfileDetail} from '../src/arena-profile-detail.js';

test('both chess pawns seat the globe with a short render-only collar while retaining every original solid',()=>{
 const pieces=MAPS.chess.obstacles;
 for(const pawn of pieces.filter(o=>o.name.startsWith('pawn-'))){
  const body=createChessPieceVisual(pawn),solids=legacySolidParts(pawn);
  assert.equal(body.userData.collidable,true);
  assert.deepEqual(body.children.filter(m=>m.userData.solidPart).map(m=>m.userData.solidPart),solids);
  const globe=solids.find(p=>p.points?.at(-1)[1]===pawn.height);
  const join=globe.points[0][1],r=Math.max(...globe.points.map(([r])=>r));
  const seat=body.children.find(m=>m.name==='chess-pawn-globe-seat');
  assert.equal(seat.userData.visualOnly,true);
  assert.equal(seat.userData.solidPart,undefined);
  assert.equal(seat.castShadow,false);
  seat.geometry.computeBoundingBox();
  const {min,max}=seat.geometry.boundingBox;
  assert(min.y<join&&max.y>join+r*.25&&max.y<join+r*.36);
  assert(max.x<=r*1.17&&max.y<pawn.height);
  // A visible thin lip is not introduced to the authoritative high ray test.
  assert.equal(intersectsLegacySolid(pawn,pawn.x+r*.85,join+r*.10,pawn.z,0),false);
  assert.equal(isWalkable(pawn.x,pawn.z,undefined,pieces),false);
  assert.equal(isWalkable(pawn.x-pawn.r-1,pawn.z,undefined,pieces),true);
  const trim=body.children.find(m=>m.userData.solidPart?.role==='trim');
  assert.equal(seat.material.map,trim.material.map);
  assert.equal(seat.material.bumpMap,trim.material.bumpMap);
  assert.equal(seat.material.emissive.getHex(),0);
  const high=seat.geometry;
  assert.equal(high.parameters.segments,128);
  assert.equal(setArenaProfileDetail(body,true),body.children.length);
  assert.equal(seat.geometry.parameters.segments,48);
  assert.ok(seat.geometry.parameters.points.every((p,i)=>p.equals(high.parameters.points[i])));
  assert.equal(setArenaProfileDetail(body,false),body.children.length);
  assert.equal(seat.geometry,high);
 }
});

test('the other five chess pieces retain just their original physical mesh list',()=>{
 for(const piece of MAPS.chess.obstacles.filter(o=>!o.name.startsWith('pawn-'))){
  const meshes=createChessPieceVisual(piece).children;
  assert.deepEqual(meshes.map(m=>m.userData.solidPart),legacySolidParts(piece));
 }
});
