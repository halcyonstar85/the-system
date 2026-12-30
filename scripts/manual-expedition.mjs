import {updateZone} from "./dungeon-edit.mjs";
import {chooseMapPlacement} from "./map-placement.mjs";
import {manualExpedition,roomRegion,trackedTokenIds,updateManualRoom,removeManualRoom} from "./manual-expedition-model.mjs";
import {DUNGEON_TYPES,dungeonRoot} from "./dungeon-tracker-state.mjs";
import {roomAtPoint,tokenOrigin} from "./dungeon-turn-rules.mjs";

const ID="the-system", FLAG="expedition";
const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[char]));
const input=(name,value="",max=160)=>'<input type="text" name="'+name+'" value="'+esc(value)+'" maxlength="'+max+'">';
const notes=(name,value="")=>'<textarea name="'+name+'" rows="3">'+esc(value)+'</textarea>';
const field=(label,control)=>'<label class="ts-exp-editor-field"><span>'+esc(label)+'</span>'+control+'</label>';
const check=(label,name,checked,value="on")=>'<label class="ts-exp-editor-check"><input type="checkbox" name="'+name+'" value="'+esc(value)+'" '+(checked?"checked":"")+'> '+esc(label)+'</label>';
const select=(name,options,selected)=>'<select name="'+name+'">'+options.map(([value,label])=>'<option value="'+esc(value)+'" '+(value===selected?"selected":"")+'>'+esc(label)+'</option>').join("")+'</select>';
const ids=(form,name)=>new FormData(form).getAll(name);
const value=(form,name)=>form.elements.namedItem(name).value.trim();
const flagPath="flags."+ID+"."+FLAG+".";

async function save(journal, changes) {
 await journal.update(Object.fromEntries(Object.entries(changes).map(([key,value])=>[flagPath+key,value])));
}

export async function attachManualExpedition(scene) {
 const linkedId=scene.getFlag(ID,"expeditionJournal"), linked=game.journal.get(linkedId);
 if(linked?.getFlag(ID,FLAG)?.sceneId===scene.id)return linked;
 // Recover a journal whose creation succeeded before its scene link could be saved.
 let journal=[...game.journal].find(entry=>{
  const plan=entry.getFlag(ID,FLAG);
  return plan?.manualMap&&plan.sceneId===scene.id;
 });
 if(!journal){
  const plan=manualExpedition(scene,foundry.utils.randomID());
  journal=await JournalEntry.create({name:"GM Expedition · "+plan.name,
   ownership:{default:CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE},flags:{[ID]:{[FLAG]:plan}}});
 }
 if(!journal)throw Error("Could not create the expedition journal.");
 await scene.setFlag(ID,"expeditionJournal",journal.id);
 return journal;
}

