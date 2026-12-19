import * as THREE from 'three';
import {chessBoardTiles} from './map-geometry.js';

// Preserve the exact original tile dimensions, positions, materials and
// per-tile UV quarter turns. Four static instance batches replace 64 meshes.
export function createChessBoardVisual(width,depth,materials){
 const root=new THREE.Group();root.name='chess-board-batched';
 const cells=chessBoardTiles(width,depth),groups=new Map(),temp=new THREE.Matrix4();
 for(const cell of cells){
  const color=(cell.col+cell.row)%2,turn=(cell.col*3+cell.row*5)%4,key=color+':'+turn;
  if(!groups.has(key))groups.set(key,{color,turn,cells:[]});
  groups.get(key).cells.push(cell);
 }
 for(const {color,turn,cells} of groups.values()){
  const size=cells[0].size,geometry=new THREE.BoxGeometry(size-.04,.08,size-.04),uv=geometry.getAttribute('uv');
  for(let i=0;i<uv.count;i++){let u=uv.getX(i),v=uv.getY(i);for(let k=0;k<turn;k++)[u,v]=[v,1-u];uv.setXY(i,u,v);}
  uv.needsUpdate=true;
  const mesh=new THREE.InstancedMesh(geometry,materials[color],cells.length);
  mesh.name='chess-tile-batch-'+color+'-'+turn;
  mesh.castShadow=false;mesh.receiveShadow=true;
  cells.forEach((cell,i)=>mesh.setMatrixAt(i,temp.makeTranslation(cell.x,.01,cell.z)));
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);mesh.computeBoundingBox();mesh.computeBoundingSphere();root.add(mesh);
 }
 return root;
}


// Give the board's real outer edge a shallow wooden reveal like a tabletop
// inlay. Its whole width stays inside the existing .8-unit outer margin;
// no simulated obstacle, tank clearance, tile, or camera choice is changed.
export function createChessBoardEdgeVisual(width,depth){
 if(!Number.isFinite(width)||!Number.isFinite(depth)||Math.min(width,depth)<=1.6)throw Error('INVALID_CHESS_BOARD_EDGE');
 const root=new THREE.Group();root.name='chess-board-edge-reveal';root.userData.collidable=false;
 const matrix=new THREE.Matrix4();
 function band(name,material,inset,span,bottom,thickness){
  const zSpan=depth-2*(inset+span),xSpan=width-2*inset,h=bottom+thickness/2;
  const rows=[
   [width/2,inset+span/2,xSpan,span],
   [width/2,depth-inset-span/2,xSpan,span],
   [inset+span/2,depth/2,span,zSpan],
   [width-inset-span/2,depth/2,span,zSpan],
  ];
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),material,rows.length);
  mesh.name=name;mesh.userData.collidable=false;
  mesh.castShadow=false;mesh.receiveShadow=true;
  rows.forEach(([x,z,w,d],i)=>{
   matrix.makeScale(w,thickness,d).setPosition(x,h,z);
   mesh.setMatrixAt(i,matrix);
  });
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);mesh.computeBoundingBox();mesh.computeBoundingSphere();
  root.add(mesh);
 }
 band('chess-edge-walnut',new THREE.MeshStandardMaterial({color:0x674331,roughness:.73,metalness:.02}),.04,.72,-.078,.27);
 band('chess-edge-maple-inlay',new THREE.MeshStandardMaterial({color:0xb98c56,roughness:.60,metalness:.025}),.16,.43,.188,.045);
 return root;
}
