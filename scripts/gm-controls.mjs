import {placeGuildObelisk} from "./guild-obelisk.mjs";
import {maxSystemLevel,state as progressionState} from "./progression.mjs";
import {openTravelManager,placeTravelObelisk} from "./quick-travel.mjs";
import {openQuestManager,placeQuestTile} from "./quests.mjs";
import {configureShop} from "./shops.mjs";
import {configurePuzzle} from "./puzzles.mjs";
import {selectedMonsters,setEncounterRole} from "./encounter-roles.mjs";
import {encounterRole,encounterRoleMode} from "./progression-loot.mjs";
import {registerWindow,raiseWindow} from "./window-manager.mjs";
import {gmCharacterOptions,resolveGMCharacter} from "./gm-selection.mjs";
import {chooseMapPlacement} from "./map-placement.mjs";
const ID="the-system",esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let root=null,mode="auto",tab="progression",busy=false,queued=false,buildingAll=false;
const api=()=>game.modules.get(ID).api;
const gm=()=>{if(!game.user.isGM)throw Error("GM only.");};
const options=()=>gmCharacterOptions(game.actors??[],canvas?.tokens?.placeables??[]);
const subject=()=>resolveGMCharacter(mode,options(),canvas?.tokens?.controlled??[]);
const groups={
 profession:[["catalog","Material & Recipe Catalog"],["train","Train Profession"],["fishingtrainer","Fishing Trainer"],["resetfishing","Reset Fishing State"],["xp","Award Profession XP"],["setxp","Set Profession XP"],["teach","Teach Recipe"],["contract","Turn In Contract"],["complete","Collect Ready Projects"],["installharvest","Install Native Harvest"],["harvest","Harvest Target"],["lunker","Lunker Reward"]],
 encounter:[["harvestbestiary","Bestiary"],["harvestpreview","Preview Harvest"],["creaturematerials","Export Target Materials"],["reviewharvest","Review Harvest Claim"]],
 world:[["buildall","Build All Compendiums"],["buildprofessions","Rebuild Profession Compendiums"],["createstation","Create Crafting Station Tile"],["placecreature","Place Creature"],["professiontrainer","Configure Profession Trainer"],["shop","Create / Manage Shop"],["travel","Travel Network Manager"],["obelisk","Place Travel Crystal"],["puzzle","Create / Manage Puzzle"],["quests","Quest Manager"],["questtile","Create Quest Tile"],["station","Configure Selected Station"],["safearea","Configure Safe Crafting Area"],["guildbank","Place Obelisk"],["botanical","Botanical Resource Nodes"],["miningnodes","Mining Resource Nodes"],["fishingnodes","Fishing Resource Nodes"],["fishcatalogexport","Export Fish Artwork Catalog"],["iocrystals","Build Purchased Fishing Crystals"],["spots","Legacy Resource Nodes"],["config","Advanced Catalog Configuration"],["partyframe","Select Party Folder"],["publishlayout","Publish HUD Layout to Players"]]
};
const button=(domain,action,label,disabled=false,key="")=>'<button type="button" data-domain="'+esc(domain)+'" data-action="'+esc(action)+'" data-key="'+esc(key)+'" '+(disabled?"disabled":"")+'>'+esc(label)+'</button>';
const block=(title,body)=>'<section class="ts-gm-group"><h3>'+esc(title)+'</h3>'+body+'</section>';
const grid=body=>'<div class="ts-gm-actions">'+body+'</div>';
function encounterRoleControls(){
 const tokens=selectedMonsters(),fresh=tokens.filter(t=>!t.getFlag(ID,"corpseLoot")?.status),roles=Object.fromEntries(["normal","boss","minion"].map(r=>[r,tokens.filter(t=>encounterRole(t)===r).length]));
 const detail=tokens.length?tokens.length+" selected · "+roles.normal+" normal · "+roles.boss+" boss · "+roles.minion+" minion · "+tokens.filter(t=>encounterRoleMode(t)==="auto").length+" automatic":"Select monster tokens on the scene.";
 return block("Encounter designations",'<p class="ts-gm-meta">'+esc(detail)+'</p>'+grid(button("world","roleauto","Automatic",!fresh.length)+button("world","rolenormal","Normal",!fresh.length)+button("world","roleboss","Mark Boss",!fresh.length)+button("world","roleminion","Mark Minion",!fresh.length)));
}
function render(){
 if(!root?.isConnected||busy)return;if(!game.user.isGM){close();return;}
 const rows=options(),resolved=resolveGMCharacter(mode,rows,canvas?.tokens?.controlled??[]),a=resolved.actor;
 const select=root.querySelector("[data-subject]"),missing=mode!=="auto"&&!rows.some(r=>r.uuid===mode);
 select.innerHTML='<option value="auto">Follow selected token</option>'+rows.map(r=>'<option value="'+esc(r.uuid)+'">'+esc(r.name)+'</option>').join("")+(missing?'<option value="'+esc(mode)+'">Unavailable character</option>':"");select.value=mode;
 root.querySelector("[data-subject-info]").textContent=a?a.name+(mode==="auto"?" · Selected token":" · Manual selection"):resolved.reason;
 const img=root.querySelector("[data-subject-image]");img.hidden=!a;if(a)img.src=a.img??"icons/svg/mystery-man.svg";
 for(const b of root.querySelectorAll("[data-tab]")){b.classList.toggle("selected",b.dataset.tab===tab);b.setAttribute("aria-pressed",String(b.dataset.tab===tab));}
 let html="";
 if(tab==="progression"){
  const s=a?api().gmProgressionStatus(a):null,disabled=!s?.exists;
  html=block("Character progression",'<p class="ts-gm-meta">'+(s?.exists?"Level "+s.level+" · "+s.ap+" available AP"+(s.approved?" · Level up authorized":"")+(s.respec?" · SIDE respec authorized":""):a?"No saved progression.":esc(resolved.reason))+'</p>'+grid(button("progression","authorize","Authorize Level Up",disabled||s.level>=20||s.approved)+button("progression","grant","Grant Level / AP",disabled||s.level>=20)+button("progression","unlock","Grant SIDE Attunement",disabled)+button("progression",s?.respec?"revokerespec":"authorizerespec",s?.respec?"Revoke SIDE Respec":"Authorize SIDE Respec",disabled||s.incomplete)));
  html+=block("GM testing",grid(button("testing","maxcharacter","Max Character & Professions",disabled||s?.incomplete)+button("testing","universalkit","Grant Universal Artisan Kit",!a||!!a?.getFlag(ID,"draft"))));
  html+=block("Skill lines",(s?.lines??[]).map(l=>'<div class="ts-gm-row"><span><b>'+esc(l.name)+'</b><small>Rank '+l.rank+'</small></span>'+button("progression","removeline","Remove",!l.removable,l.key)+'</div>').join("")||'<p class="ts-gm-meta">No skill lines.</p>');
  html+=block("Learned Skill Books",(s?.books??[]).map(b=>'<div class="ts-gm-row"><span>'+esc(b.name)+'</span>'+button("progression","forgetbook","Forget",false,b.id)+'</div>').join("")||'<p class="ts-gm-meta">No learned Skill Books.</p>');
  html+=block("Recovery",grid(button("progression","recover","Restore Progression",!a||s?.exists&&!s.incomplete)+button("progression","restorefeats","Restore Feat Choices",!s?.missingFeats)+(s?.lines??[]).filter(l=>l.missingSpells||l.missingChoices).map(l=>(l.missingSpells?button("progression","restore","Restore "+l.name+" Spells",false,l.key):"")+(l.missingChoices?button("progression","restorechoices","Restore "+l.name+" Choices",false,l.key):"")).join("")));
 }else if(tab==="professions"){
  html=block("Character professions",grid(groups.profession.map(([k,n])=>button("profession",k,n,!a)).join("")));
  html+=block("Profession compendiums",grid(button("world","buildprofessions","Rebuild Profession Compendiums")));
  html+=block("GM testing",grid(button("testing","maxcharacter","Max Character & Professions",!a||!progressionState(a)||!!progressionState(a)?.recoveryIncomplete||!!a?.getFlag(ID,"draft"))+button("testing","universalkit","Grant Universal Artisan Kit",!a||!!a?.getFlag(ID,"draft"))));
  html+=block("Encounter tools",'<p class="ts-gm-meta">Use Foundry’s target marker on the creature. The character above receives the rewards.</p>'+grid(groups.encounter.map(([k,n])=>button("world",k,n)).join("")))+encounterRoleControls();
 }else html=encounterRoleControls()+block("World & scene administration",'<p class="ts-gm-meta">These actions use the world or current scene, not the character selection.</p>'+grid(groups.world.map(([k,n])=>button("world",k,n)).join("")));
 root.querySelector("[data-body]").innerHTML=html;
}
export async function rebuildProfessionCompendiums(){
 gm();if(buildingAll)throw Error("A combined compendium build is already running.");
 return api().buildProfessionPacks();
}
export async function buildAllCompendiums(){
 gm();if(buildingAll)throw Error("A combined compendium build is already running.");buildingAll=true;
 try{
  const tasks=[["Fishing subclasses & ascensions",()=>api().buildFishingAscensions()],["Progression & skill books",()=>api().buildProgressionPacks({showReport:false})],["Profession materials, recipes & items",()=>api().buildProfessionPacks()]],results=[];
  for(const [name,run] of tasks){
   ui.notifications.info("Building "+name+"…");
   try{const result=await run();if(result===undefined)throw Error("Build already running or did not return a result.");results.push({name,result});}
   catch(e){console.error(ID,"Combined build",name,e);results.push({name,error:e.message});}
  }
  const lines=results.flatMap(({name,result,error})=>error?[name+": "+error]:[...(result?.missingDetails??result?.missing??[]).map(x=>name+": "+(typeof x==="string"?x:x.name+" — "+x.reason)),...(result?.packErrors??[]).map(x=>name+": "+String(x))]);
  const report=results.map(({name,result,error})=>'<p><b>'+esc(name)+'</b> — '+esc(error?"Failed":result===true?"Complete":result?.counts?result.counts.reduce((a,b)=>a+b,0)+" entries processed":(result?.standard??0)+(result?.extended??0)+(result?.general??0)+(result?.classSpecific??0)+" entries processed")+'</p>').join("")+'<p>'+lines.length+' issues reported.</p>'+(lines.length?'<textarea readonly style="width:100%;height:240px;resize:vertical">'+esc(lines.join("\n"))+'</textarea><p>Progression source diagnostics are also recorded in the GM journal.</p>':"");
  await foundry.applications.api.DialogV2.wait({window:{title:"All Compendiums — Build Report"},position:{width:620},content:report,buttons:[{action:"done",label:"Done"}],close:()=>null});
  return {results,issues:lines};
 }finally{buildingAll=false;}
}
async function placeCreature(){
 gm();const scene=canvas.scene;if(!scene)throw Error("Open a scene first.");
 const actors=[...game.actors].filter(a=>a.type==="npc").sort((a,b)=>a.name.localeCompare(b.name));
 if(!actors.length)throw Error("Import an NPC into the Actors directory first.");
 const choice=await foundry.applications.api.DialogV2.wait({window:{title:"Place Creature"},position:{width:420},content:'<div class="form-group"><label>Creature</label><select name="actor">'+actors.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join("")+'</select></div><div class="form-group"><label>Hidden from players</label><input name="hidden" type="checkbox"></div>',buttons:[{action:"place",label:"Place on Map",callback:(_e,b)=>({actor:b.form.elements.actor.value,hidden:b.form.elements.hidden.checked})},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
 if(!choice)return;
 const actor=game.actors.get(choice.actor);if(!actor)throw Error("Creature no longer exists.");
 const token=await actor.getTokenDocument({hidden:choice.hidden},{parent:scene}),grid=Number(scene.grid?.size)||100;
 const p=await chooseMapPlacement(scene,{width:Number(token.width)*grid,height:Number(token.height)*grid,src:token.texture?.src,name:actor.name,hidden:choice.hidden});
 if(!p)return;if(canvas.scene?.id!==scene.id)throw Error("Scene changed.");
 const data=token.toObject();delete data._id;await scene.createEmbeddedDocuments("Token",[{...data,...p}]);
}
function schedule(){if(!root?.isConnected||queued)return;queued=true;requestAnimationFrame(()=>{queued=false;render();});}
function close(){root?.remove();root=null;}
export function openGMControls(){
 gm();if(root?.isConnected){root.classList.remove("collapsed");raiseWindow(root);render();return root;}
 root=document.createElement("section");root.className="ccs-cs ts-gm-panel";root.style.left=Math.max(0,(innerWidth-480)/2)+"px";root.style.top=Math.max(0,(innerHeight-650)/2)+"px";
 root.innerHTML='<header><span><i class="fas fa-shield-halved"></i> THE SYSTEM · GM CONTROLS</span><div><button data-minimize title="Minimize"><i class="fas fa-minus"></i></button><button data-close title="Close"><i class="fas fa-xmark"></i></button></div></header><div class="ccs-cs-main"><div class="ts-gm-subject"><img data-subject-image hidden alt=""><div><label>Character<select data-subject aria-label="GM target character"></select></label><small data-subject-info aria-live="polite"></small></div></div><nav class="ts-gm-tabs"><button data-tab="progression">Progression</button><button data-tab="professions">Professions</button><button data-tab="world">World &amp; Scene</button></nav><div class="ts-gm-scroll" data-body></div></div>';
 const el=root;document.body.append(el);render();registerWindow(el,"gm-controls");
 el.querySelector("[data-subject]").addEventListener("change",e=>{mode=e.target.value;render();});
 el.addEventListener("click",async e=>{
  const b=e.target.closest("button");if(!b||b.disabled||!game.user.isGM)return;
  if(b.hasAttribute("data-close")){if(!busy)close();return;}
  if(b.hasAttribute("data-minimize")){el.classList.toggle("collapsed");return;}
  if(b.dataset.tab){if(!busy){tab=b.dataset.tab;render();}return;}
  if(!b.dataset.domain||busy)return;
  const {actor,reason}=subject(),domain=b.dataset.domain,action=b.dataset.action,key=b.dataset.key;
  if(domain!=="world"&&!actor){ui.notifications.warn(reason);render();return;}
  busy=true;for(const control of el.querySelectorAll("button,select"))control.disabled=true;
  try{
   gm();
   if(domain==="testing"){
    if(action==="universalkit"){const item=await api().grantUniversalKit(actor);ui.notifications.info(actor.name+" — "+item.name+" available in inventory.");}
    else if(action==="maxcharacter"){
     const s=progressionState(actor);if(!s||s.recoveryIncomplete||actor.getFlag(ID,"draft"))throw Error("Select a completed character with valid progression.");
     if(await foundry.applications.api.DialogV2.confirm({window:{title:"Max Character & Professions"},content:"<p>Set "+esc(actor.name)+" to System level 20, maximum rank in every profession, and unlock every recipe, including talent-gated recipes? Existing class ranks, AP allocations and talents are preserved.</p>",rejectClose:false})){
      const level=await maxSystemLevel(actor);const result=await api().maxProfessions(actor);
      ui.notifications.info(actor.name+" — Level "+level.level+" · "+level.ap+" available AP · "+result.professions+" max professions · "+result.recipes+" recipes unlocked.");
     }
    }else throw Error("Unknown GM testing action.");
   }else if(domain==="progression")await api().runGMProgression(actor,action,key);
   else if(domain==="profession")await api().gmAction(actor,action);
   else if(["roleauto","rolenormal","roleboss","roleminion"].includes(action))await setEncounterRole(action.slice(4));
   else if(action==="placecreature")await placeCreature();
   else if(action==="shop")await configureShop();
   else if(action==="travel")openTravelManager();
   else if(action==="obelisk")await placeTravelObelisk();
   else if(action==="puzzle")await configurePuzzle();
   else if(action==="quests")openQuestManager(actor);
   else if(action==="questtile")await placeQuestTile();
   else if(action==="buildall")await buildAllCompendiums();
   else if(action==="buildprofessions")await rebuildProfessionCompendiums();
   else if(action==="publishlayout")await api().publishGMLayout();
   else if(action==="partyframe")await api().configurePartyFrame();
    else if(action==="guildbank")await placeGuildObelisk();
   else await api().gmAction(null,action);
  }catch(error){console.error(ID,"GM Controls",action,actor?.uuid,error);ui.notifications.error(error.message);}
  finally{busy=false;for(const control of el.querySelectorAll("button,select"))control.disabled=false;render();}
 });
 const header=el.querySelector("header");header.addEventListener("pointerdown",e=>{if(e.button!==0||e.target.closest("button"))return;const b=el.getBoundingClientRect(),dx=e.clientX-b.left,dy=e.clientY-b.top;header.setPointerCapture(e.pointerId);const move=e=>{el.style.left=Math.max(0,Math.min(innerWidth-80,e.clientX-dx))+"px";el.style.top=Math.max(0,Math.min(innerHeight-35,e.clientY-dy))+"px";};header.addEventListener("pointermove",move);header.addEventListener("lostpointercapture",()=>header.removeEventListener("pointermove",move),{once:true});});
 return el;
}
Hooks.once("init",()=>game.keybindings.register(ID,"gmControls",{name:"Open GM Controls",restricted:true,editable:[{key:"KeyG",modifiers:["Alt"]}],onDown:()=>{if(!game.user.isGM)return false;openGMControls();return true;}}));
Hooks.once("ready",()=>{if(game.user.isGM)Object.assign(game.modules.get(ID).api??={},{openGMControls,buildAllCompendiums,rebuildProfessionCompendiums});});
Hooks.on("renderActorDirectory",(app,html)=>{const el=html instanceof HTMLElement?html:html?.[0];if(!game.user.isGM||!el||el.querySelector(".ts-gm-launch"))return;const b=document.createElement("button");b.type="button";b.className="ts-gm-launch";b.innerHTML='<i class="fas fa-shield-halved"></i> GM Controls';b.title="The System — GM Controls (Alt+G)";b.onclick=()=>openGMControls();const creator=el.querySelector(".ts-launch"),header=el.querySelector(".directory-header,header.directory-header,.directory-controls,.header-actions"),list=el.querySelector(".directory-list");if(creator)creator.after(b);else if(header)header.after(b);else if(list)list.before(b);else el.append(b);});
for(const name of ["controlToken","canvasReady","createActor","updateActor","deleteActor","createToken","updateToken","deleteToken","createItem","updateItem","deleteItem","targetToken"])Hooks.on(name,schedule);
