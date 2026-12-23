// A faithful copy of the already-visible local radar, including its legend.
export function paintPausedRadar(source,preview){
 if(!source?.width||!source?.height||!preview||source===preview)return false;
 const context=preview.getContext('2d');
 if(!context)return false;
 if(preview.width!==source.width)preview.width=source.width;
 if(preview.height!==source.height)preview.height=source.height;
 context.clearRect(0,0,preview.width,preview.height);
 context.drawImage(source,0,0);
 const label=source.getAttribute('aria-label');
 if(label)preview.setAttribute('aria-label',label);
 return true;
}
