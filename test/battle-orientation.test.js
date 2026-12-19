import test from 'node:test';
import assert from 'node:assert/strict';
import {blocksPortraitBattle,orientationBattleHold} from '../src/battle-orientation.js';

test('a narrow desktop is still playable; mobile uses viewport and actual device direction',()=>{
 assert.equal(blocksPortraitBattle({touchPrimary:false,portraitViewport:true,screenType:'portrait-primary'}),false);
 assert.equal(blocksPortraitBattle({touchPrimary:true,portraitViewport:true,screenType:'landscape-primary'}),true);
 assert.equal(blocksPortraitBattle({touchPrimary:true,portraitViewport:false,screenType:'landscape-secondary'}),false);
 assert.equal(blocksPortraitBattle({touchPrimary:true,portraitViewport:false,screenType:'portrait-secondary'}),true,
   'a software keyboard must not turn a physically portrait device into a playable landscape');
});
test('when the physical-direction API is unavailable, use legacy rotation or the viewport',()=>{
 assert.equal(blocksPortraitBattle({touchPrimary:true,portraitViewport:true}),true);
 assert.equal(blocksPortraitBattle({touchPrimary:true,portraitViewport:false}),false);
 assert.equal(blocksPortraitBattle({touchPrimary:true,portraitViewport:false,legacyAngle:180}),true);
 assert.equal(blocksPortraitBattle({touchPrimary:true,portraitViewport:false,legacyAngle:-90}),false);
 assert.equal(blocksPortraitBattle({touchPrimary:true,portraitViewport:false,screenType:'landscape-primary',legacyAngle:0}),false);
});
test('rotation hold stops input, never purports to pause the server or to alter manual pause',()=>{
 assert.deepEqual(orientationBattleHold(true,{active:false,network:false}),{inputHeld:false,soloHeld:false});
 assert.deepEqual(orientationBattleHold(true,{active:true,network:false}),{inputHeld:true,soloHeld:true});
 assert.deepEqual(orientationBattleHold(true,{active:true,network:true}),{inputHeld:true,soloHeld:false});
 assert.deepEqual(orientationBattleHold(false,{active:true,network:false}),{inputHeld:false,soloHeld:false});
});