export async function configureExpedition(journal, plan, scene, dialog) {
 const config=plan.tracker??{},root=dungeonRoot(journal);
 const chars=[...scene.tokens].filter(t=>!t.hidden&&t.actor?.type==="character"&&!t.actor.getFlag(ID,"draft"));
 const actors=plan.manualMap?'<fieldset><legend>Party on this scene</legend>'+
  check("Use all visible character tokens","allParty",plan.partyTokenIds==null)+
  (chars.length?'<div class="ts-exp-editor-options">'+chars.map(t=>check(t.name,"party",plan.partyTokenIds?.includes(t.id),t.id)).join("")+'</div>':'<p>Place character tokens on this scene to select a party.</p>')+'</fieldset>':"";
 const result=await dialog("Dungeon Setup",
  field("Dungeon name",input("name",plan.name))+field("Dungeon type",select("dungeonType",DUNGEON_TYPES,plan.dungeonType??"dungeon"))+field("Adventure brief",notes("brief",plan.brief))+
  field("GM overview",notes("overview",plan.overview))+field("Omen",notes("omen",plan.omen))+field("Rewards",notes("rewards",plan.rewards))+
  '<details><summary>Turn Options</summary>'+
  field("Marching order (front to back)",input("marchingOrder",config.marchingOrder??"",400))+
  field("Exploration pace",input("pace",config.pace??"",80))+
  field("Encounter table (one result per line)",notes("encounters",config.encounters?.join("\n")??""))+
  check("Automatically move patrols and apexes on this map","autoMove",config.autoMove!==false)+
  check("Run turns manually (skip encounter checks)","manualTurns",!!config.manualTurns)+
  check("GM resolves Search / Nature Survey","manualSearch",!!config.manualSearch)+
  check("Prompt before advancing with unready characters","confirmUnready",config.confirmUnready===true)+
  check(game.i18n.localize("THE_SYSTEM.DungeonTurn.HoldSetting"),"holdRooms",config.holdRooms===true)+
  check("Advance Foundry world time by 10 minutes each turn","worldClock",!!config.worldClock)+"</details>"+actors,
  [{action:"save",label:"Save Setup",callback:(_event,button)=>{
   const form=button.form;
   return {name:value(form,"name"),dungeonType:value(form,"dungeonType"),brief:value(form,"brief"),overview:value(form,"overview"),omen:value(form,"omen"),rewards:value(form,"rewards"),
    tracker:{autoMove:form.elements.autoMove.checked,manualTurns:form.elements.manualTurns.checked,manualSearch:form.elements.manualSearch.checked,
     confirmUnready:form.elements.confirmUnready.checked,holdRooms:form.elements.holdRooms.checked,worldClock:form.elements.worldClock.checked,
     marchingOrder:value(form,"marchingOrder"),pace:value(form,"pace"),encounters:value(form,"encounters").split("\n").map(line=>line.trim()).filter(Boolean)},
    ...(plan.manualMap?{partyTokenIds:form.elements.allParty.checked?null:ids(form,"party")}: {})};
  }}],520);
 if(!result)return;
 if(!result.name)throw Error("Enter an adventure name.");
 const {name,dungeonType,tracker,...local}=result;
 if (root.id===journal.id) await save(journal,result);
 else {
  const {manualSearch,encounters,autoMove,...shared}=tracker;
  await save(root,{name,dungeonType,tracker:{...root.getFlag(ID,FLAG).tracker,...shared}});
  await save(journal,{...local,tracker:{...journal.getFlag(ID,FLAG).tracker,manualSearch,encounters,autoMove}});
 }
}

export function journalRoomFields(doc){
 const keys=new Map(Object.entries({"Read aloud":"text","Physical features & map dressing":"features","What is happening - GM only":"gm","Running this area":"actions","NPC dialogue":"dialogue","Checks & consequences":"checks","Outcomes & alternatives":"outcomes","Room objectives":"objectives","Traps and hazards":"hazards","Secrets and discoveries":"secrets","Treasure and rewards":"treasure"}));
 const fields={};
 for(const heading of doc.querySelectorAll("h3")){
  const key=keys.get(heading.textContent.trim().replace(/[\u2013\u2014]/g,"-"));
  if(!key)continue;
  const lines=[];
  for(let el=heading.nextElementSibling;el&&!/^H[1-3]$/.test(el.tagName);el=el.nextElementSibling){
   for(const br of el.querySelectorAll("br"))br.replaceWith("\n");
   lines.push(el.textContent.trim());
  }
  fields[key]=lines.join("\n");
 }
 return fields;
}

