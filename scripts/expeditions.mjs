import {bindChart,fitMap,roomTargets} from "./tracker-chart.mjs";
import {syncCamps} from "./camp-tiles.mjs";
import {dungeonTick,effectRows,endTracked,manualClock} from "./timed-effects.mjs";
import {displayTime} from "./effect-clock.mjs";
import {adventureFolder,folderPath,withRoster,storedPlan} from "./dungeon-edit.mjs";
import {PUZZLE_TYPES} from "./puzzle-engine.mjs";
import {PUZZLE_MAP_MARKER} from "./puzzle-presentation.mjs";
import {makeMap,checkMapPlan,bundledCreatures} from "./map-maker.mjs";
import {orderedLevels,chooseExportLevels,assembleAdventurePackage,downloadAdventurePackage} from "./adventure-package.mjs";

import {useCreatureAvatar} from "./creature-art.mjs";
import {registerWindow,raiseWindow,windowViewport,clampWindowPosition} from "./window-manager.mjs";
import {activityRoll,drawActivity} from "./expedition-activity.mjs";
import {dungeonReadyRows,dungeonReadyHTML,bindDungeonControls,beginDungeonAdvance,endDungeonAdvance,syncDungeonTurn} from "./dungeon-turn-actions.mjs";
import {DUNGEON_ACTIONS,actionText,roomAtPoint,tokenOrigin} from "./dungeon-turn-rules.mjs";
import {findExpeditionRoute,findImportedExpeditionRoute,expeditionDestinationFree} from "./expedition-movement.mjs";
import {ROOM_GUIDES} from "./expedition-room-guides.mjs";

import {SCHEMA,validateAdventure} from "./expedition-import-format.mjs";
import {partyMembers} from "./party-model.mjs";
import {catalog,professionState} from "./professions.mjs";
import {rankOf} from "./profession-data.mjs";
import {ioLocationOptions} from "./io-fishing.mjs";
import {defaultTackle} from "./fishing-equipment.mjs";
import {makeNode} from "./botanical-nodes.mjs";
import {NODE_ART,botanicalMarker,markerTileDefaults} from "./resource-node-art.mjs";
import {miningNodeMaterial} from "./mining-talents.mjs";
import {materialLevel,rankForMaterialLevel} from "./harvesting-foundation.mjs";
import {ROLE_FLAG} from "./progression-loot.mjs";
import {createExpeditionQuest,issueExpeditionQuest,updateExpeditionObjective,expeditionObjectiveProgress,OBJECTIVE_STATES} from "./quests.mjs";
import {attachManualExpedition,configureExpedition,editManualRoom,drawManualRoom,unlinkManualRoom,locateManualRoom,manualMapHTML,configureManualObjectives,addMapRegions,configureApexRoster} from "./manual-expedition.mjs";
import {dungeonRoot,dungeonMembers,dungeonPlanForJournal,dungeonUsesEncounterCheck,saveDungeonClock,writeDungeonTurn,linkDungeonScene,
 DUNGEON_TYPES,checkDungeonEncounter,dungeonCamp,campRestProgress,effectTurnsLeft} from "./dungeon-tracker-state.mjs";
import {dungeonRoster,encountersInRoom,rosterContacts,rosterHTML,openingHTML} from "./dungeon-tracker-ui.mjs";
import {roomRegion} from "./manual-expedition-model.mjs";

const ID="the-system", FLAG="expedition", G=100, W=58,H=34;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const roll=(n=6)=>1+Math.floor(Math.random()*n),pick=a=>a[Math.floor(Math.random()*a.length)];
const gm=()=>{if(!game.user.isGM||game.users.activeGM&&game.users.activeGM.id!==game.user.id)throw Error("Use the active GM.");};
const uid=()=>foundry.utils.randomID();
const XP={0:10,.125:25,.25:50,.5:100,1:200,2:450,3:700,4:1100,5:1800,6:2300,7:2900,8:3900,9:5000,10:5900,11:7200,12:8400,13:10000,14:11500,15:13000,16:15000,17:18000,18:20000,19:22000,20:25000,21:33000,22:41000,23:50000,24:62000,25:75000,26:90000,27:105000,28:120000,29:135000,30:155000};
const TH=[[25,50,75,100],[50,100,150,200],[75,150,225,400],[125,250,375,500],[250,500,750,1100],[300,600,900,1400],[350,750,1100,1700],[450,900,1400,2100],[550,1100,1600,2400],[600,1200,1900,2800],[800,1600,2400,3600],[1000,2000,3000,4500],[1100,2200,3400,5100],[1250,2500,3800,5700],[1400,2800,4300,6400],[1600,3200,4800,7200],[2000,3900,5900,8800],[2100,4200,6300,9500],[2400,4900,7300,10900],[2800,5700,8500,12700]];
function roster(){
 const folder=game.settings.get(ID,"partyFolder");
 const configured=partyMembers(game.actors,game.folders,folder);
 if(configured.length)return configured;
 const current=[...new Map([...canvas?.scene?.tokens??[]].filter(t=>!t.hidden&&t.actor?.type==="character"&&!t.actor.getFlag(ID,"draft")).map(t=>[t.actor.uuid,t.actor])).values()];
 return current.length?current:[...new Map([...game.users].filter(u=>!u.isGM&&u.active&&u.character?.type==="character").map(u=>[u.character.uuid,u.character])).values()];
}
function level(a){const s=game.modules.get(ID).api?.gmProgressionStatus?.(a);return Math.min(20,Math.max(1,Math.floor(Number(s?.level??a.system?.details?.level??1)||1)));}
function budget(p){return [0,1,2,3].map(i=>p.reduce((n,a)=>n+TH[level(a)-1][i],0));}
function xp(c){return XP[c]??0;}
function cr(a){const raw=a.system?.details?.cr;const x=raw?.value??raw;return typeof x==="string"&&x.includes("/")?Number(x.split("/")[0])/Number(x.split("/")[1]):Number(x);}
function creatureType(a){const x=a.system?.details?.type;return String(x?.value??x??"").toLowerCase();}
function multiplier(n,party){let i=n<=1?1:n===2?2:n<=6?3:n<=10?4:n<=14?5:6;const m=[.5,1,1.5,2,2.5,3,4,5];if(party<3)i++;if(party>=6)i--;return m[i];}
export function makeLayout(mirror=false,crosslink=true){
 const rooms=[{id:1,x:2,y:12,w:9,h:10},{id:2,x:17,y:2,w:11,h:11},{id:3,x:17,y:21,w:11,h:11},{id:4,x:34,y:11,w:12,h:12},{id:5,x:50,y:13,w:6,h:8}];
 const center=r=>[r.x+Math.floor(r.w/2),r.y+Math.floor(r.h/2)];
 const paths=[[1,2,[[6,17],[14,17],[14,7],[22,7]]],[1,3,[[6,17],[14,17],[14,26],[22,26]]],[2,3,[[22,7],[30,7],[30,26],[22,26]]],[2,4,[[22,7],[40,7],[40,17]]],[3,4,[[22,26],[40,26],[40,17]]],[4,5,[[40,17],[53,17]]]].filter(([a,b])=>crosslink||a!==2||b!==3);
 const flip=([x,y])=>[x,mirror?H-1-y:y];
 const rs=rooms.map(r=>({...r,y:mirror?H-r.y-r.h:r.y}));
 const cells=new Set(),add=(x,y)=>{if(x>=0&&x<W&&y>=0&&y<H)cells.add(x+","+y);};
 for(const r of rs)for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++)add(x,y);
 for(const [, ,pts] of paths){const p=pts.map(flip);for(let j=1;j<p.length;j++){let [x,y]=p[j-1];const [tx,ty]=p[j];for(;;){for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)add(x+dx,y+dy);if(x===tx&&y===ty)break;x+=Math.sign(tx-x);y+=Math.sign(ty-y);}}}
 const walls=[];
 for(const k of cells){const [x,y]=k.split(",").map(Number);for(const [dx,dy,c] of [[0,-1,[x,y,x+1,y]],[0,1,[x,y+1,x+1,y+1]],[-1,0,[x,y,x,y+1]],[1,0,[x+1,y,x+1,y+1]]])if(!cells.has((x+dx)+","+(y+dy)))walls.push(c);}
 return {rooms:rs,paths:paths.map(([a,b,pts])=>({a,b,points:pts.map(flip)})),cells:[...cells],walls,center:rs.map(r=>({id:r.id,point:center(r)}))};
}

function roomPos(layout,id,dx=0,dy=0){const r=layout.rooms.find(r=>r.id===id);return [r.x+Math.floor(r.w/2)+dx,r.y+Math.floor(r.h/2)+dy];}
const geometry=p=>p.grid??{size:G,x:0,y:0};
function blueprint(plan,live=false,roomId=null,location=null){
 const g=geometry(plan),width=plan.layout.width??W,height=plan.layout.height??H;
 const full=plan.layout,floor=full.rooms.find(r=>r.id===roomId)?.elevation,visible=id=>floor==null||full.rooms.find(r=>r.id===id)?.elevation==null||full.rooms.find(r=>r.id===id)?.elevation===floor,rooms=full.rooms.filter(r=>visible(r.id)),l=floor==null&&!plan.imported?full:{...full,rooms,paths:full.paths.filter(p=>visible(p.a)&&visible(p.b)),cells:live?[]:[...new Set(rooms.flatMap(r=>Array.from({length:r.h},(_,y)=>Array.from({length:r.w},(_,x)=>(r.x+x)+","+(r.y+y))).flat()))],walls:[]},beat=n=>plan.beatRooms?.[n]??n,rects=live&&(floor!=null||plan.imported)?rooms.map(r=>'<rect x="'+r.x+'" y="'+r.y+'" width="'+r.w+'" height="'+r.h+'" fill="#233e51"/>').join(""):l.cells.map(k=>{const [x,y]=k.split(",");return '<rect x="'+x+'" y="'+y+'" width="1" height="1" fill="#324753"/>';}).join("");
 const outlines=floor==null&&!plan.imported?l.walls:l.rooms.flatMap(r=>[[r.x,r.y,r.x+r.w,r.y],[r.x+r.w,r.y,r.x+r.w,r.y+r.h],[r.x+r.w,r.y+r.h,r.x,r.y+r.h],[r.x,r.y+r.h,r.x,r.y]]);const lines=outlines.map(c=>'<path d="M'+c[0]+' '+c[1]+'L'+c[2]+' '+c[3]+'" stroke="#90a8b3" stroke-width=".10"/>').join("");
 const labels=live?"":l.rooms.map(r=>'<text x="'+(r.x+r.w/2)+'" y="'+(r.y+1.5)+'" text-anchor="middle" fill="#dceef4" font-size="1.0">'+r.id+'</text>').join("");
 const markers=[...plan.enemies.flatMap(e=>{const t=live?liveToken(plan,e):null;if(live&&!alive(t)||floor!=null&&(live?Number(t.elevation??0)!==floor:!visible(e.room)))return [];return [{creature:true,title:t?.name,point:t?[(t.x-g.x+t.width*g.size/2)/g.size-.5,(t.y-g.y+t.height*g.size/2)/g.size-.5]:e.point,color:e.role==="boss"?"#ed575e":e.role==="npc"?"#c9a4e8":"#e59a83",text:e.role==="boss"?"B":e.role==="npc"?"N":"E"}];}),...plan.nodes.filter(n=>visible(n.room)).map(n=>({point:n.point,color:n.kind==="mining"?"#e7bf74":n.kind==="fishing"?"#70cde2":"#68c794",text:n.kind==="mining"?"M":n.kind==="fishing"?"F":"H"})),...((plan.imported||plan.authored)?(plan.markers??[]).filter(m=>visible(m.room)).map(m=>({point:m.point,color:"#c9a4e8",text:({portal:"P",trap:"T",objective:"O",npc:"N",loot:"L",secret:"S",safe:"R"})[m.kind]})):[{point:roomPos(l,1,-3,2),color:"#79d5ea",text:"P"},{point:roomPos(l,beat(2),0,2),color:"#c9a4e8",text:"N"},{point:roomPos(l,beat(3),0,2),color:"#edb16a",text:"T"},{point:roomPos(l,beat(4),0,3),color:"#79d5ea",text:"O"},{point:roomPos(l,beat(5),0,1),color:"#f0d56c",text:"L"}]),...((plan.imported||plan.authored)&&plan.puzzle&&visible(plan.puzzle.room)?[{point:plan.puzzle.point,color:"#79d5ea",text:"O"}]:[])];
 const center=id=>{const r=l.rooms.find(r=>r.id===id);return r?[r.x+r.w/2,r.y+r.h/2]:null;};
 const path=p=>'<polyline points="'+p.points.map(([x,y])=>(x+.5)+","+(y+.5)).join(" ")+'" fill="none" stroke="#58717e" stroke-width=".8" stroke-linejoin="round" '+(p.patrol===false?'stroke-dasharray=".6 .6"':'')+'/>';
 const pending=live&&plan.pending,from=pending&&center(pending.from),to=pending&&center(pending.to);
 const arrow=from&&to?'<path d="M'+from.join(" ")+' L'+to.join(" ")+'" stroke="#e98185" stroke-width=".25" stroke-dasharray=".6 .4" fill="none" marker-end="url(#ts-apex-arrow)"/>':"";
 const party=live?[...game.scenes.get(plan.sceneId)?.tokens??[]].filter(t=>t.actor?.type==="character"&&!t.hidden&&(floor==null||Number(t.elevation)===floor)).map(t=>{const x=(t.x-g.x+t.width*g.size/2)/g.size,y=(t.y-g.y+t.height*g.size/2)/g.size;return '<circle cx="'+x+'" cy="'+y+'" r=".65" fill="none" stroke="#7ed9ee" stroke-width=".22"/><circle cx="'+x+'" cy="'+y+'" r=".22" fill="#7ed9ee"/>';}).join(""):"";
 return '<svg viewBox="0 0 '+width+' '+height+'" style="width:100%;background:#17222b;border:1px solid #47616d"><defs><marker id="ts-apex-arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0L5 2.5L0 5" fill="none" stroke="#e98185"/></marker></defs>'+(plan.sourceSceneId?l.paths.map(path).join(""):"")+rects+lines+labels+arrow+party+markers.sort((a,b)=>Number(!!a.creature)-Number(!!b.creature)).map(o=>'<g>'+(o.title?'<title>'+esc(o.title)+'</title>':'')+'<circle cx="'+(o.point[0]+.5)+'" cy="'+(o.point[1]+.5)+'" r=".48" fill="'+o.color+'"/><text x="'+(o.point[0]+.5)+'" y="'+(o.point[1]+.76)+'" text-anchor="middle" font-size=".65" fill="#101820">'+o.text+'</text></g>').join("")+(live?roomTargets(l.rooms.map(r=>({...r,name:plan.rooms.find(row=>row.id===r.id)?.name,unit:1})),roomId,location,id=>dungeonCamp(plan,id)?.secured):"")+"</svg>";
}
function detail(plan,r,{live=false}={}){
 const e=plan.enemies.filter(e=>live?alive(liveToken(plan,e))&&positionRoom(plan,liveToken(plan,e))===r.id:e.room===r.id),n=plan.nodes.filter(n=>n.room===r.id),zone=plan.layout.rooms.find(x=>x.id===r.id);
 const exits=plan.layout.paths.filter(p=>p.a===r.id||p.b===r.id).map(p=>p.a===r.id?p.b:p.a).map(id=>{const destination=plan.rooms.find(r=>r.id===id);return "Room "+id+(destination?" — "+destination.name:"");});
 const section=(title,value)=>value?'<h3 style="font-size:1em;margin:1em 0 .3em">'+esc(title)+'</h3><p style="white-space:pre-line;margin:.25em 0 .8em">'+esc(value)+'</p>':"";
 const groups=new Map();for(const enemy of e){const label=(enemy.label||enemy.name)+(enemy.role==="boss"?" (apex)":enemy.role==="npc"?" (NPC)":"");groups.set(label,(groups.get(label)||0)+1);}
 const resources=n.map(n=>n.name+" · "+(n.kind==="botanical"?"Harvesting":n.kind==="mining"?"Mining":"Fishing")+" rank "+(n.data.rank??1)+" · "+n.data.uses+" shared attempts");
 const config=plan.puzzle?.room===r.id?plan.puzzle:null;const authored=(plan.challenges??[]).filter(x=>x.room===r.id).map(x=>x.name+" — "+x.prompt+"\nGM solution: "+x.order.map(i=>x.controls[i]).join(" → ")+"\nSuccess: "+x.success+"\nFailure: "+x.failure).join("\n\n");
 const puzzle=config?section("Interactive puzzle",config.name+" — "+(PUZZLE_TYPES[config.type]??config.type)+". Use the placed puzzle tile; the alternative approach in the GM notes remains available."):"";
 const map=section("Map dimensions & connections",(zone&&Number.isFinite(zone.w)?zone.w*5+" × "+zone.h*5+" feet. ":"")+(exits.length?"Connected to: "+exits.join("; ")+".":"No other tracked room connections."));
 return '<h2>'+esc(r.name)+'</h2>'+section("Read aloud",r.text)+section("Physical features & map dressing",r.features)+section("What is happening — GM only",r.gm)+section("Running this area",r.actions)+section("NPC dialogue",r.dialogue)+section("Checks & consequences",r.checks)+section("Outcomes & alternatives",r.outcomes)+section("Room objectives",r.objectives)+section("Traps and hazards",r.hazards)+section("Secrets and discoveries",r.secrets)+section("Treasure and rewards",r.treasure)+puzzle+section("Authored puzzle",authored)+map+(plan.manualMap&&!live?"":section(live?"Creatures currently here":"Initial creatures",groups.size?[...groups].map(([name,count])=>count+" × "+name).join("; ")+(live?"":" — check current positions before narrating any creature presence."):"None")+section("Configured resources",resources.length?resources.join("\n"):"None"));
}
async function refreshAuthoredRoomGuides(j){
 gm();const p=foundry.utils.deepClone(j.getFlag(ID,FLAG)),guide=ROOM_GUIDES[p.scenarioId];
 if(!p.authored||!guide||p.imported)throw Error("Only procedurally generated adventures from the authored scenario library can refresh their room guides.");
 const changed=p.rooms.filter(r=>!r.guideVersion&&guide[(r.stage??r.id)-1]);
 if(!changed.length){ui.notifications.info("Room guides are already up to date.");return;}
 if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Expand Room Journals"},content:"<p>Replace the original short read-aloud descriptions in "+changed.length+" rooms with expanded physical descriptions and add GM interaction notes? Existing room objectives, creatures, resource tiles and other journal pages stay unchanged. Custom edits to these room descriptions may be overwritten.</p>"}))return;
 for(const r of changed){const d=guide[(r.stage??r.id)-1],oldText=r.text;r.text=d.description+(/[“”]/.test(oldText)?" "+oldText:"");r.features=d.features;r.actions=d.actions;r.guideVersion=1;const page=[...j.pages].find(page=>page.name.startsWith(r.id+" · "));if(page)await page.update({"text.content":detail(p,r)});}
 await j.setFlag(ID,FLAG,storedPlan(p));ui.notifications.info(changed.length+" room guides expanded.");
}

