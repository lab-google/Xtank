import test from 'node:test';
import assert from 'node:assert/strict';
import {localPreferencesStorage} from '../src/browser-storage.js';
import {loadGraphicsQuality,loadHighContrast,saveGraphicsQuality} from '../src/graphics-settings.js';
import {loadBindings} from '../src/controls.js';
import {readPracticeGear,savePracticeGear,normalizePracticeGear} from '../src/guest-gear.js';
test('blocked Storage getter does not block reading match defaults or falsely persist gear',()=>{
 const denied={get localStorage(){throw new DOMException('blocked','SecurityError')}};
 const storage=localPreferencesStorage(denied);
 assert.equal(loadGraphicsQuality(storage),'balanced');assert.equal(loadHighContrast(storage),false);
 assert.equal(loadBindings(storage).forward,'KeyW');
 assert.deepEqual(readPracticeGear(storage),normalizePracticeGear(null));
 assert.equal(saveGraphicsQuality(storage,'low'),'low');
 assert.throws(()=>savePracticeGear(storage,{}));
});
test('allowed Storage provider retains the normal read/write interface',()=>{
 const values=new Map(),storage={setItem:(k,v)=>values.set(k,v),getItem:k=>values.get(k)??null};
 const actual=localPreferencesStorage({localStorage:storage});assert.equal(actual,storage);
 saveGraphicsQuality(actual,'low');assert.equal(loadGraphicsQuality(actual),'low');
});