export async function editManualRoom(journal, plan, scene, dialog, id=null, drawn=null, redraw=false, journalText=null) {
 const gridRoom=!plan.manualMap;
 const original=plan.layout.rooms.find(r=>r.id===id);
 const extras={hazards:"Traps and hazards",secrets:"Secrets and discoveries",treasure:"Treasure and rewards",objectives:"Room objectives",features:"Physical features",actions:"Running this area",dialogue:"NPC dialogue",outcomes:"Outcomes and alternatives"};
 if(redraw||gridRoom&&id==null){
  if(canvas.scene?.id!==scene.id)await scene.view();
  const levelId=canvas.level?.id;
  const box=await chooseMapPlacement(scene,{rectangle:true,name:"room"});
  if(!box)return null;
  drawn={...box,levelId};
 }
 const grid=plan.grid??{size:100,x:0,y:0};
 const zone=gridRoom&&drawn?{x:Math.round((drawn.x-grid.x)/grid.size),y:Math.round((drawn.y-grid.y)/grid.size),w:Math.round(drawn.width/grid.size),h:Math.round(drawn.height/grid.size),elevation:original?.elevation??""}:original;
 const savedRoom=plan.rooms.find(row=>row.id===id);
 const room=journalText?{...savedRoom,...journalText}:savedRoom;
 const page=room&&!drawn&&!journalText&&[...journal.pages??[]].find(p=>p.name.startsWith(id+" ")&&p.text?.content);
 const used=new Set(plan.rooms.filter(row=>row.id!==id).map(row=>row.regionId));
 const available=[...scene.regions].filter(region=>region.area>0&&!used.has(region.id));
 if(!gridRoom&&!drawn&&!available.length)throw Error("Draw a room on the map, or add an unassigned Scene Region first.");
 const connections=plan.rooms.filter(other=>other.id!==id).map(other=>{
  const linked=plan.layout.paths.some(path=>path.a===id&&path.b===other.id||path.b===id&&path.a===other.id);
  return check(other.name,"connection",linked,other.id);
 }).join("");
 const result=await dialog(room?"Edit Room":"Add Room",
  (journalText?"<p>Review the journal sections below. Save Room applies them to the tracker.</p>":page?"<p>Load Journal Text replaces unsaved edits with matching journal sections for review.</p>":"")+
  (gridRoom?["x","y","w","h","elevation"].map((k,i)=>field(["Grid X","Grid Y","Width in squares","Height in squares","Elevation"][i],input("zone"+k,zone[k]??0))).join(""):drawn?"":field("Scene Region",select("region",[["","Select a region"],...available.map(region=>[region.id,region.name])],room?.regionId)))+
  field("Room name",input("name",room?.name??""))+field("Read aloud",notes("text",room?.text))+
  field("GM notes",notes("gm",room?.gm))+field("Checks and consequences",notes("checks",room?.checks))+
  Object.entries(extras).map(([k,label])=>field(label,notes(k,room?.[k]))).join("")+
  check("Suitable for setting up camp","safe",!!room?.safe)+
  check("Camp starts secured","secured",!!room?.secured)+
  (connections?'<fieldset><legend>Connected rooms</legend><div class="ts-exp-editor-options">'+connections+'</div></fieldset>':""),
  [{action:"save",label:"Save Room",callback:(_event,button)=>{
   const form=button.form,regionId=gridRoom||drawn?null:value(form,"region"),region=scene.regions.get(regionId);
   return {...Object.fromEntries(Object.keys(extras).map(k=>[k,value(form,k)])),
    ...(gridRoom?{zone:Object.fromEntries(["x","y","w","h","elevation"].map(k=>[k,k==="elevation"&&!value(form,"zone"+k)?null:Number(value(form,"zone"+k))]))}:{regionId}),name:value(form,"name")||region?.name||"",text:value(form,"text"),gm:value(form,"gm"),
    checks:value(form,"checks"),safe:form.elements.safe.checked,secured:form.elements.safe.checked&&form.elements.secured.checked,connections:ids(form,"connection").map(Number)};
  }},...(page?[{action:"load",label:"Load Journal Text",callback:()=>"load"}]:[])],600);
 if(result==="load"){
  const fields=journalRoomFields(new DOMParser().parseFromString(page.text.content,"text/html"));
  if(!Object.keys(fields).length)throw Error("No matching room headings found in this journal page.");
  return editManualRoom(journal,plan,scene,dialog,id,null,false,fields);
 }
 if(!result)return null;
 if(gridRoom){
  if(!result.name)throw Error("Enter a room name.");
  const current=journal.getFlag(ID,FLAG);
  const key=id??Math.max(current.nextRoomId??1,...current.rooms.map(r=>r.id+1));
  if(room&&!current.rooms.some(r=>r.id===id))throw Error("Room was removed.");
  const layout=updateZone(current,key,result,result.zone);
  const {connections,zone:bounds,...fields}=result;
  const row={...room,...fields,id:key,elevation:bounds.elevation};
  const rooms=room?current.rooms.map(r=>r.id===key?row:r):[...current.rooms,row];
  await save(journal,{rooms,layout,nextRoomId:Math.max(key+1,current.nextRoomId??1,...rooms.map(r=>r.id+1))});
  return key;
 }
 let created;
 if(drawn&&room){
  if(!result.name||canvas.scene?.id!==scene.id||canvas.level?.id!==drawn.levelId)throw Error("Enter a name and stay on the selected floor.");
  const region=roomRegion(scene,room);
  if(!region||region.behaviors?.size)throw Error("Use Edit Shape for Regions with behaviors, or reconnect the room.");
  const {levelId,...bounds}=drawn;
  await region.update({levels:levelId?[levelId]:[],shapes:[{type:"rectangle",anchorX:0,anchorY:0,...bounds}]});
  result.regionId=region.id;
 }else if(drawn){
  if(!result.name)throw Error("Enter a room name.");
  if(canvas.scene?.id!==scene.id||canvas.level?.id!==drawn.levelId)throw Error("Return to the floor where you drew the room.");
  const {levelId, ...bounds}=drawn;
  [created]=await scene.createEmbeddedDocuments("Region",[{name:result.name,visibility:CONST.REGION_VISIBILITY.LAYER,
   levels:levelId?[levelId]:[],shapes:[{type:"rectangle",anchorX:0,anchorY:0,...bounds}]}]);
  if(!created)throw Error("The room Region could not be created.");
  result.regionId=created.id;
 }else if(!roomRegion(scene,result))throw Error("Select an existing Region with an enclosed area.");
 try{
  const current=journal.getFlag(ID,FLAG);
  const changes=updateManualRoom(current,id,result);
  await save(journal,changes);
  return id??changes.rooms.at(-1).id;
 }catch(error){
  if(created)await created.delete().catch(cleanup=>console.error(ID,"Remove unlinked room Region",cleanup));
  throw error;
 }
}

