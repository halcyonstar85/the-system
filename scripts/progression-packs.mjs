import {bossVisionBook,BOSS_VISION_KEY} from "./hunting-rules.mjs";
import {bookIcon,crystalIcon} from "./item-icons.mjs";
import {bundledCandidates,isolateBundledFeature,convertAstralArms} from "./bundled-progression-features.mjs";
import {featureKeys,subclassKey,sourceRules,matchingSubclass,matchingFeature,explainMissing,reviewedBookRequests,includeBookRequest,isAstralArmsWeapon} from "./progression-source-model.mjs";
import {bookTier,cleanBookFeature,crystalTier,nativeRarity,stripUnlockText} from "./progression-rarity.mjs";
import {ID,CLASSES,EXTENDED,BOOKS,isLuckyFeat,standard,specialization,norm,title,cloneData,ASC_RANK} from "./skill-catalogue.mjs";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const MIGRATION="progressionRarityMigration";
// Retired catalogue entries only. Do not delete imported sources or learned abilities.
const RETIRED_BOOKS=new Set(["book:bardicversatility","book:martialversatility","book:sorcerousversatility","book:primalcompanion"]);
const PACKS=[["ts-standard-ascensions","The System — Standard Ascension Crystals"],["ts-extended-ascensions","The System — Extended Ascension Crystals"],["ts-general-books","The System — General Skill Books"],["ts-class-books","The System — Class-Specific Skill Books"]];
let building=false;
function clean(d,level){
 const x=cloneData(d);delete x._stats;delete x.sort;delete x.flags;delete x.system.source;delete x.system.prerequisites;
 const node=document.createElement("div");node.innerHTML=x.system.description?.value??"";node.querySelectorAll(".secret").forEach(n=>n.remove());if(x.system.description)x.system.description.value=node.innerHTML;
 return cleanBookFeature(x,level);
}
function itemData(name,img,rarity,html,payload){
 return {name,type:"consumable",img,system:{type:{value:"other"},quantity:1,rarity,description:{value:html},uses:{max:"1",spent:0,autoDestroy:false}},flags:{[ID]:{consumable:payload,rewardTier:payload.tier}}};
}
async function packFor(name,label){
 let pack=game.packs.get("world."+name);
 if(!pack){const C=foundry.documents.collections.CompendiumCollection;pack=await C.createCompendium({name,label,type:"Item",package:"world",ownership:{PLAYER:"OBSERVER",ASSISTANT:"OWNER"}});}
 if(!pack)throw Error("Could not create pack: "+label);
 if(pack.locked)await pack.configure({locked:false});return pack;
}
async function writePack(pack,rows){
 const existing=await pack.getDocuments(),byKey=new Map(existing.map(d=>[d.getFlag(ID,"consumable")?.key,d]));
 const create=[],update=[];
 for(const d of rows){const old=byKey.get(d.flags[ID].consumable.key);if(old)update.push({...d,_id:old.id});else create.push(d);}
 if(create.length)await Item.createDocuments(create,{pack:pack.collection});
 if(update.length)await Item.updateDocuments(update,{pack:pack.collection});
 if(["world.ts-general-books","world.ts-class-books"].includes(pack.collection)){
  const retired=existing.filter(d=>{const payload=d.getFlag(ID,"consumable");return payload?.kind==="book"&&RETIRED_BOOKS.has(payload.key);}).map(d=>d.id);
  if(retired.length)await Item.deleteDocuments(retired,{pack:pack.collection});
 }
 await pack.configure({locked:true});
}
async function audit(data,missingDetails=[],errors=[]){
 const name="The System — GM Progression Sources";
 let j=game.journal.find(x=>x.name===name&&x.getFlag(ID,"sourceRegistry"));
 if(!j)j=await JournalEntry.create({name,ownership:{default:0},flags:{[ID]:{sourceRegistry:true}}});
 const html="<h2>Missing source diagnostics</h2>"+(missingDetails.length?missingDetails.map(x=>"<p><strong>"+esc(x.name)+"</strong> — "+esc(x.reason)+"</p>").join(""):"<p>No missing sources.</p>")+(errors.length?"<h3>Unreadable packs</h3>"+errors.map(x=>"<p>"+esc(x)+"</p>").join(""):"")+"<h2>Progression item provenance</h2><p>GM-only record of original installed source documents.</p>"+data.map(x=>"<p><strong>"+esc(x.name)+"</strong> — "+esc(x.source)+"<br>"+esc(x.uuid)+"</p>").join("");
 const page=j.pages.find(p=>p.name==="Source register");
 if(page)await page.update({"text.content":html,ownership:{default:0}});
 else await j.createEmbeddedDocuments("JournalEntryPage",[{name:"Source register",type:"text",text:{content:html,format:1},ownership:{default:0}}]);
 await j.update({ownership:{default:0}});
}
// A single index scan for the builder. Load only reviewed candidate documents.
async function scanProgressionSources(){
 const features=new Map(),subclasses=new Map(),errors=[],rejections=new Map(),requests=new Map(reviewedBookRequests(BOOKS).map(b=>[norm(b.name),b])),bundled=new Map();
 let readablePacks=0;
 const wantedClasses=new Map(Object.entries(CLASSES).map(([k,names])=>[k,new Set([...names,...EXTENDED[k]??[]].map(name=>subclassKey(k,name)))]));
 const allowUntagged=game.settings.get(ID,"untagged");
 const packs=[...game.packs].filter(p=>p.documentName==="Item"&&!p.collection.startsWith("world.ts-")&&!p.collection.startsWith("the-system.")).sort((a,b)=>Number(a.collection.startsWith("dnd5e."))-Number(b.collection.startsWith("dnd5e.")));
 const note=(key,row,pack,reason)=>{if(!rejections.has(key))rejections.set(key,[]);rejections.get(key).push({name:row.name,pack,reason});};
 const remember=(map,key,doc)=>{const old=map.get(key),score=d=>Number(d.system?.source?.rules==="2014")*10+Number(!String(d.pack??"").startsWith("dnd5e."))*2;if(!old||score(doc)>score(old))map.set(key,doc);};
 for(const pack of packs){
  let index;
  // Avoid nested projection collisions with already indexed parent fields such as system.source.
  // Only identifiers and document types are needed; rules are read from loaded documents.
  try{index=await pack.getIndex({fields:["type","system.classIdentifier"]});readablePacks++;}
  catch(error){errors.push(pack.collection+": "+error.message);continue;}
  for(const row of index){
   const cls=norm(row.system?.classIdentifier??row["system.classIdentifier"]),subKey=subclassKey(cls,row.name);
   const ids=(row.type==="feat"||isAstralArmsWeapon(row))?featureKeys(row.name).filter(k=>requests.has(k)).map(k=>"book:"+k):row.type==="subclass"&&wantedClasses.get(cls)?.has(subKey)?["ascension:"+cls+":"+subKey]:[];
   // Detect a familiar subclass name even when the imported class identifier is missing or wrong.
   if(row.type==="subclass"&&!ids.length)for(const [k,wanted] of wantedClasses){const alias=subclassKey(k,row.name);if(wanted.has(alias))note("ascension:"+k+":"+alias,row,pack.collection,"class identifier is "+(cls||"missing"));}
   const components=row.type==="feat"?bundledCandidates(row.name).filter(r=>requests.has(norm(r.name))):[];
   if(!ids.length&&!components.length)continue;
   let doc;
   try{doc=await pack.getDocument(row._id??row.id);}
   catch(error){for(const id of ids)note(id,row,pack.collection,"could not load document: "+error.message);continue;}
   if(!doc){for(const id of ids)note(id,row,pack.collection,"document unavailable");continue;}
   const reason=sourceRules(doc,pack.collection,allowUntagged);
   if(!reason)for(const rule of components){
    const key=norm(rule.name);if(features.has(key)||bundled.has(key))continue;
    const result=isolateBundledFeature(doc,rule);
    if(result.feature){const data=result.feature;bundled.set(key,{...data,uuid:doc.uuid,pack:doc.pack,bundledParent:doc.name,toObject:()=>foundry.utils.deepClone(data)});}
    else if(result.reason!=="no exact matching activity"||rule.name==="Bottled Respite")note("book:"+key,doc,pack.collection,"bundled component: "+result.reason);
   }
   for(const id of ids){
    if(reason){note(id,doc,pack.collection,reason);continue;}
    if(id.startsWith("book:")){
     const key=id.slice(5),b=requests.get(key);
     if(!matchingFeature(doc,b.name)||b.name==="Lucky"&&!isLuckyFeat(doc)){note(id,doc,pack.collection,"not the required feature type");continue;}
     if(isAstralArmsWeapon(doc)){const data=convertAstralArms(doc);if(!data){note(id,doc,pack.collection,"Astral Arms weapon has an unsupported activity layout");continue;}remember(features,key,{...data,uuid:doc.uuid,pack:doc.pack,bundledParent:doc.name+" (weapon)",toObject:()=>foundry.utils.deepClone(data)});}
     else remember(features,key,doc);
    }else{
     const [,k,key]=id.split(":");if(!matchingSubclass(doc,k,key)){note(id,doc,pack.collection,"class or subclass name mismatch");continue;}
     remember(subclasses,k+":"+key,doc);
    }
   }
  }
 }
 for(const [key,doc] of bundled)if(!features.has(key))features.set(key,doc);
 return {features,subclasses,rejections,errors,packs:packs.length,readablePacks};
}

