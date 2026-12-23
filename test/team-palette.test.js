import {teamScoreMarker} from '../src/team-palette.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {TEAM_COLORS,normalizeTeamColors,colorHex,teamMarkerInk} from '../src/team-palette.js';
test('default editor swatches round-trip through match IDs for all eight teams',()=>{
 assert.deepEqual(normalizeTeamColors(TEAM_COLORS.map(colorHex)),[...TEAM_COLORS]);
 assert.deepEqual(normalizeTeamColors(),[...TEAM_COLORS]);
});
test('a malformed/missing team cannot change another slot or erase its default',()=>{
 const colors=normalizeTeamColors(['#184C2C','red','#000000',null,'#00003e','#fed']);
 assert.deepEqual(colors,[0x184c2c,TEAM_COLORS[1],0,TEAM_COLORS[3],62,...TEAM_COLORS.slice(5)]);
 assert.equal(colorHex(colors[4]),'#00003e');
});
test('dark/light and similar-brightness hues keep numbers legible without relying on team colour',()=>{
 for(const col of [0,0x184c2c,0x0000ff,0x757575])assert.equal(teamMarkerInk(col),'#ffffff');
 for(const col of [0xffffff,0xfbe481,0x00ff00,0x767676])assert.equal(teamMarkerInk(col),'#000000');
});

test('the team index selects its actual room color even after standings reorder',()=>{
 const input=['#63e6bd','#a940ff','#fdb637',undefined,'invalid'];
 const palette=normalizeTeamColors(input);
 const doc={createElement:tag=>({tag,style:{},attributes:{},setAttribute(name,value){this.attributes[name]=value;}})};
 assert.deepEqual([2,0,1,4].map(team=>teamScoreMarker(team,palette,doc).style.backgroundColor),['#fdb637','#63e6bd','#a940ff','#c39dff']);
 assert.equal(teamScoreMarker(0,palette,doc).attributes['aria-hidden'],'true');
 assert.equal(teamScoreMarker(0,palette,doc).className,'team-score-marker');
 assert.equal(teamScoreMarker(8,palette,doc),null);assert.equal(teamScoreMarker('0',palette,doc),null);
});
