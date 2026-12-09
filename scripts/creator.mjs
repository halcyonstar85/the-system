import {backgroundTrainingText} from "./background-training.mjs";
import {KIT_TYPES,STATION_TYPES} from "./crafting-stations.mjs";
import {attunementIntro,preloadCreatorArt} from "./attunement-intro.mjs";
import {classData,initialClassCatalog} from "./skill-catalogue.mjs";
import {initialize,initialOrigin,applyInitialOrigin,rememberInitialFeatures} from "./progression.mjs";
import {towerBackgrounds,backgroundData,backgroundFeature} from "./backgrounds.mjs";
import {applySystemAdvancement,workflowWindow,workflowPage,workflowPending,workflowStatus,completeStartingMagic,prepareStartingMagic,completeClassChoices,missingClassChoices,beginCreatorReview,endCreatorReview,creatorBack} from "./advancement.mjs";
import {loadAncestries,NATIVE} from "./ancestries.mjs";
import {bindAncestryTooltips} from "./ancestry-tooltip.mjs";
import {initializeCreatorToken} from "./creator-art.mjs";
import "./creator-spawn.mjs";
import {bindCreatorSounds} from "./creator-ui-audio.mjs";
import {setCreatorProgress,clearCreatorProgress} from "./creator-loading.mjs";
const ID="the-system";
const keys=["str","dex","con","int","wis","cha"],costs=[0,1,2,3,4,5,7,9];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pick=a=>a[Math.floor(Math.random()*a.length)];
const stamp='<div class="ts-stamp">MINISTRY OF EXTRAPLANAR DEFENSE<strong>APPROVED</strong>EXTRAPLANAR REGISTRY • LAVSTEAD</div>';
function standardizeBackground(data){
 const original=data.system.advancement??{};
 // Preserve only reviewed occupational features, not original mechanical grants.
 const retained=Object.values(original).filter(a=>a.type==="ItemGrant"&&
 a.configuration?.items?.length===1&&/\.64N1NWh9kC1dI7zN$/.test(a.configuration.items[0].uuid));
 const trait=(name,pool)=>({_id:foundry.utils.randomID(),type:"Trait",name,level:0,configuration:{mode:"default",allowReplacements:false,grants:[],choices:[{count:2,pool}]},value:{chosen:[]}});
 const advancements=[trait("Skill Proficiencies",["skills:*"]),trait("Tools and Languages",["tool:*","languages:*"]),...retained];
 data.system.advancement=Array.isArray(original)?advancements:Object.fromEntries(advancements.map(a=>[a._id,a]));
}
function confirmCharacter(actor,selection,review){
 return new Promise(resolve=>{
 const el=workflowWindow(),controller=new AbortController();
 const skills=Object.entries(actor.system.skills??{}).filter(([,v])=>v.value>=1).map(([k])=>game.i18n.localize(CONFIG.DND5E.skills[k]?.label??k));
 const scores=keys.map(k=>k.toUpperCase()+" "+actor.system.abilities[k].value).join(" / ");
 const names=type=>actor.items.filter(i=>i.type===type).map(i=>esc(i.name)).sort().join(", ")||"None";
 const spells=actor.items.filter(i=>i.type==="spell"&&(Number(i.system.level)===0||i.system.prepared>0||!i.system.canPrepare)).map(i=>esc(i.name)).sort().join(", ")||"None";
 const details='<h3>Occupational Training</h3><p>'+esc(backgroundTrainingText(selection.background.id))+(selection.kit?" · "+esc(STATION_TYPES[selection.kit]):"")+'</p><h3>Specialization</h3><p>'+names("subclass")+'</p><h3>Features & Feats</h3><p>'+names("feat")+'</p><h3>Cantrips & Available Spells</h3><p>'+spells+'</p>';
 workflowPage(el,'<div class="ts-window"><header><small>THE SYSTEM</small><h1>'+esc(actor.name)+'</h1></header><main><aside><h3>'+esc(selection.race.name)+' · '+esc(selection.class.name)+' · '+esc(selection.background.name)+'</h3><p>'+esc(scores)+'</p><p>HP '+esc(actor.system.attributes.hp.max)+'</p><h3>Skill Proficiencies</h3><p>'+esc(skills.join(", "))+'</p>'+details+'</aside></main><footer><button data-final="discard">Discard Character</button><button data-final="back">Back</button><button data-final="create">Create Character</button></footer></div>');
 el.addEventListener("click",e=>{const action=e.target.closest("button")?.dataset.final;if(!action)return;controller.abort();workflowPending(el);resolve(action);},{signal:controller.signal});
 });
}


