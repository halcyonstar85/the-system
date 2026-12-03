import {activeClass,classTree} from "./class-talents.mjs";
import {talentData} from "./fighter-talents.mjs";
import { expandFighterTree, eligibleTalent, levelUpFighter, levelReady, approveLevel } from "./progression.mjs";
import { towerBackgrounds, backgroundData, backgroundFeature } from "./backgrounds.mjs";
import { applySystemAdvancement, workflowWindow, workflowPage, workflowPending } from "./advancement.mjs";
const ID="the-system";
const keys=["str","dex","con","int","wis","cha"];
const costs=[0,1,2,3,4,5,7,9];
const sources={race:["ddb-species","dnd5e.races"],class:["ddb-classes","dnd5e.classes"],background:["ddb-backgrounds","dnd5e.backgrounds"]};
const branches={Fighter:["Vanguard","Slayer","Duelist","Blademaster","Marksman"],Barbarian:["Ravager","Juggernaut","Brawler"],Bard:["Inspiration","Manipulation","Performance"],Cleric:["Restoration","Divine Wrath","Sanctuary"],Druid:["Primal Magic","Beast Mastery","Restoration"],Monk:["Striker","Body Mastery","Ki Mastery"],Paladin:["Crusader","Protector","Divine Healer"],Ranger:["Sharpshooter","Stalker","Survivalist","Warden"],Rogue:["Infiltrator","Skirmisher","Cutthroat","Trickster"],Sorcerer:["Amplification","Manipulation","Efficiency"],Warlock:["Eldritch Power","Pact Armament","Occult Knowledge"],Wizard:["Destruction","Control","Protection","Utility"],Artificer:["Enchantment","Fabrication","Utility"]};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pick=a=>a[Math.floor(Math.random()*a.length)];
const native=n=>/\b(human|dwarf|gnome|halfling)\b/i.test(n)&&!/half[- ](elf|orc)/i.test(n);
const styleBranches={"Archery":"Marksman","Defense":"Vanguard","Dueling":"Duelist","Great Weapon Fighting":"Slayer","Protection":"Vanguard","Two-Weapon Fighting":"Blademaster"};

// Resolve the original 2014 Fighter choice directly from the source class.
// Keep the underlying compendium and its mechanical effects intact.
async function fighterTree(data){
 const entries=Object.entries(data.system.advancement??{});
 const match=entries.find(([id,x])=>x.type==="ItemChoice"&&
 (id==="3hmYTgl5rz8Y5Z0I"||x._id==="3hmYTgl5rz8Y5Z0I"||
 x.configuration?.restriction?.subtype==="fightingStyle"||
 /fighting style/i.test(x.name||x.title||""))&&
 Number(x.configuration?.choices?.["1"]?.count??x.configuration?.choices?.["1"])===1);
 if(!match)throw Error("Fighter Fighting Style advancement not found.");
 const [key,style]=match;const nodes=[];
 for(const entry of style.configuration.pool??[]){
 const uuid=typeof entry==="string"?entry:entry.uuid;if(!uuid)continue;
 const feat=await fromUuid(uuid);
 if(!feat||feat.type!=="feat")continue;
 const name=feat.name.replace(/^Fighting Style\s*[:–-]\s*/i,"");
 const branch=styleBranches[name];
 if(branch&&!nodes.some(n=>n.name===feat.name))nodes.push({uuid:feat.uuid??uuid,name:feat.name,img:feat.img,branch,level:1,cost:1,description:feat.system.description?.value??""});
 }
 if(nodes.length!==6)throw Error("Fighter: expected six styles; found "+nodes.length+".");
 return {key,nodes};
}
async function loadFighterTree(uuid){
 const doc=await fromUuid(uuid);if(!doc)throw Error("Fighter source unavailable.");
 return fighterTree(doc.toObject());
}

