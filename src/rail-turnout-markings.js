// Join the only openings between neighboring *outer* railway baffles to
// the longitudinal track lanes. This draws paint, not a second collision map.
const overlaps=(a,b)=>a.x1<b.x2&&a.x2>b.x1&&a.z1<b.z2&&a.z2>b.z1;

export function railTurnoutMarkings(obstacles,width,depth){
 const rows=new Map(),dashes=[];
 for(const o of obstacles){
  if(o.type!=='box'||!o.name?.startsWith('rail-outer-'))continue;
  const key=o.x1+':'+o.x2;
  if(!rows.has(key))rows.set(key,[]);
  rows.get(key).push(o);
 }
 for(const row of rows.values()){
  row.sort((a,b)=>a.z1-b.z1);
  for(let i=1;i<row.length;i++){
   const a=row[i-1],b=row[i],z1=a.z2,z2=b.z1;
   if(z2-z1<12)continue;
   const onWest=(a.x1+a.x2)<width;
   const mouth={x1:a.x1-(onWest?9:6),x2:a.x2+(onWest?6:9),z1,z2};
   // Require the whole painted link to remain open. If another solid is
   // placed anywhere through this connection later, do not mark it.
   if(mouth.x1<0||mouth.x2>width||z1<0||z2>depth||obstacles.some(o=>o.type==='box'&&overlaps(mouth,o)))continue;
   const count=Math.max(3,Math.round((mouth.x2-mouth.x1)/5));
   const step=(mouth.x2-mouth.x1)/count;
   for(const z of [z1+2.35,z2-2.35]){
    for(let j=0;j<count;j++){
     dashes.push({x:mouth.x1+step*(j+.5),z,w:step*.70,d:.72});
    }
   }
  }
 }
 return dashes;
}
