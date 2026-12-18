// Stable ability ids are owned by the vehicle catalog. Garage and combat
// present the same briefing; the cost is shared with the combat simulation.
export const ABILITY_ENERGY_PER_SECOND=2;
export const TANK_ABILITY_BRIEFS=Object.freeze({
 nitro:Object.freeze({name:'火力增幅',effect:'提高武器傷害'}),
 accel:Object.freeze({name:'加速',effect:'提升移動速度'}),
 defense:Object.freeze({name:'防禦強化',effect:'降低一般攻擊傷害'}),
 radar:Object.freeze({name:'雷達擴域',effect:'擴大雷達偵測範圍'}),
 invisible:Object.freeze({name:'隱形',effect:'隱藏於敵方視野及雷達'})
});
export const briefTankAbility=id=>Object.hasOwn(TANK_ABILITY_BRIEFS,id)?TANK_ABILITY_BRIEFS[id]:null;
export const describeTankAbility=brief=>brief?brief.effect+' · 每秒扣 '+ABILITY_ENERGY_PER_SECOND+' 能量':'';
