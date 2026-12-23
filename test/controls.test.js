import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_BINDINGS,assignBinding,normalizeBindings,loadBindings,saveBindings,isAllowedCode,createPointerHolds,pauseControlKeys,pilotGuideKeys,practiceEquipmentKeys,setPracticeBindingReader} from '../src/controls.js';
test('unique defaults for movement, skills, weapons, consumables',()=>{
 assert.equal(Object.keys(DEFAULT_BINDINGS).length,26);
 assert.equal(new Set(Object.values(DEFAULT_BINDINGS)).size,26);
});
test('classic controls and old storage upgrade',()=>{assert.equal(DEFAULT_BINDINGS.fire,'Space');assert.equal(DEFAULT_BINDINGS.useItem,'KeyQ');assert.equal(DEFAULT_BINDINGS.item7,'F7');assert.equal(DEFAULT_BINDINGS.menu,'Escape');assert.deepEqual(normalizeBindings({fire:'Space'}),DEFAULT_BINDINGS);const custom={...DEFAULT_BINDINGS,fire:'ControlLeft',useItem:'Space'};assert.deepEqual(normalizeBindings(custom),custom);const old=Object.fromEntries(Object.entries(DEFAULT_BINDINGS).filter(([k])=>!k.startsWith('zoom')));assert.deepEqual(normalizeBindings(old),DEFAULT_BINDINGS);assert.equal(assignBinding(DEFAULT_BINDINGS,'useItem','KeyQ').useItem,'KeyQ');});
test('already-bound keys exchange actions instead of losing a command',()=>{
 const next=assignBinding(DEFAULT_BINDINGS,'forward','KeyS');
 assert.equal(next.forward,'KeyS');assert.equal(next.backward,'KeyW');
 assert.equal(new Set(Object.values(next)).size,26);
});
test('system Escape and unknown actions cannot be rebound',()=>{
 assert.equal(isAllowedCode('Escape'),false);
 assert.throws(()=>assignBinding(DEFAULT_BINDINGS,'fire','Escape'),/UNSUPPORTED_KEY/);
 assert.throws(()=>assignBinding(DEFAULT_BINDINGS,'invalid','KeyX'),/UNKNOWN_BINDING/);
});
test('custom bindings persist, malformed storage falls back to defaults',()=>{
 const values=new Map(), storage={getItem:key=>values.get(key)||null,setItem:(key,val)=>values.set(key,val)};
 const changed=assignBinding(DEFAULT_BINDINGS,'ability','KeyQ');
 saveBindings(storage,changed);assert.deepEqual(loadBindings(storage),changed);
 values.set('xtankKeyboardBindingsV1','{invalid');
 assert.deepEqual(loadBindings(storage),DEFAULT_BINDINGS);
 assert.deepEqual(normalizeBindings({fire:'Escape'}),DEFAULT_BINDINGS);
});

test('full custom mapping round trips including remapped menu and old reserved Escape',()=>{const next=assignBinding(DEFAULT_BINDINGS,'menu','KeyQ');assert.equal(next.menu,'KeyQ');assert.deepEqual(normalizeBindings(next),next);assert.equal(assignBinding(next,'menu','Escape').menu,'Escape');});

test('wheel defaults, reverse wheel, keyboard and per-account storage',()=>{assert.equal(DEFAULT_BINDINGS.zoomIn,'WheelUp');assert.equal(DEFAULT_BINDINGS.zoomOut,'WheelDown');const reverse=assignBinding(DEFAULT_BINDINGS,'zoomIn','WheelDown');assert.equal(reverse.zoomOut,'WheelUp');const custom=assignBinding(reverse,'zoomIn','KeyZ');assert.equal(custom.zoomIn,'KeyZ');assert.deepEqual(normalizeBindings(custom),custom);assert.throws(()=>assignBinding(DEFAULT_BINDINGS,'fire','WheelUp'));const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};saveBindings(storage,custom,'a');saveBindings(storage,reverse,'b');assert.deepEqual(loadBindings(storage,'a'),custom);assert.deepEqual(loadBindings(storage,'b'),reverse);assert.deepEqual(loadBindings(storage),DEFAULT_BINDINGS);});

test('movement pointer ownership survives releasing a sibling finger and an unrelated control',()=>{
 const t=createPointerHolds();t.press('forward',1);t.press('forward',2);t.press('left',3);
 t.release('forward',1);assert.equal(t.has('forward'),true);
 t.release('left',2);assert.equal(t.has('forward'),true);assert.equal(t.has('left'),true);
 t.release('forward',2);assert.equal(t.has('forward'),false);assert.equal(t.has('left'),true);
});
test('reset drops all movement pointers and stale releases cannot affect their siblings',()=>{
 const t=createPointerHolds();t.press('right',1);t.press('forward',2);t.clear();
 assert.equal(t.has('right'),false);assert.equal(t.has('forward'),false);
 t.press('left',1);t.release('right',1);assert.equal(t.has('left'),true);
 t.release('left',1);assert.equal(t.has('left'),false);
});

