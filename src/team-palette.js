// Canonical team identities for the room, its preview and the live match.
// Keep the gameplay defaults (including network messages with an absent colour).
export const TEAM_COLORS=Object.freeze([0xff8b7b,0x77b3fa,0x6cd8ad,0xf4c36a,0xc39dff,0x63c8e6,0xe785b9,0xb7cf72]);
export const colorHex=value=>'#'+value.toString(16).padStart(6,'0');
export const normalizeTeamColors=colors=>TEAM_COLORS.map((fallback,i)=>
 /^#[0-9a-f]{6}$/i.test(colors?.[i]||'')?parseInt(colors[i].slice(1),16):fallback);
const linear=byte=>{const v=byte/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
export function teamMarkerInk(rgb){
 const luminance=.2126*linear(rgb>>16)+.7152*linear((rgb>>8)&255)+.0722*linear(rgb&255);
 return (luminance+.05)/.05 >= 1.05/(luminance+.05)?'#000000':'#ffffff';
}
