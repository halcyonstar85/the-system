import {bookTier,cleanBookFeature,crystalTier,nativeRarity,stripUnlockText} from "./progression-rarity.mjs";
import {ID,CLASSES,EXTENDED,BOOKS,content,isLuckyFeat,standard,specialization,norm,title,cloneData,ASC_RANK} from "./skill-catalogue.mjs";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const MIGRATION="progressionRarityMigration";
const PACKS=[["ts-standard-ascensions","The System — Standard Ascension Crystals"],["ts-extended-ascensions","The System — Extended Ascension Crystals"],["ts-general-books","The System — General Skill Books"],["ts-class-books","The System — Class-Specific Skill Books"]];
let building=false;
const image={crystal:"icons/commodities/gems/gem-faceted-round-blue.webp",book:"icons/sundries/books/book-embossed-clasp-blue.webp"};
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
 await pack.configure({locked:true});
}
async function audit(data){
 const name="The System — GM Progression Sources";
 let j=game.journal.find(x=>x.name===name&&x.getFlag(ID,"sourceRegistry"));
 if(!j)j=await JournalEntry.create({name,ownership:{default:0},flags:{[ID]:{sourceRegistry:true}}});
 const html="<h2>Progression item provenance</h2><p>GM-only record of original installed source documents.</p>"+data.map(x=>"<p><strong>"+esc(x.name)+"</strong> — "+esc(x.source)+"<br>"+esc(x.uuid)+"</p>").join("");
 const page=j.pages.find(p=>p.name==="Source register");
 if(page)await page.update({"text.content":html,ownership:{default:0}});
 else await j.createEmbeddedDocuments("JournalEntryPage",[{name:"Source register",type:"text",text:{content:html,format:1},ownership:{default:0}}]);
 await j.update({ownership:{default:0}});
}
export async function buildProgressionPacks(){
 if(!game.user.isGM)throw Error("GM only.");if(building)return;building=true;
 try{
 ui.notifications.info("Scanning installed 2014 class and feature compendiums.");
 const c=await content(true),rows=[[],[],[],[]],sources=[],missing=[];
 const record=(name,doc)=>sources.push({name,uuid:doc.uuid,source:JSON.stringify(doc.system.source??{})});
 for(const [k,names] of Object.entries(CLASSES)){
 for(const [group,list] of [[0,names],[1,EXTENDED[k]??[]]]){
 for(const name of list){
 const doc=c.subclass.find(d=>norm(d.system.classIdentifier)===k&&(norm(specialization(d.name))===norm(name)||norm(d.name)===norm(name)));
 if(!doc){missing.push(title(k)+": "+name);continue;}
 const key="ascension:"+k+":"+norm(specialization(doc.name));
 if(rows[group].some(d=>d.flags[ID].consumable.key===key))continue;
 const display=doc.name+" Ascension Crystal",tier=crystalTier(group===0?"standard":"extended",k);
 rows[group].push(itemData(display,image.crystal,nativeRarity(tier),"<p>Establishes or replaces the "+esc(doc.name)+" specialization of the "+esc(title(k))+" skill line. If the skill line is locked, unlocks it at rank 0 without granting abilities. Base class features begin at rank 1. Subclass features begin at rank "+ASC_RANK[k]+" of this skill line, not total character level.</p>",{kind:"ascension",key,cls:k,name:doc.name,tier}));
 record(display,doc);
 }}
 }
 for(const b of BOOKS){
 if(rows[2].concat(rows[3]).some(d=>d.flags[ID].consumable.key==="book:"+norm(b.name)))continue;
 const doc=b.name==="Lucky"?c.feat.find(isLuckyFeat):c.feat.find(d=>norm(d.name)===norm(b.name)||norm(d.name)===norm("Fighting Style: "+b.name)||norm(d.name)===norm("Metamagic: "+b.name));
 if(!doc){missing.push("Skill Book: "+b.name);continue;}
 const category=b.cls||b.requires.length||b.replace?3:2,key="book:"+norm(b.name),meta=bookTier(b.name,doc),feature=clean(doc,meta.sourceLevel);
 const requirement=[b.cls?"Invested "+title(b.cls)+" rank":null,...b.requires.map(r=>r.replaceAll("|"," or "))].filter(Boolean);
 const html="<p>"+(category===3?"Class-Specific":"General")+" Skill Book. "+title(meta.tier)+". Requires an available Skill Book slot; no minimum character level.</p>"+(requirement.length?"<p><strong>Requirements:</strong> "+esc(requirement.join("; "))+"</p>":"")+(b.replace?"<p><strong>Replaces:</strong> "+esc(b.replace.replaceAll("|"," or "))+"</p>":"")+(feature.system.description?.value??"");
 const display="Skill Book: "+b.name;
 rows[category].push(itemData(display,image.book,meta.rarity,html,{kind:"book",key,name:b.name,cls:b.cls,requires:b.requires,replace:b.replace,feature,sourceLevel:meta.sourceLevel,tier:meta.tier}));record(display,doc);
 }
 for(let i=0;i<PACKS.length;i++){const pack=await packFor(...PACKS[i]);await writePack(pack,rows[i]);}
 await audit(sources);
 const report={standard:rows[0].length,extended:rows[1].length,general:rows[2].length,classSpecific:rows[3].length,missing};
 console.log(ID,"Progression pack report",report);if(missing.length)console.warn(ID,"Unavailable source content:",missing);
 const summary="<p>Standard crystals: "+report.standard+" · Extended crystals: "+report.extended+"</p><p>General books: "+report.general+" · Class-specific books: "+report.classSpecific+"</p><p>Missing source records: "+missing.length+"</p>"+(missing.length?"<details><summary>Missing records</summary><p>"+missing.map(esc).join("<br>")+"</p></details>":"");
 await foundry.applications.api.DialogV2.wait({window:{title:"Progression Compendiums"},content:summary,buttons:[{action:"ok",label:"Done"}],close:()=>null});
 return report;
 }finally{building=false;}
}
// Upgrade previously distributed items as well as learned book abilities. Original imported rules sources are untouched.
function rewardPatch(item,actor=null){
 const payload=item.getFlag(ID,"consumable");
 if(payload?.kind==="book"&&payload.feature){const meta=bookTier(payload.name,payload.feature,payload.sourceLevel),feature=cleanBookFeature(payload.feature,meta.sourceLevel);return {"system.rarity":meta.rarity,"system.description.value":stripUnlockText(item.system.description?.value??"",meta.sourceLevel),["flags."+ID+".rewardTier"]:meta.tier,["flags."+ID+".consumable"]:{...payload,feature,sourceLevel:meta.sourceLevel,tier:meta.tier}};}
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
 static DEFAULT_OPTIONS={id:"ts-progression-packs",window:{title:"Build Progression Compendiums"},position:{width:460}};
 async _renderHTML(){const el=document.createElement("div");el.style.padding="12px";el.innerHTML="<p>Create or update four world compendiums using installed 2014 source items. Existing item IDs are retained. Missing content is reported.</p><button>Build Compendiums</button>";el.querySelector("button").onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{await buildProgressionPacks();await this.close();}catch(err){console.error(ID,err);ui.notifications.error(err.message);b.disabled=false;}};return el;}
 _replaceHTML(result,content){content.replaceChildren(result);}
 }
 game.settings.registerMenu(ID,"buildProgressionPacks",{name:"Progression Compendiums",label:"Build Progression Compendiums",hint:"Create drag-and-drop consumable item packs from your installed 2014 content.",icon:"fas fa-book",type:Builder,restricted:true});
});
Hooks.once("ready",()=>{Object.assign(game.modules.get(ID).api??={},{buildProgressionPacks,migrateProgressionRewards});migrateProgressionRewards().catch(e=>console.error(ID,"Progression rarity migration failed",e));if(game.user.isGM&&!game.packs.get("world.ts-standard-ascensions"))ui.notifications.info("The System: build progression compendiums in Module Settings.");});