export async function drawManualRoom(journal, plan, scene, dialog) {
 if(canvas.scene?.id!==scene.id)await scene.view();
 const levelId=canvas.level?.id;
 const bounds=await chooseMapPlacement(scene,{rectangle:true,name:"room"});
 if(!bounds)return null;
 return editManualRoom(journal,plan,scene,dialog,null,{...bounds,levelId});
}

export async function unlinkManualRoom(journal, plan, id) {
 const room=plan.rooms.find(r=>r.id===id);
 if(!room)return;
 const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"Remove "+room.name+" from Tracker"},
  content:"<p>Remove the room notes, connections, and completion marker from the tracker? Placed tokens, notes and map assets will remain.</p>",rejectClose:false});
 if(ok)await save(journal,removeManualRoom(journal.getFlag(ID,FLAG),id));
}

export async function locateManualRoom(scene, room) {
 const region=roomRegion(scene,room);
 if(!region)throw Error("This room needs a valid Scene Region.");
 const levels=[...region.levels],level=levels.includes(canvas.level?.id)?canvas.level.id:levels[0];
 if(canvas.scene?.id!==scene.id||level&&level!==canvas.level?.id)await scene.view(level?{level}:{});
 const {x,y,width,height}=region.bounds;
 await canvas.animatePan({x:x+width/2,y:y+height/2});
}

export function manualMapHTML(scene, plan, roomId) {
 const room=plan.rooms.find(row=>row.id===roomId);
 const region=roomRegion(scene,room);
 const location=region?[...region.levels].map(id=>scene.levels.get(id)?.name).filter(Boolean).join(", "):"";
 const party=trackedTokenIds(plan,scene);
 const count=room?[...scene.tokens].filter(token=>!token.hidden&&token.actor?.type==="character"&&!token.actor.getFlag(ID,"draft")&&
  (!party||party.includes(token.id))&&roomAtPoint(plan,tokenOrigin(token,plan),scene)===room.id).length:0;
 return '<div class="ts-exp-event"><strong>'+esc(room?.name??"Rooms")+'</strong>'+
  (room?'<p>'+esc(region?([location,room.safe?"Camp area":"",count+" visible party token"+(count===1?"":"s")].filter(Boolean).join(" · ")):"Region missing or empty. Use Edit Room to reconnect it.")+'</p>':
   '<p>Draw a room on the map or link an existing Scene Region.</p>')+'</div>';
}

