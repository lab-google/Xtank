// One mode vocabulary at room setup, HUD and local results. The HUD uses
// a short target beside the live timer; the other screens show both outcomes.
const MODE_LABELS=Object.freeze({TDM:'團隊死鬥',FLAG_HOLD:'奪旗',FFA:'個人死鬥'});
function durationLabel(seconds){
 if(!Number.isInteger(seconds)||seconds<1)return '';
 const minutes=Math.floor(seconds/60),tail=seconds%60;
 return [minutes?minutes+' 分鐘':'',tail?tail+' 秒':''].filter(Boolean).join(' ');
}
export function localBattleRule({mode,target,initialSeconds}={}){
 if(!Object.hasOwn(MODE_LABELS,mode))return null;
 const modeLabel=MODE_LABELS[mode],limit=durationLabel(initialSeconds);
 if(mode==='FFA'){
  return {modeLabel,unit:'',hudTarget:'',description:(limit?limit+' 到時':'時間到')+'依擊殺、死亡與傷害排名'};
 }
 if(!Number.isInteger(target)||target<1)return null;
 if(mode==='FLAG_HOLD'){
  return {modeLabel,unit:'旗分',hudTarget:'先達 '+target+' 旗獲勝',description:'先取得 '+target+' 旗分'};
 }
 const hudTarget='先達 '+target+' 擊殺';
 const tiebreak=limit?limit+'到時擊殺數較高者勝':'到時擊殺數較高者勝';
 return {modeLabel,unit:'擊殺數',hudTarget,description:hudTarget+'；'+tiebreak};
}
