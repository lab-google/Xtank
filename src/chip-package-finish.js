// Fictional circuit-board landmarks. These identify the existing packages,
// not teams, interactables or additional physical cover.
const bodies=Object.freeze({
 'main-chip':Object.freeze({kind:'chip-mold-u01',id:'U01',family:'CORE'}),
 'chip-sw':Object.freeze({kind:'chip-mold-u02',id:'U02',family:'I/O'}),
 'chip-ne':Object.freeze({kind:'chip-mold-u03',id:'U03',family:'BUS',opposite:true}),
});
const finishes=new Map(Object.values(bodies).map(value=>[value.kind,value]));
export const chipPackageFinish=name=>bodies[name]??null;
export const chipPackageTextureFinish=kind=>finishes.get(kind)??null;

const faceStart=.035, topStart=.545, faceWidth=.42, faceBottom=.04, faceHeight=.92;
export function chipPackageUV(u,v,top){
 return [(top?topStart:faceStart)+u*faceWidth,faceBottom+v*faceHeight];
}
const cap01=v=>Math.max(0,Math.min(1,v));
// The same material covers all six faces: atlas halves, padded across mip
// levels. Only +Y maps to the marked panel, not the package's sides.
export function chipPackageTile(u,v){
 const top=u>=.5;
 return {top,u:cap01((u-(top?topStart:faceStart))/faceWidth),v:cap01((v-faceBottom)/faceHeight)};
}

const glyphs={
 U:[17,17,17,17,17,17,14],0:[14,17,19,21,25,17,14],
 1:[4,12,4,4,4,4,14],2:[14,17,1,2,4,8,31],3:[30,1,1,14,1,1,30],
 C:[14,17,16,16,16,17,14],O:[14,17,17,17,17,17,14],
 R:[30,17,17,30,20,18,17],E:[31,16,16,30,16,16,31],
 I:[14,4,4,4,4,4,14],'/':[1,2,2,4,8,8,16],
 B:[30,17,17,30,17,17,30],S:[15,16,16,14,1,1,30],
};
function printed(text,x,y,left,top,width,height){
 const columns=text.length*6-1;
 const col=Math.floor((x-left)/width*columns),row=Math.floor((y-top)/height*7);
 return row>=0&&row<7&&col>=0&&col<columns&&col%6<5&&Boolean(glyphs[text[Math.floor(col/6)]][row]&(1<<(4-col%6)));
}
export function chipPackageStamp(finish,u,v){
 let x=1-v,y=1-u;
 if(finish.opposite){x=1-x;y=1-y;}
 const dot=Math.hypot(x-.17,y-.19);
 if(dot<.043)return 'dimple';
 if(dot<.054)return 'index';
 if(printed(finish.id,x,y,.45,.605,.47,.21))return 'number';
 if(x>.45&&x<.92&&y>.838&&y<.848)return 'rule';
 if(printed(finish.family,x,y,.45,.865,finish.family.length*.091,.082))return 'family';
 return null;
}