export async function configureManualObjectives(journal, plan, dialog) {
 const rows=plan.objectives;
 const result=await dialog("Dungeon Objectives",rows.map((objective,i)=>
  '<div class="ts-exp-objective-line">'+field("Objective "+(i+1),input("text-"+i,objective.text,300))+
  check("Complete","done-"+i,!!plan.objectiveState[objective.id])+check("Remove","remove-"+i,false)+'</div>').join("")+
  field("New objective",input("newObjective","",300)),
  [{action:"save",label:"Save Objectives",callback:(_event,button)=>{
   const form=button.form,next=rows.map((objective,i)=>({...objective,text:value(form,"text-"+i),
    done:form.elements["done-"+i].checked,remove:form.elements["remove-"+i].checked}));
   const text=value(form,"newObjective");
   if(text)next.push({id:foundry.utils.randomID(),text,done:false,remove:false});
   return next;
  }}],570);
 if(!result)return;
 const kept=result.filter(row=>!row.remove);
 if(kept.some(row=>!row.text))throw Error("Enter objective text or check Remove.");
 const removed=result.filter(row=>row.remove);
 if(removed.length&&!await foundry.applications.api.DialogV2.confirm({window:{title:"Remove Objectives"},
  content:"<p>Remove "+removed.length+" objective"+(removed.length===1?"":"s")+" from the tracker?</p>",rejectClose:false}))return;
 const state=Object.fromEntries(kept.map(row=>[row.id,row.done]));
 // A dotted deletion clears removed keys in Foundry's object-merge updates.
 for(const row of removed)state["-="+row.id]=null;
 await save(journal,{objectives:kept.map(({id,text})=>({id,text})),objectiveState:state});
}

export async function addMapRegions(journal, scene, dialog) {
 const plan = journal.getFlag(ID,FLAG);
 const assigned = new Set(plan.rooms.map(room=>room.regionId));
 const available = [...scene.regions].filter(region=>region.area>0&&!assigned.has(region.id));
 if (!available.length) throw Error("There are no unlinked map regions.");
 const selected = await dialog("Use Map Regions",
  '<div class="ts-exp-editor-options">'+available.map(region=>check(region.name,"region",!region.behaviors?.size,region.id)).join("")+'</div>',
  [{action:"save",label:"Add Rooms",callback:(_event,button)=>ids(button.form,"region")}],500);
 if (!selected?.length) return;
 const draft = {...journal.getFlag(ID,FLAG)};
 for (const id of selected) {
  const region = roomRegion(scene,{regionId:id});
  if (region && !draft.rooms.some(room=>room.regionId===id)) {
   Object.assign(draft,updateManualRoom(draft,null,{regionId:id,name:region.name,text:"",gm:"",checks:"",safe:false}));
  }
 }
 await save(journal,{rooms:draft.rooms,layout:draft.layout,partyRoom:draft.partyRoom,nextRoomId:draft.nextRoomId});
}

export async function configureApexRoster(journal, plan, scene, dialog, roster) {
 const apex = new Map(roster.map(row=>[row.token.id,row]));
 const tokens = [...scene.tokens].filter(token=>token.actor?.type==="npc");
 if (!tokens.length) throw Error("Place creatures on this scene to add them to the roster.");
 const result = await dialog("Apex & Patrol Roster",
  tokens.map((token,index)=>{
   const row = apex.get(token.id);
   return '<div class="ts-exp-roster-editor">'+field(token.name,select("role-"+index,
    [["","Off roster"],["apex","Apex"],["patrol","Patrol"]],row?.role??""))+
    field("Faction",input("faction-"+index,row?.faction??"",60))+'</div>';
  }).join(""),
  [{action:"save",label:"Save Roster",callback:(_event,button)=>tokens.flatMap((token,index)=>{
   const role = value(button.form,"role-"+index);
   return role?[{tokenId:token.id,role,faction:value(button.form,"faction-"+index)}]:[];
  })}],540);
 if (!result) return;
 const selected=new Map(result.map(row=>[row.tokenId,row]));
 const updates=tokens.map(token=>{
  const row=selected.get(token.id),current=token.getFlag(ID,"dungeonRoster");
  const flag=row?{role:row.role,faction:row.faction}:null;
  return {_id:token.id,current,flag};
 }).filter(({current,flag})=>JSON.stringify(current??null)!==JSON.stringify(flag));
 if(updates.length)await scene.updateEmbeddedDocuments("Token",updates.map(({_id,flag})=>({_id,["flags."+ID+".dungeonRoster"]:flag})));
 await save(journal,{apexRoster:result,excludedPatrols:tokens.filter(t=>!selected.has(t.id)).map(t=>t.id)});
}
