// Viewport geometry alone mistakes a narrowed desktop for a phone and a
// software keyboard for device rotation. Prefer device orientation where
// available; old touch browsers still get a viewport-based fallback.
export function blocksPortraitBattle({touchPrimary,portraitViewport,screenType,legacyAngle}){
 if(!touchPrimary)return false;
 const devicePortrait=typeof screenType==='string'&&/^(portrait|landscape)-(primary|secondary)$/.test(screenType)
  ?screenType.startsWith('portrait-')
  :Number.isFinite(legacyAngle)?legacyAngle%180===0:false;
 return Boolean(portraitViewport||devicePortrait);
}

// An orientation gate is not the manual pause control. It holds local
// simulation only; the hosted match remains authoritative and sends snapshots.
export function orientationBattleHold(blocked,{active,network}){
 return {inputHeld:Boolean(blocked&&active),soloHeld:Boolean(blocked&&active&&!network)};
}
