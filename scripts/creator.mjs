import {CLASSES,classKey,classData,content as skillContent,title} from "./skill-catalogue.mjs";
import {initialize,initialOrigin,applyInitialOrigin,openProgression} from "./progression.mjs";
import { towerBackgrounds, backgroundData, backgroundFeature } from "./backgrounds.mjs";
import { applySystemAdvancement, workflowWindow, workflowPage, workflowPending } from "./advancement.mjs";
const ID="the-system";
const keys=["str","dex","con","int","wis","cha"];
const costs=[0,1,2,3,4,5,7,9];
const sources={race:["ddb-species","dnd5e.races"],class:["ddb-classes","dnd5e.classes"],background:["ddb-backgrounds","dnd5e.backgrounds"]};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pick=a=>a[Math.floor(Math.random()*a.length)];
const native=n=>/\b(human|dwarf|gnome|halfling)\b/i.test(n)&&!/half[- ](elf|orc)/i.test(n);
function standardizeBackground(data){
 const original=data.system.advancement??{};
 // Preserve only reviewed occupational features, not original mechanical grants.
 const retained=Object.values(original).filter(a=>a.type==="ItemGrant"&&
 a.configuration?.items?.length===1&&/\.64N1NWh9kC1dI7zN$/.test(a.configuration.items[0].uuid));
 const trait=(name,pool)=>({_id:foundry.utils.randomID(),type:"Trait",name,level:0,configuration:{mode:"default",allowReplacements:false,grants:[],choices:[{count:2,pool}]},value:{chosen:[]}});
 const advancements=[trait("Skill Proficiencies",["skills:*"]),trait("Tools and Languages",["tool:*","languages:*"]),...retained];
 data.system.advancement=Array.isArray(original)?advancements:Object.fromEntries(advancements.map(a=>[a._id,a]));
}
function confirmCharacter(actor,selection){
 return new Promise(resolve=>{
 const el=workflowWindow(),controller=new AbortController();
 const skills=Object.entries(actor.system.skills??{}).filter(([,v])=>v.value>=1).map(([k])=>game.i18n.localize(CONFIG.DND5E.skills[k]?.label??k));
 const scores=keys.map(k=>k.toUpperCase()+" "+actor.system.abilities[k].value).join(" / ");
 workflowPage(el,'<div class="ts-window"><header><small>THE SYSTEM</small><h1>'+esc(actor.name)+'</h1></header><main><aside><h3>'+esc(selection.race.name)+' · '+esc(selection.class.name)+' · '+esc(selection.background.name)+'</h3><p>'+esc(scores)+'</p><p>HP '+esc(actor.system.attributes.hp.max)+'</p><h3>Skill Proficiencies</h3><p>'+esc(skills.join(", "))+'</p></aside></main><footer><button data-final="discard">Discard Character</button><button data-final="create">Create Character</button></footer></div>');
 el.addEventListener("click",e=>{const action=e.target.closest("button")?.dataset.final;if(!action)return;controller.abort();workflowPending(el);resolve(action==="create");},{signal:controller.signal});
 });
}