function resourceFlag(n){return n.kind==="mining"?"miningNode":n.kind==="fishing"?"fishingNode":"botanicalNode";}
function floorElevation(scene,p){const levels=[...scene.levels??[]],level=levels.find(l=>l.id===p?.defaultLevelId)??levels[0];const bottom=Number(level?.elevation?.bottom);return Number.isFinite(bottom)?bottom:0;}
function elevationOf(p,e,scene){return e?.elevation??p.layout.rooms.find(r=>r.id===e?.room)?.elevation??floorElevation(scene,p);}
function levelAt(scene,z){return [...scene.levels??[]].find(l=>Number(l.elevation.bottom)===z);}
function setTokenFloor(data,scene,z){data.elevation=z;const level=levelAt(scene,z);if(level)data.level=level.id;}

function resourceTileData(scene,p,n){
 const g=geometry(p),src=n.kind==="mining"?NODE_ART.mining:n.kind==="fishing"?NODE_ART.fishing:botanicalMarker(n.data.settings?.type??n.data.definition?.plantType);
 return {name:n.name,x:g.x+n.point[0]*g.size,y:g.y+n.point[1]*g.size,width:g.size,height:g.size,anchorX:0,anchorY:0,elevation:elevationOf(p,n,scene),sort:Math.max(0,...[...scene.tiles].map(t=>Number(t.sort)||0))+1,hidden:false,locked:false,texture:{src},...markerTileDefaults(src),flags:{[ID]:{[resourceFlag(n)]:n.data,expeditionEntity:n.id}}};
}
function resourceTile(scene,n){return [...scene.tiles].find(t=>t.getFlag(ID,"expeditionEntity")===n.id)??(n.tileId?scene.tiles.get(n.tileId):null);}
async function ensureResourceTiles(scene,p,{repair=false}={}){
 let created=0,corrected=0;
 for(const n of p.nodes??[]){
  let tile=resourceTile(scene,n);const data=resourceTileData(scene,p,n),flag=resourceFlag(n);
  if(!tile){[tile]=await scene.createEmbeddedDocuments("Tile",[data]);created++;}
  else if(repair){
   const patch={};if(!tile.getFlag(ID,flag))patch["flags."+ID+"."+flag]=n.data;
   if(tile.getFlag(ID,"expeditionEntity")!==n.id)patch["flags."+ID+".expeditionEntity"]=n.id;
   if(Number(tile.anchorX)!==0||Number(tile.anchorY)!==0){patch.x=data.x;patch.y=data.y;patch.anchorX=0;patch.anchorY=0;}
   if(Number(tile.elevation)!==data.elevation)patch.elevation=data.elevation;
   if(!tile.texture?.src)patch["texture.src"]=data.texture.src;
   const artworkSort=Math.max(-1,...[...scene.tiles].filter(t=>!t.getFlag(ID,"expeditionEntity")&&Number(t.elevation)===data.elevation).map(t=>Number(t.sort)||0));if(Number(tile.sort)<=artworkSort)patch.sort=data.sort;
   if(tile.hidden)patch.hidden=false;
   if(Number(tile.alpha)===0)patch.alpha=data.alpha??.45;
   if(Object.keys(patch).length){await tile.update(patch);corrected++;}
  }
  if(!tile?.id||!scene.tiles.get(tile.id)?.getFlag(ID,flag))throw Error("Resource node was not saved: "+n.name);
  n.tileId=tile.id;
 }
 return {created,corrected,total:p.nodes?.length??0};
}
export async function repairExpeditionResources(){
 gm();const j=linked();if(!j)throw Error("Open an expedition scene first.");const p=foundry.utils.deepClone(j.getFlag(ID,FLAG)),scene=game.scenes.get(p.sceneId);
 if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Repair Expedition Resources"},content:"<p>Restore missing planned resource tiles and correct hidden, incorrectly anchored or off-level generated markers. Existing resource usage is preserved where the tile still exists. Intentionally removed nodes will be restored.</p>"}))return;
 const result=await ensureResourceTiles(scene,p,{repair:true});await j.setFlag(ID,FLAG,storedPlan(p));ui.notifications.info("Expedition resources: "+result.total+" verified, "+result.created+" created, "+result.corrected+" corrected. Deselect tokens to inspect every node.");
}

// Creatures that came inside an adventure file, by their made-up uuid. Filled at preflight, read while building.
const bundled=new Map();
async function build(plan){
 gm();const createdActors=[],createdFolders=[];let scene,journal,questCreated=false;
 try{
  const ownership={default:CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE};
  if(plan.sourceSceneId){
   const source=game.scenes.get(plan.sourceSceneId);if(!source)throw Error("Source map was removed.");const current=mapContext(source);if(current.width!==plan.layout.width||current.height!==plan.layout.height||JSON.stringify(current.grid)!==JSON.stringify(plan.grid))throw Error("Source map grid changed. Export context again.");
   const data=source.toObject();delete data._id;data.name=plan.name;data.active=false;data.navigation=false;data.tokens=[];if(plan.defaultLevelId)data.initialLevel=plan.defaultLevelId;data.flags??={};if(data.flags[ID])delete data.flags[ID].expeditionJournal;
   scene=await Scene.create(data,{keepEmbeddedIds:true});
   if(plan.defaultLevelId&&!scene.levels?.get(plan.defaultLevelId))throw Error("Copied scene did not preserve its elevation IDs.");const copied=mapContext(scene);if(JSON.stringify(copied.grid)!==JSON.stringify(plan.grid))throw Error("Copied map grid does not match the source.");
  }else{scene=await Scene.create({name:plan.name,width:(plan.layout.width??W)*G,height:(plan.layout.height??H)*G,padding:0,grid:{type:CONST.GRID_TYPES.SQUARE,size:G,distance:5,units:"ft"},navigation:false,tokenVision:true});}
  const g=geometry(plan);
  if(plan.enemies.length)plan.enemyFolderId=(await adventureFolder(plan.name,createdFolders)).id;
  const ActorClass=CONFIG.Actor.documentClass,bySource=new Map(),occupied=[];
  for(const e of plan.enemies){const carried=bundled.get(e.uuid);if(!bySource.has(e.uuid)){const src=carried?null:await fromUuid(e.uuid);if(!carried&&(src?.documentName!=="Actor"||src.type!=="npc"))throw Error("Missing source: "+e.name);const data=carried?foundry.utils.deepClone(carried):src.toObject();delete data._id;data.ownership=ownership;data.folder=plan.enemyFolderId;data.flags??={};data.flags[ID]??={};if(!carried)data.flags[ID].expeditionSource=e.uuid;const a=await ActorClass.create(data);createdActors.push(a);bySource.set(e.uuid,a);}
   const a=bySource.get(e.uuid),token=await a.getTokenDocument({hidden:true,actorLink:false},{parent:scene});if(!carried)useCreatureAvatar(token,a);const data=token.toObject();delete data._id;const r=plan.layout.rooms.find(r=>r.id===e.room);if(Number(data.width)>r.w-2||Number(data.height)>r.h-2)throw Error(e.name+" is too large for the generated room.");
   const w=Number(data.width),h=Number(data.height),spots=[],z=elevationOf(plan,e,scene);for(let y=r.y+1;y<=r.y+r.h-h-1;y++)for(let x=r.x+1;x<=r.x+r.w-w-1;x++)if(!occupied.some(o=>o.z===z&&x<o.x+o.w&&x+w>o.x&&y<o.y+o.h&&y+h>o.y))spots.push({x,y});spots.sort((a,b)=>Math.hypot(a.x-e.point[0],a.y-e.point[1])-Math.hypot(b.x-e.point[0],b.y-e.point[1]));if(!spots.length)throw Error("No room for "+e.name+"; generate another preview.");const {x,y}=spots[0];if(plan.sourceSceneId&&(x!==e.point[0]||y!==e.point[1]))throw Error("Authored placement for "+(e.label||e.name)+" overlaps another token or does not fit; correct the placement.");occupied.push({x,y,w,h,z});e.point=[x+w/2-.5,y+h/2-.5];
   data.x=g.x+x*g.size;data.y=g.y+y*g.size;setTokenFloor(data,scene,z);data.hidden=true;data.actorLink=false;data.flags??={};data.flags[ID]={...data.flags[ID],[ROLE_FLAG]:e.role==="npc"||e.ordinaryLoot?"normal":e.role,expeditionEntity:e.id};if(e.role==="boss"||e.faction)data.flags[ID].dungeonRoster={role:e.role==="boss"?"apex":"patrol",faction:e.faction??""};if(e.label)data.name=e.label;if(e.role==="npc")data.disposition=CONST.TOKEN_DISPOSITIONS.NEUTRAL;const [t]=await scene.createEmbeddedDocuments("Token",[data]);e.tokenId=t.id;
  }
  if(!plan.sourceSceneId){await scene.createEmbeddedDocuments("Wall",plan.layout.walls.map(c=>({c:c.map(v=>v*G),move:CONST.WALL_MOVEMENT_TYPES.NORMAL,sight:CONST.WALL_SENSE_TYPES.NORMAL,light:CONST.WALL_SENSE_TYPES.NORMAL,sound:CONST.WALL_SENSE_TYPES.NORMAL})));
  // Native, locked GM-only floor drawings are a construction guide, not generated artwork.
  const floor=new Set(plan.layout.cells),drawings=[];for(let y=0;y<(plan.layout.height??H);y++){let x=0;while(x<(plan.layout.width??W)){if(!floor.has(x+","+y)){x++;continue;}const start=x;while(x<(plan.layout.width??W)&&floor.has(x+","+y))x++;drawings.push({author:game.user.id,x:start*G,y:y*G,shape:{type:"r",width:(x-start)*G,height:G},fillType:1,fillColor:"#466779",fillAlpha:.28,strokeWidth:0,strokeAlpha:0,hidden:true,locked:true,flags:{[ID]:{expeditionBlueprint:true}}});}}
  await scene.createEmbeddedDocuments("Drawing",drawings);}
  const resourceReport=await ensureResourceTiles(scene,plan);
  const config=plan.imported||plan.authored?plan.puzzle:{point:roomPos(plan.layout,plan.beatRooms?.[4]??4,0,3),name:"Anomaly Stabilizer",type:"signal",dc:plan.dc};if(config){const puzzlePoint=config.point,[puzzleTile]=await scene.createEmbeddedDocuments("Tile",[{x:g.x+puzzlePoint[0]*g.size,y:g.y+puzzlePoint[1]*g.size,width:g.size,height:g.size,elevation:elevationOf(plan,config,scene),hidden:false,anchorX:0,anchorY:0,texture:{src:PUZZLE_MAP_MARKER},flags:{[ID]:{expeditionEntity:"stabilizer",puzzle:{name:config.name,type:config.type,difficulty:plan.difficulty==="severe"?"hard":plan.difficulty==="standard"?"easy":"normal",mode:"group",whackHits:0,crateDC:0,skill:"arc",dc:config.dc,recipients:"all",rewardMode:"none",gold:0,item:"",quantity:1,revision:uid()}}}}]);plan.puzzleTileId=puzzleTile.id;}
  const pages=[{name:"Dispatch & GM Overview",type:"text",text:{content:"<h1>"+esc(plan.name)+"</h1><p>"+esc(plan.brief)+"</p><p>GM: "+esc(plan.omen)+"</p><p>"+esc(plan.overview??"")+"</p><h2>Success conditions</h2><ol>"+plan.objectives.map(o=>"<li>"+esc(o.text)+"</li>").join("")+"</ol><p><b>Rewards:</b> "+esc(plan.rewards??"")+"</p><p><b>Boss behavior:</b> "+esc(plan.bossProfile?.behavior??"")+"</p><p><b>Special behavior:</b> "+esc(plan.bossProfile?.special??"")+"</p><p>Difficulty estimates use 2014 XP thresholds; review equipment, party resources and actual compendium stat blocks.</p>",format:1}},...plan.rooms.map(r=>({name:r.id+" · "+r.name,type:"text",text:{content:detail(plan,r),format:1}})),...(plan.markers??[]).map((m,i)=>({name:"Marker "+(i+1)+" · "+m.name,type:"text",text:{content:"<h2>"+esc(m.name)+"</h2><p>"+esc(m.notes)+"</p>",format:1}}))];
  plan.sceneId=scene.id;plan.actorIds=createdActors.map(a=>a.id);
  journal=await JournalEntry.create({name:"GM Expedition · "+plan.name,ownership,pages,flags:{[ID]:{[FLAG]:plan}}});
  for(const r of plan.rooms){const page=[...journal.pages].find(p=>p.name.startsWith(r.id+" · ")),pt=roomPos(plan.layout,r.id,0,-Math.floor(plan.layout.rooms.find(x=>x.id===r.id).h/2)+2);await scene.createEmbeddedDocuments("Note",[{entryId:journal.id,pageId:page.id,x:g.x+(pt[0]+.5)*g.size,y:g.y+(pt[1]+.5)*g.size,elevation:r.elevation??floorElevation(scene,plan),iconSize:48,texture:{src:"icons/svg/book.svg"},text:"GM Note "+r.id,global:false}]);}
  for(const [i,m] of (plan.markers??[]).entries()){const page=[...journal.pages].find(p=>p.name.startsWith("Marker "+(i+1)+" · "));await scene.createEmbeddedDocuments("Note",[{entryId:journal.id,pageId:page.id,x:g.x+(m.point[0]+.5)*g.size,y:g.y+(m.point[1]+.5)*g.size,elevation:elevationOf(plan,m,scene),iconSize:40,texture:{src:"icons/svg/book.svg"},text:"GM Marker "+(i+1),global:false}]);}
  await createExpeditionQuest(plan);questCreated=true;
  await scene.setFlag(ID,"expeditionJournal",journal.id);
  ui.notifications.info(resourceReport.total+" functional resource nodes verified.");return {scene,journal};
 }catch(e){if(!questCreated){if(scene)await scene.delete().catch(console.error);if(journal)await journal.delete().catch(console.error);for(const a of createdActors)await a.delete().catch(console.error);for(const f of createdFolders.reverse())if(!f.contents.length&&!f.children.length)await f.delete().catch(console.error);}else console.error(ID,"Expedition created but linking failed",scene?.id,journal?.id);throw e;}
}
function linked(){const scene=canvas?.scene,j=game.journal.get(scene?.getFlag(ID,"expeditionJournal"));return scene&&j?.getFlag(ID,FLAG)?.sceneId===scene.id?j:null;}
function plans(){return [...game.journal].filter(j=>{const sceneId=j.getFlag(ID,FLAG)?.sceneId;return sceneId&&game.scenes.get(sceneId)?.getFlag(ID,"expeditionJournal")===j.id;});}
function positionRoom(p,t){return t?roomAtPoint(p,tokenOrigin(t,p),t.parent):null;}
function liveToken(p,e){if(!e)return null;const tokens=game.scenes.get(p.sceneId)?.tokens;if(e.liveRoster)return tokens?.get(e.tokenId);return tokens?.get(e.tokenId)??[...tokens??[]].find(t=>t.getFlag(ID,"expeditionEntity")===e.id)??null;}
function alive(t){return !!t?.actor&&Number(t.actor.system?.attributes?.hp?.value)>0;}
function adjacent(p,r,territory=null){return p.layout.paths.filter(x=>x.patrol!==false&&(x.a===r||x.b===r)).map(x=>x.a===r?x.b:x.a).filter(x=>!territory||territory.includes(x));}
function nextRoom(p,from,to,territory=null){if(from===to)return from;const q=[[from]],seen=new Set([from]);while(q.length){const path=q.shift();for(const n of adjacent(p,path.at(-1),territory))if(!seen.has(n)){const x=[...path,n];if(n===to)return x[1];seen.add(n);q.push(x);}}return from;}
function rosterMoves(scene,p,noise,room){
  const check=activityRoll(noise);
  const eligible=new Map(dungeonRoster(scene,p).filter(r=>r.alive&&r.roomId!=null).map(r=>[r.token.id,r]));
  const options=p.enemies.flatMap(e=>{
   const row=eligible.get(e.tokenId);
   if(!row||(row.role==="apex"?!check.apex:check.kind!=="patrol"))return [];
   const move=movement(p,row.role==="apex"?{...e,role:"boss"}:e,row.role==="apex"?roll():["Loud","Extreme"].includes(noise)?4:3,room);
   return move?[move]:[];
  });
  return options;
}
function movement(p,e,behavior,disturbance){
 const t=liveToken(p,e),from=positionRoom(p,t);if(!alive(t)||!from)return null;
 const territory=(e.territory??(e.role==="boss"?p.bossProfile?.territory??p.layout.rooms.map(r=>r.id):p.layout.rooms.map(r=>r.id))).filter(id=>{const z=p.layout.rooms.find(r=>r.id===id)?.elevation;return z==null||z===Number(t.elevation??0);});let target=from;if(behavior===2)target=nextRoom(p,from,e.role==="boss"?(p.bossProfile?.lair??4):e.room,territory);else if(behavior===3||behavior===6)target=pick(adjacent(p,from,territory))??from;else if(behavior===4||behavior===5)target=disturbance&&(!territory||territory.includes(disturbance))?nextRoom(p,from,disturbance,territory):pick(adjacent(p,from,territory))??from;
 return target===from?null:{entity:e.id,from,to:target};
}
// Exploration movement stops during initiative.
function expeditionInCombat(scene){
 const journal=game.journal.get(scene.getFlag(ID,"expeditionJournal"));
 const sceneIds=new Set([scene.id,...dungeonMembers(journal).map(entry=>entry.getFlag(ID,FLAG).sceneId)]);
 return game.combats?.some(combat=>combat.started&&sceneIds.has(combat.scene?.id??combat.scene));
}
async function movePending(j,p){
 const pending=p.pending;if(!pending)throw Error("No pending movement.");
 const e=p.enemies.find(e=>e.id===pending.entity),t=liveToken(p,e),scene=game.scenes.get(p.sceneId);
 if(!adjacent(p,pending.from).includes(pending.to))throw Error("Rooms are no longer connected. Dismiss the move.");
 if(!alive(t)||positionRoom(p,t)!==pending.from)throw Error("Creature moved or died. Confirm its manual arrival or dismiss the suggestion.");
 if(expeditionInCombat(scene))throw Error("Resolve movement in initiative while combat is active.");
 if(canvas.scene?.id!==scene.id)throw Error("Open the expedition scene before applying movement.");
 if(t.locked)throw Error("The creature token is locked. Unlock it or move manually.");
 if(typeof t.move!=="function")throw Error("Foundry token movement API unavailable. Move manually.");
 let layout=p.layout,r=layout.rooms.find(r=>r.id===pending.to),g=geometry(p);
 if(p.manualMap){
  const region=roomRegion(scene,r);
  if(!region)throw Error("Reconnect the destination Region.");
  const b=region.bounds,size=scene.grid.size;
  g={x:scene.dimensions.sceneX,y:scene.dimensions.sceneY,size};
  r={...r,x:Math.floor((b.x-g.x)/size),y:Math.floor((b.y-g.y)/size),w:Math.ceil(b.width/size)+1,h:Math.ceil(b.height/size)+1,
   accepts:pos=>roomAtPoint(p,{...tokenOrigin(t,p),x:pos.x+t.width*size/2,y:pos.y+t.height*size/2},scene)===pending.to};
  layout={...layout,paths:layout.paths.map(edge=>({...edge,direct:true,points:[[r.x+r.w/2,r.y+r.h/2],[r.x+r.w/2,r.y+r.h/2]]}))};
 }
 const others=()=>[...scene.tokens].filter(o=>o.id!==t.id),before={x:t.x,y:t.y,elevation:t.elevation,level:t.level};
 if(!r||r.elevation!=null&&Number(r.elevation)!==Number(t.elevation??0))throw Error("Automatic movement between elevations is not supported. Move manually.");
 let route;
 if(p.sourceSceneId||p.manualMap){
  if(typeof t.object?.findMovementPath!=="function")throw Error("Foundry canvas pathfinding is unavailable. Move manually.");
  route=await findImportedExpeditionRoute(layout,g,t,pending.from,r,others(),async waypoints=>{
   if(canvas.scene?.id!==scene.id||expeditionInCombat(scene))return null;
   const job=t.object.findMovementPath(waypoints,{constrainOptions:{ignoreWalls:false,ignoreCost:false,history:false}});
   const timeout=setTimeout(()=>job.cancel(),1500);
   try{return await job.promise;}finally{clearTimeout(timeout);}
  });
 }else route=findExpeditionRoute(p.layout,g,t,r,others().filter(o=>Number(o.elevation??0)===Number(t.elevation??0)));
 if(!route?.length)throw Error("No complete traversable route found. The suggestion remains pending; move manually or dismiss.");
 const current=scene.tokens.get(t.id);
 if(canvas.scene?.id!==scene.id||expeditionInCombat(scene)||!alive(current)||current.locked||current.x!==before.x||current.y!==before.y||current.elevation!==before.elevation||current.level!==before.level)throw Error("The scene, encounter, or token changed while finding a route. Check the movement and retry.");
 if(!expeditionDestinationFree(g,current,route.at(-1),r,others()))throw Error("The destination is now occupied. Retry or move manually.");
 let moved=false;
 try{moved=await current.move(route,{animate:true,pan:false,showRuler:false,constrainOptions:{ignoreWalls:false,ignoreCost:false}});}
 catch(error){console.warn(ID,"Expedition token movement",error);}
 const actual=scene.tokens.get(t.id),arrived=alive(actual)&&positionRoom(p,actual)===pending.to&&expeditionDestinationFree(g,actual,actual,r,others());
 if(!moved||!arrived||actual.x===before.x&&actual.y===before.y){
  const room=positionRoom(p,actual);
  p.log.unshift("Movement stopped: "+(e.label||e.name)+" · current location "+(room?"room "+room:"corridor or missing")+".");
  await j.setFlag(ID,FLAG,storedPlan(p));
  throw Error("Movement stopped or was prevented. The suggestion remains pending; confirm manual arrival or dismiss.");
 }
 p.log.unshift("Moved "+(e.label||e.name)+" from room "+pending.from+" to "+pending.to+" · "+actual.x+", "+actual.y+" px.");
 p.pending=null;await writeDungeonTurn(j,storedPlan(p));ui.notifications.info((e.label||e.name)+" moved to room "+pending.to+".");
}
async function confirmManualMove(j,p){
 const pending=p.pending;if(!pending)throw Error("No pending movement.");
 const e=p.enemies.find(e=>e.id===pending.entity),t=liveToken(p,e);
 if(!alive(t)||positionRoom(p,t)!==pending.to)throw Error("Move the existing creature token into Room "+pending.to+" before confirming, or dismiss the suggestion.");
 p.log.unshift("Manual movement confirmed · "+(e?.label||e?.name||"Creature")+" · Room "+pending.to);
 p.pending=null;await j.setFlag(ID,FLAG,storedPlan(p));
}

