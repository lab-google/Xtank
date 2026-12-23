// Shared browser/guest preferences; never trust out-of-range stored values.
export function normalizeSensitivity(value){
 const number=Number(value);
 return value==null||value===''||!Number.isFinite(number)?1:Math.round(Math.max(.1,Math.min(10,number))*10)/10;
}
export function normalizeWheelZoom(value){
 const number=Number(value);
 return value==null||value===''||!Number.isFinite(number)?1:Math.round(Math.max(.5,Math.min(2,number))*10)/10;
}
// Normalize wheel-event units before scaling. A short precision-trackpad
// delta is a fraction of a wheel step, not a full notch on every event.
export function wheelZoomLogStep(deltaY,deltaMode,sensitivity){
 if(!Number.isFinite(deltaY))return 0;
 const unit=deltaMode===1?3:deltaMode===2?1:100;
 return Math.min(3,Math.abs(deltaY)/unit)*.12*normalizeWheelZoom(sensitivity);
}
export function normalizeVolume(value){
 const number=Number(value);
 return value==null||value===''||!Number.isFinite(number) ? .7 :Math.max(0,Math.min(1,number));
}
// Existing mixes were full strength before the master. Default both buses to unity.
export function normalizeChannelVolume(value){
 const number=Number(value);
 return value==null||value===''||!Number.isFinite(number)?1:Math.max(0,Math.min(1,number));
}
export function readInputPreference(key,normalize,fallback,storage){
 try{const value=(storage??globalThis.localStorage).getItem(key);return value===null?fallback:normalize(value);}catch{return fallback;}
}
export function saveInputPreference(key,value,storage){
 try{(storage??globalThis.localStorage).setItem(key,String(value));}catch{}
 return value;
}
export function aimDelta(delta,base,sensitivity){
 const value=Number(delta);
 return Math.max(-150,Math.min(150,Number.isFinite(value)?value:0))*base*normalizeSensitivity(sensitivity);
}