let loading=false;
async function openCreator(){
 if(loading||document.getElementById("ts-creator"))return;
 if(!game.user.can("ACTOR_CREATE"))return ui.notifications.warn("You need permission to create Actors.");
 loading=true;
 try{
 const catalog={};
 for(const [type,[suffix,fallback]] of Object.entries(sources)){
 if(type==="class"){catalog.class=(await skillContent()).class.filter(d=>Object.hasOwn(CLASSES,classKey(d))).map(d=>({name:d.name,img:d.img,uuid:d.uuid,key:classKey(d)})).sort((a,b)=>a.name.localeCompare(b.name));continue;}
 if(type==="background"){catalog.background=towerBackgrounds.map(b=>({...b,uuid:"tower-background:"+b.id})).sort((a,b)=>a.name.localeCompare(b.name));continue;}
 const packs=[...game.packs.filter(p=>p.documentName==="Item"&&p.collection.endsWith(suffix)),game.packs.get(fallback)].filter(Boolean);
 const seen=new Map();
 const diagnostics=[];
 for(const p of packs){
 try{const idx=await p.getDocuments();
 for(const e of idx){
 if(!(type==="race"?["race","species"].includes(e.type):e.type===type))continue;
 const source=e.system?.source;
 const rules=String(source && typeof source==="object" ? source.rules??"" : "");
 const accepted=rules==="2014" || (rules!=="2024" && (p.collection===fallback || (!rules && game.settings.get(ID,"untagged"))));
 diagnostics.push({pack:p.collection,name:e.name,type:e.type,rules:rules||"(untagged)",accepted});
 if(!accepted)continue;
 const k=e.name.toLowerCase().trim();if(seen.has(k))continue;
 seen.set(k,{name:e.name,img:e.img,uuid:e.uuid??"Compendium."+p.collection+".Item."+e._id});
 }}catch(e){console.warn(ID,p.collection,e);}
 }
 console.groupCollapsed("The System | "+type+" catalog");console.table(diagnostics);console.groupEnd();
 catalog[type]=[...seen.values()].sort((a,b)=>a.name.localeCompare(b.name));
 }
 if(Object.values(catalog).some(a=>!a.length))throw Error("Missing 2014 ancestry, class or background compendium content.");
 const s={step:0,race:null,class:null,background:null,name:"",scores:[8,8,8,8,8,8],talent:null};
 
 const stages=["Ancestry","Class","Attributes","Background","Identity"];
 const spent=()=>s.scores.reduce((n,v)=>n+costs[v-8],0);
 const el=document.createElement("section");el.id="ts-creator";document.body.append(el);
 let busy=false;
 const controller=new AbortController();
 const render=()=>{
 const type=["race","class",null,"background"][s.step];
 let body="";
 if(type){
 body='<div class="ts-grid">'+catalog[type].map((e,i)=>'<button type="button" data-choice="'+i+'" class="'+(s[type]?.uuid===e.uuid?"selected":"")+'"><img src="'+esc(e.img||"icons/svg/mystery-man.svg")+'" alt="">'+esc(e.name)+(type==="race"?'<small>'+(native(e.name)?"Native":"Extraplanar")+'</small>':"")+'</button>').join("")+'</div>';
 if(s[type]){body+='<aside><h3>'+esc(s[type].name)+'</h3>';
 if(type==="race")body+=native(s.race.name)?"Native ancestry of Orenthis.":'<div class="ts-stamp">MINISTRY OF EXTRAPLANAR DEFENSE<strong>APPROVED</strong>EXTRAPLANAR REGISTRY • LAVSTEAD</div>';
 if(type==="background")body+='<p>'+esc(s.background.description)+'</p><h4>'+esc(s.background.feature)+'</h4><p>'+esc(s.background.benefit)+'</p>';
 if(type==="class")body+='<p>Initial skill line. Class abilities unlock automatically as ranks increase. Specializations are established through ascension or an initial calling.</p>';
 body+='</aside>';}
 }else if(s.step===2){
 body='<h3>'+ (27-spent())+' / 27 points available</h3>'+keys.map((k,i)=>'<div class="ts-stat"><span>'+k.toUpperCase()+' · Cost '+costs[s.scores[i]-8]+'</span><button data-stat="'+i+'" data-delta="-1" '+(s.scores[i]===8?"disabled":"")+'>−</button><b>'+s.scores[i]+'</b><button data-stat="'+i+'" data-delta="1" '+(s.scores[i]===15||spent()+costs[s.scores[i]-7]-costs[s.scores[i]-8]>27?"disabled":"")+'>+</button></div>').join("")+'<p>Racial modifiers are applied after allocation.</p><button data-action="reset">Reset</button>';
  }else if(s.step===4){body='<label>Character name<input id="ts-name" value="'+esc(s.name)+'"></label>';}
 else{body='<aside><h3>'+esc(s.name)+'</h3><p>'+esc(s.race.name)+' · '+esc(s.class.name)+' · '+esc(s.background.name)+'</p><p>'+keys.map((k,i)=>k.toUpperCase()+" "+s.scores[i]).join(" / ")+'</p>'+'</aside>';}
 const valid=[!!s.race,!!s.class,spent()===27,!!s.background,!!s.name.trim()][s.step];
 workflowPage(el,'<div class="ts-window"><header><small>ORENTHIS / THE TOWER SAGA</small><h1>THE SYSTEM</h1><small>CHARACTER INITIALIZATION / '+(s.step+1)+' OF 5'+'</small></header><main><h2>'+stages[s.step]+'</h2>'+body+'</main><footer><button data-action="close">Cancel</button><button data-action="back" '+(!s.step?"disabled":"")+'>Back</button>'+(s.step<4?'<button data-action="fate">⚄ Let the Fates Decide</button>':"")+'<button data-action="next" '+(!valid?"disabled":"")+'>'+"Continue"+'</button></footer></div>');
 el.querySelector("#ts-name")?.addEventListener("input",e=>{s.name=e.target.value;el.querySelector('[data-action="next"]').disabled=!s.name.trim();});
 };
 el.addEventListener("click",async e=>{
 const b=e.target.closest("button");if(!b||b.disabled||busy)return;
 const type=["race","class",null,"background"][s.step];
 if(b.dataset.choice!==undefined){s[type]=catalog[type][Number(b.dataset.choice)];if(type==="class"){}}
 if(b.dataset.stat!==undefined){const i=Number(b.dataset.stat),v=s.scores[i]+Number(b.dataset.delta);if(v>=8&&v<=15&&spent()-costs[s.scores[i]-8]+costs[v-8]<=27)s.scores[i]=v;}
 switch(b.dataset.action){
 case "close":el.remove();return;
 case "back":s.step--;break;
 case "reset":s.scores=keys.map(()=>8);break;
 case "fate":if(type){s[type]=pick(catalog[type]);if(type==="class"){}}else if(s.step===2){do{s.scores=keys.map(()=>8);while(spent()<27){const a=keys.map((_,i)=>i).filter(i=>s.scores[i]<15&&spent()+costs[s.scores[i]-7]-costs[s.scores[i]-8]<=27);if(!a.length)break;s.scores[pick(a)]++;}}while(spent()!==27);}break;
 case "next":if(s.step<4){s.step++;break;}
 busy=true;workflowPending(el);
 let draftActor=null;
 try{
 const M=game.dnd5e?.applications?.advancement?.AdvancementManager;
 if(!M?.forNewItem)throw Error("Native advancement manager unavailable.");
 const origin=await initialOrigin(s.class.key);
 const items=await Promise.all([s.race,s.background,s.class].map(async entry=>{
 const custom=entry.uuid.startsWith("tower-background:");
 const doc=custom?null:await fromUuid(entry.uuid);
 if(!custom&&!doc)throw Error("Missing compendium item: "+entry.name);
 const data=custom?backgroundData(entry):doc.toObject();delete data._id;delete data.folder;delete data.ownership;
 if(data.type==="background")standardizeBackground(data);
 if(data.type==="class")return classData(doc);
 return data;
 }));
 const a=await Actor.create({name:s.name.trim(),type:"character",ownership:{default:0,[game.user.id]:3},system:{abilities:Object.fromEntries(keys.map((k,i)=>[k,{value:s.scores[i]}]))},flags:{[ID]:{draft:true,ancestry:s.race.uuid,class:s.class.uuid,background:s.background.uuid,origin:native(s.race.name)?"native":"extraplanar"}}});
 if(!a)throw Error("Actor creation canceled.");
 draftActor=a;
 controller.abort();workflowPending(el);
 const advance=async index=>{
 if(index===items.length){
 await initialize(a,s.class.key,origin);
 await applyInitialOrigin(a,s.class.key,origin);
 if(s.background.id&&!a.items.some(i=>i.type==="feat"&&i.getFlag(ID,"backgroundId")===s.background.id)){
 const [feature]=await a.createEmbeddedDocuments("Item",[backgroundFeature(s.background)]);
 if(!feature)throw Error("Background feature could not be created.");
 }
 await a.update({"system.attributes.hp.value":a.system.attributes.hp.max});
 if(!await confirmCharacter(a,s)){await a.delete();draftActor=null;el.remove();return;}
 await a.update({"flags.the-system.draft":false,"flags.the-system.nativeAdvancementComplete":true});
 el.remove();a.sheet.render(true);
 ui.notifications.info("Character created.");
 return;
 }
 const before=new Set(a.items.map(i=>i.id));await applySystemAdvancement(M,a,items[index]);
 if(items[index].type==="class"){const added=a.items.filter(i=>!before.has(i.id));if(added.length)await a.updateEmbeddedDocuments("Item",added.map(i=>({_id:i.id,"flags.the-system.progressionSource":"class:"+s.class.key})));}
 return advance(index+1);
 };
 await advance(0);
 return;
 }catch(err){console.error(ID,err);if(draftActor){try{await draftActor.delete();}catch(cleanup){console.error(ID,cleanup);ui.notifications.warn("Could not remove draft character.");}el.remove();if(err.message!=="Character initialization canceled.")ui.notifications.error(err.message);return;}ui.notifications.error(err.message);busy=false;}break;
 }render();
 },{signal:controller.signal});
 render();
 }catch(e){console.error(ID,e);ui.notifications.error("The System: "+e.message);}finally{loading=false;}
}
Hooks.once("init",()=>{game.settings.register(ID,"untagged",{name:"Include untagged imported content",hint:"Only enable for imported 2014 content.",scope:"world",config:true,type:Boolean,default:false});game.keybindings.register(ID,"creator",{name:"Open character creator",editable:[{key:"KeyN",modifiers:["Alt"]}],onDown:()=>{openCreator();return true;}});});
Hooks.once("ready",()=>Object.assign(game.modules.get(ID).api??={},{openCreator}));
Hooks.on("renderActorDirectory",(app,html)=>{const root=html instanceof HTMLElement?html:html?.[0];if(!root)return;if(game.user.can("ACTOR_CREATE")&&!root.querySelector(".ts-launch")){const b=document.createElement("button");b.className="ts-launch";b.type="button";b.textContent="◆ The System — Create Character";b.onclick=openCreator;root.prepend(b);}});
