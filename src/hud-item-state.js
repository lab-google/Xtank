import {itemAvailability} from './item-availability.js';

// Derive desktop and touch status from the same combat limits and snapshot.
export function hudItemState(tank,itemId){
 if(!itemId)return {empty:true,disabled:true,remaining:null,seconds:0,label:'未裝備'};
 const {stock,life,cooldown,reason}=itemAvailability(tank,itemId);
 const remaining=stock??life;
 const seconds=Math.ceil(cooldown);
 const empty=reason==='stock'||(reason==='life'&&stock===null);
 const label=reason==='stock'?'耗盡':reason==='life'?'本命已用完':reason==='cooldown'?'冷卻 '+seconds+' 秒':
   reason==='hp_full'?'生命已滿':reason==='shield_full'?'護盾已滿':'就緒';
 return {empty,disabled:reason!==null,remaining,seconds,label};
}

// The direct selector mirrors the seven equipped slots and their live status.
// A cooldown or full meter blocks **using** an item, not inspecting/selecting it.
export function hudEquipmentItemRows(tank,slots,items,selected){
 return Array.from({length:7},(_,index)=>{
  const slot=index+1,key=Object.hasOwn(items,slots[index])?slots[index]:null;
  const state=hudItemState(tank,key);
  return {slot,key,name:key?items[key].name:'空槽',locked:!key,selected:slot===selected,
   label:state.label+(state.remaining===null?'':' · ×'+state.remaining)};
 });
}
