// The same range is used for the camera pose and for pointer, wheel and
// single-press changes. A fixed cockpit has no adjustable distance.
export const closestPracticeDistance=.55,furthestPracticeDistance=2;
export function clampPracticeDistance(value){
 return Number.isFinite(value)?Math.max(closestPracticeDistance,Math.min(furthestPracticeDistance,value)):1;
}
export function requestedPracticeDistance(current,action){
 if(!Number.isFinite(current))return null;
 if(action==='standard')return 1;
 if(action!=='near'&&action!=='far')return null;
 return clampPracticeDistance((Math.round(clampPracticeDistance(current)*100)+(action==='far'?25:-25))/100);
}
export function mountPauseDistance(field,read,write){
 const buttons=[...field.querySelectorAll('button[data-zoom-change]')],label=field.querySelector('output');
 function render(){
  const state=read();field.hidden=!state;if(!state)return;
  label.textContent=state.fixed?'駕駛艙視距固定':'目前視距 '+Math.round(state.target*100)+'%';
  for(const button of buttons){
   const next=requestedPracticeDistance(state.target,button.dataset.zoomChange);
   button.disabled=state.fixed||next===null||Math.abs(next-state.target)<1e-9;
  }
 }
 for(const button of buttons)button.addEventListener('click',()=>{
  const state=read(),next=requestedPracticeDistance(state?.target,button.dataset.zoomChange);
  if(!state||state.fixed||next===null||button.disabled)return;
  write(next);render();
 });
 return render;
}
