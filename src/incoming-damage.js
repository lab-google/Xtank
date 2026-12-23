const positiveFinite=value=>typeof value==='number'&&Number.isFinite(value)&&value>0?value:0;
const amount=new Intl.NumberFormat('zh-TW',{useGrouping:false,maximumFractionDigits:1});
const loss=(label,value)=>label+(value<.1?' 微量':' −'+amount.format(value));

// The event already contains damage applied by the simulation. Do not infer
// a split from the combined damage or from a later tank snapshot.
export function incomingDamageNotice(event){
 const shield=positiveFinite(event?.shieldDamage),armor=positiveFinite(event?.hpDamage);
 if(shield&&armor)return {kind:'mixed',label:loss('護盾',shield)+' · '+loss('裝甲',armor)};
 if(shield)return {kind:'shield',label:loss('護盾',shield)};
 if(armor)return {kind:'armor',label:loss('裝甲',armor)};
 return null;
}
