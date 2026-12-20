import './lobby-ui.css';
import './classic-ui.css';
import {getLocalRoomSettings,localRoomFormation,localRoomRoster,localRoomSummary,localRoomTeamName,setLocalRoomSettings,swapLocalRoomTeams,LOCAL_TANK_KINDS} from './local-room.js';
import {TEAM_COLORS,colorHex} from './team-palette.js';
import {MAPS} from './simulation.js';
const $=s=>document.querySelector(s);
const qa=['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).get('qa_guest')==='1';
if(!qa){
 // Final lobby layout is already in index.html. Bind interactions, do not move controls.
 const side=$('.lobby-sidebar'),battle=$('.lobby-battle'),settings=$('.lobby-settings'),modes=$('.lobby-modes'),rooms=$('.lobby-rooms'),create=$('.lobby-create'),join=$('.lobby-join'),room=$('#networkLobby'),localRoom=$('.lobby-local-room'),start=$('#startButton'),cap=$('#roomCapacity'),chat=$('.lobby-chat'),status=$('#networkStatus'),pickers=$('.lobby-quick-pickers'),quickActions=$('.lobby-quick-actions'),quickStart=$('#lobbyQuickStart');
 $('#lobbyStatsButton').onclick=()=>window.xtankAccount?.showBattleStats?.();
 $('#lobbyChangeTank').onclick=()=>$('#hubGarageButton').click();
 const ai=$('#lobbyAiNote');const update=()=>ai.textContent='房間容量 '+cap.value+' 人；真人不足時，由 AI 補足空位。';cap.addEventListener('change',update);update();
 // Replacing every WSS/WebSocket message with "unavailable" made working LAN
 // and user-configured WSS sessions look broken. This observer only toggles
 // the empty-room placeholder, never falsifies connection diagnostics.
 const watch=new MutationObserver(()=>{$('#lobbyEmpty').hidden=!$('#publicRoomList').hidden;});watch.observe(status,{childList:true,characterData:true,subtree:true});watch.observe($('#publicRoomList'),{attributes:true,attributeFilter:['hidden']});
 // LAN and custom WSS room controls must respond when the address changes.
 // Their old visibility was calculated only once while the page loaded,
 // leaving Join/Quick Match permanently inaccessible after entering a URL.
 const serverField=$('#serverAddress');
 const updateLobbyConnectivity=()=>{
  const connected=Boolean(serverField.value.trim());
  join.hidden=!connected;
  $('#listRoomsButton').hidden=!connected;
  rooms.querySelector('#lobbyEmpty').textContent=connected?'尚未讀取房間；點選「重新整理」取得目前公開房。':'目前僅開放 AI 練習房；亦可在進階設定連線自架 LAN 伺服器。';
 };
 serverField.addEventListener('input',updateLobbyConnectivity);
 serverField.addEventListener('change',updateLobbyConnectivity);
 updateLobbyConnectivity();
 // Move the same schematic, not a second canvas with a competing source of
 // map settings. A room draft always draws the real room, never Quick Start.
 const mapPreview=$('#mapPreview').closest('.map-preview'),mapAnchor=document.createComment('lobby map position');
 const roomMap=$('#localRoomMap');mapPreview.before(mapAnchor);
 // The creation form exposes the same map draft as the lobby. The existing
 // map input remains canonical for preview, quick play, local and LAN build.
 const mapChoice=$('#mapSelect'),creationMap=$('#lobbyRoomMapPicker');
 creationMap.replaceChildren(...Array.from(mapChoice.options,option=>option.cloneNode(true)));
 const syncCreationMap=()=>{creationMap.value=mapChoice.value;};
 mapChoice.addEventListener('change',syncCreationMap);
 creationMap.addEventListener('change',()=>{
  if(mapChoice.value===creationMap.value)return;
  mapChoice.value=creationMap.value;
  mapChoice.dispatchEvent(new Event('change',{bubbles:true}));
 });
 syncCreationMap();
 const syncQuick=()=>{
  quickStart.disabled=start.disabled||!room.hidden||!localRoom.hidden;
  quickActions.hidden=!room.hidden||!localRoom.hidden;pickers.hidden=!room.hidden||!localRoom.hidden;modes.hidden=!room.hidden||!localRoom.hidden;
  if(localRoom.hidden&&mapPreview.previousSibling!==mapAnchor)mapAnchor.after(mapPreview);
  if(!localRoom.hidden&&mapPreview.parentNode!==roomMap)roomMap.append(mapPreview);
 };
 const watchQuick=new MutationObserver(syncQuick);for(const node of [start,room,localRoom])watchQuick.observe(node,{attributes:true,attributeFilter:['hidden','disabled']});syncQuick();
 const chatSend=chat.querySelector('#globalChatSend'),chatInput=chat.querySelector('#globalChatInput');
 const syncChatInput=()=>{chatInput.disabled=chatSend.disabled;chatInput.placeholder=chatSend.disabled?'連線後才能聊天':'輸入大廳訊息';};new MutationObserver(syncChatInput).observe(chatSend,{attributes:true,attributeFilter:['disabled']});syncChatInput();
 const localEditor=$('#localRoomEdit'),editorFields=localEditor.querySelector('.network-grid');
 const editorForm=localEditor.querySelector('form'),editorSummary=localEditor.querySelector('summary');
 const settingWarning=$('#localSettingWarning'),badSettings=$('#localRoomBadSettings');
 const teamPlanner=$('#localTeamPlanner'),teamCapacity=$('#localTeamCapacity'),teamWarning=$('#localTeamWarning');
 const swapPanel=$('#localTeamSwap'),swapFirst=$('#localSwapFirst'),swapSecond=$('#localSwapSecond');
 const swapApply=$('#localSwapApply'),swapMessage=$('#localSwapMessage');
 const teamSelectors=()=>[...localRoom.querySelectorAll('select[data-local-team]')];
 const draftTeams=()=>teamSelectors().map(select=>select.value);
 function updateSwapControls(formation){
  const teams=formation?.assignments;
  const first=Number(swapFirst.value),second=Number(swapSecond.value);
  for(const opt of swapSecond.options){
   const seat=Number(opt.value);
   opt.disabled=!!teams&&seat>0&&first>0&&teams[seat-1]===teams[first-1];
  }
  if(swapSecond.selectedOptions[0]?.disabled)swapSecond.value='';
  swapApply.disabled=!(teams&&first>0&&second>0&&teams[first-1]!==teams[second-1]);
 }
 function resetSwap(roster=[]){
  for(const select of [swapFirst,swapSecond]){
   const placeholder=new Option('選擇席位','');
   select.replaceChildren(placeholder,...roster.map(seat=>new Option('第 '+seat.seat+' 席'+(seat.isHuman?'（你）':' · '+seat.name),String(seat.seat))));
  }
  if(roster.length)swapFirst.value='1';
  swapPanel.open=false;swapMessage.textContent='';swapApply.disabled=true;
 }
 swapFirst.addEventListener('change',refreshSwap);
 swapSecond.addEventListener('change',refreshSwap);
 function refreshSwap(){
  swapMessage.textContent='';
  const settings=getLocalRoomSettings(localRoom);
  updateSwapControls(settings?localRoomFormation(draftTeams(),settings):null);
 }
 swapApply.onclick=()=>{
  const settings=getLocalRoomSettings(localRoom);
  if(!settings||localRoom.hidden||swapApply.disabled)return;
  const first=Number(swapFirst.value),second=Number(swapSecond.value);
  const assignments=swapLocalRoomTeams(draftTeams(),settings,first,second);
  if(!assignments)return;
  teamSelectors().forEach((select,i)=>{select.value=String(assignments[i]);});
  refreshLocalRoom();
  swapMessage.textContent='已交換第 '+first+' 席和第 '+second+' 席的隊伍，坦克選擇未改變。';
  // Refresh the shared tactical map only after both seats are coherent.
  document.dispatchEvent(new Event('xtank-local-room-layout'));
 };

 // The editor shares labels/options/limits with the existing controls, but
 // never changes those inputs: they also supply LAN/default room settings.
 const fieldSpecs=[
  ['mapSelect','mapId'],['ruleClass','ruleClass'],
  ['roomMinutes','minutes','對戰時間',mode=>mode!=='FLAG_HOLD'],
  ['roomKillTarget','killTarget','獲勝擊殺數',mode=>mode==='TDM'],
  ['roomFlagTarget','flagTarget','獲勝旗分',mode=>mode==='FLAG_HOLD']
 ].map(([id,key,name,applies=()=>true])=>{
  const input=$('#'+id),label=input.closest('label').cloneNode(true);
  const draft=label.querySelector('select,input');draft.id='localSetting-'+id;
  if(label.htmlFor)label.htmlFor=draft.id;
  editorFields.append(label);
  return {input,key,name,applies,draft,label};
 });
 const showSettingWarning=(node,message)=>{node.textContent=message;node.hidden=!message;};
 const settingIssue=(mode,valueOf)=>{
  if(!Object.hasOwn(MAPS,valueOf('mapId')))return {key:'mapId',message:'請選擇有效的地圖。'};
  if(!['growth','standard'].includes(valueOf('ruleClass')))return {key:'ruleClass',message:'請選擇有效的房間規則。'};
  for(const {key,name,applies,input} of fieldSpecs){
   if(!name||!applies(mode))continue;
   const n=Number(valueOf(key));
   if(!Number.isInteger(n)||n<Number(input.min)||n>Number(input.max))
    return {key,message:name+'須為 '+input.min+'–'+input.max+' 的整數。'};
  }
  return null;
 };
 const createWarning=$('#lobbyCreateWarning'),modeSelect=$('#modeSelect');
 const creationField=key=>key==='mapId'?creationMap:fieldSpecs.find(spec=>spec.key===key).input;
 const readCreationRule=key=>creationField(key).value;
 let invalidCreationField=null;
 function showCreationIssue(issue,focus=false){
  const field=issue?creationField(issue.key):null;
  if(invalidCreationField&&invalidCreationField!==field){
   invalidCreationField.removeAttribute('aria-invalid');
   invalidCreationField.removeAttribute('aria-describedby');
  }
  invalidCreationField=field;
  if(field){
   if(createWarning.previousElementSibling!==field.closest('label'))field.closest('label').after(createWarning);
   field.setAttribute('aria-invalid','true');
   field.setAttribute('aria-describedby',createWarning.id);
  }
  showSettingWarning(createWarning,issue?.message??'');
  if(focus)field?.focus();
 }
 const recheckCreationIssue=()=>{
  if(!createWarning.hidden)showCreationIssue(serverField.value.trim()?null:settingIssue(modeSelect.value,readCreationRule));
 };
 for(const event of ['input','change'])create.addEventListener(event,recheckCreationIssue);
 const closeLocalRoomSettings=()=>{localEditor.open=false;resetSwap();$('#localRoomMapPanel').open=true;setLocalRoomSettings(localRoom,null);};
 new MutationObserver(()=>{
  if(!localRoom.hidden||!getLocalRoomSettings(localRoom))return;
  closeLocalRoomSettings();document.dispatchEvent(new Event('xtank-local-room-layout'));
 }).observe(localRoom,{attributes:true,attributeFilter:['hidden']});
 let refreshLocalRoom=()=>{};
 const draftValues=()=>Object.fromEntries(fieldSpecs.filter(({draft})=>!draft.disabled).map(({key,draft})=>[key,draft.value]));
 function validateDraft(){
  const selected=getLocalRoomSettings(localRoom),draft=draftValues();
  const message=selected?settingIssue(selected.mode,key=>draft[key])?.message??'':'';
  showSettingWarning(settingWarning,message);return !message;
 }
 editorFields.addEventListener('input',validateDraft);
 editorSummary.onclick=event=>{
  event.preventDefault();
  const selected=getLocalRoomSettings(localRoom);
  if(!selected)return;
  if(localEditor.open){
   localEditor.open=false;
  }else{
   for(const {key,applies,draft,label} of fieldSpecs){
    draft.value=selected[key];draft.disabled=label.hidden=!applies(selected.mode);
   }
   validateDraft();
   localEditor.open=true;
  }
  refreshLocalRoom();
 };
 $('#localSettingCancel').onclick=()=>{localEditor.open=false;editorSummary.focus();refreshLocalRoom();};
 editorForm.onsubmit=event=>{
  event.preventDefault();const selected=getLocalRoomSettings(localRoom);
  if(localRoom.hidden||!localEditor.open||!selected||!validateDraft())return;
  setLocalRoomSettings(localRoom,{...selected,...draftValues()});
  localEditor.open=false;editorSummary.focus();
  refreshLocalRoom();document.dispatchEvent(new Event('xtank-local-room-layout'));
 };
 const switchView=name=>{battle.hidden=name!=='battle';settings.hidden=name!=='settings';side.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('selected',b.dataset.view===name));};
 const leaveLocalRoom=()=>{localRoom.hidden=true;closeLocalRoomSettings();start.disabled=!$('#startupWarning').hidden;document.dispatchEvent(new Event('xtank-local-room-layout'));};
 side.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>switchView(b.dataset.view));
 $('#lobbyGameSettings').onclick=()=>switchView('settings');
 const syncModeCards=()=>modes.querySelectorAll('[data-mode]').forEach(b=>{const selected=b.dataset.mode===$('#modeSelect').value;b.classList.toggle('is-active',selected);b.setAttribute('aria-pressed',String(selected));});
 $('#modeSelect').addEventListener('change',syncModeCards);syncModeCards();
 modes.querySelectorAll('[data-mode]').forEach(button=>button.onclick=()=>{const select=$('#modeSelect');select.value=button.dataset.mode;select.dispatchEvent(new Event('change',{bubbles:true}));});
 $('#lobbyCreateToggle').onclick=()=>{leaveLocalRoom();create.hidden=false;create.scrollIntoView({block:'nearest'});};$('#lobbyCreateClose').onclick=()=>{showCreationIssue(null);create.hidden=true;};
 $('#localRoomBack').onclick=()=>{leaveLocalRoom();create.hidden=true;};
 $('#makeRoomButton').addEventListener('click',event=>{if($('#serverAddress').value.trim())return;event.preventDefault();event.stopImmediatePropagation();const v=window.xtankAccount?.getActiveVehicle?.()||(window.xtankAccount?.isQaGuest?.()?{name:$('#playerName').value.trim()||'遊客',tank_id:$('#tankSelect').value}:null);if(!v)return;const count=Number(cap.value),mode=$('#modeSelect').value;
 const issue=settingIssue(mode,readCreationRule);
 showCreationIssue(issue,true);
 if(issue)return;
 const settings={capacity:count,mode,teamCount:Number($('#roomTeamCount').value),
  ...Object.fromEntries(fieldSpecs.map(({key})=>[key,readCreationRule(key)])),
  roomName:$('#roomName').value.trim()||v.name+' 的房間',playerName:v.name,tankKind:v.tank_id};
 setLocalRoomSettings(localRoom,settings);
 const teamLimit=mode==='FLAG_HOLD'?2:Math.max(2,Math.min(count,settings.teamCount));
 const colors=document.createElement('div');colors.className='local-team-colors';colors.setAttribute('aria-label','隊伍顏色');
 if(mode!=='FFA'){
  for(let i=0;i<teamLimit;i++){
   const label=document.createElement('label');label.textContent='第 '+(i+1)+' 隊 ';
   const input=document.createElement('input');input.type='color';input.value=colorHex(TEAM_COLORS[i]);input.dataset.teamColor=String(i);
   label.append(input);colors.append(label);
  }
  colors.addEventListener('input',()=>{
   const current=getLocalRoomSettings(localRoom);if(!current)return;
   setLocalRoomSettings(localRoom,{...current,teamColors:[...colors.querySelectorAll('input')].map(c=>c.value)});
   document.dispatchEvent(new Event('xtank-local-room-layout'));
  });
 }
  const roster=localRoomRoster(settings);resetSwap(mode==='FFA'?[]:roster);
  $('#localRoomSeats').replaceChildren(colors,...roster.map(seat=>{
  const row=document.createElement('div');row.className='local-seat';
  const name=document.createElement('strong');name.textContent=seat.name;
  if(seat.isHuman)name.dataset.localPilot='';
  row.append(name);
  if(!seat.isHuman){
   const tankLabel=document.createElement('label');tankLabel.textContent='AI 坦克：';
   const tankSelect=document.createElement('select');tankSelect.dataset.localTank=String(seat.seat);
   tankSelect.setAttribute('aria-label','第 '+seat.seat+' 席 AI 坦克');
   for(const kind of LOCAL_TANK_KINDS){const opt=document.createElement('option');opt.value=kind;opt.textContent=kind+'-TANK';tankSelect.append(opt);}
   tankSelect.value=seat.tankKind;tankLabel.append(tankSelect);row.append(tankLabel);
  }
  if(seat.team===null){const free=document.createElement('span');free.textContent='自由混戰';row.append(free);return row;}
  const label=document.createElement('label');label.textContent='分配隊伍：';
  const select=document.createElement('select');select.dataset.localTeam=String(seat.seat);
  select.setAttribute('aria-label','第 '+seat.seat+' 席隊伍');
  for(let index=0;index<teamLimit;index++){
   const opt=document.createElement('option');opt.value=String(index);
   opt.textContent=localRoomTeamName(mode,index);
   select.append(opt);
  }
  select.value=String(seat.team);label.append(select);row.append(label);
  return row;
 }));
 refreshLocalRoom=()=>{
  const selected=getLocalRoomSettings(localRoom);
  if(!selected)return;
  $('#localRoomSeats [data-local-pilot]').textContent=selected.playerName+'（你） · '+selected.tankKind+'-TANK';
  const invalid=settingIssue(mode,key=>selected[key])?.message??'';
  showSettingWarning(badSettings,invalid);
  $('#localRoomInfo').textContent=selected.roomName+' · '+(invalid?'調整設定後即可開戰':localRoomSummary({
   ...selected,mapName:MAPS[selected.mapId]?.name||'戰場'
  })+' · '+(selected.ruleClass==='standard'?'標準競技房':'經典成長房'));
  const formation=localRoomFormation(draftTeams(),selected);
  teamPlanner.hidden=false;
  teamCapacity.hidden=mode==='FFA';swapPanel.hidden=mode==='FFA';teamWarning.hidden=mode==='FFA';
  teamCapacity.replaceChildren(...formation.rows.map(row=>{
   const li=document.createElement('li');li.dataset.team=row.team;
   if(row.own)li.dataset.ownTeam='';
   if(!row.count)li.dataset.teamIssue='';
   const title=document.createElement('strong');title.textContent=row.name+(row.own?'（我方）':'');
   const count=document.createElement('span');count.textContent=row.count+' 台';
   li.append(title,count);return li;
  }));
  teamWarning.textContent=formation.error||'分隊完成；開戰會套用這份佈陣。';
  teamWarning.classList.toggle('has-issue',Boolean(formation.error));
  updateSwapControls(formation);
  start.disabled=Boolean(invalid||formation.error)||localEditor.open||!$('#startupWarning').hidden;
 };
 teamSelectors().forEach(select=>select.addEventListener('change',()=>{swapMessage.textContent='';refreshLocalRoom();}));
 refreshLocalRoom();create.hidden=true;localRoom.hidden=false;document.dispatchEvent(new Event('xtank-local-room-layout'));localRoom.scrollIntoView({block:'nearest'});},true);
 new MutationObserver(()=>{if(!room.hidden){create.hidden=true;leaveLocalRoom();room.scrollIntoView({block:'nearest'});}}).observe(room,{attributes:true,attributeFilter:['hidden']});
 const syncIdentity=()=>{
  const v=window.xtankAccount?.getActiveVehicle?.();
  if(v){const nickname=window.xtankAccount.getNickname();$('#lobbyVehicleName').textContent=v.tank_id+'-TANK · Lv. '+(v.level||1);$('#lobbyIdentity').textContent=nickname||v.name||'玩家';$('#tankTypeField').hidden=true;}
  else if(window.xtankAccount?.isQaGuest?.()){
   $('#lobbyVehicleName').textContent=($('#tankSelect').value||'X')+'-TANK · 遊客練習';
   $('#lobbyIdentity').textContent='遊客（正式進度不保存）';$('#tankTypeField').hidden=false;
  }else return false;
  return true;
 };
 const sync=()=>{if(syncIdentity()){switchView('battle');create.hidden=true;leaveLocalRoom();}};
 document.addEventListener('xtank-vehicle-entered',sync);
 document.addEventListener('xtank-guest-entered',sync);
 $('#tankSelect').addEventListener('change',event=>{
  if(!window.xtankAccount?.isQaGuest?.())return;
  syncIdentity();
  const selected=localRoom.hidden?null:getLocalRoomSettings(localRoom);
  const kind=event.currentTarget.value;
  if(!selected||selected.tankKind===kind||!LOCAL_TANK_KINDS.includes(kind))return;
  // Change only the pilot of this AI room. The existing DOM keeps all AI,
  // team, color and uncommitted settings selections in place.
  setLocalRoomSettings(localRoom,{...selected,tankKind:kind});
  refreshLocalRoom();
 });
 sync();

}
