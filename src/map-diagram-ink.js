// Reuse one semantic high-contrast palette from room planning to the live
// radar. Only change paint; geometry, perspective, visibility and identities
// continue to come from their respective renderers.
const base={margin:'#182d45',ground:'#735844',structure:'#293d50',grid:'#f2e5d955',darkTile:'#45576b',lightTile:'#ecdfc7'};
const preview=Object.freeze({
 desk:Object.freeze({...base}),
 chess:Object.freeze({...base,ground:'#e1d5bc'}),
 circuit:Object.freeze({...base,ground:'#183b3c',structure:'#74d4bb'}),
 seoul:Object.freeze({...base,ground:'#422d37',structure:'#dfa883',grid:'#ecd0b748'}),
 railway:Object.freeze({...base,ground:'#243948',structure:'#abc6d8',grid:'#c1d7ed40'}),
});
const radar=Object.freeze({margin:'#131c20',ground:'#10293b',structure:'#526078'});
const accessible=Object.freeze({margin:'#071119',ground:'#10293b',structure:'#acbed0',grid:'#2e4150',darkTile:'#10293b',lightTile:'#213748'});
export function mapDiagramInk(view,map,highContrast){
 return highContrast?accessible:view==='radar'?radar:(preview[map]??preview.desk);
}
