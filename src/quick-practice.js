import {MAPS,TANKS} from './simulation.js';
import {briefTankAbility} from './tank-ability-brief.js';

// The quick-practice draft is independent of any custom room settings.
export function quickPracticeRules(botChoice,minuteChoice){
 const bots=Number(botChoice),minutes=Number(minuteChoice);
 return {
  capacity:Number.isInteger(bots)&&bots>=1&&bots<=7?1+bots:8,
  minutes:[1,3,5,10].includes(minutes)?minutes:10,
  teamCount:2,flagTarget:5,killTarget:30,ruleClass:'growth'
 };
}

// The optional garage tryout uses the usual short local match, without
// changing the player's draft settings or the currently selected tank.
export function guestGaragePracticePlan(mapId){
 return {...quickPracticeRules(1,1),mode:'TDM',entry:'garage',
  mapId:Object.hasOwn(MAPS,mapId)?mapId:'desk'};
}

export const isGarageTryout=plan=>plan?.entry==='garage';

// Both entries change the next tank, but only ordinary practice commits it
// to the lobby selection. The garage trial remains local to this run.
export function quickRematchPlan(previous,choice){
 const currentKind=previous?.selectedTank;
 if(!Object.hasOwn(TANKS,currentKind))return null;
 const nextKind=Object.hasOwn(TANKS,choice)?choice:currentKind;
 const stats=kind=>{
  const {hp,shield,speed,ability}=TANKS[kind];
  return {kind,hp,shield,speed,ability:briefTankAbility(ability)};
 };
 const changed=nextKind!==currentKind;
 return {current:stats(currentKind),next:stats(nextKind),
  config:{...previous,selectedTank:nextKind},changed,persistVehicle:changed&&!isGarageTryout(previous)};
}