export async function buildProgressionPacks({showReport=true}={}){
 if(!game.user.isGM)throw Error("GM only.");if(building)return;building=true;
 try{
 ui.notifications.info("Scanning installed 2014 class and feature compendiums.");
 const c=await scanProgressionSources();
 if(!c.readablePacks||(!c.features.size&&!c.subclasses.size)){
  console.error(ID,"Progression scan returned no usable sources",c.errors);
  throw Error("No usable 2014 progression sources were read. Existing compendiums are unchanged."+(c.errors.length?" First index error: "+c.errors[0]:" Check the installed class and feature packs."));
 }
 const rows=[[],[],[],[]],sources=[],missing=[],missingDetails=[],seenAscensions=new Set(),seenBooks=new Set();
 const miss=(name,key)=>{missing.push(name);missingDetails.push({name,reason:explainMissing(c.rejections.get(key)??[],c.errors)});};
 const record=(name,doc)=>sources.push({name,uuid:doc.uuid,source:JSON.stringify(doc.system.source??{})+(doc.bundledParent?" · Isolated from "+doc.bundledParent:"")});
 for(const [k,names] of Object.entries(CLASSES)){
 for(const [group,list] of [[0,names],[1,EXTENDED[k]??[]]]){
 for(const name of list){
 const canonical=subclassKey(k,name),request="ascension:"+k+":"+canonical;
 if(seenAscensions.has(request))continue;seenAscensions.add(request);
 const doc=c.subclasses.get(k+":"+canonical);
 if(!doc){miss(title(k)+": "+name,request);continue;}
 const key="ascension:"+k+":"+norm(specialization(doc.name));
 if(rows[group].some(d=>d.flags[ID].consumable.key===key))continue;
 const display=doc.name+" Ascension Crystal",tier=crystalTier(group===0?"standard":"extended",k);
 rows[group].push(itemData(display,crystalIcon(k,tier,doc.name),nativeRarity(tier),"<p>Establishes or replaces the "+esc(doc.name)+" specialization of the "+esc(title(k))+" skill line. If the skill line is locked, unlocks it at rank 0 without granting abilities. Base class features begin at rank 1. Subclass features begin at rank "+ASC_RANK[k]+" of this skill line, not total character level.</p>",{kind:"ascension",key,cls:k,name:doc.name,tier}));
 record(display,doc);
 }}
 }
 for(const b of reviewedBookRequests(BOOKS)){
 if(!includeBookRequest(b,c.features))continue;
 const bookKey=norm(b.name);if(seenBooks.has(bookKey))continue;seenBooks.add(bookKey);
 const doc=c.features.get(bookKey);
 if(!doc){miss("Skill Book: "+b.name,"book:"+bookKey);continue;}
 const category=b.cls||b.requires.length||b.replace?3:2,key="book:"+norm(b.name),meta=bookTier(b.name,doc),feature=clean(doc,meta.sourceLevel);
 const requirement=[b.cls?"Invested "+title(b.cls)+" rank":null,...b.requires.map(r=>r.replaceAll("|"," or "))].filter(Boolean);
 const html="<p>"+(category===3?"Class-Specific":"General")+" Skill Book. "+title(meta.tier)+". Requires an available Skill Book slot; no minimum character level.</p>"+(requirement.length?"<p><strong>Requirements:</strong> "+esc(requirement.join("; "))+"</p>":"")+(b.replace?"<p><strong>Replaces:</strong> "+esc(b.replace.replaceAll("|"," or "))+"</p>":"")+(feature.system.description?.value??"");
 const display="Skill Book: "+b.name;
 rows[category].push(itemData(display,bookIcon(b,doc),meta.rarity,html,{kind:"book",key,name:b.name,cls:b.cls,requires:b.requires,replace:b.replace,feature,sourceLevel:meta.sourceLevel,tier:meta.tier}));record(display,doc);
 }
 rows[2].push(bossVisionBook());
 for(let i=0;i<PACKS.length;i++){const pack=await packFor(...PACKS[i]);await writePack(pack,rows[i]);}
 await audit(sources,missingDetails,c.errors);
 const report={standard:rows[0].length,extended:rows[1].length,general:rows[2].length,classSpecific:rows[3].length,missing,missingDetails,packErrors:c.errors,scannedPacks:c.packs,readablePacks:c.readablePacks};
 console.log(ID,"Progression pack report",report);if(missing.length)console.warn(ID,"Unavailable source content:",missing);
 const summary="<p>Standard crystals: "+report.standard+" · Extended crystals: "+report.extended+"</p><p>General books: "+report.general+" · Class-specific books: "+report.classSpecific+"</p><p>Missing source records: "+missing.length+"</p><p>Readable source packs: "+c.readablePacks+" / "+c.packs+"</p>"+(c.errors.length?"<p>Some source packs could not be read. See the GM journal for index errors.</p>":"")+(missing.length?"<p>See GM journal: The System — GM Progression Sources for the complete diagnostic report.</p><details><summary>Missing records</summary><div style=\"max-height:42vh;overflow:auto\">"+missingDetails.map(x=>"<p><strong>"+esc(x.name)+"</strong><br>"+esc(x.reason)+"</p>").join("")+"</div></details>":"");
 if(showReport)await foundry.applications.api.DialogV2.wait({window:{title:"Progression Compendiums"},content:summary,buttons:[{action:"ok",label:"Done"}],close:()=>null});
 return report;
 }finally{building=false;}
}
// Upgrade previously distributed items as well as learned book abilities. Original imported rules sources are untouched.
function rewardPatch(item,actor=null){
 const payload=item.getFlag(ID,"consumable");
 if(payload?.kind==="book"&&payload.feature){const meta=bookTier(payload.name,payload.feature,payload.sourceLevel),feature=cleanBookFeature(payload.feature,meta.sourceLevel);return {"system.rarity":meta.rarity,"system.description.value":stripUnlockText(item.system.description?.value??"",meta.sourceLevel),["flags."+ID+".rewardTier"]:meta.tier,["flags."+ID+".consumable"]:{...payload,feature,sourceLevel:meta.sourceLevel,tier:meta.tier}};}
 if(item.getFlag(ID,"uniqueAscension"))return null;
 if(payload?.kind==="ascension"){const tier=crystalTier(item.getFlag(ID,"fishingCrystal")||["Harpooner","The Worldfish"].includes(payload.name)?"fishing":standard(payload.cls,payload.name)?"standard":"extended",payload.cls);return {"system.rarity":nativeRarity(tier),["flags."+ID+".rewardTier"]:tier,["flags."+ID+".consumable.tier"]:tier};}
 const key=item.getFlag(ID,"bookKey");if(!key||!actor)return null;const book=actor.getFlag(ID,"progression")?.books?.find(b=>b.key===key);if(!book)return null;const meta=bookTier(book.name,item,book.sourceLevel);return {"system.description.value":stripUnlockText(item.system.description?.value??"",meta.sourceLevel),["flags."+ID+".bookTier"]:meta.tier};
}
async function migrateProgressionRewards(){
 if(!game.user.isGM||game.users.activeGM&&game.users.activeGM.id!==game.user.id||game.settings.get(ID,MIGRATION)>=1)return;
 for(const a of game.actors.filter(a=>a.type==="character")){const updates=a.items.map(i=>{const patch=rewardPatch(i,a);return patch?{_id:i.id,...patch}:null;}).filter(Boolean);if(updates.length)await a.updateEmbeddedDocuments("Item",updates);}
 for(const i of game.items){const patch=rewardPatch(i);if(patch)await i.update(patch);}
 for(const name of [...PACKS.map(([name])=>"world."+name),"world.ts-fishing-ascensions"]){const pack=game.packs.get(name);if(!pack)continue;const wasLocked=pack.locked;try{if(wasLocked)await pack.configure({locked:false});const updates=(await pack.getDocuments()).map(i=>{const patch=rewardPatch(i);return patch?{_id:i.id,...patch}:null;}).filter(Boolean);if(updates.length)await Item.updateDocuments(updates,{pack:name});}finally{if(wasLocked)await pack.configure({locked:true});}}
 await game.settings.set(ID,MIGRATION,1);
}
Hooks.once("init",()=>{
 game.settings.register(ID,MIGRATION,{scope:"world",config:false,type:Number,default:0});
 const Base=foundry.applications.api.ApplicationV2;
 class Builder extends Base{
 static DEFAULT_OPTIONS={id:"ts-progression-packs",window:{title:"Build All Compendiums"},position:{width:460}};
 async _renderHTML(){const el=document.createElement("div");el.style.padding="12px";el.innerHTML="<p>Create or update progression, profession, skill book and fishing ascension compendiums. Existing item IDs are retained where possible. Missing content is reported.</p><button>Build Compendiums</button>";el.querySelector("button").onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{await game.modules.get(ID).api.buildAllCompendiums();await this.close();}catch(err){console.error(ID,err);ui.notifications.error(err.message);b.disabled=false;}};return el;}
 _replaceHTML(result,content){content.replaceChildren(result);}
 }
 game.settings.registerMenu(ID,"buildProgressionPacks",{name:"All System Compendiums",label:"Build All Compendiums",hint:"Build all System progression, profession and fishing compendiums.",icon:"fas fa-book",type:Builder,restricted:true});
});
async function seedBossVision(){if(!game.user.isGM||game.users.activeGM&&game.users.activeGM.id!==game.user.id)return;const pack=await packFor(...PACKS[2]);try{const existing=await pack.getDocuments();if(!existing.some(d=>d.getFlag(ID,"consumable")?.key===BOSS_VISION_KEY))await Item.createDocuments([bossVisionBook()],{pack:pack.collection});}finally{await pack.configure({locked:true});}}
Hooks.once("ready",()=>{seedBossVision().catch(e=>console.warn(ID,"Boss Vision compendium",e));Object.assign(game.modules.get(ID).api??={},{buildProgressionPacks,migrateProgressionRewards});migrateProgressionRewards().catch(e=>console.error(ID,"Progression rarity migration failed",e));if(game.user.isGM&&!game.packs.get("world.ts-standard-ascensions"))ui.notifications.info("The System: use Build All Compendiums in GM Controls.");});

import {installFold} from "./fold.mjs";
installFold();
