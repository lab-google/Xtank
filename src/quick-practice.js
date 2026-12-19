import {MAPS,TANKS} from './simulation.js';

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
 return {...quickPracticeRules(1,1),mode:'TDM',
  mapId:Object.hasOwn(MAPS,mapId)?mapId:'desk'};
}

// A rematch may change the guest's tank only, never the saved mode/rules.
export function quickRematchPlan(previous,choice){
 const currentKind=previous?.selectedTank;
 if(!Object.hasOwn(TANKS,currentKind))return null;
 const nextKind=Object.hasOwn(TANKS,choice)?choice:currentKind;
 const stats=kind=>{const {hp,shield,speed}=TANKS[kind];return {kind,hp,shield,speed};};
 return {current:stats(currentKind),next:stats(nextKind),
  config:{...previous,selectedTank:nextKind},changed:nextKind!==currentKind};
}
