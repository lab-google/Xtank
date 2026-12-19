import {TANKS} from './simulation.js';

// A browser-only practice selection. Do not reuse this key for signed-in
// vehicles, where the server owns the selected vehicle ID (not just its kind).
const KEY='xtankGuestVehicleV1';
const knownKind=kind=>typeof kind==='string'&&Object.hasOwn(TANKS,kind);

export function readGuestVehicle(storage){
 try{
  const kind=storage?.getItem(KEY);
  return knownKind(kind)?kind:null;
 }catch{return null;}
}

export function saveGuestVehicle(storage,kind){
 if(!storage||!knownKind(kind))return false;
 try{storage.setItem(KEY,kind);return true;}
 catch{return false;}
}
