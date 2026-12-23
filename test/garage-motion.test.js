import assert from 'node:assert/strict';
import test from 'node:test';
import {garageMotion} from '../src/garage-motion.js';
import {createTankVisual,disposeTankVisual} from '../src/tank-visuals.js';

test('reduced motion stops showroom ambience on each moving model, not explicit rotation',()=>{
 for(const kind of ['X','A','O']){
  const model=createTankVisual(kind);
  try{
   assert.deepEqual(garageMotion(model.userData,false,false,false),{turn:false,ambient:true},kind);
   assert.deepEqual(garageMotion(model.userData,true,false,false),{turn:false,ambient:false},kind);
   assert.deepEqual(garageMotion(model.userData,true,true,false),{turn:true,ambient:false},kind);
   assert.deepEqual(garageMotion(model.userData,true,true,true),{turn:false,ambient:false},kind);
  }finally{disposeTankVisual(model);}
 }
});
test('an ordinary stationary tracked vehicle needs no perpetual idle draw',()=>{
 const model=createTankVisual('D');
 try{assert.deepEqual(garageMotion(model.userData,false,false,false),{turn:false,ambient:false});
 assert.deepEqual(garageMotion(model.userData,false,true,false),{turn:true,ambient:false});
 }finally{disposeTankVisual(model);}
});
