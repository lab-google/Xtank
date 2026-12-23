// Keep the HUD's phase tied to the same simulation condition and timebase.
export const SHIELD_RECHARGE_DELAY_SECONDS=6;
export const SHIELD_RECHARGE_PER_SECOND=4;
export function shieldRechargeStarted(tick,lastDamage){
 return tick-lastDamage>SHIELD_RECHARGE_DELAY_SECONDS;
}
export function shieldRechargeHud(pilot,tick){
 if(!pilot?.alive||![tick,pilot.lastDamage,pilot.shield,pilot.maxShield].every(Number.isFinite)||
    pilot.maxShield<=0||pilot.shield>=pilot.maxShield||pilot.lastDamage>tick)return null;
 if(shieldRechargeStarted(tick,pilot.lastDamage))return {phase:'charging',text:'回充中',label:'護盾正在自然回充'};
 const seconds=Math.max(1,Math.ceil(SHIELD_RECHARGE_DELAY_SECONDS-(tick-pilot.lastDamage)));
 return {phase:'waiting',text:seconds+' 秒後回充',label:'不再受傷，'+seconds+' 秒後開始回充'};
}