const talentWindows=new Map(),talentOpening=new Set();
function toggleTalents(actor){
 const existing=talentWindows.get(actor.uuid);
 if(existing?.isConnected){existing.remove();talentWindows.delete(actor.uuid);return;}
 return openTalents(actor);
}
async function openTalents(actor){
 if(!actor?.isOwner)throw Error("You do not own this character.");
 const existing=talentWindows.get(actor.uuid);
 if(existing?.isConnected){existing.classList.remove("collapsed");existing.style.zIndex=String(nextTalentZ());return;}
 if(talentOpening.has(actor.uuid))return;
 talentOpening.add(actor.uuid);
 try{
 let tree=actor.getFlag(ID,"talentTree");
 if(!tree&&actor.getFlag(ID,"nativeAdvancementComplete")&&actor.classes?.fighter){
 const source=actor.getFlag(ID,"class");
 if(source){const {nodes}=await loadFighterTree(source);const learned=nodes.filter(n=>actor.items.some(i=>i.name===n.name||i.flags?.dnd5e?.sourceId===n.uuid)).map(n=>n.uuid);if(learned.length===1){tree={points:0,learned,nodes};await actor.setFlag(ID,"talentTree",tree);}}
 }
 if(activeClass(actor)&&!actor.classes?.fighter){tree=await classTree(actor,tree);await actor.setFlag(ID,"talentTree",tree);}
 if(!tree?.nodes?.length)return ui.notifications.warn("No talent tree is initialized for this character.");
 if(actor.classes?.fighter){tree=await expandFighterTree(actor,tree);await actor.setFlag(ID,"talentTree",tree);}
 const el=document.createElement("section");el.className="ts-cs ts-talent-float";el.style.zIndex=String(nextTalentZ());document.body.append(el);talentWindows.set(actor.uuid,el);
 installTalentWindow(el);
 let selected=tree.nodes.findIndex(n=>n.line==="Base"),busy=false,tab="Base";
 const names={"Base":"Base","Archery":"Marksman","Great Weapon Fighting":"Slayer","Dueling":"Duelist","Two-Weapon Fighting":"Blademaster","Defense":"Vanguard","Protection":"Guardian"};
 const order=Object.keys(names);
 const getTabs=t=>actor.classes?.fighter?order.filter(line=>t.nodes.some(n=>n.line===line)):[...new Set(["Base",...t.nodes.map(n=>n.line)])].filter(line=>t.nodes.some(n=>n.line===line));
 const basePositions={
 "Second Wind":[0,0],"Action Surge":[0,1],"Steady Resolve":[1,1],"Battlefield Awareness":[2,1],
 "Athlete":[3,2],"Grappler":[4,2],"Tough":[1,2],"Durable":[0,2],"Alert":[2,2],
 "Mobile":[3,3],"Lucky":[4,3],"Skilled":[0,3],"Resilient":[1,3],"Martial Adept":[2,3],
 "Tavern Brawler":[4,4],"Extra Attack":[0,4],"Indomitable":[0,5]
 };
 const layout=visible=>{
 const positions=new Map(),used=new Set();
 const put=(entry,col,row)=>{positions.set(entry.n.uuid,{...entry,col,row});used.add(col+":"+row);};
 if(!actor.classes?.fighter){
 const rows=new Map();for(const e of [...visible].sort((a,b)=>a.n.level-b.n.level)){const level=e.n.level;if(!rows.has(level))rows.set(level,[]);rows.get(level).push(e);}
 let row=0;for(const entries of rows.values()){for(let i=0;i<entries.length;i++)put(entries[i],i%5,row+Math.floor(i/5));row+=Math.ceil(entries.length/5);}
 }else if(tab==="Base"){
 for(const e of visible){const p=basePositions[e.n.name];if(p)put(e,...p);}
 for(const e of visible.filter(e=>!positions.has(e.n.uuid))){let slot=0;while(used.has(slot%5+":"+Math.floor(slot/5)))slot++;put(e,slot%5,Math.floor(slot/5));}
 }else{
 const root=visible.find(e=>e.n.group==="style");
 if(root)put(root,2,0);
 const early=visible.filter(e=>e.n.group==="branch"&&e.n.level<4);
 early.forEach((e,i)=>put(e,1+i,1));
 const middle=visible.filter(e=>e.n.group==="branch"&&e.n.level>=4&&e.n.level<8);
 const columns=[2,3,0,4,1];
 middle.forEach((e,i)=>put(e,columns[i%5],2+Math.floor(i/5)));
 for(const e of visible.filter(e=>!positions.has(e.n.uuid))){
 const parent=(e.n.prerequisites??[]).map(id=>positions.get(id)).find(p=>p&&p.n.group!=="style");
 let col=parent?.col??2,row=Math.max(4,(parent?.row??0)+2);
 while(used.has(col+":"+row))row++;
 put(e,col,row);
 }
 }
 return [...positions.values()];
 };
 const render=()=>{
 const t=actor.getFlag(ID,"talentTree");const node=t.nodes[selected];
 const tabs=getTabs(t);
 const visible=t.nodes.map((n,i)=>({n,i})).filter(({n})=>n.line===tab);
 const placed=layout(visible),map=new Map(placed.map(p=>[p.n.uuid,p]));
 const step=72,offset=42,nodeSize=46;
 const x=p=>offset+p.col*step,y=p=>offset+p.row*step;
 const height=Math.max(260,...placed.map(p=>y(p)+offset));
 const width=372;
 const state=n=>t.learned.includes(n.uuid)?"acquired":eligibleTalent(actor,t,n)?"available":"locked";
 const status=n=>state(n)==="acquired"?"Acquired":state(n)==="available"?"Available":(n.prerequisites??[]).some(id=>!t.learned.includes(id))?"Prerequisite required":"Locked";
 const links=placed.flatMap(p=>(p.n.prerequisites??[]).map(id=>{
 const from=map.get(id);if(!from)return "";
 const a=x(from),b=y(from)+nodeSize/2,d=x(p),e=y(p)-nodeSize/2,mid=(b+e)/2;
 return '<path class="ts-tree-link '+(t.learned.includes(id)?"fulfilled":"")+'" d="M'+a+' '+b+' V'+mid+' H'+d+' V'+e+'"/>';
 })).join("");
 const graph='<div class="ts-icon-graph" style="width:'+width+'px;height:'+height+'px"><svg class="ts-graph-lines" viewBox="0 0 '+width+' '+height+'" aria-hidden="true">'+links+'</svg>'+placed.map(p=>'<button type="button" data-node="'+p.i+'" class="ts-icon-node '+state(p.n)+(p.i===selected?" selected":"")+'" style="left:'+x(p)+'px;top:'+y(p)+'px" title="'+esc(p.n.name+" · Level "+p.n.level+" · "+p.n.cost+" TP")+'" aria-label="'+esc(p.n.name)+'" aria-pressed="'+(p.i===selected)+'"><img src="'+esc(p.n.img||"icons/svg/sword.svg")+'" alt=""><span class="ts-node-rank">'+(state(p.n)==="acquired"?"1/1":"0/1")+'</span></button>').join("")+'</div>';
 const req=(node.prerequisites??[]).map(id=>t.nodes.find(n=>n.uuid===id)?.name??id);
 const stats=Object.entries(node.ability??{}).map(([k,v])=>k.toUpperCase()+" "+v);
 const oldScroll=el.querySelector(".ts-graph-scroll");
 const scroll=oldScroll&&oldScroll.dataset.line===tab?[oldScroll.scrollLeft,oldScroll.scrollTop]:null;
 workflowPage(el,'<div class="ts-window"><header class="ts-talent-header"><span>◆ SYSTEM / TALENTS · '+esc(actor.name)+'</span><div><span class="ts-talent-balance"><strong>'+esc(t.points)+' TP</strong></span><button data-act="minimize" title="Minimize"><i class="fas fa-minus"></i></button><button data-act="close" title="Close"><i class="fas fa-xmark"></i></button></div></header><main class="ts-talent-main"><div class="ts-talent-class"><strong>'+esc(activeClass(actor)?.name??"Talents")+'</strong><small>Level '+esc(activeClass(actor)?.system.levels??1)+'</small></div><nav class="ts-tree-tabs">'+tabs.map((name,i)=>'<button data-tab="'+i+'" class="'+(name===tab?"selected":"")+'">'+esc(names[name]??name)+'</button>').join("")+'</nav><div class="ts-talent-workspace"><div class="ts-graph-scroll" data-line="'+esc(tab)+'">'+graph+'</div><aside class="ts-talent-details"><div class="ts-detail-title"><img src="'+esc(node.img||"icons/svg/sword.svg")+'" alt=""><div><h3>'+esc(node.name)+'</h3><small class="ts-detail-state '+state(node)+'">'+status(node)+'</small></div></div><div class="ts-detail-meta"><span>Required level</span><b>'+node.level+'</b><span>Cost</span><b>'+node.cost+' TP</b></div>'+((req.length||stats.length)?'<h4>Prerequisites</h4><p>'+esc([...req,...stats].join(", "))+'</p>':"")+'<div class="ts-talent-description"></div><button data-act="buy" '+(!eligibleTalent(actor,t,node)?"disabled":"")+'>'+(state(node)==="acquired"?"Acquired":"Acquire Talent")+'</button></aside></div></main><footer><button data-act="fate" '+(!t.nodes.some(n=>eligibleTalent(actor,t,n))?"disabled":"")+'>Let the Fates Decide</button></footer></div>');
 const viewport=el.querySelector(".ts-graph-scroll");
 if(scroll){viewport.scrollLeft=scroll[0];viewport.scrollTop=scroll[1];}
 const target=el.querySelector(".ts-talent-description");
 if(node.description)target.textContent=node.description;
 if(node.sourceUuid||!node.uuid.startsWith("fighter:"))fromUuid(node.sourceUuid??node.uuid).then(async d=>{if(target.isConnected&&d)target.innerHTML=await foundry.applications.ux.TextEditor.implementation.enrichHTML(d.system.description?.value??"",{secrets:false});}).catch(console.warn);
 };
 el.addEventListener("click",async e=>{
 const b=e.target.closest("button");if(!b||b.disabled||busy)return;
 if(b.dataset.tab!==undefined){const t=actor.getFlag(ID,"talentTree");tab=getTabs(t)[Number(b.dataset.tab)];selected=t.nodes.findIndex(n=>n.line===tab);render();return;}
 if(b.dataset.node!==undefined){selected=Number(b.dataset.node);render();return;}
 if(b.dataset.act==="close"){el.remove();talentWindows.delete(actor.uuid);return;}
 if(b.dataset.act==="minimize"){el.classList.toggle("collapsed");return;}

 if(b.dataset.act==="fate"){const t=actor.getFlag(ID,"talentTree");const available=t.nodes.map((n,i)=>eligibleTalent(actor,t,n)?i:null).filter(i=>i!==null);if(available.length){selected=pick(available);tab=t.nodes[selected].line;}render();return;}
 if(b.dataset.act!=="buy")return;
 busy=true;b.disabled=true;
 let created;
 try{
 const t=foundry.utils.deepClone(actor.getFlag(ID,"talentTree"));const n=t.nodes[selected];
 if(!actor.isOwner||!eligibleTalent(actor,t,n))throw Error("Talent requirements not met.");
 if(actor.items.some(i=>i.name===n.name||i.flags?.dnd5e?.sourceId===n.uuid))throw Error("This ability is already owned.");
 const doc=n.uuid.startsWith("fighter:")?null:await fromUuid(n.uuid);if(!n.uuid.startsWith("fighter:")&&(!doc||doc.type!=="feat"))throw Error("Talent item is unavailable.");
 const data=doc?doc.toObject():await talentData(n);delete data._id;delete data.folder;delete data.ownership;
 if(doc||n.sourceUuid)foundry.utils.setProperty(data,"flags.dnd5e.sourceId",doc?.uuid??n.sourceUuid);
 foundry.utils.setProperty(data,"flags.the-system.talentId",n.uuid);
 [created]=await actor.createEmbeddedDocuments("Item",[data]);if(!created)throw Error("Talent creation failed.");
 t.points-=n.cost;t.learned.push(n.uuid);
 try{await actor.setFlag(ID,"talentTree",t);}catch(err){await created.delete();throw err;}
 ui.notifications.info(n.name+" acquired.");
 }catch(err){console.error(ID,err);ui.notifications.error(err.message);}finally{busy=false;if(el.isConnected)render();}
 });
 render();
 }finally{talentOpening.delete(actor.uuid);}
}

