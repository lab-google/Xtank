import test from 'node:test';
import assert from 'node:assert/strict';
import {browserDisplayMode,requestBrowserDisplayMode} from '../src/battle-display-mode.js';

function testDocument(){
 const doc={fullscreenEnabled:true,fullscreenElement:null};
 doc.documentElement={requestFullscreen:async()=>{doc.fullscreenElement=doc.documentElement;}};
 doc.exitFullscreen=async()=>{doc.fullscreenElement=null;};
 return doc;
}

test('a platform-blocked fullscreen request never becomes the active mode',async()=>{
 const doc=testDocument();
 doc.fullscreenEnabled=false;
 let attempted=false;
 doc.documentElement.requestFullscreen=async()=>{attempted=true;};
 await assert.rejects(requestBrowserDisplayMode(doc,'fullscreen'),/不支援全螢幕/);
 assert.equal(browserDisplayMode(doc),'windowed');
 assert.equal(attempted,false);
});

test('a browser rejection is not mistaken for entering or leaving fullscreen',async()=>{
 const doc=testDocument();
 doc.documentElement.requestFullscreen=async()=>{throw new Error('NotAllowed');};
 await assert.rejects(requestBrowserDisplayMode(doc,'fullscreen'),/NotAllowed/);
 assert.equal(browserDisplayMode(doc),'windowed');
 doc.fullscreenElement=doc.documentElement;
 doc.exitFullscreen=async()=>{throw new Error('Exit denied');};
 await assert.rejects(requestBrowserDisplayMode(doc,'windowed'),/Exit denied/);
 assert.equal(browserDisplayMode(doc),'fullscreen');
});

test('live confirmed fullscreen reuses the existing browser state, then returns to windowed',async()=>{
 const doc=testDocument();
 await requestBrowserDisplayMode(doc,'fullscreen');
 assert.equal(browserDisplayMode(doc),'fullscreen');
 doc.documentElement.requestFullscreen=async()=>{throw new Error('should not request twice');};
 await requestBrowserDisplayMode(doc,'fullscreen');
 await requestBrowserDisplayMode(doc,'windowed');
 assert.equal(browserDisplayMode(doc),'windowed');
});

test('a resolved request is not success unless the browser actually entered fullscreen',async()=>{
 const doc=testDocument();
 doc.documentElement.requestFullscreen=async()=>{};
 await assert.rejects(requestBrowserDisplayMode(doc,'fullscreen'),/未套用/);
 assert.equal(browserDisplayMode(doc),'windowed');
});
