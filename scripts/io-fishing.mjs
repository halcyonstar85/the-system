import {fishingInventory} from "./inventory-storage.mjs";
import {evaluateFishingRoll} from "./fishing-roll-chat.mjs";
import {applyFishingBobber} from "./fishing-consumables.mjs";
import {fishingWeather} from "./fishing-talents.mjs";
import {itemRarity,setNativeRarity} from "./item-rarity-frame.mjs";
import {fishingFX,fishingBiteCue,finishFishingRetrieval} from "./fishing-fx.mjs";
import {gatheringSound} from "./gathering-ui.mjs";
import {fishArtwork} from "./fish-artwork.mjs";
import {FISH_MEAT_ICON} from "./fish-species-icons.mjs";
import {priceFishingJunk} from "./fishing-salvage.mjs";
import {fishKnowledge,fishingCheckPresentation} from "./fishing-knowledge.mjs";
import {ENCHANTED_STYLES,enchantedStyle} from "./enchanted-fishing-style.mjs";
import {fishingRetrieval,retrieveBeforeResult} from "./fishing-wait.mjs";
import {combatCatchUuid} from "./fishing-combat.mjs";
import {poolCombatChance,pickCombatRow} from "./leviathan-pools.mjs";
import {locationEnvironment,environmentLabel,nodeWeather,fishingDice,hasRequiredTackle} from "./fishing-location.mjs";
import {markCaughtBeast} from "./caught-beast-bait.mjs";
import {tackleBoxName,fishingBait,fishingLoadout,resolveFishingLoadout} from "./fishing-equipment.mjs";
import {FISHING_TRAINING,learnedBasicStyles,trainingRank,fishingTalentBonus,fishingTableBonus,dailyTechnique,spendTechnique,fishingStyleIcon,fishingTrainingDescription} from "./fishing-progression.mjs";
export const IO="io-wsd-fishing",TABLES=IO+"."+IO+"-tables",OPTIONS=IO+"."+IO+"-character-options";
const ID="the-system",esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const ioActive=()=>!!game.modules.get(IO)?.active&&!!game.packs.get(TABLES);
const defaults={freshwater:"MsHGXhoWCzcUDWrH",underground:"EXrE6C1IFrtXMTM5",frozen:"QSOi9NRZmYMlXr9f",fey:"MT6KZDLy2k7YuyNK",extraplanar:"7Vpeiv3M8l3Gi6JI",infernal:"xog84NDGgOAcVW2v"};
const rows=t=>[...(t.results??[])],description=r=>String(r?.description??r?.text??""),plain=s=>String(s??"").replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").trim();
export function parseCatch(row){
 const text=plain(description(row)),ref=text.match(/@UUID\[([^\]]+)\]\{([^}]+)\}/),dc=text.match(/Fishing DC:\s*(\d+)/i),attempts=text.match(/Attempts:\s*(\d+)/i),successes=text.match(/Successes:\s*(\d+)/i);
 return {uuid:ref?.[1]??row?.documentUuid??"",name:ref?.[2]??row?.name??text,dc:dc?Number(dc[1]):null,attempts:Number(attempts?.[1]??1),successes:Number(successes?.[1]??1),text};
}
export function lunkerMultiplier(attempts,successes){return Math.max(.5,1+(successes-1)-.5*(attempts-successes));}
export function tableResult(table,total){return rows(table).find(r=>Number(r.range?.[0])<=total&&Number(r.range?.[1])>=total);}
export async function combatFishingRows(table){
 const candidates=rows(table).filter(row=>parseCatch(row).dc!==null&&parseCatch(row).uuid);
 const entries=await Promise.all(candidates.map(async row=>{
  const item=await fromUuid(parseCatch(row).uuid);
  if(item?.documentName!=="Item")return null;
  const doc=new DOMParser().parseFromString(item.system.description?.value??"","text/html");
  const uuid=combatCatchUuid([...doc.querySelectorAll(".fish-effect")].map(e=>e.textContent).join("\n"));
  return uuid?{row,uuid,weight:Math.max(1,Number(row.range?.[1])-Number(row.range?.[0])+1||1)}:null;
 }));
 return entries.filter(Boolean);
}
export async function poolCombatTable(table,environment){
 const local=await combatFishingRows(table);
 if(local.length)return {table,entries:local};
 for(const candidate of await ioLocationOptions()){
  if(candidate.environment!==environment||candidate.id===table.id)continue;
  const t=await game.packs.get(TABLES).getDocument(candidate.id),entries=t?await combatFishingRows(t):[];
  if(entries.length)return {table:t,entries};
 }
 return {table,entries:[]};
}
export async function ioLocationOptions(){
 if(!ioActive())return [];
 const pack=game.packs.get(TABLES),docs=await pack.getDocuments();
 return docs.filter(t=>rows(t).some(r=>parseCatch(r).dc!==null)).map(t=>({id:t.id,name:t.name,environment:locationEnvironment(t.folder?.id??t.toObject().folder)})).sort((a,b)=>a.name.localeCompare(b.name));
}
export async function ioTableOptions(){return (await ioLocationOptions()).map(t=>[t.id,environmentLabel(t.environment)+" — "+t.name]);}
export function configuredFishingTable(spot){return spot.ioTable==="legacy"?"":spot.ioTable||defaults[spot.environment??"freshwater"]||"";}
export async function ioTable(spot){
 if(spot.ioTable==="legacy")return null;
 if(!ioActive()){if(spot.ioTable)throw Error("Activate the purchased fishing module to use this spot.");return null;}
 const id=configuredFishingTable(spot);if(!id)return null;
 const t=await game.packs.get(TABLES).getDocument(id);
 if(!t||!rows(t).some(r=>parseCatch(r).dc!==null))throw Error("Fishing table unavailable. Reconfigure this node.");
 return t;
}
export function availableStyles(a,state={}){return learnedBasicStyles(state,fishingInventory(a));}
export async function fishingPrompt(a,spot,preferred={},state={},equipBait=null){
 const t=await ioTable(spot),loadout=fishingLoadout(fishingInventory(a),preferred),styles=availableStyles(a,state);
 const allowed=ability=>{try{if(t||ability!=="wis")resolveFishingLoadout(fishingInventory(a),loadout,ability,spot.tackle);return true;}catch{return false;}};
 if(!styles.some(([ability])=>allowed(ability)))throw Error(spot.tackle?"Equip "+tackleBoxName(spot.tackle)+" in the inventory.":"Equip a Tackle Box in the inventory (or learn Noodling).");
 let ability=styles.some(([k])=>k===preferred.style&&allowed(k))?preferred.style:styles.find(([k])=>allowed(k))[0],baitId=loadout.bait,magicStyle=enchantedStyle(preferred.enchantedStyle);
 const describe=b=>b?.artificial?b.durability+"/"+b.maxDurability+" durability · Fly Fishing only":b?.tinker?"Tinker Fishing only · "+(b.tinker==="blast"?"Charge":"Automaton"):b?.caughtBeast?"+"+b.check+" fishing checks · +"+(b.rewardChance*100).toFixed(1)+"% progression reward chance":b?[(b.check?"+"+b.check+" fishing checks":""),(b.table?"+"+b.table+" fishing table":"")].filter(Boolean).join(" · ")||"Ordinary bait":"No bait selected";
 while(true){
  const entries=fishingInventory(a).map(i=>({i,b:fishingBait(i,spot.environment)})).filter(x=>x.b),selected=entries.find(x=>x.b.id===baitId);
  const icons='<div class="ts-fish-style-grid">'+styles.map(([k,name])=>{const e=FISHING_TRAINING.find(x=>!x.manual&&x.kind==="style"&&x.ability===k),ok=allowed(k),hint=fishingTrainingDescription(e)+(ok?"":" Requires compatible tackle.");return '<label class="ts-fish-style" title="'+esc(hint)+'"><input type="radio" name="ability" value="'+esc(k)+'" '+(k===ability?"checked ":"")+(ok?"":"disabled")+'><span><i class="fas '+fishingStyleIcon(k)+'"></i><b>'+esc(name)+'</b></span></label>';}).join("")+'</div>';
  const magicBox=styles.some(([k])=>k==="cha")?'<div class="ts-enchanted-style-picker"><label>Enchanted Fishing appearance</label><div class="ts-fish-style-grid">'+Object.entries(ENCHANTED_STYLES).map(([k,info])=>'<label class="ts-fish-style ts-enchanted-style-'+k+'" title="'+esc(info.description+' Visual only; uses Charisma.')+'"><input type="radio" name="enchantedStyle" value="'+k+'" '+(magicStyle===k?"checked":"")+'><span><i class="fas '+info.icon+'"></i><b>'+info.name+'</b></span></label>').join("")+'</div></div>':"";
  const baitBox='<details class="ts-fish-bait-select"><summary><span class="ts-fish-bait-preview">'+(selected?'<img src="'+esc(selected.i.img||"icons/svg/item-bag.svg")+'" alt="">':'<i class="fas fa-worm"></i>')+'<span><b>'+esc(selected?.b.name??"Choose Bait")+'</b><small>'+esc(describe(selected?.b))+'</small></span></span></summary><div class="ts-fish-bait-options">'+(spot.bait===false?'<label><input type="radio" name="bait" value="" '+(!baitId?"checked":"")+'> No bait</label>':"")+entries.map(({i,b})=>'<label><input type="radio" name="bait" value="'+esc(b.id)+'" '+(b.id===baitId?"checked":"")+'><img src="'+esc(i.img||"icons/svg/item-bag.svg")+'" alt=""><span><b>'+esc(b.name)+' ×'+i.system.quantity+'</b><small>'+esc(describe(b))+'</small></span></label>').join("")+(entries.length?"":"<p>No bait in inventory.</p>")+'</div></details>';
  const read=(_e,b)=>({ability:b.form.querySelector('input[name="ability"]:checked')?.value??ability,baitId:b.form.querySelector('input[name="bait"]:checked')?.value??"",enchantedStyle:enchantedStyle(b.form.querySelector('input[name="enchantedStyle"]:checked')?.value??magicStyle)});
  const choice=await foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog"],window:{title:"Fishing"},position:{width:480},content:'<section class="ts-fishing-panel"><header><i class="fas fa-fish"></i><div><strong>'+esc(spot.name)+'</strong></div></header><label>Fishing style</label>'+icons+magicBox+'<label>Bait</label>'+baitBox+'</section>',buttons:[{action:"cast",label:"Cast Line",callback:(e,b)=>({...read(e,b),cast:true})},{action:"equip",label:"Equip Bait",callback:(e,b)=>({...read(e,b),cast:false})},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
  if(!choice)return null;
  ability=choice.ability;baitId=choice.baitId;magicStyle=choice.enchantedStyle;
  if(baitId&&!entries.some(x=>x.b.id===baitId)){ui.notifications.warn("Selected bait is no longer available.");continue;}
  if(equipBait)await equipBait(baitId,ability,magicStyle);
  if(!choice.cast)continue;
  if(spot.bait!==false&&!baitId){ui.notifications.warn("Choose a bait before casting.");continue;}
  if(baitId&&!fishingBait(fishingInventory(a).find(i=>i.id===baitId),spot.environment,ability)){ui.notifications.warn("This bait requires "+(entries.find(x=>x.b.id===baitId)?.b.requiredStyle??"Fly Fishing")+". Select another style or bait.");continue;}
  return {ability,tackleId:loadout.tackle,rodId:loadout.rod,baitId,enchantedStyle:magicStyle,interactive:!!t};
 }
}
// Only presentation and player choices run on the requesting client. All dice,
// reward decisions and attempt counts remain authoritative on the GM.
export async function fishingStepDialog(step,fxId=null){
 if(step.kind==="check"||step.kind==="frost"||step.kind==="landed"||step.kind==="technique"&&step.hooked!==false)await fishingBiteCue(fxId);
 const header='<header>'+(step.img?'<img src="'+esc(step.img)+'" alt="">':step.unknown?'<span class="ts-fish-unknown" aria-hidden="true">?</span>':'<i class="fas fa-fish"></i>')+'<div><strong>'+esc(step.name??"Fishing")+'</strong><small>'+esc(step.subtitle??"")+'</small></div></header>';
 const safeButtons=(choices)=>choices.map(([action,label])=>({action,label,callback:()=>{if(action==="reel")fishingFX(fxId,"reel");return action;}}));
 const fallback=step.kind==="landed"?"keep":step.kind==="select"?"default":(step.kind==="frost"||step.kind==="technique"||step.kind==="bobber")?"skip":step.kind==="bobber-result"?"original":"abandon";
 let body="",buttons=[];
 if(step.kind==="technique"){
  body='<p>'+esc(step.description)+'</p><small>'+esc(step.charges)+' uses remaining today</small>';buttons=safeButtons([["use","Use Technique"],["skip","Continue"]]);
 }else if(step.kind==="frost"){
  body='<p>Use Flash Freeze to reduce the Catch DC by 5 for this encounter?</p><div class="ts-fish-stat"><span>Charges remaining</span><b>'+esc(step.charges)+'</b></div>';buttons=safeButtons([["freeze","Flash Freeze"],["skip","Continue"]]);
 }else if(step.kind==="bobber"){
  body='<div class="ts-fish-stat"><span>Current check</span><b>'+esc(step.total)+'</b></div><p>Use a fishing bobber to roll one additional d20. Choose which check to keep.</p><select name="bobber">'+(step.choices??[]).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+' ×'+esc(x.quantity)+'</option>').join("")+'</select>';
  buttons=[{action:"use-bobber",label:"Use Bobber",callback:(_e,b)=>b.form.elements.bobber.value},...safeButtons([["skip","Keep Current Roll"]])];
 }else if(step.kind==="bobber-result"){
  body='<p>Choose which fishing check to keep.</p><div class="ts-fish-stat"><span>Original check</span><b>'+esc(step.original)+'</b></div><div class="ts-fish-stat"><span>Additional check</span><b>'+esc(step.extra)+'</b></div>';
  buttons=safeButtons([["original","Keep Original"],["extra","Use Additional Roll"]]);
 }else if(step.kind==="select"){
  body='<p>Exceptional cast! Choose a catch.</p><select name="fish">'+(step.choices??[]).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join("")+'</select>';
  buttons=[{action:"select",label:"Hook Fish",callback:(_e,b)=>b.form.elements.fish.value}];
 }else if(step.kind==="check"){
  const needed=step.required,remaining=step.remaining,done=step.successes;
  body='<div class="ts-fish-progress'+(step.unknown?" unknown":"")+'">'+(step.unknown?'<span></span>':Array.from({length:Math.min(needed,30)},(_,i)=>'<span class="'+(i<done?"complete":"")+'"></span>').join(""))+'</div><div class="ts-fish-stat"><span>Successful checks</span><b>'+(needed==null?"? / ?":done+" / "+needed)+'</b></div><div class="ts-fish-stat"><span>Attempts remaining</span><b>'+(remaining??"?")+'</b></div><div class="ts-fish-stat"><span>Catch DC</span><b>'+(step.dc??"?")+'</b></div><div class="ts-fish-stat"><span>Fishing modifier</span><b>'+(step.mod>=0?"+":"")+step.mod+'</b></div>'+(step.last?'<div class="ts-fish-last '+(step.last.success?"good":"bad")+'">Last check: '+step.last.total+' — '+(step.last.success?"Success":"Miss")+'</div>':'');
  buttons=safeButtons([["reel","Make Fishing Check"],["abandon","Let It Go"]]);
 }else if(step.kind==="landed"){
  body='<div class="ts-fish-last good">Catch secured!</div><div class="ts-fish-stat"><span>Weight</span><b>'+esc(step.weight)+' lb</b></div><div class="ts-fish-stat"><span>Fish level</span><b>'+esc(step.level)+'</b></div><p>Choose what to do with your catch.</p>';
  buttons=safeButtons([["keep","Catch"],["release","Release"]]);
 }
 return foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog"],window:{title:"Fishing Encounter"},position:{width:420},content:'<section class="ts-fishing-panel">'+header+body+'</section>',buttons,close:()=>fallback,rejectClose:false});
}
export async function fishingResultDialog(result,fxId=null){
 const e=result.fishing;if(!e)return;
 if(e.kind==="junk"||e.kind==="manual"||e.kind==="fish")await fishingBiteCue(fxId);
 const retrieval=fishingRetrieval(e),early=retrieveBeforeResult(e);
 if(early)await finishFishingRetrieval(fxId,retrieval);
 const stat=(label,value)=>value==null?"":'<div class="ts-fish-stat"><span>'+esc(label)+'</span><b>'+esc(value)+'</b></div>';
 const rows=(result.rewards??[]).map(r=>'<div class="ts-fish-result-reward">'+(r.img?'<img src="'+esc(r.img)+'" alt="">':'')+'<span>'+esc(r.name)+'</span><b>×'+esc(r.quantity)+'</b></div>').join("");
 const history=(e.checks??[]).map((v,i)=>'<div class="ts-fish-stat"><span>Check '+(i+1)+'</span><b class="'+(v.success?"good":"bad")+'">'+esc(v.total)+' · '+(v.success?"Success":"Miss")+'</b></div>').join("");
 const art=e.img?'<img src="'+esc(e.img)+'" alt="">':e.unknown?'<span class="ts-fish-unknown" aria-hidden="true">?</span>':'<i class="fas fa-fish" aria-hidden="true"></i>';
 const hook='<svg class="ts-fish-result-hook" viewBox="0 0 120 180" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><circle cx="78" cy="19" r="10"/><path d="M78 29V123C78 147 64 162 43 162C21 162 9 146 9 125C9 109 16 96 29 85L26 110M29 85L45 103"/></g></svg>';
 let note=String(result.message??"");
 // The successful catch's weight is a dedicated stat, not a duplicate headline.
 if(e.kind==="fish"&&e.weight!=null){
  const prefix=e.name+" · "+e.weight+" lb"+(e.lunker?" · Lunker":"");
  if(note.startsWith(prefix))note=note.slice(prefix.length).replace(/^\s*·\s*/,"").trim();
 }
 const details=stat("Weight",e.weight==null?null:e.weight+" lb")+stat("Fish level",e.level)+stat("Catch DC",e.dc)+stat("Catch type",e.lunker?"Lunker":null);
 const discovery=e.newDiscovery===true;
 const banner=discovery?'<div class="ts-fish-discovery-banner" role="status"><i class="fas fa-star" aria-hidden="true"></i><div><strong>New Fish Discovered!</strong><small>Added to Discoveries</small></div><i class="fas fa-star" aria-hidden="true"></i></div>':"";
 const content='<section class="ts-fishing-panel ts-fish-result-card'+(discovery?" ts-fish-new-discovery":"")+'">'+banner+'<div class="ts-fish-result-hero"><div class="ts-fish-result-art">'+art+'</div><div class="ts-fish-result-info">'+hook+'<div class="ts-fish-result-data"><strong class="ts-fish-result-name">'+esc(e.name??"Fishing")+'</strong><small class="ts-fish-result-outcome">'+esc(e.outcome??"")+'</small>'+details+(note?'<p class="ts-fish-result-note">'+esc(note)+'</p>':"")+(history?'<div class="ts-fish-result-heading">Fishing checks</div>'+history:"")+'</div></div></div>'+(rows?'<section class="ts-fish-result-rewards"><div class="ts-fish-result-heading">Rewards</div>'+rows+'</section>':"")+'</section>';
 if(discovery)gatheringSound("fish-discovery");
 await foundry.applications.api.DialogV2.prompt({classes:["ts-holographic-dialog"],window:{title:"Fishing Result"},position:{width:490},content,ok:{label:"Continue",callback:()=>{if(!early)fishingFX(fxId,retrieval);return true;}},rejectClose:false});
 // Empty and failed casts still wait for acknowledgement before retrieval.
 if(!early)fishingFX(fxId,retrieval);
}
function safeFormula(v){return /^[0-9dD+\- ()*/.]+$/.test(v)&&v.length<80?v:"";}
const getNumber=(v)=>Number.isFinite(Number(v))?Number(v):0;
function bonuses(a,key){
 const direct=a.system?.[key];if(direct!==undefined&&Number.isFinite(Number(direct)))return Number(direct);
 let n=0;for(const effect of a.allApplicableEffects?.()??[]){if(effect.disabled||effect.isSuppressed||effect.active===false)continue;for(const change of effect.changes??[]){if(change.key==="system."+key&&Number(change.mode)===2)n+=getNumber(change.value);}}return n;
}
export async function resolveIOFishing(a,table,options={},talents={},baitBonus=0,choose=null,knowledge={},spot={},equipment={}){
 const ability=options.ability??"wis";if(!availableStyles(a,knowledge).some(([k])=>k===ability))throw Error("Fishing style not learned.");
 let disposition=["keep","release"].includes(options.disposition)?options.disposition:"keep";const rolls=[],checks=[];
 const roll=async(formula,mod,label)=>{const r=await evaluateFishingRoll(formula,{mod});rolls.push({roll:r,label});return r.total;};
 const weather=fishingWeather(talents,nodeWeather(spot));
 const day=Number(equipment.day??0),trained=id=>trainingRank(knowledge,FISHING_TRAINING.find(e=>e.id===id),fishingInventory(a));
 const offer=async(id,name,description,limit)=>{
  if(!choose||!dailyTechnique(knowledge,id,day,limit))return false;
  const action=await choose({kind:"technique",hooked:id!=="illusion",name,subtitle:"Fishing technique",description,charges:dailyTechnique(knowledge,id,day,limit)});
  return action==="use"&&spendTechnique(knowledge,id,day,limit);
 };
 const tableMod=weather.table+(equipment.tableBonus??0)+bonuses(a,"fishTableBonus")+fishingTableBonus(talents);
 let hook=await roll(fishingDice(100,weather.tableAdv),tableMod,"Fishing Table");
 if(hook<=100&&talents.capstone){const first=tableResult(table,Math.max(1,hook)),parsed=first?parseCatch(first):null;if((!parsed||parsed.dc===null&&!parsed.uuid)&&spendTechnique(knowledge,"master-waters-empty",day,1))hook=await roll(fishingDice(100,weather.tableAdv),tableMod,"Master of the Waters");}
 if(ability==="cha"&&trained("illusion")&&await offer("illusion","Illusion Bait","Add +"+(trained("illusion")*5)+" to the table roll of "+hook+".",2))hook+=trained("illusion")*5;
 let preferred=options.preferred,forcedCombat=null;
 if(poolCombatChance(spot)>0&&hook<=100){const chance=await roll("1d100",0,"Leviathan Pool — Predator Activity");if(chance<=poolCombatChance(spot)){
  const combatTable=spot.combatTable&&spot.combatTable!==table.id?await game.packs.get(TABLES).getDocument(spot.combatTable):table;
  const entries=combatTable?await combatFishingRows(combatTable):[];const weight=entries.reduce((n,e)=>n+e.weight,0);
  if(weight>0)forcedCombat=pickCombatRow(entries,await roll("1d"+weight,0,"Leviathan Pool — Combat Catch"));
 }}
 if(hook>100&&choose){const choices=rows(table).filter(r=>parseCatch(r).dc!==null).map((r,i)=>{const fish=parseCatch(r),k=fishKnowledge(knowledge,fish.uuid,fish.dc);return {id:r.id??r._id,name:k.known?fish.name:"Unknown Fish "+(i+1)+(k.dcKnown?" · DC "+fish.dc:"")};});preferred=await choose({kind:"select",name:"Exceptional Cast",subtitle:"Fishing table: "+hook,choices});}
 let row=forcedCombat??(hook>100?rows(table).find(r=>(r.id??r._id)===preferred&&parseCatch(r).dc!==null)??rows(table).filter(r=>parseCatch(r).dc!==null).at(-1):tableResult(table,Math.max(1,hook)));
 if(!row)return {kind:"nothing",rolls,message:"Nothing bites."};
 let encounter=parseCatch(row);
 if(encounter.dc===null){
  if(!encounter.uuid)return {kind:"nothing",rolls,message:"Nothing bites."};
  const junk=await fromUuid(encounter.uuid);
  if(junk?.documentName!=="RollTable")return {kind:"empty",rolls,message:"Nothing was recovered."};
  const formula=safeFormula(junk.formula??"");if(!formula)throw Error("Unsupported junk table formula.");
  const junkRoll=await roll(formula,0,"Fishing Junk Table"),jr=parseCatch(tableResult(junk,junkRoll)),item=jr.uuid?await fromUuid(jr.uuid):null;
  return item?.documentName==="Item"?{kind:"junk",rolls,item,message:"Recovered "+item.name}:{kind:"empty",rolls,message:"Nothing was recovered."};
 }
 const item=await fromUuid(encounter.uuid);if(item?.documentName!=="Item")throw Error("The fish compendium entry is unavailable.");
 const skill=a.system.skills?.sur??{},prof=getNumber(a.system.attributes?.prof),proficiency=getNumber(skill.value)*prof;
 const mod=weather.check+(ability==="str"?0:equipment.tackle?.bonus??0)+getNumber(a.system.abilities?.[ability]?.mod)+Math.floor(proficiency)+bonuses(a,"fishingCheckBonus")+baitBonus;
 const known=fishKnowledge(knowledge,item,encounter.dc);let successes=0,attempts=0,abandoned=false,frostUsed=false,observed=false,rerolled=false,observationBonus=0;
 if(!known.known&&trained("observation")&&await offer("observation","Relaxed Observation","Reveal the fish and its catch requirements for this encounter.",3)){observed=true;observationBonus=Math.max(0,trained("observation")-1); }
 if(choose&&ability!=="str"&&equipment.rod?.frost&&equipment.rod.charges>0){await Promise.resolve();const response=await choose({kind:"frost",name:"Frost Rod",img:equipment.rod.img,subtitle:"Flash Freeze",charges:equipment.rod.charges});frostUsed=response==="freeze";}
 const effectiveDC=Math.max(1,encounter.dc-(frostUsed?5:0));
 let maxAttempts=encounter.attempts,extended=false;
 while(successes<encounter.successes){
  if(attempts>=maxAttempts||successes+maxAttempts-attempts<encounter.successes){
   if(!extended&&!rerolled&&talents.resolve&&encounter.successes>1&&attempts>0&&successes+maxAttempts+1-attempts>=encounter.successes&&spendTechnique(knowledge,"deepwater-resolve",day,1)){extended=true;maxAttempts++;}else break;
  }
  const checkMod=mod+fishingTalentBonus(talents,{attempt:attempts,lunker:encounter.successes>1,known:known.known,lastFailed:checks.at(-1)?.success===false,final:attempts===maxAttempts-1})+(attempts===0?observationBonus:0);
  if(choose&&await choose(fishingCheckPresentation(knowledge,item,encounter,{effectiveDC,remaining:maxAttempts-attempts,successes,mod:checkMod,last:checks.at(-1),hook,img:fishArtwork(item),observed,revealProgress:!!talents.readstruggle&&encounter.successes>1}))!=="reel"){abandoned=true;break;}
  attempts++;let total=await roll(fishingDice(20,weather.checkAdv),checkMod,"Fishing Check "+attempts+(known.dcKnown||observed?" · DC "+effectiveDC:""));
  total=await applyFishingBobber({total,mod:checkMod,items:equipment.bobberItems,choose,roll,consume:equipment.consumeBobber});
  if(total<effectiveDC&&!rerolled&&!extended){
   const id=trained("fortune")&&dailyTechnique(knowledge,"fortune",day,3)?"fortune":null;
   if(id&&await offer(id,"Altered Fortune","Reroll the failed check; the new result replaces it.",3)){rerolled=true;total=await roll(fishingDice(20,weather.checkAdv),checkMod,"Fishing Check Reroll");}
  }
  const success=total>=effectiveDC;checks.push({total,success});if(success)successes++;
 }
 const result={rolls,item,encounter,successes,attempts,disposition,checks,abandoned,frostUsed,previouslyKnown:known.known};
 if(successes<encounter.successes)return {...result,kind:"escaped",message:known.known?item.name+(abandoned?" was let go.":" escaped ("+successes+"/"+encounter.successes+" successes)."):abandoned?"You let the unidentified fish go.":"The unidentified fish escaped."};
 const doc=new DOMParser().parseFromString(item.system.description?.value??"","text/html");
 const weightText=doc.querySelector(".weight")?.textContent??"",formula=safeFormula(weightText.match(/\[\[\/r\s+([^\]]+)\]\]/i)?.[1]?.trim()??"");
 const weight=formula?await roll(formula,0,"Catch Weight"):getNumber(item.system.weight?.value);
 const levelText=doc.querySelector(".level")?.textContent??"",level=getNumber(levelText.match(/Level\s+(\d+)/i)?.[1])||1;
 const multiplier=lunkerMultiplier(encounter.attempts,encounter.successes);
 // Special catch effects are never silently executed; some replace the catch entirely.
 const effects=[...doc.querySelectorAll(".fish-effect")].map(el=>el.textContent.trim()).filter(Boolean);
 const special=effects.join("\n"),combatActorUuid=combatCatchUuid(special);
 if(special&&spot?.leviathan)return {...result,kind:"manual",caught:true,weight,level,multiplier,message:"Hooked and landed "+item.name+" — special catch, GM resolution required.",source:item.uuid,special,combatActorUuid};
 if(choose){const choice=await choose({kind:"landed",name:item.name,img:fishArtwork(item),subtitle:encounter.successes>1?"Lunker landed":"Fish landed",weight,level});disposition=["keep","release"].includes(choice)?choice:"keep";}
 result.disposition=disposition;
 return {...result,kind:"fish",weight,level,multiplier,message:item.name+" · "+weight+" lb"+(encounter.successes>1?" · Lunker":"")};
}
export function caughtItem(result){
 const item=result.item,data=item.toObject();for(const k of ["_id","_stats","folder","ownership","sort"])delete data[k];
 data.system.quantity=1;
 if(result.kind==="junk")priceFishingJunk(data);
 if(result.kind==="fish"){data.img=fishArtwork(item);data.system.weight={value:result.weight,units:"lb"};if(data.system.price)data.system.price.value=Math.floor(Number(data.system.price.value??0)*result.multiplier);data.flags??={};data.flags[ID]??={};data.flags[ID].fishingCatch={source:item.uuid,weight:result.weight,level:result.level,lunker:result.encounter.successes>1,multiplier:result.multiplier,dc:result.encounter.dc,successes:result.encounter.successes,attempts:result.encounter.attempts};}
 return markCaughtBeast(data,item);
}
export function catchMaterial(result){
 const item=result.item,tier=itemRarity(item)||"common";
 return {id:"io-fish-"+item.id,definition:{name:item.name+" Meat",rarity:tier,tags:["fish","food","meat"],preparedFish:true,img:FISH_MEAT_ICON,description:"Fish harvested from a successful fishing encounter."},quantity:Math.max(1,Math.min(12,Math.ceil(result.weight/5*(result.carveSuccess?1:.5))))};
}