let loading=false;
async function openCreator(){
 const existing=document.getElementById("ts-creator");
 if(existing){existing.hidden=false;existing.style.display="flex";ui.notifications.warn("The System already has an open workflow. Cancel its current selection, or use Reload Foundry if it is stuck.");return;}
 if(loading){ui.notifications.info("The System is already loading character creation content.");return;}
 if(!game.user.can("ACTOR_CREATE"))return ui.notifications.warn("You need permission to create Actors.");
 loading=true;
 let el;
 try{
 el=workflowWindow();el.classList.add("ts-creation-session");bindCreatorSounds(el);
 const [ancestries,classes]=await attunementIntro(el,async(report)=>{
  let completed=0;const track=promise=>Promise.resolve(promise).then(value=>{report(++completed,2);return value;});
  const data=await Promise.all([track(loadAncestries()),track(initialClassCatalog())]);
  if(!data[1].length||!towerBackgrounds.length)throw Error("Missing 2014 class or background compendium content.");
  preloadCreatorArt(...data);return data;
 },workflowPage);
 const catalog={class:classes,background:towerBackgrounds.map(b=>({...b,uuid:"tower-background:"+b.id})).sort((a,b)=>a.name.localeCompare(b.name))};
 const groups=[...ancestries.native,{name:"Extraplanar",img:"icons/svg/portal.svg",variants:ancestries.extra.flatMap(g=>g.variants)}];
 const s={kit:null,step:"ancestry",group:null,extraGroup:null,extraVisited:false,race:null,class:null,background:null,name:"",scores:[8,8,8,8,8,8]};
 const spent=()=>s.scores.reduce((n,v)=>n+costs[v-8],0);
 el=workflowWindow();let busy=false,controller;
 const baseStages=["ancestry","class","attributes","background","identity"];
 const stages=()=>s.extraVisited?["ancestry","extraplanar",...baseStages.slice(1)]:baseStages;
 const label={ancestry:"Ancestry",extraplanar:"Extraplanar Ancestry",class:"Class",attributes:"Attributes",background:"Background",identity:"Identity"};
 const card=(e,attr,selected,disabled=false,sub="")=>{
 const race=attr.startsWith("data-variant=")?e:((attr.startsWith("data-group=")||attr.startsWith("data-extra="))&&e.name!=="Extraplanar"&&e.variants?.length===1?e.variants[0]:null);
 return '<button type="button" '+attr+(race?' data-ancestry-tip="'+esc(race.uuid)+'"':"")+' class="'+(selected?"selected":"")+'" '+(disabled?"disabled":"")+'><img src="'+esc(e.img||"icons/svg/mystery-man.svg")+'" alt="">'+esc(e.name)+(sub?'<small>'+esc(sub)+'</small>':"")+'</button>';
 };
 function selectGroup(g){s.group=g.name;s.extraGroup=null;s.extraVisited=false;s.race=g.name==="Extraplanar"?null:g.variants.length===1?g.variants[0]:null;}
 function selectExtra(g){s.extraGroup=g.name;s.race=g.variants.length===1?g.variants[0]:null;}
 function variantGrid(g){if(!g)return '<div class="ts-variant-empty">Select an ancestry.</div>';if(g.variants.length===1)return '<h3>'+esc(g.variants[0].name)+'</h3>';return '<h3>'+esc(g.name)+'</h3><p class="ts-variant-prompt">Choose a variant to continue.</p><div class="ts-grid ts-variant-grid">'+g.variants.map((v,i)=>card(v,'data-variant="'+i+'"',s.race?.uuid===v.uuid)).join("")+'</div>';}
 function valid(){
 if(s.step==="ancestry")return s.group==="Extraplanar"?groups[4].variants.length>0:!!s.race;
 if(s.step==="extraplanar")return !!s.race;
 if(s.step==="class")return !!s.class;
 if(s.step==="background")return !!s.background&&(!s.background.training?.kit||!!s.kit);
 if(s.step==="attributes")return spent()===27;
 return !!s.name.trim();
 }
 function render(){
 clearCreatorProgress(el);
 const step=s.step,scroll=el.querySelector(".ts-ancestry-list")?.scrollTop??0;let body="";
 if(step==="ancestry"){
 body='<div class="ts-grid ts-ancestry-groups">'+groups.map((g,i)=>card(g,'data-group="'+i+'"',s.group===g.name,!g.variants.length,g.name==="Extraplanar"?"Extraplanar":"Native")).join("")+'</div>';
 const g=groups.find(x=>x.name===s.group);
 if(g?.name==="Extraplanar"){body+=s.race?'<aside><h3>'+esc(s.race.name)+'</h3>'+stamp+'</aside>':"";}
 else if(g){body+=variantGrid(g);}
 }else if(step==="extraplanar"){
 body='<div class="ts-ancestry-layout"><div class="ts-ancestry-list"><div class="ts-grid">'+ancestries.extra.map((g,i)=>card(g,'data-extra="'+i+'"',s.extraGroup===g.name)).join("")+'</div></div><aside class="ts-ancestry-detail">'+variantGrid(ancestries.extra.find(g=>g.name===s.extraGroup))+(s.race?stamp:"")+'</aside></div>';
 }else if(step==="class"||step==="background"){
 body='<div class="ts-grid">'+catalog[step].map((e,i)=>card(e,'data-choice="'+i+'"',s[step]?.uuid===e.uuid)).join("")+'</div>';
 if(s[step]){body+='<aside><h3>'+esc(s[step].name)+'</h3>';
 if(step==="background"){body+='<p>'+esc(s.background.description)+'</p><h4>'+esc(s.background.feature)+'</h4><p>'+esc(s.background.benefit)+'</p><div class="ts-background-training"><h4><i class="fas fa-sparkles" aria-hidden="true"></i> Occupational Training</h4><p>'+esc(backgroundTrainingText(s.background.id))+'</p>'+(s.background.training?.kit?'<label>Artisan’s Kit<select id="ts-background-kit"><option value="">Choose a kit</option>'+KIT_TYPES.map(k=>'<option value="'+esc(k)+'" '+(s.kit===k?"selected":"")+'>'+esc(STATION_TYPES[k])+'</option>').join("")+'</select></label>':"")+'</div>';}
 else body+='<p>'+esc(s.class.description)+'</p>';
 body+='</aside>';}
 }else if(step==="attributes"){
 body='<h3>'+(27-spent())+' / 27 points available</h3>'+keys.map((k,i)=>'<div class="ts-stat"><span>'+k.toUpperCase()+' · Cost '+costs[s.scores[i]-8]+'</span><button data-stat="'+i+'" data-delta="-1" '+(s.scores[i]===8?"disabled":"")+'>−</button><b>'+s.scores[i]+'</b><button data-stat="'+i+'" data-delta="1" '+(s.scores[i]===15||spent()+costs[s.scores[i]-7]-costs[s.scores[i]-8]>27?"disabled":"")+'>+</button></div>').join("")+'<p>Racial modifiers are applied after allocation.</p><button data-action="reset">Reset</button>';
 }else body='<label>Character name<input id="ts-name" value="'+esc(s.name)+'"></label>';
 const list=stages();
 workflowPage(el,'<div class="ts-window"><header><small>S.I.D.E. / ATTUNEMENT REGISTRY</small><h1>THE SYSTEM</h1><div class="ts-creator-progress" aria-label="Character initialization progress">'+list.map((k,i)=>'<span class="'+(i<list.indexOf(step)?"complete":i===list.indexOf(step)?"current":"")+'" '+(i===list.indexOf(step)?'aria-current="step"':"")+'>'+esc(label[k])+'</span>').join("")+'</div></header><main><h2>'+label[step]+'</h2>'+body+'</main><footer><button data-action="close">Cancel</button><button data-action="back" '+(step==="ancestry"?"disabled":"")+'>Back</button>'+(step!=="identity"?'<button data-action="fate">⚄ Let the Fates Decide</button>':"")+'<button data-action="next" '+(!valid()?"disabled":"")+'>Continue</button></footer></div>');
 if(step==="ancestry"||step==="extraplanar")bindAncestryTooltips(el,[...ancestries.native,...ancestries.extra].flatMap(g=>g.variants));
 const listScroll=el.querySelector(".ts-ancestry-list");if(listScroll)listScroll.scrollTop=scroll;
 el.querySelector("#ts-background-kit")?.addEventListener("change",e=>{s.kit=e.target.value||null;el.querySelector('[data-action="next"]').disabled=!valid();});
 el.querySelector("#ts-name")?.addEventListener("input",e=>{s.name=e.target.value;el.querySelector('[data-action="next"]').disabled=!valid();});
 }
 function fate(){
 if(s.step==="ancestry"){
 const g=pick(groups.filter(g=>g.variants.length));if(!g)return;
 selectGroup(g);s.race=pick(g.variants);
 // Fate resolves the entire extraplanar choice at once, not just the gateway.
 if(g.name==="Extraplanar"){s.extraGroup=ancestries.extra.find(x=>x.variants.some(v=>v.uuid===s.race.uuid))?.name??null;s.step="class";}
 }else if(s.step==="extraplanar"){
 const g=pick(ancestries.extra);if(!g)return;selectExtra(g);s.race=pick(g.variants);s.step="class";
 }else if(s.step==="class"||s.step==="background"){s[s.step]=pick(catalog[s.step]);if(s.step==="background")s.kit=s.background.training?.kit?pick(KIT_TYPES):null;}
 else if(s.step==="attributes"){
 do{s.scores=keys.map(()=>8);while(spent()<27){const options=keys.map((_,i)=>i).filter(i=>s.scores[i]<15&&spent()+costs[s.scores[i]-7]-costs[s.scores[i]-8]<=27);if(!options.length)break;s.scores[pick(options)]++;}}while(spent()!==27);
 }
 }
 function bind(){controller?.abort();controller=new AbortController();el.addEventListener("click",onClick,{signal:controller.signal});render();}
 function errorPage(err,cleanupError){
 busy=false;const error=String(err?.message??err),cleanup=cleanupError?'<p>Draft cleanup failed. Check the Actors directory before retrying: '+esc(cleanupError)+'</p>':"";
 workflowPage(el,'<div class="ts-window"><header><small>THE SYSTEM</small><h1>INITIALIZATION FAILED</h1></header><main><aside role="alert"><h2>Character not completed</h2><p>'+esc(error)+'</p>'+cleanup+'<p>Your selections are retained. Return to Identity to retry, or close the creator.</p></aside></main><footer><button data-error="close">Close</button><button data-error="back">Return to Identity</button></footer></div>');
 const failController=new AbortController();
 el.addEventListener("click",e=>{const action=e.target.closest("button")?.dataset.error;if(!action)return;failController.abort();if(action==="close"){el.remove();return;}s.step="identity";bind();},{signal:failController.signal});
 }
 async function finish(){
 if(busy||!valid())return;busy=true;controller.abort();const journal=[];let target=0;
 while(true){
 let draft=null,phase="Preparing character",completed=0;const review=beginCreatorReview(journal,target);
 const advance=()=>setCreatorProgress(el,++completed,10);setCreatorProgress(el,0,10);
 try{
 workflowStatus(el,phase,"Resolving initial class specialization.");
 const M=game.dnd5e?.applications?.advancement?.AdvancementManager??globalThis.dnd5e?.applications?.advancement?.AdvancementManager;
 if(!M?.forNewItem)throw Error("Native advancement manager unavailable.");
 const origin=await initialOrigin(s.class.key);advance();
 phase="Loading selected character content";workflowStatus(el,phase,"Ancestry, class and background.");
 // Retain the established class-first advancement order so level-one ancestry grants are available.
 const items=await Promise.all([s.class,s.race,s.background].map(async entry=>{
 const custom=entry.uuid.startsWith("tower-background:"),doc=custom?null:await fromUuid(entry.uuid);
 if(!custom&&!doc)throw Error("Missing compendium item: "+entry.name);
 const data=custom?backgroundData(entry):doc.toObject();delete data._id;delete data.folder;delete data.ownership;
 if(data.type==="background")standardizeBackground(data);
 if(data.type==="class")return classData(doc);
 if(["race","species"].includes(data.type))data.name=entry.name;
 return data;
 }));
 advance();phase="Creating draft actor";workflowStatus(el,phase,s.name.trim());
 const art=s.race.img;
 draft=await Actor.create({name:s.name.trim(),type:"character",...(art?{img:art}:{}),prototypeToken:{actorLink:true,...(art?{texture:{src:art}}:{})},ownership:{default:CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE,[game.user.id]:CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER},system:{abilities:Object.fromEntries(keys.map((k,i)=>[k,{value:s.scores[i]}]))},flags:{[ID]:{draft:true,...(art?{equipmentArt:{path:art,avatarLayerStack:null}}:{}),ancestry:s.race.uuid,class:s.class.uuid,background:s.background.uuid,origin:NATIVE.includes(s.group)?"native":"extraplanar"}}});
 if(!draft)throw Error("Actor creation canceled.");advance();
 for(const data of items){
 phase="Applying "+data.name;workflowStatus(el,phase,"Processing 2014 advancement choices.");
 const before=new Set(draft.items.map(i=>i.id));await applySystemAdvancement(M,draft,data);
 if(data.type==="class"){const added=draft.items.filter(i=>!before.has(i.id));if(added.length)await draft.updateEmbeddedDocuments("Item",added.map(i=>({_id:i.id,"flags.the-system.progressionSource":"class:"+s.class.key,"flags.the-system.progressionRank":1})));
 phase="Checking starting spells";await completeStartingMagic(draft,s.class.key);}
 advance();
 }
 phase="Initializing skill line";workflowStatus(el,phase,s.class.name);
 await initialize(draft,s.class.key,origin);
 await applyInitialOrigin(draft,s.class.key,origin);advance();
 phase="Preparing starting spells";await prepareStartingMagic(draft,s.class.key);
 phase="Checking required class choices";if(missingClassChoices(draft,s.class.key,1,origin??""))await completeClassChoices(draft,s.class.key,1,origin??"",{managerClass:M,staged:false});
 advance();phase="Finishing character";workflowStatus(el,phase,"Setting background feature and maximum HP.");
 if(s.background.id&&!draft.items.some(i=>i.type==="feat"&&i.getFlag(ID,"backgroundId")===s.background.id)){const [feature]=await draft.createEmbeddedDocuments("Item",[backgroundFeature(s.background)]);if(!feature)throw Error("Background feature could not be created.");}
 const professionAPI=game.modules.get(ID)?.api;if(!professionAPI?.initializeBackgroundTraining)throw Error("Background profession training is unavailable.");await professionAPI.initializeBackgroundTraining(draft,s.background.id,s.kit);
 await draft.update({"system.attributes.hp.value":draft.system.attributes.hp.max});advance();
 const decision=await confirmCharacter(draft,s,review);
 if(decision==="back")throw creatorBack(review.cursor);
 if(decision!=="create"){await draft.delete();draft=null;el.remove();return;}
 workflowStatus(el,"Finalizing registration","Saving initial features and preparing deployment.");await rememberInitialFeatures(draft);
 if(art){workflowStatus(el,"Generating character token","Applying selected ancestry artwork.");await initializeCreatorToken(draft,art);}
 // Finalize only after the prototype texture is ready. The GM-side update hook
 // handles scene placement for players who cannot create tokens themselves.
 await draft.update({"system.currency.gp":50,"flags.the-system.draft":false,"flags.the-system.nativeAdvancementComplete":true,"flags.the-system.creatorSpawn":{status:"pending",userId:game.user.id,sceneId:game.scenes.active?.id??null}});
 advance();const actor=draft;draft=null;
 el.remove();
 try{actor.sheet.render(true);}catch(e){console.error(ID,"Sheet opening failed",e);ui.notifications.warn("Character created, but the character sheet could not open automatically.");}
 ui.notifications.info("Character created.");return;
 }catch(err){
 if(err.code!=="TS_CREATOR_BACK"&&err.message!=="Character initialization canceled.")console.error(ID,"Character initialization failed during "+phase,err);
 let cleanupError=null;if(draft){try{await draft.delete();}catch(e){cleanupError=e.message;console.error(ID,"Draft cleanup failed",e);}}
 if(!el.isConnected)document.body.append(el);
 if(err.code==="TS_CREATOR_BACK"&&!cleanupError){
 if(err.target<0){busy=false;s.step="identity";bind();return;}
 target=err.target;continue;
 }
 if(err.message==="Character initialization canceled."&&!cleanupError){busy=false;s.step="identity";bind();return;}
 errorPage(new Error(phase+": "+(err.message??err)),cleanupError);return;
 }finally{endCreatorReview();}
 }
 }
 async function onClick(e){
 const b=e.target.closest("button");if(!b||b.disabled||busy)return;
 if(b.dataset.group!==undefined)selectGroup(groups[Number(b.dataset.group)]);
 if(b.dataset.extra!==undefined)selectExtra(ancestries.extra[Number(b.dataset.extra)]);
 if(b.dataset.variant!==undefined){const g=s.step==="extraplanar"?ancestries.extra.find(g=>g.name===s.extraGroup):groups.find(g=>g.name===s.group);s.race=g?.variants[Number(b.dataset.variant)]??null;}
 if(b.dataset.choice!==undefined&&(s.step==="class"||s.step==="background")){const choice=catalog[s.step][Number(b.dataset.choice)];if(s.step==="background"&&s.background?.id!==choice.id)s.kit=null;s[s.step]=choice;}
 if(b.dataset.stat!==undefined){const i=Number(b.dataset.stat),v=s.scores[i]+Number(b.dataset.delta);if(v>=8&&v<=15&&spent()-costs[s.scores[i]-8]+costs[v-8]<=27)s.scores[i]=v;}
 switch(b.dataset.action){
 case "close":controller.abort();el.remove();return;
 case "back":{const list=stages();s.step=list[Math.max(0,list.indexOf(s.step)-1)];break;}
 case "reset":s.scores=keys.map(()=>8);break;
 case "fate":fate();break;
 case "next":
 if(!valid())return;
 if(s.step==="identity"){await finish();return;}
 if(s.step==="ancestry"&&s.group==="Extraplanar"){s.extraVisited=true;s.step="extraplanar";}
 else{s.step=stages()[stages().indexOf(s.step)+1];}
 break;
 }
 render();
 }
 bind();
 }catch(e){el?.remove();if(e.message!=="Catalogue loading canceled."){console.error(ID,e);ui.notifications.error("The System: "+e.message);}}finally{loading=false;}
}
Hooks.once("init",()=>{game.settings.register(ID,"creatorSounds",{name:"Character creation button sounds",hint:"Play short tactile clicks in the character creator.",scope:"client",config:true,type:Boolean,default:true});game.settings.register(ID,"untagged",{name:"Include untagged imported content",hint:"Only enable for imported 2014 content.",scope:"world",config:true,type:Boolean,default:false});game.keybindings.register(ID,"creator",{name:"Open character creator",editable:[{key:"KeyN",modifiers:["Alt"]}],onDown:()=>{openCreator();return true;}});});
Hooks.once("ready",()=>Object.assign(game.modules.get(ID).api??={},{openCreator}));
Hooks.on("renderActorDirectory",(app,html)=>{const root=html instanceof HTMLElement?html:html?.[0];if(!root)return;if(game.user.can("ACTOR_CREATE")&&!root.querySelector(".ts-launch")){const b=document.createElement("button");b.className="ts-launch";b.type="button";b.textContent="◆ The System — Create Character";b.onclick=openCreator;const header=root.querySelector(".directory-header,header.directory-header,.directory-controls,.header-actions");if(header)header.after(b);else {const list=root.querySelector(".directory-list");if(list)list.before(b);else root.append(b);}}});