function nextTalentZ(){return Math.max(110,...Array.from(document.querySelectorAll(".ts-cs")).map(e=>Number(e.style.zIndex)||110))+1;}
function installTalentWindow(root){
 root.addEventListener("pointerdown",e=>{
 root.style.zIndex=String(nextTalentZ());
 const header=e.target.closest(".ts-talent-header");if(!header||e.button!==0||e.target.closest("button"))return;
 const r=root.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;
 root.setPointerCapture(e.pointerId);
 const move=e=>{root.style.left=Math.max(0,Math.min(innerWidth-80,e.clientX-dx))+"px";root.style.top=Math.max(0,Math.min(innerHeight-35,e.clientY-dy))+"px";};
 root.addEventListener("pointermove",move);root.addEventListener("lostpointercapture",()=>root.removeEventListener("pointermove",move),{once:true});
 });
}
Hooks.on("deleteActor",a=>{talentWindows.get(a.uuid)?.remove();talentWindows.delete(a.uuid);});

async function chooseTalentActor(){
 if(document.getElementById("ts-creator"))return;
 const actors=game.actors.filter(a=>a.type==="character"&&a.isOwner).sort((a,b)=>a.name.localeCompare(b.name));
 if(!actors.length)return ui.notifications.warn("No owned characters available.");
 const el=document.createElement("section");el.id="ts-creator";document.body.append(el);
 el.innerHTML='<div class="ts-window"><header><small>THE SYSTEM / CHARACTER SELECTION</small><h1>Talents</h1></header><main><p>Select Character</p><div class="ts-grid">'+actors.map((a,i)=>'<button data-actor="'+i+'"><img src="'+esc(a.img||"icons/svg/mystery-man.svg")+'" alt="">'+esc(a.name)+'<small>'+esc(activeClass(a)?.name??"")+'</small></button>').join("")+'</div></main><footer><button data-close>Close</button></footer></div>';
 el.addEventListener("click",async e=>{const b=e.target.closest("button");if(!b)return;if(b.hasAttribute("data-close")){el.remove();return;}if(b.dataset.actor!==undefined){const a=actors[Number(b.dataset.actor)];if(!a?.isOwner)return;el.remove();await openTalents(a);}});
}
async function launchTalents(){
 const a=game.user.character;
 if(a?.isOwner&&(a.getFlag(ID,"talentTree")?.nodes?.length||activeClass(a)))return toggleTalents(a);
 return chooseTalentActor();
}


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
 let fighterNodes=[];
 const stages=["Ancestry","Class","Attributes","Background","Talents","Identity"];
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
 if(type==="class")body+='<p>Base talent branches (preview)</p>'+ (branches[s.class.name]??[]).map(b=>'<p class="ts-branch">'+esc(b)+'</p>').join("")+'<p>Specializations are discovered through adventuring.</p>';
 body+='</aside>';}
 }else if(s.step===2){
 body='<h3>'+ (27-spent())+' / 27 points available</h3>'+keys.map((k,i)=>'<div class="ts-stat"><span>'+k.toUpperCase()+' · Cost '+costs[s.scores[i]-8]+'</span><button data-stat="'+i+'" data-delta="-1" '+(s.scores[i]===8?"disabled":"")+'>−</button><b>'+s.scores[i]+'</b><button data-stat="'+i+'" data-delta="1" '+(s.scores[i]===15||spent()+costs[s.scores[i]-7]-costs[s.scores[i]-8]>27?"disabled":"")+'>+</button></div>').join("")+'<p>Racial modifiers are applied after allocation.</p><button data-action="reset">Reset</button>';
  }else if(s.step===4){
 body='<h3>Martial Foundation</h3><div class="ts-grid">'+fighterNodes.map((n,i)=>'<button data-talent="'+i+'" class="'+(s.talent===n.uuid?"selected":"")+'"><img src="'+esc(n.img)+'"><small>'+esc(n.branch)+'</small>'+esc(n.name)+'<small>LEVEL 1 · 1 TP</small></button>').join("")+'</div>';
 const n=fighterNodes.find(n=>n.uuid===s.talent);
 if(n)body+='<aside><h3>'+esc(n.name)+'</h3><div id="ts-creation-talent-description"></div></aside>';
 }else if(s.step===5){body='<label>Character name<input id="ts-name" value="'+esc(s.name)+'"></label>';}
 else{body='<aside><h3>'+esc(s.name)+'</h3><p>'+esc(s.race.name)+' · '+esc(s.class.name)+' · '+esc(s.background.name)+'</p><p>'+keys.map((k,i)=>k.toUpperCase()+" "+s.scores[i]).join(" / ")+'</p>'+(s.talent?'<p>Talent: '+esc(fighterNodes.find(n=>n.uuid===s.talent)?.name)+'</p>':"")+'</aside>';}
 const valid=[!!s.race,!!s.class,spent()===27,!!s.background,!!s.talent,!!s.name.trim(),true][s.step];
 workflowPage(el,'<div class="ts-window"><header><small>ORENTHIS / THE TOWER SAGA</small><h1>THE SYSTEM</h1><small>CHARACTER INITIALIZATION / '+(s.class?.name!=='Fighter'&&s.step>=5?s.step:s.step+1)+' OF '+(s.class?.name==='Fighter'?6:5)+'</small></header><main><h2>'+stages[s.step]+'</h2>'+body+'</main><footer><button data-action="close">Cancel</button><button data-action="back" '+(!s.step?"disabled":"")+'>Back</button>'+(s.step<5?'<button data-action="fate">⚄ Let the Fates Decide</button>':"")+'<button data-action="next" '+(!valid?"disabled":"")+'>'+"Continue"+'</button></footer></div>');
 const description=el.querySelector("#ts-creation-talent-description");const chosen=fighterNodes.find(n=>n.uuid===s.talent);
 if(description&&chosen){const editor=foundry.applications.ux.TextEditor.implementation;editor.enrichHTML(chosen.description,{secrets:false}).then(html=>{if(description.isConnected)description.innerHTML=html;}).catch(console.warn);}
 el.querySelector("#ts-name")?.addEventListener("input",e=>{s.name=e.target.value;el.querySelector('[data-action="next"]').disabled=!s.name.trim();});
 };
 el.addEventListener("click",async e=>{
 const b=e.target.closest("button");if(!b||b.disabled||busy)return;
 const type=["race","class",null,"background"][s.step];
 if(b.dataset.choice!==undefined){s[type]=catalog[type][Number(b.dataset.choice)];if(type==="class"){s.talent=null;fighterNodes=[];}}
 if(b.dataset.talent!==undefined)s.talent=fighterNodes[Number(b.dataset.talent)]?.uuid??null;
 if(b.dataset.stat!==undefined){const i=Number(b.dataset.stat),v=s.scores[i]+Number(b.dataset.delta);if(v>=8&&v<=15&&spent()-costs[s.scores[i]-8]+costs[v-8]<=27)s.scores[i]=v;}
 switch(b.dataset.action){
 case "close":el.remove();return;
 case "back":s.step--;if(s.step===4&&s.class?.name!=="Fighter")s.step--;break;
 case "reset":s.scores=keys.map(()=>8);break;
 case "fate":if(type){s[type]=pick(catalog[type]);if(type==="class"){s.talent=null;fighterNodes=[];}}else if(s.step===4){s.talent=pick(fighterNodes)?.uuid??null;}else if(s.step===2){do{s.scores=keys.map(()=>8);while(spent()<27){const a=keys.map((_,i)=>i).filter(i=>s.scores[i]<15&&spent()+costs[s.scores[i]-7]-costs[s.scores[i]-8]<=27);if(!a.length)break;s.scores[pick(a)]++;}}while(spent()!==27);}break;
 case "next":if(s.step<5){
 if(s.step===3&&s.class?.name==="Fighter"){
 busy=true;b.disabled=true;
 try{fighterNodes=(await loadFighterTree(s.class.uuid)).nodes;s.step=4;}
 catch(err){console.error(ID,err);ui.notifications.error(err.message);}
 finally{busy=false;}
 }else{s.step++;if(s.step===4&&s.class?.name!=="Fighter")s.step++;}
 break;}
 busy=true;workflowPending(el);
 let draftActor=null;
 try{
 const M=game.dnd5e?.applications?.advancement?.AdvancementManager;
 if(!M?.forNewItem)throw Error("Native advancement manager unavailable.");
 let initialTree=null;
 const items=await Promise.all([s.class,s.race,s.background].map(async entry=>{
 const custom=entry.uuid.startsWith("tower-background:");
 const doc=custom?null:await fromUuid(entry.uuid);
 if(!custom&&!doc)throw Error("Missing compendium item: "+entry.name);
 const data=custom?backgroundData(entry):doc.toObject();delete data._id;delete data.folder;delete data.ownership;
 if(data.type==="background")standardizeBackground(data);
 if(data.type==="class"){
 data.system.levels=1;
 const original=data.system.advancement??{};
 const entries=Object.entries(original);
 const remove=new Set(entries.filter(([,x])=>String(x.type).toLowerCase()==="subclass").map(([k])=>k));
 if(data.name==="Fighter"){
 const {key,nodes}=await fighterTree(data);
 const style=original[key];const chosen=nodes.find(n=>n.uuid===s.talent);
 if(!chosen)throw Error("Select a Fighter talent before creating the character.");
 initialTree={points:1,learned:[],nodes:nodes.map(({description,...n})=>n)};
 delete style.configuration.choices["1"];
 if(!Object.keys(style.configuration.choices).length)remove.add(key);
 }
 const retained=entries.filter(([key])=>!remove.has(key));
 data.system.advancement=Array.isArray(original)?retained.map(([,x])=>x):Object.fromEntries(retained);
 }
 return data;
 }));
 const a=await Actor.create({name:s.name.trim(),type:"character",ownership:{default:0,[game.user.id]:3},system:{abilities:Object.fromEntries(keys.map((k,i)=>[k,{value:s.scores[i]}]))},flags:{[ID]:{draft:true,ancestry:s.race.uuid,class:s.class.uuid,background:s.background.uuid,origin:native(s.race.name)?"native":"extraplanar"}}});
 if(!a)throw Error("Actor creation canceled.");
 draftActor=a;
 controller.abort();workflowPending(el);
 const advance=async index=>{
 if(index===items.length){
 if(initialTree){
 const n=initialTree.nodes.find(n=>n.uuid===s.talent);
 if(!n||Number(a.classes?.fighter?.system.levels??0)<1)throw Error("Fighter talent requirements not met.");
 const doc=await fromUuid(n.uuid);if(!doc)throw Error("Talent source unavailable.");
 const data=doc.toObject();delete data._id;delete data.folder;delete data.ownership;
 foundry.utils.setProperty(data,"flags.dnd5e.sourceId",n.uuid);
 if(!a.items.some(i=>i.name===n.name||i.flags?.dnd5e?.sourceId===n.uuid)){
 const added=await a.createEmbeddedDocuments("Item",[data]);if(!added.length)throw Error("Talent acquisition failed.");
 }
 initialTree.points=0;initialTree.learned=[n.uuid];
 await a.setFlag(ID,"talentTree",await expandFighterTree(a,initialTree));
 }
 if(!initialTree&&activeClass(a))await a.setFlag(ID,"talentTree",await classTree(a));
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
 await applySystemAdvancement(M,a,items[index]);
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
Hooks.once("init",()=>{
 game.settings.register(ID,"untagged",{name:"Include untagged imported content",hint:"Only enable if imported compendiums contain exclusively 2014 content.",scope:"world",config:true,type:Boolean,default:false});
 game.keybindings.register(ID,"talents",{name:"Open talent tree",editable:[{key:"KeyT",modifiers:["Alt"]}],onDown:()=>{launchTalents().catch(e=>ui.notifications.error(e.message));return true;}});
 game.keybindings.register(ID,"creator",{name:"Open character creator",editable:[{key:"KeyN",modifiers:["Alt"]}],onDown:()=>{openCreator();return true;}});
});
Hooks.once("ready",()=>{game.modules.get(ID).api={openCreator,openTalents,toggleTalents,chooseTalentActor,levelUpFighter,approveLevel};console.info("The System | Ready. Alt+N opens creator.");});
Hooks.on("renderActorDirectory",(app,html)=>{
 const root=html instanceof HTMLElement?html:html?.[0];if(!root)return;
 if(game.user.can("ACTOR_CREATE")&&!root.querySelector(".ts-launch")){const b=document.createElement("button");b.className="ts-launch";b.type="button";b.textContent="◆ The System — Create Character";b.addEventListener("click",openCreator);root.prepend(b);}
 if(!root.querySelector(".ts-talents-launch")){const b=document.createElement("button");b.className="ts-talents-launch";b.type="button";b.textContent="◆ The System — Talents";b.addEventListener("click",()=>chooseTalentActor().catch(e=>ui.notifications.error(e.message)));root.prepend(b);}
});
Hooks.on("renderApplicationV2",(app,html)=>{
 const a=app.document;if(a?.documentName!=="Actor"||a.type!=="character"||!a.isOwner||app!==a.sheet)return;
 const root=html instanceof HTMLElement?html:html?.[0];const header=root?.querySelector(".window-header")??app.element?.querySelector(".window-header");
 if(!header||header.querySelector(".ts-sheet-talents"))return;
 const b=document.createElement("button");b.type="button";b.className="ts-sheet-talents header-control";b.title="The System — Talents";b.setAttribute("aria-label",b.title);b.innerHTML='<i class="fas fa-sitemap"></i>';b.addEventListener("click",()=>openTalents(a).catch(e=>ui.notifications.error(e.message)));header.append(b);
});

function refreshLevelControls(actor,header){
 header.querySelectorAll(".ts-level-control").forEach(b=>b.remove());
 if(!actor?.isOwner||actor.getFlag(ID,"draft")||!activeClass(actor)||!actor.getFlag(ID,"talentTree")||activeClass(actor).system.levels>=20)return;
 const ready=levelReady(actor);
 if(!ready&&!game.user.isGM)return;
 const b=document.createElement("button");b.type="button";b.className="ts-level-control header-control";
 b.title=ready?"Level Up Available":"Authorize Level Up";b.setAttribute("aria-label",b.title);
 b.innerHTML=ready?'<i class="fas fa-arrow-up"></i> Level Up':'<i class="fas fa-check"></i> Authorize Level Up';
 b.addEventListener("click",async()=>{b.disabled=true;try{if(ready)await levelUpFighter(actor);else await approveLevel(actor);}catch(err){console.error(ID,err);ui.notifications.error(err.message);}finally{if(header.isConnected)refreshLevelControls(actor,header);}});
 header.append(b);
}
Hooks.on("renderApplicationV2",(app,html)=>{
 const a=app.document;if(a?.documentName!=="Actor"||a.type!=="character"||app!==a.sheet)return;
 const root=html instanceof HTMLElement?html:html?.[0];const header=root?.querySelector(".window-header")??app.element?.querySelector(".window-header");
 if(header)refreshLevelControls(a,header);
});
Hooks.on("updateActor",(a,changes)=>{
 if(a.type!=="character"||!a.isOwner)return;
 const header=a.sheet?.element?.querySelector?.(".window-header");
 if(header)refreshLevelControls(a,header);
});
