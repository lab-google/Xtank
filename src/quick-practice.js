// The quick-practice draft is independent of any custom room settings.
export function quickPracticeRules(botChoice,minuteChoice){
 const bots=Number(botChoice),minutes=Number(minuteChoice);
 return {
  capacity:Number.isInteger(bots)&&bots>=1&&bots<=7?1+bots:8,
  minutes:[1,3,5,10].includes(minutes)?minutes:10,
  teamCount:2,flagTarget:5,killTarget:30,ruleClass:'growth'
 };
}