test('a captured movement contact can slide, coast in neutral, then re-enter without acquiring another owner',()=>{
 const held=createPointerHolds();
 held.press('forward',11);held.press('forward',12);
 assert.equal(held.move('forward',11,'left'),true);
 assert.equal(held.move('forward',11,'left'),false);
 assert.equal(held.has('left'),true);assert.equal(held.has('forward'),true);
 assert.equal(held.move('left',11,'right'),false); // the element under the finger is not its capture owner
 assert.equal(held.release('left',11),false);
 assert.equal(held.move('forward',11,null),true);
 assert.equal(held.has('left'),false);assert.equal(held.has('forward'),true);
 assert.equal(held.move('forward',11,'right'),true);
 assert.equal(held.has('right'),true);
 assert.equal(held.release('forward',11),true);
 assert.equal(held.has('right'),false);assert.equal(held.has('forward'),true);
 held.clear();assert.equal(held.move('forward',12,'left'),false);assert.equal(held.has('left'),false);
});

test('player-facing guide shows actual keyboard, camera and zoom mappings, never stale defaults',()=>{
 let changed=assignBinding(DEFAULT_BINDINGS,'camera','KeyO');
 changed=assignBinding(changed,'pause','KeyI');
 changed=assignBinding(changed,'menu','KeyU');
 changed=assignBinding(changed,'zoomIn','ArrowUp');
 assert.deepEqual(pilotGuideKeys(changed),{
  forward:'W',backward:'S',left:'A',right:'D',camera:'O',zoomIn:'↑',zoomOut:'滑鼠滾輪下',pause:'I／U／Esc',useItem:'Q'
 });
 assert.deepEqual(pauseControlKeys(changed),['KeyI','KeyU','Escape']);
 assert.deepEqual(pauseControlKeys(DEFAULT_BINDINGS),['KeyP','Escape']);
});

test('practice equipment presents the live keyboard mapping in fixed slot order',()=>{
 let current=DEFAULT_BINDINGS;
 setPracticeBindingReader(()=>current);
 try{
  assert.deepEqual(practiceEquipmentKeys(),{slots:['F1','F2','F3','F4','F5','F6','F7'],use:'Q'});
  current=assignBinding(assignBinding(current,'item2','KeyZ'),'useItem','KeyR');
  assert.deepEqual(practiceEquipmentKeys(),{slots:['F1','Z','F3','F4','F5','F6','F7'],use:'R'});
  assert.equal(pilotGuideKeys(current).useItem,practiceEquipmentKeys().use);
  current=assignBinding(current,'item1','KeyZ');
  assert.deepEqual(practiceEquipmentKeys().slots.slice(0,2),['Z','F1']);
  current=DEFAULT_BINDINGS;
  assert.equal(practiceEquipmentKeys().use,'Q');
 }finally{setPracticeBindingReader(()=>DEFAULT_BINDINGS);}
});


import {createMouseAimCapture} from '../src/controls.js';

test('the first primary gesture captures aim; held, resumed, or re-lock aim cannot accidentally trigger',()=>{
 let locked=false,captures=0;
 const aim=createMouseAimCapture({isLocked:()=>locked,request:()=>{captures++;}});
 assert.equal(aim.consumePrimary(),true);
 assert.equal(aim.consumePrimary(),true);assert.equal(captures,1,'do not queue multiple requests');
 locked=true;aim.acquired();
 assert.equal(aim.consumePrimary(),false,'the next direct trigger is allowed after real lock');
 locked=false;assert.equal(aim.consumePrimary(),true);assert.equal(captures,2);
});

test('blocked or missing browser aim capture leaves a later intentional shot usable',async()=>{
 const unsupported=createMouseAimCapture({isLocked:()=>false,request:null});
 assert.equal(unsupported.consumePrimary(),false);
 const blocked=createMouseAimCapture({isLocked:()=>false,request:()=>Promise.reject(new Error('blocked'))});
 assert.equal(blocked.consumePrimary(),true);
 await Promise.resolve();
 assert.equal(blocked.consumePrimary(),false);
 const legacy=createMouseAimCapture({isLocked:()=>false,request:()=>undefined});
 assert.equal(legacy.consumePrimary(),true);legacy.failed();assert.equal(legacy.consumePrimary(),false);
 const sync=createMouseAimCapture({isLocked:()=>false,request:()=>{throw Error('unsupported');}});
 assert.equal(sync.consumePrimary(),true);assert.equal(sync.consumePrimary(),false);
});

test('a fulfilled pointer acquisition invalidates its obsolete rejection', async()=>{
 let reject,locked=false;
 const aim=createMouseAimCapture({isLocked:()=>locked,request:()=>new Promise((resolve,r)=>reject=r)});
 assert.equal(aim.consumePrimary(),true);locked=true;aim.acquired();
 reject(Error('obsolete'));await Promise.resolve();
 assert.equal(aim.consumePrimary(),false);
 locked=false;assert.equal(aim.consumePrimary(),true);
});
