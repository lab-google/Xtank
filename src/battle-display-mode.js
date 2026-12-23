export const browserDisplayMode=doc=>doc.fullscreenElement?'fullscreen':'windowed';

export async function requestBrowserDisplayMode(doc,requested){
 if(requested!=='fullscreen'&&requested!=='windowed')throw new TypeError('未知的遊戲畫面設定');
 const current=browserDisplayMode(doc);
 if(requested===current)return;
 if(requested==='fullscreen'){
  if(!doc.fullscreenEnabled||typeof doc.documentElement?.requestFullscreen!=='function')
   throw new Error('目前的瀏覽器或頁面不支援全螢幕');
  await doc.documentElement.requestFullscreen();
 }else{
  await doc.exitFullscreen();
 }
 if(browserDisplayMode(doc)!==requested)throw new Error('瀏覽器未套用畫面變更');
}