function livingPatrols(p){return p.enemies.filter(e=>e.role!=="boss"&&e.role!=="npc"&&alive(liveToken(p,e)));}
// Activated stabilizer draws surviving hostiles; use real tokens, not random waves.
export function defenseActivity(p,hostiles,position,step){
 const d=p.defense;if(!d?.active)return null;
 if(d.progress>=d.turns)throw Error("Defense timer complete. Confirm clearance or reset if interrupted.");
 const live=hostiles.map(e=>({e,room:position(e)})),atDevice=live.filter(x=>x.room===d.room);
 const approaching=live.filter(x=>x.room!=null&&x.room!==d.room).map(({e})=>({e,move:step(e,d.room)})).filter(x=>x.move);
 const chosen=approaching[0];d.progress++;
 const events=["Stabilizer operating: "+d.progress+" / "+d.turns+" turns ("+(d.progress*10)+" min)."];
 if(atDevice.length)events.push(atDevice.map(x=>x.e.label||x.e.name).join(", ")+" threatens the device. Resolve its attack or the party's defense in initiative; the timer is valid only if the device remains operating.");
 if(chosen){p.pending=chosen.move;events.push((chosen.e.label||chosen.e.name)+" approaches the stabilizer: room "+chosen.move.from+" → room "+chosen.move.to+".");}
 else if(!live.length)events.push("All planned threats have been eliminated; let the device continue draining safely.");
 else if(!atDevice.length)events.push("Surviving creatures are obstructed or in a corridor. Adjudicate their movement on the actual map.");
 if(d.progress===d.turns)events.push("Thirty minutes elapsed. Verify the device stayed intact and uninterrupted before confirming the objective.");
 return events;
}
async function advance(j,p,noise,room,worldClock,searches=[],manualNote=null,resting=false){
 if(p.status==="completed")throw Error("Continue to the next map.");if(p.status==="closed")throw Error("The expedition clearance window has expired.");
 if(p.pending)throw Error("Resolve or dismiss the existing movement first.");
 if(p.defense?.active&&p.defense.progress>=p.defense.turns)throw Error("Defense timer complete. Confirm clearance or reset the interrupted device.");
 const scene=game.scenes.get(p.sceneId);
 if(expeditionInCombat(scene))throw Error("Finish combat before advancing exploration time.");
 const opening=dungeonUsesEncounterCheck(p)&&p.opening?.turn===p.turn+1?p.opening:null;
 const manual=manualNote!==null,activity=manual||opening||p.status==="cleared"?null:activityRoll(noise),apices=p.enemies.filter(e=>e.role==="boss");
 const apex=apices.find(e=>e.id===p.bossId&&alive(liveToken(p,e)))??apices.find(e=>alive(liveToken(p,e)));
 p.turn++;p.noise=noise;p.partyRoom=room;const events=manualNote?[manualNote]:[];let category=opening?.encounter?"Encounter check":opening?"Dungeon turn":manual?"Manual turn":"Quiet";
 p.opening=null;
 if(opening?.roll!=null)events.unshift("Encounter check d8: "+opening.roll+".");
 if(opening?.result)events.push(opening.result);
 for(const effect of p.effects??[]){
  if(effect.clock&&effect.clock.left>0){effect.clock=manualClock(scene,effect.clock.left-600);effect.ends=p.turn+Math.ceil(effect.clock.left/600);}
  if(effect.ends===p.turn)events.push(effect.name+" expired.");
 }
 if(opening?.encounter&&p.status!=="cleared"&&!p.defense?.active)events.push("Encounter reviewed by the GM.");
 if(p.status==="cleared"){category="Cleared";events.push("The anomaly is extinguished. Exploration and gathering may continue until the portal closes.");}
 else if(p.defense?.active){
  category="Stabilizer defense";const threats=p.enemies.filter(e=>e.role!=="npc"&&alive(liveToken(p,e)));events.push(...defenseActivity(p,threats,e=>positionRoom(p,liveToken(p,e)),(e,target)=>{if(manual)return null;const from=positionRoom(p,liveToken(p,e)),to=nextRoom(p,from,target);return to!==from?{entity:e.id,from,to}:null;}));
 }else if(activity){
 const {apex:apexCheck,kind}=activity;
 if(apexCheck){
  const behavior=roll();category="Apex activity";
  if(alive(liveToken(p,apex))){
   const current=positionRoom(p,liveToken(p,apex));
   let move=movement(p,apex,behavior,room);
   // A hunting apex seeks a disturbance more consistently; stationary results remain valid.
   if(!move&&behavior>=3&&current&&current!==room)move=movement(p,apex,3,room);
   p.pending=move;
   events.push((apex.label||apex.name)+" "+["rests","returns toward its lair","patrols","investigates a disturbance","searches for intruders","changes territory"][behavior-1]+".");
   if(behavior===6&&p.bossProfile?.special)events.push(p.bossProfile.special);
   events.push(drawActivity(p,"omen"));
   if((noise==="Loud"||noise==="Extreme")&&[4,5].includes(behavior)){
    const states=["Unaware","Suspicious","Searching","Hunting","Engaged"],i=states.indexOf(p.awareness);
    if(i>=0&&i<3)p.awareness=states[i+1];
   }
  }else{category="Omen";events.push(drawActivity(p,"omen"));}
 }
 if(kind==="patrol"&&!p.pending){
  const patrols=livingPatrols(p),moves=patrols.map(e=>({e,move:movement(p,e,noise==="Loud"||noise==="Extreme"?4:3,room)})).filter(x=>x.move);
  if(moves.length){const chosen=pick(moves);p.pending=chosen.move;category=apexCheck?category+" / Patrol":"Patrol activity";events.push((chosen.e.label||chosen.e.name)+" changes position.");}
  else{category=apexCheck?category:"Quiet";events.push(patrols.length?"Nearby patrols hold position.":"No living patrols remain.");}
 }
 if(["environment","omen","opportunity"].includes(kind)){category=apexCheck?category+" / "+kind:({environment:"Environmental activity",omen:"Omen",opportunity:"Opportunity"})[kind];events.push(drawActivity(p,kind));}
 if(kind==="quiet"&&!apexCheck)events.push("Quiet. The party hears no significant new activity.");
 }
 if(opening&&!p.pending&&p.status==="active"&&!p.defense?.active&&!p.tracker?.manualTurns){
  const options=rosterMoves(scene,p,noise,room);
  if(options.length){p.pending=pick(options);category="Creature movement";}
 }
 if(p.pending)events.push("Proposed movement: room "+p.pending.from+" → room "+p.pending.to+".");
 if(p.status==="cleared"&&p.turn>=(p.portalClosesTurn??Infinity)){p.status="closed";events.push("The 24-hour expedition window has expired; close the portal manually.");}
 p.campRest=campRestProgress(p.campRest,room,resting,p.turn);
 if(p.campRest?.turns===6)events.push("Six camp turns complete. Resolve eligible short rests in Foundry.");
 const dice=activity?[activity.a,...(activity.b===null?[]:[activity.b])]:[];
 p.lastActivity={turn:p.turn,dice,category,description:events.filter(Boolean).join(" ")||"Turn recorded."};
 p.log=["Turn "+p.turn+(dice.length?" · d6 "+dice.join(" / "):"")+" · "+p.lastActivity.description,...p.log].slice(0,100);
 await writeDungeonTurn(j,storedPlan(p));
 await dungeonTick(scene);
 try{const reports=await game.modules.get(ID).api?.completeDungeonForaging?.(scene,p.turn,{plan:p,searches});if(reports?.length){p.log=[...reports.map(s=>"Turn "+p.turn+" · "+s),...p.log].slice(0,100);await saveDungeonClock(j,{log:p.log});}}catch(e){console.warn(ID,"Foraging resolution",e);ui.notifications.warn("Dungeon turn advanced; check pending foraging actions.");}
 if(worldClock){try{await game.time.advance(600);}catch(e){ui.notifications.warn("Dungeon turn saved; world clock advance failed. Adjust time manually.");}}
}
const select=(name,rows,selected)=>'<select name="'+esc(name)+'">'+rows.map(([k,v])=>'<option value="'+esc(k)+'"'+(k===selected?' selected':'')+'>'+esc(v)+'</option>').join("")+'</select>';
const field=(title,body)=>'<label style="display:block;margin:8px 0">'+esc(title)+body+'</label>';
// Keep long expedition text inside a dedicated scrolling pane, never inside
// the native button row. The same wrapper covers preview, import and tracker.
const dialog=async(title,content,buttons,width=680)=>{
 const result=await foundry.applications.api.DialogV2.wait({
  classes:["ts-expedition-dialog"],window:{title,resizable:true},
  position:{width:Math.min(width,Math.max(240,window.innerWidth-32)),height:Math.min(760,Math.max(240,window.innerHeight-48))},
  modal:false,rejectClose:false,
  content:'<div class="ts-expedition-scroll" tabindex="0" aria-label="Expedition content">'+content+'</div>',
  buttons:[...buttons,{action:"close",label:"Close",callback:()=>false}],close:()=>false
 });
 return result==="close"?null:result;
};
const action=(name,label,value=name)=>({action:name,label,callback:()=>value});
let busy=false,tracker=null,trackerOpening=false,trackerQueued=false;
const tb=(id,label,extra="")=>'<button type="button" data-expedition-action="'+id+'" '+extra+'>'+esc(label)+'</button>';
const choices=(rows,current)=>rows.map(([value,label])=>'<option value="'+esc(value)+'" '+(String(value)===String(current)?"selected":"")+'>'+esc(label)+'</option>').join("");
function closeTracker(){if(tracker?.working)return;tracker?.root.remove();tracker=null;}
function trackerPlan(){return dungeonPlanForJournal(tracker?.journal);}
for(const event of ["createActiveEffect","updateActiveEffect","deleteActiveEffect","updateItem","deleteItem"])Hooks.on(event,doc=>{if(tracker&&(doc.documentName!=="Item"||doc.getFlag(ID,"effectClock")))scheduleTracker();});
function scheduleTracker(){
 if(!tracker?.root.isConnected||tracker.working||trackerQueued)return;trackerQueued=true;
 requestAnimationFrame(()=>{trackerQueued=false;if(tracker?.root.isConnected&&!tracker.working)paintTracker();});
}
const trackerFields="flags."+ID+"."+FLAG+".";
function trackerFloors(journal){
 return dungeonMembers(journal).flatMap(entry=>{
  const plan=dungeonPlanForJournal(entry),scene=game.scenes.get(plan.sceneId);
  return scene?[{scene,plan,roster:dungeonRoster(scene,plan)}]:[];
 });
}
function partyRoom(scene,p,rows=dungeonReadyRows(scene,p)){
 const positions=new Set(rows.map(({token})=>positionRoom(p,token)));
 return positions.size===1?[...positions][0]:positions.size?null:p.partyRoom??null;
}
async function openDungeonTurn(journal,scene,plan){
 const location=partyRoom(scene,plan),secured=dungeonCamp(plan,location)?.secured;
 const opening={turn:plan.turn+1,sceneId:scene.id,room:location,...checkDungeonEncounter({skip:!!secured})};
 const table=plan.tracker?.encounters??plan.encounterTable;
 if(opening.encounter&&table?.length)opening.result=pick(table);
 await saveDungeonClock(journal,{opening});
}
async function addDungeonScene(journal,p){
 const root=dungeonRoot(journal),members=new Set(dungeonMembers(journal).map(entry=>entry.getFlag(ID,FLAG).sceneId));
 const available=[...game.scenes].filter(scene=>{
  if(members.has(scene.id))return false;
  const entry=game.journal.get(scene.getFlag(ID,"expeditionJournal")),local=entry?.getFlag(ID,FLAG);
  return !local||dungeonRoot(entry)?.id===entry.id&&!entry.getFlag(ID,"dungeonClock")&&!local.nextJournalId&&!local.previousJournalId;
 });
 if(!available.length)throw Error("There are no independent scenes to add.");
 const id=await dialog("Add Scene to Dungeon",
  field("Scene",select("scene",available.map(scene=>[scene.id,scene.name])))+
  '<p>The scene will use the turn count of '+esc(p.name)+'. Its rooms and tokens stay in place.</p>',
  [{action:"link",label:"Add Scene",callback:(_event,button)=>button.form.elements.scene.value}],490);
 if(!id)return;
 if(dungeonRoot(journal)?.id!==root.id)throw Error("The dungeon changed. Reopen setup.");
 const scene=game.scenes.get(id);
 if(!scene)throw Error("Scene unavailable.");
 const entry=await attachManualExpedition(scene);
 await linkDungeonScene(journal,entry);
 if(entry.getFlag(ID,FLAG).status==="paused"&&p.status==="active")await entry.update({[trackerFields+"status"]:"active"});
 await syncDungeonTurn(scene);
}
function regionMap(scene,p,roster,selected,location){
 const {sceneX:x,sceneY:y,sceneWidth:w,sceneHeight:h}=scene.dimensions;
 const size=scene.grid.size;
 const hits=[];const zones=p.rooms.map(room=>{
  const b=roomRegion(scene,room)?.bounds;
  if(!b)return "";
  hits.push({id:room.id,name:room.name,x:b.x,y:b.y,w:b.width,h:b.height,unit:size});
  return '<rect x="'+b.x+'" y="'+b.y+'" width="'+b.width+'" height="'+b.height+'" fill="#233e51" stroke="#7093a6" stroke-width="3"/>';
 }).join("");
 const dots=roster.filter(r=>r.alive).map(({token,role})=>{
  const pt=tokenOrigin(token,p);
  return '<circle cx="'+pt.x+'" cy="'+pt.y+'" r="'+size*.48+'" fill="'+(role==="apex"?"#ed575e":"#ffbf70")+'"><title>'+esc(token.name)+'</title></circle>';
 }).join("");
 const party=[...scene.tokens].filter(t=>t.actor?.type==="character"&&!t.hidden).map(t=>{const pt=tokenOrigin(t,p);return '<circle cx="'+pt.x+'" cy="'+pt.y+'" r="'+size*.4+'" fill="#76f4f0"/>';}).join("");
 return '<svg viewBox="'+[x,y,w,h].join(" ")+'">'+zones+dots+party+roomTargets(hits,selected,location,id=>dungeonCamp(p,id)?.secured)+'</svg>';
}
function paintTracker(){
 const w=tracker,base=trackerPlan(),p=base&&game.scenes.get(base.sceneId)?withRoster(base,dungeonRoster(game.scenes.get(base.sceneId),base)):base;if(!w?.root.isConnected||!p)return;
 const scene=game.scenes.get(p.sceneId);if(!scene){w.root.querySelector("[data-exp-body]").textContent="This expedition scene no longer exists.";return;}
 const floors=trackerFloors(w.journal),roster=floors.find(floor=>floor.scene.id===scene.id)?.roster??[];
 const last=p.lastActivity,move=p.pending,entity=move&&p.enemies.find(e=>e.id===move.entity),mt=move&&liveToken(p,entity);
 const location=partyRoom(scene,p);
 if(w.floor!==scene.id){w.floor=scene.id;w.tab=p.rooms.length?"room":"setup";w.lastLocation=undefined;w.resetPanel=true;}
 if(location!=null&&location!==w.lastLocation){w.room=location;w.resetPanel=true;w.zoomed=false;}
 w.lastLocation=location;
  if(w.room!=null&&!p.rooms.some(r=>r.id===w.room))w.room=p.rooms.find(r=>r.id===p.partyRoom)?.id??p.rooms[0]?.id??null;
 const room=p.rooms.find(r=>r.id===w.room);
 const active=["active","cleared"].includes(p.status),manual=p.manualMap,checked=dungeonUsesEncounterCheck(p)&&p.status==="active";
 const opening=checked&&p.opening?.turn===p.turn+1?p.opening:null;
 const visibleRoster=floors.find(floor=>floor.scene.id===opening?.sceneId)?.roster??roster;
 const selectedCamp=dungeonCamp(p,w.room),currentCamp=dungeonCamp(p,location);
 const combat=expeditionInCombat(scene);
 const blocked=move||!active||combat||p.defense?.active&&p.defense.progress>=p.defense.turns;
 const phase=blocked?"disabled":"";
 const type=DUNGEON_TYPES.find(([key])=>key===p.dungeonType)?.[1]??"Dungeon";
 const hasCamp=floors.some(floor=>floor.plan.rooms.some(room=>dungeonCamp(floor.plan,room.id)));
 const apexFactions=floors.flatMap(floor=>floor.roster).filter(row=>row.role==="apex");
 const setupTip=p.dungeonType==="conflict"&&new Set(apexFactions.map(row=>row.faction.trim().toLowerCase()).filter(Boolean)).size<2?
  "Assign an apex to each of at least two factions." : p.dungeonType==="raid"&&apexFactions.length<2?
  "Add at least two apex creatures." : p.dungeonType&&p.dungeonType!=="dungeon"&&!hasCamp?
  "Mark a room as a camp site." : "";
 const heading=(label,value,cls="")=>'<div><small>'+esc(label)+'</small><strong class="'+cls+'">'+esc(value)+'</strong></div>';
 const body=w.root.querySelector("[data-exp-body]");
 const activity=last?'<div class="ts-exp-event '+(/apex|patrol/i.test(last.category)?"threat":"")+'"><div class="ts-exp-event-head"><strong>'+esc(last.category.toUpperCase())+'</strong><small>Turn '+last.turn+(last.dice?.length?' · d6 '+esc(last.dice.join(" / ")):"")+'</small></div><p>'+esc(last.description)+'</p></div>':"";
 const rooms=p.rooms.map(r=>[r.id,r.id+" · "+r.name+(p.cleared.includes(r.id)?" ✓":"")+(r.elevation==null?"":" ["+r.elevation+" ft]")]);
 const map=manual?regionMap(scene,p,roster,w.room,location):blueprint(p,true,w.room,location);
 const setup=((setupTip?"<p>"+esc(setupTip)+"</p>":"")+'<div class="ts-exp-actions">'+tb("setup","Configure Dungeon")+
  (!(p.nextJournalId||p.previousJournalId)?tb("add-scene","Add Scene"):"")+
  (manual?tb("regions","Use Map Regions")+tb("draw-room","Draw Room")+tb("link-room","Link One Region")+
   (room?tb("edit-room","Edit Room"):""):"")+
  (canvas?.scene&&canvas.scene.id!==scene.id&&!linked()?tb("setup-scene","Set Up Viewed Scene"):"")+'</div>');
 const region=manual?roomRegion(scene,room):null;
 const roomTools=tb("new-zone","Add Room")+(room?tb("change-zone","Edit Room")+tb("move-zone","Move / Resize")+tb("remove-zone","Remove Room"):"")+((region||manual)?'<div class="ts-exp-actions">'+(region?tb("locate-room","Show on Map")+tb("edit-region","Edit Shape"):"")+
  tb("party-here",room?"Set Party Here":"Set Party Outside Rooms")+'</div>':"");
 const rosterPanel=()=>rosterHTML(floors,scene.id)+tb("configure-roster","Edit Roster")+tb("enemy-folder","Enemy Folder · "+(game.folders.get(p.enemyFolderId)?.name??"Choose"));
 const campPanel=selectedCamp?tb("camp",selectedCamp.secured?"Break Camp":"Secure Camp",combat?"disabled":"")+
  (currentCamp?.secured&&location===w.room?tb("camp-turn","Rest · "+(p.campRest?.room===location?p.campRest.turns:0)+"/6",phase):"")+
  (p.campRest?.room===w.room?tb("interrupt-rest",p.campRest.turns===6?"End Rest":"Interrupt Rest"):""):"";
 const timed=effectRows(floors.map(f=>f.scene));
 const effectPanel=(
  (timed.length?'<ul class="ts-exp-roster">'+timed.map(row=>'<li><span><b>'+esc(row.name)+'</b><small>'+esc(row.owner)+' · '+esc(row.time)+' left</small></span>'+tb("end-timed-"+row.uuid,"End")+'</li>').join("")+'</ul>':"")+
  (
  (p.effects??[]).length?'<ul class="ts-exp-roster">'+p.effects.map((effect,index)=>'<li><span><b>'+esc(effect.name)+'</b><small>'+
  (effectTurnsLeft(effect,p.turn)?displayTime(effect.clock?.left??effectTurnsLeft(effect,p.turn)*600)+" left":"Expired")+'</small></span>'+
  tb("effect-remove-"+index,"Remove")+'</li>').join("")+'</ul>'+tb("effect","Track Effect"):tb("effect","Track Effect")));
 const marching=p.tracker?.marchingOrder||p.tracker?.pace?'<p class="ts-exp-marching">'+
  esc([p.tracker.marchingOrder,p.tracker.pace].filter(Boolean).join(" · "))+'</p>':"";
 const travel=floors.length>1?'<div class="ts-exp-field"><label for="ts-exp-scene">Map</label><select id="ts-exp-scene" data-exp-field="scene">'+
  choices(floors.map(floor=>[floor.scene.id,floor.scene.name]),scene.id)+'</select></div>':"";
 const manualObjectives=manual&&p.objectives.length?'<div class="ts-exp-event"><strong>Objectives</strong><ul class="ts-exp-objectives">'+p.objectives.map(o=>'<li>'+esc((p.objectiveState[o.id]?"✓ ":"")+o.text)+'</li>').join("")+'</ul></div>':"";
 const prev=body.querySelector(".dt-panel")?.scrollTop??0;
 const turn=(manual?tb("toggle-active",active?"Pause Tracking":"Start Tracking",!active?'class="ts-exp-primary"':""):"")+(active?tb("turn",checked?(opening?"Finish Turn":"Start Dungeon Turn"):"Advance Dungeon Turn",'class="ts-exp-primary" '+phase):"");
 const encounter=openingHTML(opening,encountersInRoom(visibleRoster,opening?.room));
 const pending=(move?'<div class="ts-exp-pending"><b>'+esc(entity?.label||entity?.name||"Creature")+'</b><small>Proposed movement: Room '+move.from+' → Room '+move.to+'</small><div class="ts-exp-actions">'+tb("move","Confirm Automatic Move",!alive(mt)||positionRoom(p,mt)!==move.from||mt.locked||expeditionInCombat(scene)?"disabled":"")+tb("manual-move","Confirm Manual Move")+tb("dismiss","Dismiss Move")+'</div></div>':"");
 const specials=(p.markers??[]).map((m,i)=>({m,i})).filter(({m})=>m.room===w.room&&m.kind==="loot").map(({m,i})=>'<div class="ts-exp-event"><strong>'+esc(m.name)+'</strong><p>'+esc(m.notes)+'</p>'+(p.claimedLoot?.includes(i)?"<small>Claimed</small>":tb("loot-"+i,"Mark Loot Claimed"))+'</div>').join("")+(p.challenges??[]).filter(x=>x.room===w.room).map(x=>'<div class="ts-exp-event"><strong>'+esc(x.name)+'</strong><p>'+esc(p.challengeState?.[x.id]?.solved?x.success:"Puzzle ready · choose the players’ actions") +'</p>'+tb("challenge-"+x.id,p.challengeState?.[x.id]?.solved?"Review Puzzle":"Operate Puzzle")+'</div>').join("");
 const travelTools=(p.nextJournalId?tb("next-chapter","Continue to Next Map",p.status==="completed"? "": "disabled"):"")+(p.previousJournalId&&p.status==="cleared"?tb("return-portal","Return to Forest Map"):"")+(p.entry?tb("place-party","Place Party at Entry"):"");
 const settings=(manual?"":'<div class="ts-exp-field">'+'<label>Apex awareness</label><select data-exp-field="awareness">'+choices(["Unaware","Suspicious","Searching","Hunting","Engaged"].map(n=>[n,n]),w.awareness??p.awareness)+'</select></div><label class="ts-exp-check"><input type="checkbox" data-exp-field="clock" '+(w.clock?"checked":"")+'> Advance global Foundry world time</label><p>Puzzle: '+(p.puzzleTileId?scene.tiles.get(p.puzzleTileId)?.getFlag(ID,"puzzleCompletion")?"Solved":"Unsolved":"Not placed")+'</p><p>Expedition: '+esc(p.status)+(p.status==="cleared"?" · "+Math.max(0,(p.portalClosesTurn-p.turn)*10)+" min remaining":"")+'</p>'+'<p>Resources: '+(p.nodes??[]).filter(n=>!!resourceTile(scene,n)?.getFlag(ID,resourceFlag(n))).length+' / '+(p.nodes??[]).length+' configured tiles. Deselect tokens for GM inspection.</p>'+tb("repair-resources","Verify / Repair Resource Nodes")+(p.authored&&!p.imported&&p.rooms.some(r=>!r.guideVersion)?tb("expand-guides","Expand Room Journals"):"")+tb("art","Remove GM Blueprint")+'');
 const defense=(p.defense?'<div class="ts-exp-event"><strong>STABILIZER DEFENSE</strong><p>'+esc(p.defense.completed?"Complete":p.defense.active?p.defense.progress+" / "+p.defense.turns+" turns · "+p.defense.progress*10+" minutes":"Inactive — prepare defenses or clear threats first.")+'</p><div class="ts-exp-actions">'+(!p.defense.active&&!p.defense.completed&&p.status==="active"?tb("defense-start","Start Defense"):"")+(p.defense.active?tb("defense-reset","Interrupt / Reset Device"):"")+'</div></div>':"");
 const noise=(checked?"":('<div class="ts-exp-noise">'+["Quiet","Normal","Loud","Extreme"].map(n=>tb("noise-"+n,n,'aria-pressed="'+(w.noise===n)+'" class="'+(w.noise===n?"selected":"")+'"')).join("")+'</div>'));
 const count=timed.length+(p.effects??[]).filter(e=>effectTurnsLeft(e,p.turn)).length;
 const party=p.rooms.find(r=>r.id===location);
 const local=roster.filter(row=>row.alive&&room&&positionRoom(p,row.token)===room.id);
 const tools='<div class="dt-flex">'+roomTools+(manual&&room?tb("unlink-room","Unlink Room"):"")+'</div>';
 const pages={
  room:()=>'<div class="dt-room-grid"><article>'+(room?detail(p,room,{live:true}):'<p>Select a room on the map or add one in Setup.</p>')+'</article><aside>'+
   (p.campRest?.room===w.room&&p.campRest?.turns===6?'<strong>Short rest available</strong>':"")+
   specials+(manual?manualMapHTML(scene,p,w.room):"")+
   (local.length?'<div class="ts-exp-event"><strong>Present · '+local.length+'</strong><p>'+local.map(r=>esc(r.token.name)).join(" · ")+'</p></div>':"")+
   '<div class="dt-flex">'+tb("objective",manual?"Edit Objectives":"Objectives")+travelTools+'</div>'+manualObjectives+'</aside></div>',
  party:()=>marching+dungeonReadyHTML(scene,p)+noise,
  effects:()=>effectPanel,
  roster:rosterPanel,
  log:()=>'<div class="dt-flex">'+tb("log-event","Log Event")+tb("journal","GM Journal")+'</div>'+encounter+activity+'<ol class="ts-exp-log">'+p.log.slice(0,30).map(s=>'<li>'+esc(s)+'</li>').join("")+'</ol>',
  setup:()=>tools+setup+travel+settings+(manual&&p.brief?'<p>'+esc(p.brief)+'</p>':"")+(manual?"":tb("issue","Issue Quest"))+tb("journal","GM Journal")
 };
 if(!pages[w.tab])w.tab=p.rooms.length?"room":"setup";
 const contact=floors.some(f=>rosterContacts(f.roster).length);
 const tabs=[["room","Room"],["party","Party Actions"],["effects","Light & Effects"+(count?" · "+count:"")],["roster","Roster"+(contact?" • Contact":"")],["log","Log"],["setup","Setup"]];
 const notice=pending||(opening?.encounter?encounter:"")||defense;
 body.innerHTML='<div class="dt-summary"><div><small>'+esc(type)+'</small><b>'+esc(p.name)+'</b></div>'+
  heading("Turn",String(p.turn+(opening?1:0)).padStart(2,"0"))+heading("Elapsed",Math.floor(p.turn/6)+"h "+(p.turn%6*10)+"m")+
  '<button data-follow title="Show party location"><small>Party location</small><b>'+esc(party?.name??"Outside rooms")+'</b></button><div class="dt-flex">'+turn+'</div></div>'+
  '<div class="dt-stage"><div class="dt-chart">'+map+'</div><div class="dt-zoom"><button data-zoom=".75" aria-label="Zoom in">+</button><button data-zoom="1.33" aria-label="Zoom out">−</button><button data-zoom="0">Fit</button></div>'+
  '<div class="dt-key"><span>Party</span><span>Enemy</span><span>Apex</span>'+(manual?"":"<span>Resource</span>")+'</div>'+
  (opening&&!opening.encounter?'<button data-panel="log" class="dt-roll">'+(opening.roll==null?"Sheltered":"d8 · "+opening.roll+" · No encounter")+'</button>':"")+
  (notice?'<div class="dt-notice">'+notice+'</div>':"")+'</div>'+
  '<nav class="dt-tabs">'+tabs.map(([id,label])=>'<button data-panel="'+id+'" aria-pressed="'+(w.tab===id)+'">'+esc(label)+'</button>').join("")+'</nav>'+
  (w.tab==="room"?'<div class="dt-room-bar"><select aria-label="Selected room" data-exp-field="room">'+choices([["","Outside tracked rooms"],...rooms],w.room??"")+'</select>'+
    (room?tb("run-room","Run Room")+(manual?tb("edit-room","Edit Room"):tb("change-zone","Edit Room")):"")+campPanel+'</div>':"")+
  '<div class="dt-panel">'+pages[w.tab]()+'</div>';
 body.querySelector(".dt-panel").scrollTop=w.resetPanel?0:prev;w.resetPanel=false;
 fitMap(w,scene.id);
 w.root.querySelector("[data-exp-state]").textContent=w.working?"Working":combat?"In initiative":active?"Tracking":"Paused";
}
async function trackerAction(w,actionId){
 if(w.working||!game.user.isGM)return;gm();
 const j=w.journal,p=foundry.utils.deepClone(dungeonPlanForJournal(j)),scene=game.scenes.get(p.sceneId);if(!scene)throw Error("Expedition scene no longer exists.");
 p.enemies=withRoster(p,dungeonRoster(scene,p)).enemies;
 if(actionId.startsWith("noise-")){w.noise=actionId.slice(6);paintTracker();return;}
 if(actionId==="journal"){j.sheet.render(true);return;}
 if(actionId==="setup-scene"){await openExpeditionTracker();return;}
 if(actionId==="forage"){const actors=[...new Map([...scene.tokens].filter(t=>!t.hidden&&t.actor?.type==="character").map(t=>[t.actor.uuid,t.actor])).values()];if(!actors.length)throw Error("No characters on this scene.");const uuid=await dialog("Foraging",field("Character",select("actor",actors.map(a=>[a.uuid,a.name]))),[{action:"search",label:"Search",callback:(_e,b)=>b.form.elements.actor.value}]);if(uuid){const a=actors.find(a=>a.uuid===uuid);await game.modules.get(ID).api.useForaging(a);paintTracker();}return;}
 if(actionId==="expand-guides"){w.working=true;try{await refreshAuthoredRoomGuides(j);}finally{w.working=false;paintTracker();}return;}
 if(actionId==="repair-resources"){w.working=true;try{await repairExpeditionResources();}finally{w.working=false;paintTracker();}return;}
 w.working=true;w.root.querySelector("[data-exp-state]").textContent="WORKING";
 for(const b of w.root.querySelectorAll("[data-expedition-action]"))b.disabled=true;
 try{
  if(["new-zone","change-zone","move-zone","remove-zone"].includes(actionId)){
   const id=actionId==="new-zone"?null:w.room;
   if(actionId==="remove-zone"){await unlinkManualRoom(j,p,id);}
   else if(p.manualMap&&id===null)w.room=(await drawManualRoom(j,p,scene,dialog))??w.room;
   else w.room=(await editManualRoom(j,p,scene,dialog,id,null,actionId==="move-zone"))??w.room;
  }else if(actionId==="enemy-folder"){
   const folders=[...game.folders].filter(f=>f.type==="Actor").map(f=>[f.id,folderPath(f)]).sort((a,b)=>a[1].localeCompare(b[1]));
   const result=await dialog("Enemy Folder",field("Actor folder",'<select name="folder">'+choices([["","No automatic patrols"],...folders],p.enemyFolderId??"")+'</select>')+"<p>Placed NPCs in this folder and its subfolders join this scene as patrols. Existing roster assignments take priority.</p>",[{action:"save",label:"Apply",callback:(_,b)=>({id:b.form.elements.folder.value})}],480);
   if(result)await j.update({["flags."+ID+"."+FLAG+".enemyFolderId"]:result.id||null});
  }else if(actionId==="setup"){
   await configureExpedition(j,p,scene,dialog);
   w.clock=!!dungeonPlanForJournal(j).tracker?.worldClock;
   await syncDungeonTurn(scene);
  }else if(actionId==="add-scene"){
   await addDungeonScene(j,p);
  }else if(actionId==="regions"){
   await addMapRegions(j,scene,dialog);
  }else if(actionId==="configure-roster"){
   await configureApexRoster(j,p,scene,dialog,dungeonRoster(scene,p));
  }else if(actionId==="effect"){
   const effect=await dialog("Track Light or Effect",
    field("Name",'<input name="name" maxlength="80" placeholder="Torch">')+
    field("Duration in minutes",'<input name="minutes" type="number" min="1" max="2880" value="60">'),
    [{action:"track",label:"Track Effect",callback:(_event,button)=>({name:button.form.elements.name.value.trim(),minutes:Number(button.form.elements.minutes.value)})}],420);
   if(effect){
    if(!Number.isInteger(effect.minutes)||effect.minutes<1||effect.minutes>2880)throw Error("Enter a duration between 1 and 2880 minutes.");
    const effects=(p.effects??[]).filter(row=>effectTurnsLeft(row,p.turn));
    if(effects.length>=24)throw Error("Remove a tracker before adding another.");
    await saveDungeonClock(j,{effects:[...effects,{name:effect.name||"Torch",clock:manualClock(scene,effect.minutes*60),ends:p.turn+Math.ceil(effect.minutes/10)}]});
   }
  }else if(actionId.startsWith("end-timed-")){
   await endTracked(actionId.slice(10),trackerFloors(j).map(f=>f.scene));
  }else if(actionId.startsWith("effect-remove-")){
   const index=Number(actionId.slice("effect-remove-".length));
   await saveDungeonClock(j,{effects:(p.effects??[]).filter((_effect,i)=>i!==index)});
  }else if(actionId==="interrupt-rest"){
   await j.update({[trackerFields+"campRest"]:null});
  }else if(actionId==="camp"){
   if(expeditionInCombat(scene))throw Error("Finish combat before changing camp.");
   const camp=dungeonCamp(p,w.room);
   if(!camp)throw Error("The selected room is not a camp site.");
   const updates={[trackerFields+"camps."+camp.room.id]:!camp.secured};
   if(camp.secured&&p.campRest?.room===camp.room.id)updates[trackerFields+"campRest"]=null;
   await j.update(updates);
  }else if(actionId==="log-event"){
   const note=await trackerNote("Log Dungeon Event","Save a GM note without advancing time.","Save Event");
   if(note)await saveDungeonClock(j,{log:["Turn "+(p.opening?.turn??p.turn)+" · "+note,...p.log].slice(0,100)});
  }else if(p.manualMap&&["toggle-active","draw-room","link-room","edit-room","locate-room","edit-region","unlink-room","party-here","objective"].includes(actionId)){
   await manualTrackerAction(w,p,scene,actionId);
  }else if(actionId.startsWith("loot-")){const index=Number(actionId.slice(5)),m=p.markers?.[index];if(!m||m.room!==w.room||m.kind!=="loot"||p.claimedLoot?.includes(index))throw Error("Cache unavailable.");if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Claim "+m.name},content:"<p>"+esc(m.notes)+"</p><p>Confirm after awarding its contents. This marks the cache claimed; it does not modify inventories.</p>",rejectClose:false}))return;p.claimedLoot=[...new Set([...(p.claimedLoot??[]),index])];p.log.unshift("Claimed "+m.name);await writeDungeonTurn(j,storedPlan(p));}
  else if(actionId.startsWith("challenge-")){
   const ch=(p.challenges??[]).find(x=>x.id===actionId.slice(10));if(!ch||ch.room!==w.room)throw Error("Select the puzzle's room.");
   p.challengeState??={};const state=p.challengeState[ch.id]??={progress:0,attempts:0,solved:false};
   if(state.solved){await dialog(ch.name,"<p>"+esc(ch.success)+"</p>",[]);return;}
   const value=await dialog(ch.name,"<p>"+esc(ch.prompt)+"</p><p>Accepted actions: "+state.progress+" / "+ch.order.length+"</p>"+field("Action",select("control",ch.controls.map((x,i)=>[String(i+1),x]))),[{action:"perform",label:"Perform Action",callback:(_e,b)=>Number(b.form.elements.control.value)}],540);
   if(!value)return;const i=value-1;
   if(i===ch.order[state.progress]){state.progress++;if(state.progress===ch.order.length){state.solved=true;p.log.unshift(ch.name+": "+ch.success);if(ch.objective){p.objectiveState[ch.objective]=true;await updateExpeditionObjective(p.id,ch.objective,true);}ui.notifications.info(ch.success);}else{p.log.unshift(ch.name+": step "+state.progress+" accepted.");ui.notifications.info("The mechanism accepts the action.");}}
   else{state.progress=0;state.attempts++;p.log.unshift(ch.name+": "+ch.failure);if(/clang|noise|loud/i.test(ch.failure))w.noise="Loud";ui.notifications.warn(ch.failure);}
   await writeDungeonTurn(j,storedPlan(p));
  }else if(actionId==="place-party"){await placeExpeditionParty(p);ui.notifications.info("Party placed at the entry point.");}
  else if(actionId==="return-portal"){if(p.status!=="cleared"||p.pending)throw Error("Confirm clearance and resolve pending movement first.");const prev=game.journal.get(p.previousJournalId),pp=foundry.utils.deepClone(prev?.getFlag(ID,FLAG));if(!pp)throw Error("Forest chapter missing.");if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Return to forest"},content:"<p>Return to the forest approach? The existing forest party tokens are retained. Continue to the portal before the clearance window expires.</p>",rejectClose:false}))return;pp.status="cleared";pp.turn=p.turn;pp.portalClosesTurn=p.portalClosesTurn;pp.portalClosesAt=p.portalClosesAt;pp.clearedAt=p.clearedAt;pp.pending=null;pp.log.unshift("Lighthouse cleared. Party returned to the forest; portal countdown is active.");await prev.setFlag(ID,FLAG,pp);w.journal=prev;w.room=pp.rooms.at(-1).id;await game.scenes.get(pp.sceneId).activate();}
  else if(actionId==="next-chapter"){
   if(p.status!=="completed"||p.pending)throw Error("Complete the current chapter and resolve pending movement first.");
   const next=game.journal.get(p.nextJournalId),np=foundry.utils.deepClone(next?.getFlag(ID,FLAG));if(!np)throw Error("Linked chapter missing.");
   const possible=(np.followers??[]).map(f=>({f,e:p.enemies.find(e=>e.role==="npc"&&e.label===f.label)})).filter(({e})=>e&&alive(liveToken(p,e)));
   const travel=await dialog("Continue expedition","<p>Activate "+esc(np.name)+" and place the party at its entry? Select living NPCs traveling with them.</p>"+possible.map(({f})=>'<label style="display:block"><input type="checkbox" checked name="follower" value="'+esc(f.label)+'"> '+esc(f.label)+'</label>').join(""),[{action:"continue",label:"Continue",callback:(_e,b)=>[...b.form.querySelectorAll("[name=follower]:checked")].map(x=>x.value)}],540);if(!travel)return;
   if(!np.enteredFromPrevious){np.turn=p.turn;np.log=["Arrived from "+p.name+" at turn "+p.turn,...np.log];np.enteredFromPrevious=true;await next.setFlag(ID,FLAG,np);}
   await placeExpeditionParty(np);const dest=game.scenes.get(np.sceneId),g=geometry(np);for(const {f,e} of possible.filter(x=>travel.includes(x.f.label))){if(np.enemies.some(x=>x.role==="npc"&&x.label===f.label))continue;const sourceToken=liveToken(p,e);if(!alive(sourceToken))continue;const data=sourceToken.toObject(),z=elevationOf(np,f,dest),id=uid();delete data._id;data.x=g.x+f.point[0]*g.size;data.y=g.y+f.point[1]*g.size;setTokenFloor(data,dest,z);data.hidden=false;data.flags??={};data.flags[ID]={...data.flags[ID],expeditionEntity:id};const [newToken]=await dest.createEmbeddedDocuments("Token",[data]);np.enemies.push({...e,...f,id,tokenId:newToken.id});await next.setFlag(ID,FLAG,np);await sourceToken.delete();}w.journal=next;w.room=np.rooms[0].id;w.noise="Normal";await game.scenes.get(np.sceneId).activate();
  }else if(actionId==="defense-start"){
   if(!p.defense||p.defense.active||p.defense.completed||p.status!=="active")throw Error("Defense cannot be started.");
   if(p.pending)throw Error("Resolve pending movement first.");
   if(w.room!==p.defense.room)throw Error("Select the stabilizer room before activation.");
   if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Activate stabilizer"},content:"<p>Start the 30-minute defense timer? Surviving hostile creatures will approach the device on defense turns. Prepare the party first.</p>",rejectClose:false}))return;
   p.defense.active=true;p.defense.progress=0;p.objectiveState.start=true;p.log.unshift("Stabilizer activated; surviving threats are drawn toward Room "+p.defense.room+".");await updateExpeditionObjective(p.id,"start",true);await writeDungeonTurn(j,storedPlan(p));
  }else if(actionId==="defense-reset"){
   if(!p.defense?.active)throw Error("Defense is not active.");
   if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Interrupt defense"},content:"<p>Reset the interrupted timer to zero? Repair the device or restore its operation before restarting.</p>",rejectClose:false}))return;
   p.defense.active=false;p.defense.progress=0;p.defense.completed=false;p.objectiveState.start=false;(p.objectiveDiscovery??={}).start="active";p.log.unshift("Stabilizer interrupted; timer reset.");await updateExpeditionObjective(p.id,"start",false);await writeDungeonTurn(j,storedPlan(p));
  }else if(actionId==="turn"||actionId==="camp-turn"){
   if(expeditionInCombat(scene))throw Error("Finish combat before advancing exploration time.");
   const checked=dungeonUsesEncounterCheck(p)&&p.status==="active",location=partyRoom(scene,p);
   const rest=actionId==="camp-turn";
   if(rest&&!dungeonCamp(p,location)?.secured)throw Error("Bring the party to a secured camp first.");
   if(checked&&p.opening?.turn!==p.turn+1){
    await openDungeonTurn(j,scene,p);
    if(!rest)return;
    // Open and complete a declared rest in one step when nobody can interrupt the camp.
    p.opening=dungeonPlanForJournal(j).opening;
   }
   if(rest&&checked&&(p.opening.sceneId!==scene.id||p.opening.room!==location))throw Error("Finish the current turn before resting at this camp.");
   const rows=dungeonReadyRows(scene,p),waiting=rows.filter(r=>!r.record.ready);
   let force=rest||p.tracker?.confirmUnready!==true;
   if(waiting.length&&!force){
    force=await foundry.applications.api.DialogV2.confirm({window:{title:"Advance before everyone is ready?"},content:"<p>Waiting on: "+esc(waiting.map(r=>r.actor.name).join(", "))+".</p>",rejectClose:false});
    if(!force)return;
   }
   const searches=await beginDungeonAdvance(scene,p,{force});
   try{
    const declarations=rows.filter(row=>row.record.ready).map(({actor,record})=>actor.name+" — "+actionText(record)).join("; ");
    const outcome=p.tracker?.manualTurns||checked?(declarations?"Ready: "+declarations+".":""):null;
    const resting=rest||!!dungeonCamp(p,location)?.secured&&rows.length>0&&
     rows.every(row=>row.record.ready&&["watch","rest"].includes(row.record.action))&&rows.some(row=>row.record.action==="rest");
    p.awareness=w.awareness??p.awareness;
    await advance(j,p,w.noise,location??w.room,w.clock,searches,outcome,resting);w.awareness=null;
    if(p.pending&&p.tracker?.autoMove!==false&&!p.tracker?.manualTurns){
     try{await movePending(j,p);}catch(error){ui.notifications.warn(error.message);}
    }
    if(checked&&p.status==="active"&&!p.pending)await openDungeonTurn(j,scene,p);
   }
   finally{
    await endDungeonAdvance(scene);
    for(const entry of dungeonMembers(j)){
     const floor=game.scenes.get(entry.getFlag(ID,FLAG).sceneId);
     if(floor&&floor.id!==scene.id)await syncDungeonTurn(floor);
    }
   }
  }

  else if(actionId==="move")await movePending(j,p);
   else if(actionId==="manual-move")await confirmManualMove(j,p);
  else if(actionId==="dismiss"){if(!p.pending)return;const e=p.enemies.find(e=>e.id===p.pending.entity);p.log.unshift("Movement dismissed · "+(e?.label||e?.name||"Creature"));p.pending=null;await writeDungeonTurn(j,storedPlan(p));}
  else {
   const result={type:actionId==="run-room"?"room":actionId,room:w.room};
if(result.type==="art"){if(await foundry.applications.api.DialogV2.confirm({window:{title:"Remove GM Blueprint"},content:"<p>Remove only generated floor drawings? Walls, tokens, nodes and notes are retained.</p>"})){const ids=[...scene.drawings].filter(d=>d.getFlag(ID,"expeditionBlueprint")).map(d=>d.id);if(ids.length)await scene.deleteEmbeddedDocuments("Drawing",ids);}}
 else if(result.type==="issue"){await issueExpeditionQuest(p);}
 else if(result.type==="room"){while(true){const r=p.rooms.find(r=>r.id===result.room);if(!r)return;
 const tokens=p.manualMap&&!p.enemyFolderId&&!Array.isArray(p.apexRoster)?[...scene.tokens].filter(t=>t.actor?.type==="npc"):p.enemies.map(e=>liveToken(p,e));
 const living=tokens.filter(t=>alive(t)&&positionRoom(p,t)===r.id),resolved=p.cleared.includes(r.id);
 const choice=await dialog("Run Room "+r.id,detail(p,r,{live:true})+'<p><small>Edit Room saves directly to this tracker. Journal pages are separate copies.</small></p>'+'<p>Currently present: '+esc(living.map(t=>t.name+(t.hidden?" (hidden)":"")).join(", ")||"None")+'</p>',
  [action("edit","Edit Room"),...(living.some(t=>t.hidden)?[action("reveal","Reveal Living Creatures","reveal")]:[]),action("resolved",resolved?"Mark Room Unresolved":"Mark Room Resolved","resolved")]);
 if(choice==="edit"){
  if(await editManualRoom(j,p,scene,dialog,r.id)==null)continue;
  const latest=foundry.utils.deepClone(dungeonPlanForJournal(j));
  Object.assign(p,withRoster(latest,dungeonRoster(scene,latest)));continue;
 }
 if(choice==="reveal")await scene.updateEmbeddedDocuments("Token",living.filter(t=>t.hidden).map(t=>({_id:t.id,hidden:false})));
 if(choice==="resolved"){p.cleared=resolved?p.cleared.filter(id=>id!==r.id):[...p.cleared,r.id];await writeDungeonTurn(j,storedPlan(p));}break;}}
 else if(result.type==="objective"){const states=p.objectives.map(o=>{const shared=expeditionObjectiveProgress(p.id,o.id);const saved=p.objectiveState[o.id]?"completed":p.objectiveDiscovery?.[o.id]??"hidden";return {id:o.id,text:o.text,state:shared.total?(shared.mixed?"":shared.state):saved};});
 const result=await dialog("Expedition Objectives",states.map((o,i)=>field(o.text,select("objective-"+i,[...(o.state?[]:[["","Mixed — leave unchanged"]]),...OBJECTIVE_STATES],o.state))).join("")+'<p>Hidden objectives appear as ??? to players. Clearance starts the campaign’s 24-hour portal window only when confirmed here. Loot and quest rewards remain GM-awarded.</p>',[{action:"save",label:"Save Objectives",callback:(_e,b)=>states.map((o,i)=>({id:o.id,state:b.form.elements["objective-"+i].value,previous:o.state}))}]);
 if(result){const choice=result.filter(o=>o.state==="completed"||(!o.state&&p.objectiveState[o.id])).map(o=>o.id);if(choice.includes("resolve")&&(p.requiredObjectives??[]).some(id=>!choice.includes(id)))throw Error("Complete the required objectives before resolving this chapter.");if(p.defense&&choice.includes("resolve")&&!p.defense.completed){if(!p.defense.active||p.defense.progress<p.defense.turns||p.pending)throw Error("Finish the uninterrupted defense countdown and resolve any pending creature movement first.");if(!choice.includes("start"))throw Error("The stabilizer activation objective must also be checked.");if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Confirm stabilizer survived"},content:"<p>Did the stabilizer remain operating for all three turns, with any attacks and damage resolved? Confirm only if the crystal was successfully drained.</p>",rejectClose:false}))return;p.defense.active=false;p.defense.completed=true;}if(p.defense?.completed&&!choice.includes("resolve")){p.defense.completed=false;p.defense.active=false;p.defense.progress=0;}p.objectiveDiscovery??={};for(const o of result){if(!o.state)continue;const done=o.state==="completed";if(o.state!==o.previous||!!p.objectiveState[o.id]!==done||p.objectiveDiscovery[o.id]!==o.state){if(o.state!==o.previous)await updateExpeditionObjective(p.id,o.id,o.state);p.objectiveState[o.id]=done;p.objectiveDiscovery[o.id]=o.state;}}if(p.objectiveState.resolve&&p.nextJournalId&&p.status!=="cleared"&&p.status!=="closed"){p.status="completed";p.log.unshift("Approach complete. Continue to the next map; the anomaly remains active.");}else if(p.objectiveState.resolve&&!p.nextJournalId&&p.status!=="cleared"&&p.status!=="closed"){p.status="cleared";p.clearedAt=game.time.worldTime;p.portalClosesAt=p.clearedAt+86400;p.portalClosesTurn=p.turn+144;p.log.unshift("Anomaly cleared. Portal remains open for 24 in-game hours (GM-managed).");if(p.collapseOnClear){for(const e of p.enemies.filter(e=>e.role!=="npc"&&e.type==="undead")){const t=liveToken(p,e);if(t?.actor&&alive(t)&&!t.actorLink){await t.actor.update({"system.attributes.hp.value":0});await t.update({hidden:false});}}p.log.unshift("All remaining animated dead collapse.");}}else if(!p.objectiveState.resolve&&(p.status==="cleared"||p.status==="completed")){p.status="active";p.clearedAt=null;p.portalClosesAt=null;p.portalClosesTurn=null;}await writeDungeonTurn(j,storedPlan(p));}}

  }
  if(["camp","change-zone","move-zone","remove-zone","new-zone","edit-room","unlink-room","draw-room","link-room","regions"].includes(actionId)){
   const current=dungeonPlanForJournal(j);
   await syncCamps(scene,current,j.id,floorElevation(scene,current));
  }
 }finally{w.working=false;if(w===tracker&&w.root.isConnected)paintTracker();}
}
function trackerNote(title,description,label){
 return dialog(title,'<p>'+esc(description)+'</p>'+field("Outcome",'<textarea name="note" rows="4" maxlength="2000"></textarea>'),
  [{action:"save",label,callback:(_event,button)=>button.form.elements.note.value.trim()}],480);
}
async function manualTrackerAction(w,p,scene,actionId){
 const j=w.journal,room=p.rooms.find(r=>r.id===w.room),path="flags."+ID+"."+FLAG+".";
 if(actionId==="toggle-active"){
  if(p.status==="paused"){
   await j.update({[path+"status"]:"active"});
   if(dungeonUsesEncounterCheck(p)&&p.opening?.turn!==p.turn+1)await openDungeonTurn(j,scene,p);
  }
  else{
   if(expeditionInCombat(scene))throw Error("Finish combat first.");
   await j.update({[path+"status"]:"paused"});
  }
  await syncDungeonTurn(scene);
 }else if(actionId==="party-here"){
  await j.update({[path+"partyRoom"]:room?.id??null});
 }else if(actionId==="draw-room"){
  w.room=(await drawManualRoom(j,p,scene,dialog))??w.room;
 }else if(actionId==="link-room"||actionId==="edit-room"){
  w.room=(await editManualRoom(j,p,scene,dialog,actionId==="edit-room"?room?.id:null))??w.room;
 }else if(actionId==="locate-room"){
  await locateManualRoom(scene,room);
 }else if(actionId==="edit-region"){
  const region=roomRegion(scene,room);
  if(region)region.sheet.render(true);
 }else if(actionId==="unlink-room"){
  await unlinkManualRoom(j,p,room?.id);
 }else if(actionId==="objective"){
  await configureManualObjectives(j,p,dialog);
 }
}
export async function openExpeditionTracker(){
 gm();if(trackerOpening)return;let j=linked();
 if(tracker?.root.isConnected&&(tracker.journal.id===j?.id||!canvas?.scene&&!j)){tracker.root.classList.remove("collapsed");raiseWindow(tracker.root);paintTracker();return tracker.root;}
 if(tracker?.working)throw Error("Finish the current tracker action first.");
 trackerOpening=true;
 try{
  if(!j){
   const viewed=canvas?.scene,rows=plans();
   if(!viewed&&!rows.length)throw Error("Open a scene to set up dungeon turns.");
   const options=rows.length?field("Existing dungeon",select("journal",rows.map(entry=>[entry.id,entry.getFlag(ID,FLAG).name??entry.name]))):"";
   const create=viewed?[action("create","Set Up This Scene","create")]:[];
   const open=rows.length?[{action:"open",label:"Open Existing",callback:(_e,b)=>b.form.elements.journal.value}]:[];
   const choice=await dialog("Dungeon Turn Tracker",(viewed?'<p>Set up dungeon turns on '+esc(viewed.name)+' using its existing map and tokens.</p>':"")+options,[...create,...open],500);
   if(!choice)return;
   if(choice==="create"){
    if(canvas.scene?.id!==viewed.id)throw Error("The viewed scene changed. Open the tracker again from the intended scene.");
    j=await attachManualExpedition(viewed);
   }else j=game.journal.get(choice);
  }
  if(!j?.getFlag(ID,FLAG))throw Error("Expedition not found.");
  closeTracker();
  const root=document.createElement("section");root.className="ccs-cs ts-expedition-tracker";root.style.left=Math.max(8,(innerWidth-Math.min(980,innerWidth-32))/2)+"px";root.style.top=Math.max(8,(innerHeight-Math.min(920,innerHeight-32))/2)+"px";
  root.innerHTML='<header><span><i class="fas fa-hourglass-half" aria-hidden="true"></i> Dungeon Turn Tracker</span><div><small class="ts-exp-status" data-exp-state aria-live="polite"></small><button type="button" data-minimize aria-label="Minimize"><i class="fas fa-minus"></i></button><button type="button" data-close aria-label="Close"><i class="fas fa-xmark"></i></button></div></header><div class="ts-exp-body" data-exp-body></div>';
  const p=dungeonPlanForJournal(j),w={root,journal:j,room:p.partyRoom??p.rooms[0]?.id??null,noise:p.noise??"Normal",clock:!!p.tracker?.worldClock,awareness:null,working:false,details:new Set(p.manualMap&&!p.rooms.length?["map-setup"]:[])};tracker=w;
  document.body.append(root);registerWindow(root,"expedition-tracker");bindDungeonControls(root,()=>game.scenes.get(trackerPlan()?.sceneId));bindChart(w,paintTracker);paintTracker();
  await syncCamps(game.scenes.get(p.sceneId),p,j.id,floorElevation(game.scenes.get(p.sceneId),p));
  root.addEventListener("click",e=>{
   const b=e.target.closest("button");if(!b||b.disabled)return;
   if(b.hasAttribute("data-close")){closeTracker();return;}
   if(b.hasAttribute("data-minimize")){root.classList.toggle("collapsed");return;}
   if(b.dataset.expeditionAction)void trackerAction(w,b.dataset.expeditionAction).catch(err=>{console.error(ID,"Expedition tracker",err);ui.notifications.error(err.message);});
  });
  root.addEventListener("change",e=>{if(w.working)return;const k=e.target.dataset.expField;if(k==="room"){w.resetPanel=true;w.zoomed=false;w.room=e.target.value===""?null:Number(e.target.value);paintTracker();}else if(k==="awareness")w.awareness=e.target.value;else if(k==="clock")w.clock=e.target.checked;
   else if(k==="scene"){const scene=game.scenes.get(e.target.value);if(scene)void scene.view().catch(error=>ui.notifications.error(error.message));}});
  root.addEventListener("toggle",e=>{if(e.target.dataset?.expDetail){if(e.target.open)w.details.add(e.target.dataset.expDetail);else w.details.delete(e.target.dataset.expDetail);}},true);
  const header=root.querySelector("header");header.addEventListener("pointerdown",e=>{if(e.button!==0||e.target.closest("button")||root.classList.contains("ccs-external-window"))return;const b=root.getBoundingClientRect(),dx=e.clientX-b.left,dy=e.clientY-b.top;header.setPointerCapture(e.pointerId);const move=e=>{const view=windowViewport(root);root.style.left=Math.max(0,Math.min(view.innerWidth-80,e.clientX-dx))+"px";root.style.top=Math.max(0,Math.min(view.innerHeight-35,e.clientY-dy))+"px";};header.addEventListener("pointermove",move);header.addEventListener("lostpointercapture",()=>header.removeEventListener("pointermove",move),{once:true});});
  await syncDungeonTurn(game.scenes.get(p.sceneId));
  return root;
 }finally{trackerOpening=false;}
}
window.addEventListener("resize",()=>{
 const root=tracker?.root;
 if(!root?.isConnected||root.ownerDocument!==document)return;
 const rect=root.getBoundingClientRect();
 const pos=clampWindowPosition(rect,rect.width,rect.height,innerWidth,innerHeight);
 if(pos){root.style.left=pos.left+"px";root.style.top=pos.top+"px";}
});
Hooks.on("updateToken",doc=>{if(tracker&&dungeonMembers(tracker.journal).some(entry=>entry.getFlag(ID,FLAG).sceneId===doc.parent?.id))scheduleTracker();});
Hooks.on("deleteToken",doc=>{if(tracker&&dungeonMembers(tracker.journal).some(entry=>entry.getFlag(ID,FLAG).sceneId===doc.parent?.id))scheduleTracker();});
Hooks.on("createToken",doc=>{if(tracker&&dungeonMembers(tracker.journal).some(entry=>entry.getFlag(ID,FLAG).sceneId===doc.parent?.id))scheduleTracker();});
for(const event of ["updateFolder","deleteFolder","createFolder"])Hooks.on(event,()=>{if(tracker)scheduleTracker();});
Hooks.on("updateActor",doc=>{
 if(!tracker)return;
 if(dungeonMembers(tracker.journal).some(entry=>{
  const scene=game.scenes.get(entry.getFlag(ID,FLAG).sceneId);
  return scene&&(doc.parent?.parent?.id===scene.id||[...scene.tokens].some(token=>token.actor?.id===doc.id));
 }))scheduleTracker();
});
Hooks.on("updateScene",doc=>{if(doc.id===trackerPlan()?.sceneId)scheduleTracker();});
Hooks.on("updateJournalEntry",doc=>{if(tracker&&dungeonMembers(tracker.journal).some(entry=>entry.id===doc.id))scheduleTracker();});
for(const hook of ["createRegion","updateRegion","deleteRegion"])Hooks.on(hook,doc=>{if(tracker&&dungeonMembers(tracker.journal).some(entry=>entry.getFlag(ID,FLAG).sceneId===doc.parent?.id))scheduleTracker();});
for(const hook of ["createCombat","updateCombat","deleteCombat"])Hooks.on(hook,scheduleTracker);
Hooks.on("canvasReady",()=>{
 if(!tracker)return;
 const current=linked();
 if(current&&current.id!==tracker.journal.id&&!tracker.working){
  tracker.journal=current;
  const plan=trackerPlan();
  void syncCamps(canvas.scene,plan,current.id,floorElevation(canvas.scene,plan)).catch(e=>ui.notifications.warn(e.message));
  tracker.room=plan.manualMap?plan.partyRoom??null:plan.partyRoom??plan.rooms[0]?.id;
  tracker.noise=plan.noise??"Normal";tracker.clock=!!plan.tracker?.worldClock;tracker.awareness=null;
 }
 scheduleTracker();
});

function mapContext(scene){
 if(!scene||scene.grid.type!==CONST.GRID_TYPES.SQUARE)throw Error("Existing map import currently requires a square grid.");
 const size=Number(scene.grid.size),d=scene.dimensions;
 if(!size||!d||!Number.isFinite(d.sceneX)||!Number.isFinite(d.sceneY))throw Error("Cannot read scene grid dimensions.");
 const width=Math.floor(scene.width/size),height=Math.floor(scene.height/size);
 if(width<12||height<12||width>200||height>200)throw Error("Existing maps must be between 12 and 200 whole grid squares on each axis.");
 if(Number(scene.grid.distance)!==5)throw Error("Existing maps must use a five-foot grid.");
 return {id:scene.id,name:scene.name,width,height,grid:{size,x:d.sceneX,y:d.sceneY}};
}
async function installedCreatures(){
 const rows=[],errors=[];
 for(const p of [...game.packs].filter(p=>p.documentName==="Actor").sort((a,b)=>Number(/ddb|beyond/i.test(b.collection+" "+b.title))-Number(/ddb|beyond/i.test(a.collection+" "+a.title)))){
  try{const index=await p.getIndex({fields:["type","system.details.cr","system.details.type"]});for(const a of index){if(a.type!=="npc")continue;const c=cr(a);rows.push({name:a.name,uuid:a.uuid??(typeof p.getUuid==="function"?p.getUuid(a._id):"Compendium."+p.collection+".Actor."+a._id),cr:Number.isFinite(c)?c:null,type:creatureType(a),pack:p.title});}}catch(e){errors.push(p.collection);}
 }
 return {rows,errors};
}
function downloadJSON(name,data){
 const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function partySummary(p){return p.map(a=>({name:a.name,level:level(a),professions:Object.fromEntries(Object.entries(professionState(a).learned).map(([k,s])=>[k,rankOf(s.xp,k)])),hp:Number(a.system?.attributes?.hp?.max)||0,ac:Number(a.system?.attributes?.ac?.value)||0}));}
function exampleAdventure(){
 const l=makeLayout(false,true);
 return {schema:SCHEMA,name:"Example Expedition",biome:"Cavern",mission:"Containment",difficulty:"hazardous",brief:"Player-facing dispatch; replace this example.",overview:"GM-only story background.",rewards:"GM reward instructions.",event:"Environmental event and resolution.",omen:"Warning signs.",activityTables:{environment:["An adventure-specific environmental event."],omen:["A distinct warning sign."],opportunity:["A useful discovery or quiet opening."]},dc:12,layout:{width:W,height:H,rooms:l.rooms,paths:l.paths},rooms:[1,2,3,4,5].map(id=>({id,name:"Room "+id,text:"Read aloud.",gm:"GM instructions, DCs, choices and consequences.",features:"Concrete objects and their appearance.",actions:"What interacting with each feature does.",dialogue:"Optional named NPC dialogue.",checks:"Specific checks, DCs and failure effects.",outcomes:"Alternatives and consequences."})),enemies:[{name:"Replace with exact installed monster name",role:"boss",room:4,point:[38,15]}],nodes:[],objectives:[{id:"resolve",text:"Resolve the anomaly."}],boss:{territory:[1,2,3,4],behavior:"Territorial",special:"Describe special behavior."},puzzle:false,markers:[{kind:"portal",name:"Arrival portal",room:1,point:[4,19],notes:"Entry and return point."}]};
}
// This export supports multilevel maps independently of the single-floor importer.
export async function exportAdventurePackage(){
 gm();if(busy)return;busy=true;
 try{
 const s=canvas.scene;if(!s)throw Error("Open the completed scene first.");
 const raw=s.toObject(),levels=orderedLevels(raw),list=roster();
 const viewed=canvas.level?.id??canvas.level?._id??s.initialLevel?.id??s.initialLevel??raw.initialLevel;
 const defaultId=levels.some(l=>l.id===viewed)?viewed:levels[0]?.id??"";
 const choice=await dialog("Export Adventure Package",'<p>Export <b>'+esc(s.name)+'</b> as a ZIP containing original artwork, all scene geometry and adventure context. No changes are made to your scene.</p>'+
 (levels.length?field("Default playable level",select("floor",levels.map(l=>[l.id,l.name+" ("+l.bottom+" ft)"]),defaultId))+'<label style="display:block"><input name="above" type="checkbox" checked> Include artwork for higher levels</label><label style="display:block"><input name="below" type="checkbox"> Include lower levels as playable</label><label style="display:block"><input name="reference" type="checkbox" checked> Include excluded lower-level artwork for visual reference only</label>':"<p>Single-level scene.</p>")+
 '<label style="display:block"><input name="tiles" type="checkbox" checked> Include artwork from tiles on selected levels</label><h3>Party context</h3><p>Select the characters to include for encounter balancing.</p>'+
 (list.length?list.map(a=>'<label style="display:block"><input type="checkbox" name="party" checked value="'+esc(a.uuid)+'"> '+esc(a.name)+' · Level '+level(a)+'</label>').join(""):"<p>No party found. Map and compendium context can still be exported.</p>")+
 '<p>Original artwork is preserved at full quality. The ZIP is limited to 512 MiB; export fewer levels if needed. The package is for adventure preparation, not a full Foundry backup.</p>',
 [{action:"export",label:"Export ZIP",callback:(_e,b)=>{const f=b.form;return {defaultId:f.elements.floor?.value??"",above:!!f.elements.above?.checked,below:!!f.elements.below?.checked,includeReference:!!f.elements.reference?.checked,includeTiles:!!f.elements.tiles?.checked,party:[...f.querySelectorAll("[name=party]:checked")].map(x=>x.value)};}}],600);
 if(!choice)return;
 const selectedIds=chooseExportLevels(levels,choice.defaultId,choice.above,choice.below),referenceIds=choice.includeReference?levels.filter(l=>l.bottom<(levels.find(x=>x.id===choice.defaultId)?.bottom??0)&&!selectedIds.includes(l.id)).map(l=>l.id):[],party=list.filter(a=>choice.party.includes(a.uuid));
 const {rows,errors}=await installedCreatures(),materials=Object.entries(catalog().materials).filter(([id,m])=>miningNodeMaterial(id,m)).map(([id,m])=>({id,name:m.name,rank:rankForMaterialLevel(materialLevel(m))}));
 let fishing=[];try{fishing=(await ioLocationOptions()).map(x=>({id:x.id,name:x.name,environment:x.environment}));}catch{}
 const size=Number(s.grid.size),d=s.dimensions,grid={size,x:d?.sceneX??0,y:d?.sceneY??0};
 const context={schema:"tower-saga-context-v1",party:partySummary(party),xpThresholds:budget(party),monsters:rows,unreadablePacks:errors,miningMaterials:materials,fishingTables:fishing,legacyFishingEnvironments:Object.keys(catalog().fishTables),map:{id:s.id,name:s.name,width:Math.floor(s.width/size),height:Math.floor(s.height/size),grid,gridType:s.grid.type,distance:s.grid.distance,defaultLevelId:choice.defaultId||null,selectedLevelIds:selectedIds,referenceLevelIds:referenceIds,startingTokens:[...s.tokens].filter(t=>party.some(a=>a.id===t.actorId)).map(t=>({name:t.name,actorName:party.find(a=>a.id===t.actorId)?.name,point:[(t.x-grid.x)/size,(t.y-grid.y)/size],width:t.width,height:t.height,elevation:t.elevation,levelId:t.level??null,hidden:t.hidden})),levels,walls:[...s.walls].map(w=>({c:[...w.c].map((v,i)=>(v-(i%2?grid.y:grid.x))/size),door:w.door,ds:w.ds,levels:[...w.levels??[]]}))},exampleAdventure:exampleAdventure(),importLimit:"Existing map imports support explicit room elevation and defaultLevelId; existing-map movements use authored connections and Foundry pathfinding, with manual fallback."};
 ui.notifications.info("Preparing adventure artwork package…");
 const {blob,manifest}=await assembleAdventurePackage(raw,{...choice,selectedIds,referenceIds},context);
 if(manifest.missing.length){
 const proceed=await foundry.applications.api.DialogV2.confirm({window:{title:"Some artwork could not be exported"},content:"<p>"+manifest.missing.length+" artwork reference(s) could not be downloaded. The missing assets are listed in the manifest.</p><ul>"+manifest.missing.slice(0,12).map(m=>"<li>"+esc(m.role+" · "+m.source+" — "+m.error)+"</li>").join("")+"</ul><p>Download the partial package anyway?</p>",rejectClose:false});if(!proceed)return;
 }
 downloadAdventurePackage(s.name,blob);
 ui.notifications.info("Adventure package downloaded: "+manifest.assets.length+" artwork reference(s), "+(blob.size/1048576).toFixed(1)+" MiB.");
 }finally{busy=false;}
}
export async function exportExpeditionContext(){
 gm();const list=roster();if(!list.length)throw Error("Configure your party roster first.");
 const choice=await dialog("Export Adventure Context",'<p>Share this JSON with your adventure author along with the completed map image if using one. Includes party levels, HP, AC, profession ranks, monster compendium references and gathering catalog. No account credentials or character inventories.</p><label><input name="map" type="checkbox"> Include current scene grid and wall coordinates</label>'+list.map(a=>'<label style="display:block"><input type="checkbox" name="party" checked value="'+esc(a.uuid)+'"> '+esc(a.name)+' · Level '+level(a)+'</label>').join(""),[{action:"export",label:"Export JSON",callback:(_e,b)=>({map:b.form.elements.map.checked,party:[...b.form.querySelectorAll("[name=party]:checked")].map(x=>x.value)})}]);if(!choice)return;
 const p=list.filter(a=>choice.party.includes(a.uuid));if(!p.length)throw Error("Select at least one character.");
 const {rows,errors}=await installedCreatures();const materials=Object.entries(catalog().materials).filter(([id,m])=>miningNodeMaterial(id,m)).map(([id,m])=>({id,name:m.name,rank:rankForMaterialLevel(materialLevel(m))}));
 let fishing=[];try{fishing=(await ioLocationOptions()).map(x=>({id:x.id,name:x.name,environment:x.environment}));}catch{}
 let map=null;if(choice.map){const s=canvas.scene;map=mapContext(s);map.walls=[...s.walls].map(w=>({c:[...w.c].map((v,i)=>(v-(i%2?map.grid.y:map.grid.x))/map.grid.size),door:w.door,ds:w.ds}));}
 downloadJSON("tower-saga-adventure-context.json",{schema:"tower-saga-context-v1",party:partySummary(p),xpThresholds:budget(p),monsters:rows,unreadablePacks:errors,miningMaterials:materials,fishingTables:fishing,legacyFishingEnvironments:Object.keys(catalog().fishTables),map,exampleAdventure:exampleAdventure()});
}
async function placeExpeditionParty(p){
 const scene=game.scenes.get(p.sceneId),entry=p.entry;if(!scene||!entry)throw Error("No configured party entry.");const g=geometry(p),r=p.layout.rooms.find(r=>r.id===entry.room),z=elevationOf(p,entry,scene);const occupied=[...scene.tokens].filter(t=>Number(t.elevation??0)===z);for(const [index,member] of p.party.entries()){const a=await fromUuid(member.uuid);if(a?.type!=="character"||[...scene.tokens].some(t=>t.actorId===a.id))continue;const doc=await a.getTokenDocument({actorLink:true,hidden:false},{parent:scene}),data=doc.toObject();delete data._id;const spots=[];for(let y=r.y+1;y<r.y+r.h-1;y++)for(let x=r.x+1;x<r.x+r.w-1;x++){const px=g.x+x*g.size,py=g.y+y*g.size;if(!occupied.some(t=>px<t.x+t.width*g.size&&px+data.width*g.size>t.x&&py<t.y+t.height*g.size&&py+data.height*g.size>t.y))spots.push({x,y});}spots.sort((a,b)=>Math.hypot(a.x-entry.point[0],a.y-entry.point[1])-Math.hypot(b.x-entry.point[0],b.y-entry.point[1]));const preferred=entry.points?.[index];const spot=preferred?spots.find(s=>s.x===preferred[0]&&s.y===preferred[1]):spots[0];if(!spot)throw Error("Party entry square is occupied or unavailable for "+member.name+".");data.x=g.x+spot.x*g.size;data.y=g.y+spot.y*g.size;setTokenFloor(data,scene,z);data.hidden=false;data.actorLink=true;data.disposition=CONST.TOKEN_DISPOSITIONS.FRIENDLY;const [t]=await scene.createEmbeddedDocuments("Token",[data]);occupied.push(t);}
}
// Map identity can change when imported from Dungeon Alchemist or renamed.
export function checkSourceMap(scene,input){
 if(scene.getFlag(ID,"expeditionJournal"))return {ok:false,reason:"Already an expedition copy."};
 let map;try{map=mapContext(scene);}catch(e){return {ok:false,reason:e.message};}
 if(map.width!==input.layout.width||map.height!==input.layout.height)return {ok:false,reason:"Grid is "+map.width+" × "+map.height+"; expected "+input.layout.width+" × "+input.layout.height+"."};
 const floors=[...scene.levels??[]],elevations=[...new Set(input.layout.rooms.map(r=>r.elevation).filter(z=>z!=null))];
 for(const z of elevations)if(!floors.some(l=>Number(l.elevation?.bottom)===z)&&!(floors.length===0&&z===0))return {ok:false,reason:"Missing required floor at "+z+" ft."};
 const expected=input.layout.rooms.find(r=>r.id===input.entry?.room)?.elevation??input.layout.rooms.find(r=>r.id===1)?.elevation;
 let level=floors.find(l=>l.id===input.defaultLevelId&&(expected==null||Number(l.elevation?.bottom)===expected));
 if(!level&&expected!=null){const matches=floors.filter(l=>Number(l.elevation?.bottom)===expected);if(matches.length===1)level=matches[0];}
 if(!level&&floors.length===1&&expected==null)level=floors[0];
 if(!level&&(floors.length>1||input.defaultLevelId))return {ok:false,reason:"Cannot uniquely identify the required starting floor."};
 return {ok:true,map,defaultLevelId:level?.id??"",remapped:!!input.defaultLevelId&&level?.id!==input.defaultLevelId};
}
async function selectAdventureSources(chapters,{always=false}={}){
 const items=[];
 for(const [index,raw] of chapters.entries()){
  const input=validateAdventure(raw,makeLayout(false,true));
  if(!input.sourceSceneId&&!input.sourceSceneName)continue;
  const checked=[...game.scenes].map(scene=>({scene,check:checkSourceMap(scene,input)})),candidates=checked.filter(x=>x.check.ok);
  // The file can bring its own map: make it once, and use it again at the next import.
  if(raw.map&&!candidates.some(x=>x.scene.id===input.sourceSceneId||x.scene.name===input.sourceSceneName)){
   bundledCreatures(raw.creatures);
   const scene=await makeMap(checkMapPlan(raw.map,input.layout),input.sourceSceneName),check=checkSourceMap(scene,input);
   if(!check.ok)throw Error("The new map does not fit: "+check.reason);
   candidates.push({scene,check});
  }
  const refused=checked.find(x=>!x.check.ok&&x.scene.name===input.sourceSceneName);
  if(!candidates.length)throw Error((refused?refused.scene.name+" cannot be used: "+refused.check.reason+" ":"")+"No compatible base scene for "+input.name+". Expected "+input.layout.width+" × "+input.layout.height+" five-foot squares"+(input.layout.rooms.some(r=>r.elevation!=null)?"; floors "+[...new Set(input.layout.rooms.map(r=>r.elevation).filter(z=>z!=null))].join(", ")+" ft":"")+". Import the original map into the world before retrying.");
  const byId=candidates.find(x=>x.scene.id===input.sourceSceneId),byName=candidates.filter(x=>x.scene.name===input.sourceSceneName),preferred=byId??(byName.length===1?byName[0]:null);
  items.push({index,input,candidates,preferred});
 }
 if(!items.length)return chapters;
 if(!always&&items.every(x=>x.preferred))return chapters.map((raw,i)=>{const item=items.find(x=>x.index===i);return item?{...raw,sourceSceneId:item.preferred.scene.id,defaultLevelId:item.preferred.check.defaultLevelId||undefined}:raw;});
 const content="<p>Choose the original Foundry scene for each chapter. Only maps with the required grid dimensions and elevations are shown. Scene names may differ from the adventure export. The original maps will not be modified.</p>"+(chapters.some(ch=>ch.entry?.fromSourceTokens===true)?"<p><b>Authored arrival:</b> the relevant chapter uses the original map’s visible staged party tokens, rather than a guessed entrance square. Keep the party at the intended approach.</p>":"")+""+items.map(({index,input,candidates,preferred})=>field(input.name+" · "+input.layout.width+" × "+input.layout.height+" squares",select("source-"+index,[["","Select original map…"],...candidates.map(({scene,check})=>[scene.id,scene.name+" · "+check.map.width+" × "+check.map.height+" · "+scene.id])],preferred?.scene.id??""))).join("");
 const selected=await dialog("Match Adventure to Existing Maps",content,[{action:"match",label:"Use Selected Maps",callback:(_e,b)=>items.map(x=>b.form.elements["source-"+x.index].value)}],720);
 if(!selected)return null;
 if(selected.some(id=>!id))throw Error("Select an original map for every chapter and retry.");
 if(new Set(selected).size!==selected.length)throw Error("Each chapter needs a distinct original map.");
 const mapped=chapters.slice();
 for(const [i,item] of items.entries()){const match=item.candidates.find(x=>x.scene.id===selected[i]);if(!match)throw Error("Invalid map selection.");mapped[item.index]={...chapters[item.index],sourceSceneId:match.scene.id,defaultLevelId:match.check.defaultLevelId||undefined};}
 return mapped;
}
// Existing scenes may contain an intentionally staged party. Resolve that
// formation at preflight, not from guessed terrain coordinates in an export.
export function resolveSourceEntry(raw,scene,party){
 if(raw.entry?.fromSourceTokens!==true)return raw;
 if(!scene)throw Error("Choose the original map before resolving its party entrance.");
 const a=JSON.parse(JSON.stringify(raw)),map=mapContext(scene),entry=a.entry,r=a.layout.rooms.find(r=>r.id===entry.room);
 if(!r)throw Error("Missing authored arrival zone.");
 const z=r.elevation??0,sz=map.grid.size,points=[];
 for(const member of party){
  const matches=[...scene.tokens].filter(t=>t.actorId===member.id&&!t.hidden&&Number(t.elevation??0)===z);
  if(matches.length!==1)throw Error("Arrival on "+scene.name+": place exactly one visible token for "+member.name+" on the intended northwest entrance, elevation "+z+" ft, then retry. The original map is used only for placement coordinates.");
  const t=matches[0],x=(t.x-map.grid.x)/sz,y=(t.y-map.grid.y)/sz;
  if(!Number.isInteger(x)||!Number.isInteger(y)||Number(t.width)!==1||Number(t.height)!==1)throw Error("Arrival tokens must be snapped to distinct one-square grid positions.");
  if(entry.region==="northwest"&&(x>=Math.ceil(map.width/2)||y>=Math.ceil(map.height/3)))throw Error(member.name+" is not at the northwest approach of "+scene.name+". Stage the original party at the forest road, not the docks.");
  points.push([x,y]);
 }
 if(!points.length||new Set(points.map(p=>p.join(","))).size!==points.length)throw Error("Stage the party on separate entrance squares.");
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
 const other=a.layout.rooms.filter(q=>q.id!==r.id&&(q.elevation??0)===z);
 const inside=(q,x,y)=>x>=q.x&&x<q.x+q.w&&y>=q.y&&y<q.y+q.h;
 const collision=(q)=>other.some(o=>q.x<o.x+o.w&&q.x+q.w>o.x&&q.y<o.y+o.h&&q.y+q.h>o.y);
 if(maxX-minX>8||maxY-minY>8)throw Error("Stage the party together at the entrance, not scattered through town.");
 const variants=[];
 for(let padLeft=1;padLeft<=3;padLeft++)for(let padTop=1;padTop<=3;padTop++)for(let padRight=1;padRight<=3;padRight++)for(let padBottom=1;padBottom<=3;padBottom++){
  const q={...r,x:minX-padLeft,y:minY-padTop,w:maxX-minX+1+padLeft+padRight,h:maxY-minY+1+padTop+padBottom};
  if(q.x<1||q.y<1||q.w<4||q.h<4||q.x+q.w>=map.width||q.y+q.h>=map.height||collision(q))continue;
  const spare=[];for(let y=q.y+1;y<q.y+q.h-1;y++)for(let x=q.x+1;x<q.x+q.w-1;x++)if(!points.some(p=>p[0]===x&&p[1]===y))spare.push([x,y]);
  if(spare.length<(a.followers??[]).filter(f=>f.room===r.id).length)continue;
  variants.push({q,spare});
 }
 variants.sort((a,b)=>a.q.w*a.q.h-b.q.w*b.q.h);
 if(!variants.length)throw Error("The staged entrance is too near another authored room or scene edge. Stage the party together on the northwest road outside the buildings.");
 const {q,spare}=variants[0];Object.assign(r,q);
 entry.point=points[0];entry.points=points;
 for(const path of a.layout.paths){if(path.a===r.id)path.points[0]=points[0];if(path.b===r.id)path.points[path.points.length-1]=points[0];}
 for(const marker of a.markers??[])if(marker.room===r.id)marker.point=points[0];
 const followers=(a.followers??[]).filter(f=>f.room===r.id);
 spare.sort((u,v)=>Math.hypot(u[0]-points[0][0],u[1]-points[0][1])-Math.hypot(v[0]-points[0][0],v[1]-points[0][1]));
 for(const [i,f] of followers.entries())f.point=spare[i];
 return a;
}
async function prepareImport(raw,p){
 raw=resolveSourceEntry(raw,raw.sourceSceneId?game.scenes.get(raw.sourceSceneId):null,p);
 const input=validateAdventure(raw,makeLayout(false,true)),{rows,errors}=await installedCreatures(),warnings=[],own=bundledCreatures(raw.creatures),stamp=uid();
 for(const {data,...row} of own){row.uuid=stamp+"."+row.uuid;bundled.set(row.uuid,data);rows.unshift(row);}
 const source=input.sourceSceneId?game.scenes.get(input.sourceSceneId):null;
 if((input.sourceSceneId||input.sourceSceneName)&&!source)throw Error("Select an existing base scene for "+input.name+".");
 let grid=null;if(source){const compatible=checkSourceMap(source,input);if(!compatible.ok)throw Error(source.name+": "+compatible.reason);input.sourceSceneId=source.id;input.defaultLevelId=compatible.defaultLevelId;grid=compatible.map.grid;if(compatible.remapped)warnings.push("Default elevation matched on the chosen map using its actual level ID.");}
 const enemies=[];
 for(const e of input.enemies){const name=e.name.toLowerCase(),matches=rows.filter(r=>r.name.toLowerCase()===name&&(e.cr==null||r.cr===e.cr)),match=e.uuid?rows.find(r=>r.uuid===e.uuid):matches[0];if(!match||match.name.toLowerCase()!==name||(e.cr!=null&&e.cr!==match.cr))throw Error("Cannot resolve monster "+e.name+" from installed compendiums. Correct name, UUID or CR and retry.");
  if(!e.uuid&&matches.length>1&&!bundled.has(match.uuid))warnings.push(e.name+" matched multiple entries; selected "+match.pack+". Specify UUID to disambiguate.");
  if(match.cr==null&&e.role!=="npc")throw Error("Missing creature CR for "+e.name);
  enemies.push({...e,...match,id:uid()});
 }
 const nodes=[],materials=catalog().materials;let fishing=null;
 for(const n of input.nodes){let data;
  if(n.kind==="mining"){const m=materials[n.material];if(!m||!miningNodeMaterial(n.material,m))throw Error("Unknown or invalid ore: "+n.material);data={progressionVersion:1,material:n.material,name:n.name,rank:n.rank??rankForMaterialLevel(materialLevel(m)),minimum:n.minimum,maximum:n.maximum,uses:n.uses,respawnMinutes:0,renew:"once",radiusGrids:2,talent:""};}
  else if(n.kind==="botanical")data=makeNode({name:n.name,type:n.type,materialLevel:n.materialLevel,rank:n.rank??undefined,propertyMode:"auto",minimum:n.minimum,maximum:n.maximum,uses:n.uses,renew:"once",respawnMinutes:0,radiusGrids:2});
  else{if(fishing===null){try{fishing=await ioLocationOptions();}catch{fishing=[];}}const table=n.ioTable&&n.ioTable!=="legacy"?fishing.find(x=>x.id===n.ioTable&&x.environment===n.environment):null;if(n.ioTable&&n.ioTable!=="legacy"&&!table)throw Error("Fishing table not found: "+n.ioTable);if(!table&&!catalog().fishTables[n.environment])throw Error("Invalid fishing environment: "+n.environment);data={name:n.name,environment:n.environment,ioTable:table?.id??"legacy",locationRules:!!table,rank:n.rank??1,dc:n.dc,uses:n.uses,respawnMinutes:0,renew:"once",radiusGrids:2,bait:true,tackle:table?defaultTackle(table.environment,table.name):"",treasure:false,lunker:false,worldfish:false,weather:null};}
  nodes.push({...n,id:uid(),data});
 }
 const threshold=budget(p);if(source)warnings.push("Existing map room zones are approximate; verify all placements against walls and obstacles. Original tokens are excluded from the copy.");if(raw.entry?.fromSourceTokens===true)warnings.push("Party arrival copied from the original map’s staged tokens: "+input.entry.points.map(pt=>pt.join(",")).join(" / ")+". The arrival zone is fitted to those actual positions.");for(const room of input.rooms){const hostiles=enemies.filter(e=>e.room===room.id&&e.role!=="npc"),adjusted=Math.round(hostiles.reduce((s,e)=>s+xp(e.cr),0)*multiplier(hostiles.length,p.length));if(adjusted>threshold[3])warnings.push("Room "+room.id+" exceeds deadly XP threshold ("+adjusted+" vs "+threshold[3]+").");}
 return {...input,imported:true,tracker:{confirmUnready:false},version:1,id:uid(),grid,party:p.map(a=>({uuid:a.uuid,name:a.name,level:level(a)})),threshold,enemies,nodes,errors,warnings,turn:0,awareness:"Unaware",noise:"Normal",log:[],cleared:[],bossId:enemies.find(e=>e.role==="boss")?.id??null,objectiveState:{},status:"active"};
}
async function importExpeditionBundle(raw,party){
 const shared=raw.sharedDungeon===true;
 const maximum=shared?12:4;
 if(!Array.isArray(raw.chapters)||raw.chapters.length<2||raw.chapters.length>maximum)throw Error("Choose 2–"+maximum+" adventure maps.");
 const chapters=shared?raw.chapters.map(ch=>({...ch,dungeonType:raw.dungeonType??ch.dungeonType})):raw.chapters;
 const selected=await selectAdventureSources(chapters,{always:true});
 if(!selected)return;
 const plans=[];
 for(const chapter of selected)plans.push(await prepareImport(chapter,party));
 if(plans.some(p=>!p.sourceSceneId||!shared&&!p.entry)||new Set(plans.map(p=>p.sourceSceneId)).size!==plans.length||!plans[0].entry){
  throw Error(shared?"Each floor needs a distinct existing map and the first map needs a party entry.":"Linked chapters need distinct existing maps and party entry positions.");
 }
 if(!shared)for(let i=1;i<plans.length;i++)for(const f of plans[i].followers??[]){
  if(!plans[i-1].enemies.some(e=>e.role==="npc"&&e.label===f.label))throw Error("Follower not found in preceding chapter: "+f.label);
 }
 const approved=await dialog(shared?"Shared Dungeon Preview":"Linked Adventure Preview",plans.map((p,i)=>"<h2>"+esc((i+1)+". "+p.name)+"</h2><p>"+esc(game.scenes.get(p.sourceSceneId)?.name)+"</p><p>"+esc(p.brief)+"</p>"+blueprint(p,false,p.rooms[0].id)+"<p>"+p.enemies.length+" creatures · "+p.nodes.length+" resource nodes · "+p.rooms.length+" journal areas</p><p>"+esc([...p.warnings,...p.errors].join(" • "))+"</p>"+p.rooms.map(r=>detail(p,r)).join("")).join("")+
  (shared?"<p>All floor copies share one dungeon clock. You can visit any floor without completing the others.</p>":"<p>Creates copies of the maps and places the party in the first chapter.</p>"),
  [action("import",shared?"Create Dungeon":"Create Linked Adventure",true)],760);
 if(!approved)return;
 const created=[];
 try{
  for(const p of plans)created.push(await build(p));
  for(const [i,{journal}] of created.entries()){
   if(shared){
    if(i>0)await linkDungeonScene(created[0].journal,journal);
   }else{
    await journal.update({[trackerFields+"nextJournalId"]:created[i+1]?.journal.id??null,[trackerFields+"previousJournalId"]:created[i-1]?.journal.id??null});
   }
  }
  await placeExpeditionParty(created[0].journal.getFlag(ID,FLAG));
  await created[0].scene.view();
  ui.notifications.info(shared?"Dungeon imported.":"Linked adventure imported.");
 }catch(error){
  ui.notifications.error("Import stopped. "+created.length+" scene copies were created. Inspect those copies before retrying.");
  throw error;
 }
}
export async function openExpeditionImporter(){
 gm();if(busy)return;busy=true;try{
 const list=roster();if(!list.length)throw Error("Configure the party roster first.");
 const choice=await dialog("S.I.D.E. · Import Adventure",'<p>Choose a Tower Saga adventure JSON file or paste the JSON. New map adventures create a scene; existing map adventures duplicate the referenced scene, preserving the original artwork and walls.</p><input type="file" name="file" accept=".json,application/json"><textarea name="json" rows="7" placeholder="Paste adventure JSON"></textarea>'+list.map(a=>'<label style="display:block"><input type="checkbox" checked name="party" value="'+esc(a.uuid)+'"> '+esc(a.name)+' · Level '+level(a)+'</label>').join(""),[{action:"preview",label:"Validate & Preview",callback:(_e,b)=>({file:b.form.elements.file.files[0],json:b.form.elements.json.value,party:[...b.form.querySelectorAll("[name=party]:checked")].map(x=>x.value)})}]);if(!choice)return;
 const p=list.filter(a=>choice.party.includes(a.uuid));if(!p.length)throw Error("Select at least one character.");
 if(choice.file&&choice.file.size>2000000)throw Error("Adventure file exceeds 2 MB.");const raw=choice.file?await choice.file.text():choice.json;if(raw.length>2000000)throw Error("Adventure JSON exceeds 2 MB.");
 if(raw.startsWith("PK\u0003\u0004"))throw Error("This is a ZIP archive. Extract it and select the adventure JSON file.");const parsed=JSON.parse(raw);if(parsed.schema==="tower-saga-expedition-bundle-v1"){await importExpeditionBundle(parsed,p);return;}
 const selected=await selectAdventureSources([parsed]);if(!selected)return;const plan=await prepareImport(selected[0],p);
 const source=plan.sourceSceneId?game.scenes.get(plan.sourceSceneId):null;
 const approved=await dialog("Import Preview",'<h2>'+esc(plan.name)+'</h2><p>'+esc(source?"Duplicate existing map: "+source.name:"Create new map")+'</p>'+blueprint(plan)+'<p>'+esc(plan.brief)+'</p><p>Party XP thresholds: '+plan.threshold.join(" / ")+'</p>'+plan.rooms.map(r=>detail(plan,r)).join("")+'<p><b>Warnings:</b> '+esc([...plan.warnings,...plan.errors.map(e=>"Unreadable pack: "+e)].join(" • ")||"None")+'</p><p>Review approximate room zones, placements, encounter difficulty and rewards. Existing maps preserve geometry; automatic movement follows authored connections and Foundry pathfinding, with manual fallback. No automatic loot awards or trap execution.</p>',[action("import","Create Expedition",true)],760);
 if(!approved)return;const {scene}=await build(plan);ui.notifications.info("Adventure imported.");await scene.view();
 }finally{busy=false;}
}
