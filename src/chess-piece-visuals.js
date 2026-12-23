import * as THREE from 'three';
import {applyBishopMiter} from './chess-bishop-finish.js';
import {renderLegacySolid} from './legacy-map-render.js';
import {applyMapFinish} from './map-materials.js';
export function chessPieceType(name){
 if(/king/.test(name))return 'king';
 if(/rook/.test(name))return 'rook';
 if(/bishop/.test(name))return 'bishop';
 if(/pawn/.test(name))return 'pawn';
 throw Error('UNKNOWN_CHESS_PIECE');
}

// The pawn's physical globe just touches the body at one point. Seat it in
// a shallow turned collar for a readable silhouette, leaving the original
// closed volumes (navigation, collision and the sphere itself) untouched.
function addPawnGlobeSeat(root,height,trim,dark){
 const globe=root.children.map(mesh=>mesh.userData.solidPart).find(p=>
  p.type==='profile'&&Math.abs(p.points.at(-1)[1]-height)<1e-6);
 if(!globe)return;
 const join=globe.points[0][1],r=Math.max(...globe.points.map(([radius])=>radius));
 if(!(r>0))return;
 const profile=[
  [0,-.08],[1.16,-.08],[1.16,-.025],[1.12,.04],
  [.91,.082],[.78,.136],[.72,.20],[.59,.34],[0,.34],
 ].map(([radius,y])=>new THREE.Vector2(r*radius,join+r*y));
 const glaze=trim.clone();
 glaze.color.lerp(new THREE.Color(dark?0x55738a:0xf1dfb3),.25);
 glaze.roughness=.38;glaze.bumpScale=.008;
 const seat=new THREE.Mesh(new THREE.LatheGeometry(profile,128),glaze);
 seat.name='chess-pawn-globe-seat';seat.userData.visualOnly=true;
 seat.userData.arenaDecorativeProfile=true;seat.receiveShadow=true;
 root.add(seat);
}

export function createChessPieceVisual(o){
 const type=chessPieceType(o.name||'');
 const piece=createSolidChessPiece(o,type);
 return type==='bishop'?applyBishopMiter(piece):piece;
}

function createSolidChessPiece(o,type){
 if(o.type!=='box'&&o.type!=='circle')throw Error('INVALID_CHESS_OBSTACLE');
 const x=o.type==='box'?(o.x1+o.x2)/2:o.x,z=o.type==='box'?(o.z1+o.z2)/2:o.z;
 if(![x,z,o.height].every(Number.isFinite)||o.height<=0)throw Error('INVALID_CHESS_DIMENSIONS');
 const dark=/north-rook|black-bishop|pawn-east/.test(o.name);
 const color=o.name==='black-king'?0x856137:dark?0x1c354d:0xe7e2cf;
 const root=new THREE.Group();root.name='chess-'+type;root.position.set(x,0,z);root.userData.chessType=type;
 const stone=applyMapFinish(new THREE.MeshStandardMaterial({color,metalness:0,roughness:.64}),'marble',{repeatX:2,repeatY:3,bump:.032});
 // A darker polished plinth and subtly contrasting trim separate the
 // existing physical profiles.
 const base=stone.clone();base.color.multiplyScalar(.79);base.roughness=.56;
 const trim=stone.clone();trim.color.multiplyScalar(.91);trim.roughness=.48;trim.bumpScale=.018;
 renderLegacySolid(root,o,{base,body:stone,trim});
 if(type==='pawn')addPawnGlobeSeat(root,o.height,trim,dark);
 return root;
}
