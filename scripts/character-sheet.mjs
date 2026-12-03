const ID="the-system";
const windows=new Map();
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sign=v=>Number(v??0)>=0?"+"+Number(v??0):String(v);
const icon=n=>'<i class="fas fa-'+n+'"></i>';
const draggableAction=action=>/^(activity|item|useitem|basicattack|rule|unarmed|check|save|skill|rest|initiative|deathroll|tool):/.test(action);
const btn=(action,label,body,extra="")=>'<button type="button" data-do="'+esc(action)+'" title="'+esc(label)+'" aria-label="'+esc(label)+'" '+(draggableAction(action)?'draggable="true" ':"")+extra+'>'+body+'</button>';
const categories=[["skills","book","Proficiencies"],["action","swords","Actions"],["bonus","bolt","Bonus Actions"],["reaction","shield","Reactions"],["passive","sparkles","Passive Abilities"],["conditions","heart-pulse","Conditions"]];
const fatigueEffects=["Disadvantage on ability checks","Movement speed halved","Disadvantage on attacks and saving throws","Maximum HP halved","Movement speed reduced to zero","Death"];
const label=(x)=>game.i18n.localize(x?.label??x??"");
function trait(t,config={}){if(!t)return "—";const values=Array.from(t.value??[]).map(k=>label(config[k]??k));return [...values,t.custom].filter(Boolean).join(", ")||"—";}
function languages(a){const t=a.system.traits?.languages;return t?.labels?.languages?.join(", ")||trait(t,CONFIG.DND5E.languages);}
function sense(a){const s=a.system.attributes.senses??{};const types=[["truesight","eye-low-vision","Truesight"],["blindsight","satellite-dish","Blindsight"],["tremorsense","wave-square","Tremorsense"],["darkvision","moon","Darkvision"]];const active=types.filter(([k])=>Number(s[k])>0);return {icon:active[0]?.[1]??"eye",title:active.map(([k,,n])=>n+" "+s[k]+" "+(s.units??"ft")).concat(s.special||[]).join(", ")||"Normal vision"};}
function activities(a,type){const out=[];for(const item of a.items){if(["class","race","background","subclass"].includes(item.type))continue;if(type==="passive"){if(item.type==="feat"&&!item.system.activities?.size)out.push({item});continue;}if(["weapon","equipment"].includes(item.type)&&!item.system.equipped)continue;for(const activity of item.system.activities??[]){if(activity.activation?.type===type)out.push({item,activity});}}return out;}
const universal={action:["Attack","Dash","Disengage","Dodge","Help","Hide","Ready","Search","Use an Object"],reaction:["Opportunity Attack"],bonus:[]};

const actionText={
 Dash:"Gain additional movement equal to your speed this turn.",
 Disengage:"Your movement does not provoke opportunity attacks for the rest of this turn.",
 Dodge:"Until the start of your next turn, attacks from creatures you can see have disadvantage and you have advantage on Dexterity saving throws. You lose this benefit if incapacitated or your speed is zero.",
 Help:"Choose a creature and the task or attack you are helping. The applicable next check or attack gains advantage under the Help action rules.",
 Ready:"Specify a perceptible trigger and the action or movement you will take using your reaction when it occurs. Readied spells require concentration.",
 "Use an Object":"Interact with an object that requires an action to use.",
 Hide:"Attempt to hide using a Dexterity (Stealth) check.",
 Search:"Make a Wisdom (Perception) or Intelligence (Investigation) check, as appropriate."
};
async function announce(a,name,detail){return ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:"<h3>"+esc(name)+"</h3><p>"+esc(detail)+"</p>"});}
function pickAction(w,name,choices){w.root.querySelector(".ts-cs-content").innerHTML='<div class="ts-cs-caption">'+esc(name)+'</div><div class="ts-cs-items">'+choices.map(([action,title,img])=>'<div>'+btn(action,title,(img?'<img src="'+esc(img)+'">':"")+'<span>'+esc(title)+'</span>')+'</div>').join("")+'</div>'+btn("page:"+w.page,"Back","Back");}
async function basicAction(w,name,event){const a=w.actor;
 if(name==="Attack"||name==="Opportunity Attack"){
 const choices=[];
 for(const item of a.items){if(item.type==="spell"||item.type==="weapon"&&!item.system.equipped)continue;for(const activity of item.system.activities??[]){if(activity.type!=="attack"||!activity.canUse)continue;if(name==="Opportunity Attack"&&(activity.attack?.type?.value!=="melee"||item.type!=="weapon"&&!/unarmed strike/i.test(item.name)))continue;choices.push(["basicattack:"+item.id+":"+activity.id,item.name+(activity.name&&activity.name!==item.name?" — "+activity.name:""),item.img]);}}
 if(!choices.some(x=>/unarmed strike/i.test(x[1])))choices.push(["unarmed:"+ (name==="Opportunity Attack"?"reaction":"action"),"Unarmed Strike","icons/skills/melee/unarmed-punch-fist.webp"]);
 pickAction(w,name,choices);return;
 }
 if(name==="Search"){pickAction(w,name,[["skill:prc","Perception"],["skill:inv","Investigation"]]);return;}
 if(name==="Hide"){await a.rollSkill({skill:"ste",event});return;}
 if(name==="Use an Object"){const choices=a.items.filter(i=>["equipment","consumable","tool","loot","container"].includes(i.type)).map(i=>["useitem:"+i.id,i.name,i.img]);choices.push(["announce:Use an Object","Other object"]);pickAction(w,name,choices);return;}
 if(name==="Dodge"&&CONFIG.statusEffects.some(e=>e.id==="dodging")&&!a.statuses.has("dodging")){
 await a.toggleStatusEffect("dodging",{active:true});
 }
 await announce(a,name,actionText[name]??name);
}
async function unarmed(a,event){
 let item=a.items.find(i=>i.type==="weapon"&&i.system.identifier==="unarmed-strike");
 if(!item){const source=await fromUuid("Compendium.dnd5e.items.Item.GsuvwoekKZatfKwF");if(!source)throw Error("Unarmed Strike source unavailable.");const data=source.toObject();delete data._id;delete data.folder;delete data.ownership;data.system.equipped=true;data.system.proficient=1;[item]=await a.createEmbeddedDocuments("Item",[data]);}
 if(!item.system.equipped)await item.update({"system.equipped":true});await item.use({event});
}


function inventoryRow(i,page){
 const s=i.system, canEquip="equipped" in s, canAttune=!!s.attunement, identified=game.user.isGM||s.identified!==false;
 const name=identified?i.name:(s.unidentified?.name||i.name);
 return '<div class="ts-cs-inventory-row">'+btn("item:"+i.id,name,'<img src="'+esc(i.img)+'"><span>'+esc(name)+'</span>')+
 ("quantity" in s?'<input class="ts-cs-quantity" data-quantity="'+esc(i.id)+'" type="number" min="0" step="1" value="'+esc(s.quantity)+'" title="Quantity">':"")+
 (canEquip?btn("equip:"+i.id,s.equipped?"Unequip":"Equip",icon("shirt"),s.equipped?'class="selected"':""):"")+
 (canAttune&&identified?btn("attune:"+i.id,s.attuned?"Unattune":"Attune",icon("link"),s.attuned?'class="selected"':""):"")+
 (s.activities?.size?btn("useitem:"+i.id,"Use "+name,icon("dice-d20")):"")+
 btn("deleteitem:"+i.id,"Remove "+name,icon("trash"))+'</div>';
}
async function dropOnCharacter(w,event){
 const a=w.actor;if(!a.isOwner)return;
 const data=foundry.applications.ux.TextEditor.implementation.getDragEventData(event);
 if(data.type!=="Item")return;
 const item=await Item.implementation.fromDropData(data);if(!item||item.parent?.uuid===a.uuid)return;
 // Delegate to the system's own item-drop implementation for advancement, containers and stacking.
 const sheet=a.sheet;
 if(typeof sheet._onDropCreateItems!=="function")throw Error("Native item import is unavailable.");
 // The original sheet may be on Inventory, where spells become scrolls. Import spells through its spellbook.
 const tabs=sheet.tabGroups, previous=tabs?.primary;
 if(item.type==="spell"&&tabs)tabs.primary="spells";
 try{await sheet._onDropCreateItems(event,[item],"copy");}
 finally{if(tabs)tabs.primary=previous;}
}
async function runShortcut(actorUuid,action){
 const a=await fromUuid(actorUuid);if(!a?.isOwner||a.type!=="character")throw Error("Character unavailable.");
 const [op,k,i]=action.split(":");
 if(op==="check")return a.rollAbilityCheck({ability:k});
 if(op==="save")return a.rollSavingThrow({ability:k});
 if(op==="skill")return a.rollSkill({skill:k});
 if(op==="tool")return a.rollToolCheck({tool:k});
 if(op==="initiative")return a.rollInitiative();
 if(op==="deathroll")return a.rollDeathSave();
 if(op==="rest")return k==="short"?a.shortRest():a.longRest();
 if(op==="unarmed")return unarmed(a);
 if(op==="activity"||op==="basicattack")return a.items.get(k)?.system.activities.get(i)?.use();
 if(op==="useitem"||op==="item")return a.items.get(k)?.use();
 if(op==="rule"){openCharacter(a);const w=windows.get(a.uuid);w.root.classList.remove("collapsed");w.page=k==="Opportunity Attack"?"reaction":"action";paint(w);return basicAction(w,k);}
}
Hooks.once("ready",()=>{const m=game.modules.get(ID);m.api??={};m.api.runShortcut=async(...args)=>{try{return await runShortcut(...args);}catch(e){console.error(ID,e);ui.notifications.error(e.message);}};m.api.openCharacter=openCharacter;});
Hooks.on("hotbarDrop",(bar,data,slot)=>{
 if(data.type!=="TheSystemAction")return;
 (async()=>{
 const a=await fromUuid(data.actorUuid);if(!a?.isOwner||!draggableAction(data.action))throw Error("Invalid character shortcut.");
 const command="game.modules.get("+JSON.stringify(ID)+").api.runShortcut("+JSON.stringify(a.uuid)+","+JSON.stringify(data.action)+")";
 const macro=game.macros.find(m=>m.isAuthor&&m.command===command)||await Macro.create({name:data.name||"Character Action",type:"script",img:data.img||"icons/svg/d20.svg",command});
 if(macro)await game.user.assignHotbarMacro(macro,slot);
 })().catch(e=>{console.error(ID,e);ui.notifications.error(e.message);});
 return false;
});
function installDragDrop(w){
 const {root,actor:a}=w;
 root.addEventListener("dragstart",e=>{
 const b=e.target.closest("button[data-do]");if(!b||!draggableAction(b.dataset.do))return;
 const [op,k,i]=b.dataset.do.split(":");const item=a.items.get(k),activity=item?.system.activities?.get(i);let data;
 if((op==="activity"||op==="basicattack")&&activity)data=activity.toDragData();
 else if((op==="item"||op==="useitem")&&item)data=item.toDragData();
 else data={type:"TheSystemAction",actorUuid:a.uuid,action:b.dataset.do,name:b.title,img:b.querySelector("img")?.getAttribute("src")||"icons/svg/d20.svg"};
 e.dataTransfer.setData("text/plain",JSON.stringify(data));e.dataTransfer.effectAllowed="copy";
 });
 root.addEventListener("dragover",e=>{e.preventDefault();e.dataTransfer.dropEffect="copy";root.classList.add("ts-cs-drop");});
 root.addEventListener("dragleave",e=>{if(!root.contains(e.relatedTarget))root.classList.remove("ts-cs-drop");});
 root.addEventListener("drop",e=>{e.preventDefault();e.stopPropagation();root.classList.remove("ts-cs-drop");dropOnCharacter(w,e).catch(err=>{console.error(ID,err);ui.notifications.error(err.message);});});
 root.addEventListener("change",async e=>{const input=e.target.closest("[data-quantity],[data-currency],[data-hp],[data-xp]");if(!input)return;const value=Number(input.value);if(!Number.isFinite(value)||value<0||!Number.isInteger(value)){paint(w);return;}try{
 if(input.dataset.quantity)await a.items.get(input.dataset.quantity)?.update({"system.quantity":value});
 else if(input.dataset.currency)await a.update({["system.currency."+input.dataset.currency]:value});
 else if(input.hasAttribute("data-hp"))await a.update({"system.attributes.hp.value":Math.min(value,a.system.attributes.hp.max)});
 else if(input.hasAttribute("data-xp"))await a.update({"system.details.xp.value":value});
 }catch(err){ui.notifications.error(err.message);paint(w);}});
}

function body(a,page){const s=a.system,attr=s.attributes,c=CONFIG.DND5E;
 if(page==="skills"){return '<div class="ts-cs-skills">'+Object.entries(s.skills??{}).sort((a,b)=>label(c.skills[a[0]]).localeCompare(label(c.skills[b[0]]))).map(([k,v])=>btn("skill:"+k,label(c.skills[k]),'<span class="'+(v.value?"trained":"")+'">'+(v.value?"●":"○")+' '+esc(label(c.skills[k]))+'</span><b>'+sign(v.total??v.mod)+'</b>')).join("")+'</div><div class="ts-cs-traits">'+[["Armor",trait(s.traits?.armorProf,c.armorProficiencies)],["Weapons",trait(s.traits?.weaponProf,c.weaponProficiencies)],["Tools",Object.entries(s.tools??{}).filter(([,v])=>v.value).map(([k,v])=>label(v.label??c.toolProficiencies?.[k]??k)).join(", ")||"—"]].map(([k,v])=>'<div><small>'+k+'</small> '+esc(v)+'</div>').join("")+'</div>';}
 if(page==="conditions"){return '<div class="ts-cs-traits">'+Array.from(a.statuses??[]).map(x=>'<div>'+esc(label(CONFIG.statusEffects.find(e=>e.id===x)?.name??x))+'</div>').join("")+fatigueEffects.slice(0,attr.exhaustion??0).map(x=>'<div>'+esc(x)+'</div>').join("")+[["Resistances","dr"],["Immunities","di"],["Vulnerabilities","dv"]].map(([n,k])=>'<div><small>'+n+'</small> '+esc(trait(s.traits?.[k],c.damageTypes))+'</div>').join("")+'</div>';}
 if(["equipment","inventory","spells"].includes(page)){
 const items=a.items.filter(i=>page==="spells"?i.type==="spell":page==="equipment"?["weapon","equipment"].includes(i.type):["weapon","equipment","consumable","loot","container","tool","backpack"].includes(i.type));
 const att=attr.attunement??{};
 const currency=page==="inventory"?'<div class="ts-cs-money">'+Object.entries(s.currency??{}).map(([k,v])=>'<label>'+esc(k.toUpperCase())+' <input type="number" min="0" step="1" data-currency="'+esc(k)+'" value="'+esc(v)+'"></label>').join("")+'</div>':"";
 const slots=page==="spells"?'<div class="ts-cs-traits">'+Object.entries(s.spells??{}).filter(([,v])=>v.max>0).map(([k,v])=>'<div>'+esc(k)+' '+esc(v.value)+' / '+esc(v.max)+'</div>').join("")+'</div>':'<div class="ts-cs-traits"><small>Attunement</small> '+esc(att.value??0)+' / '+esc(att.max??3)+'</div>';
 return currency+slots+'<div class="ts-cs-items">'+items.map(i=>inventoryRow(i,page)).join("")+'</div>';
 }
 if(page==="profile")return '<div class="ts-cs-traits"><div>'+esc(s.details?.background?.name??a.items.find(i=>i.type==="background")?.name??"")+'</div>'+btn("native","Edit character profile","Edit Profile")+'</div>';
 return '<div class="ts-cs-activities">'+(universal[page]??[]).map(n=>btn("rule:"+n,n,icon(page==="reaction"?"shield":"dice-d20")+'<span>'+esc(n)+'</span>')).join("")+activities(a,page).map(({item,activity})=>btn(activity?"activity:"+item.id+":"+activity.id:"item:"+item.id,activity?.name??item.name,'<img src="'+esc(activity?.img||item.img)+'"><span>'+esc(activity?.name&&activity.name!==item.name?item.name+" — "+activity.name:item.name)+'</span>')).join("")+'</div>';
}
function paint(w){const a=w.actor,s=a.system,at=s.attributes,h=at.hp,x=s.details.xp??{},level=s.details.level??Object.values(a.classes??{}).reduce((n,i)=>n+i.system.levels,0),ancestry=a.items.find(i=>i.type==="race")?.name??"",cls=Object.values(a.classes??{}).map(i=>i.name).join(" / "),v=sense(a),ex=Number(at.exhaustion??0),death=at.death??{},speed=at.movement?.speeds?.walk??at.movement?.speed??at.movement?.walk??0;
 const progress=(value,max,min=0)=>Math.max(0,Math.min(100,100*(value-min)/Math.max(1,max-min)));
 const bar=(name,value,max,kind,min=0)=>'<div class="ts-cs-bar '+kind+'"><span>'+name+'</span><div><b style="width:'+progress(value,max,min)+'%"></b></div><span><input type="number" min="0" step="1" data-'+kind+' value="'+esc(value)+'"> / '+esc(max)+'</span></div>';
 const stats=["str","dex","con","int","wis","cha"].map(k=>{const t=s.abilities[k]??{};return '<div class="ts-cs-stat"><div><small>'+k.toUpperCase()+'</small><strong>'+esc(t.value)+'</strong><small>'+sign(t.mod)+'</small></div><aside>'+btn("check:"+k,k.toUpperCase()+" check",icon("dice-d20")+sign(t.check?.value??t.mod))+btn("save:"+k,k.toUpperCase()+" saving throw",icon("shield-halved")+sign(t.save?.value??t.mod),(t.save?.prof?.multiplier??t.proficient)>=1?'class="trained"':"")+'</aside></div>';}).join("");
 const dots=(k)=>[1,2,3].map(i=>btn("death:"+k+":"+i,k+" "+i,"",'class="ts-cs-dot '+k+((death[k]??0)>=i?" filled":"")+'"')).join("");
 w.root.querySelector(".ts-cs-main").innerHTML='<div class="ts-cs-top"><img class="ts-cs-portrait" src="'+esc(a.img)+'"><div class="ts-cs-head"><h2>'+esc(a.name)+'</h2><small>Level '+level+' '+esc(ancestry)+' · '+esc(cls)+'</small>'+bar("HP",h.value,h.max,"hp")+bar("XP",x.value??0,x.max??0,"xp",x.min??0)+'<div class="ts-cs-summary"><div class="ts-cs-stats">'+stats+'</div><div class="ts-cs-trackers"><small>Death Saves</small><div class="ts-cs-dots">'+dots("failure")+'<span>'+icon("skull")+'</span>'+dots("success")+'</div><small>Fatigue · '+ex+'/6</small><div class="ts-cs-fatigue">'+[1,2,3,4,5,6].map(i=>btn("fatigue:"+i,fatigueEffects.slice(0,i).join("; "),"",'class="'+(ex>=i?"filled":"")+'"')).join("")+'</div></div><div class="ts-cs-defense"><div class="ts-cs-ac" title="Armor Class">'+icon("shield")+'<strong>'+esc(at.ac?.value??10)+'</strong></div><div class="ts-cs-senses"><span title="Movement">'+icon("shoe-prints")+' '+esc(speed)+' '+esc(at.movement?.units??"ft")+'</span><span title="'+esc(languages(a))+'">'+icon("comment")+'</span><span title="'+esc(v.title)+'">'+icon(v.icon)+'</span></div></div></div></div></div><nav class="ts-cs-tabs">'+categories.map(([k,i,n])=>btn("page:"+k,n,icon(i),w.page===k?'class="selected"':"")).join("")+'</nav><section class="ts-cs-content"><div class="ts-cs-caption">'+esc(categories.find(t=>t[0]===w.page)?.[2]??w.page.charAt(0).toUpperCase()+w.page.slice(1))+(w.page==="skills"?' <small>Prof. '+sign(at.prof)+'</small>':"")+'</div>'+body(a,w.page)+'</section><div class="ts-cs-quick">'+btn("initiative:roll","Roll Initiative",icon("flag")+" Initiative")+btn("deathroll:roll","Roll Death Save",icon("skull")+" Death Save")+btn("rest:short","Short Rest",icon("hourglass-half")+" Short Rest")+btn("rest:long","Long Rest",icon("bed")+" Long Rest")+'</div><nav class="ts-cs-footer">'+[["equipment","shirt","Equipment"],["inventory","backpack","Inventory"],["spells","book-open","Spells"],["talents","sitemap","Talents"],["profile","user","Profile"]].map(([k,i,n])=>btn(k==="talents"?"talents":"page:"+k,n,icon(i)+"<small>"+n+"</small>",w.page===k?'class="selected"':"")).join("")+'</nav>';
}
export function openCharacter(a){if(!a?.isOwner||a.type!=="character")return;if(windows.has(a.uuid)){const w=windows.get(a.uuid);w.root.style.zIndex=String(++z);return;}const root=document.createElement("section");root.className="ts-cs";root.style.zIndex=String(++z);root.innerHTML='<header><span>◆ SYSTEM / CHARACTER</span><div>'+btn("native","Original sheet",icon("gear"))+btn("minimize","Minimize",icon("minus"))+btn("close","Close",icon("xmark"))+'</div></header><div class="ts-cs-main"></div>';document.body.append(root);const w={actor:a,root,page:"skills"};windows.set(a.uuid,w);paint(w);installDragDrop(w);
 root.addEventListener("pointerdown",()=>root.style.zIndex=String(++z));const header=root.querySelector("header");header.addEventListener("pointerdown",e=>{if(e.button!==0||e.target.closest("button"))return;const rect=root.getBoundingClientRect(),dx=e.clientX-rect.left,dy=e.clientY-rect.top;header.setPointerCapture(e.pointerId);const move=e=>{root.style.left=Math.max(0,Math.min(innerWidth-80,e.clientX-dx))+"px";root.style.top=Math.max(0,Math.min(innerHeight-35,e.clientY-dy))+"px";};header.addEventListener("pointermove",move);header.addEventListener("lostpointercapture",()=>header.removeEventListener("pointermove",move),{once:true});});
 root.addEventListener("click",async e=>{const b=e.target.closest("button[data-do]");if(!b)return;const [op,k,i]=b.dataset.do.split(":");try{switch(op){case "close":windows.delete(a.uuid);root.remove();break;case "minimize":root.classList.toggle("collapsed");break;case "native":a.sheet.render(true);break;case "page":w.page=k;paint(w);break;case "check":await a.rollAbilityCheck({ability:k,event:e});break;case "save":await a.rollSavingThrow({ability:k,event:e});break;case "skill":await a.rollSkill({skill:k,event:e});break;case "death":await a.update({["system.attributes.death."+k]:Number(a.system.attributes.death[k])===Number(i)?Number(i)-1:Number(i)});break;case "fatigue":await a.update({"system.attributes.exhaustion":a.system.attributes.exhaustion===Number(k)?Number(k)-1:Number(k)});break;case "item":a.items.get(k)?.sheet.render(true);break;case "equip":{const item=a.items.get(k);if(item)await item.update({"system.equipped":!item.system.equipped});break;}case "attune":{const item=a.items.get(k);if(item?.system.attunement){const t=a.system.attributes.attunement;if(!item.system.attuned&&t&&t.value>=t.max){ui.notifications.warn("Attunement limit reached.");break;}await item.update({"system.attuned":!item.system.attuned});}break;}case "deleteitem":{const item=a.items.get(k);if(item&&await foundry.applications.api.DialogV2.confirm({window:{title:"Remove "+item.name},content:"<p>Remove "+esc(item.name)+" from "+esc(a.name)+"?</p>"}))await item.delete();break;}case "rest":await (k==="short"?a.shortRest():a.longRest());break;case "initiative":await a.rollInitiative();break;case "deathroll":await a.rollDeathSave();break;case "tool":await a.rollToolCheck({tool:k,event:e});break;case "activity":{const activity=a.items.get(k)?.system.activities.get(i);if(activity?.use)await activity.use({event:e});break;}case "rule":await basicAction(w,k,e);break;case "announce":await announce(a,k,actionText[k]??k);break;case "basicattack":await a.items.get(k)?.system.activities.get(i)?.use({event:e});break;case "unarmed":await unarmed(a,e);break;case "useitem":await a.items.get(k)?.use({event:e});break;case "talents":await game.modules.get(ID).api.openTalents(a);break;}}catch(err){console.error(ID,err);ui.notifications.error(err.message);}});
}
let z=110;
function refresh(a){const w=windows.get(a?.uuid);if(w&&w.root.isConnected)paint(w);}
Hooks.on("updateActor",refresh);
for(const event of ["createItem","updateItem","deleteItem","createActiveEffect","updateActiveEffect","deleteActiveEffect"])Hooks.on(event,d=>refresh(d.parent?.documentName==="Actor"?d.parent:d.parent?.parent));
Hooks.on("deleteActor",a=>{windows.get(a.uuid)?.root.remove();windows.delete(a.uuid);});
Hooks.on("renderApplicationV2",(app,html)=>{const a=app.document;if(a?.type!=="character"||!a.isOwner||app!==a.sheet)return;const h=app.element?.querySelector(".window-header");if(!h||h.querySelector(".ts-cs-launch"))return;const b=document.createElement("button");b.className="ts-cs-launch header-control";b.title="The System — Character";b.innerHTML=icon("user");b.onclick=()=>openCharacter(a);h.append(b);});
Hooks.once("init",()=>game.keybindings.register(ID,"character",{name:"Open System character sheet",editable:[{key:"KeyC",modifiers:["Alt"]}],onDown:()=>{const a=canvas?.tokens?.controlled?.[0]?.actor??game.user.character;if(a?.isOwner)openCharacter(a);else{const actors=game.actors.filter(a=>a.type==="character"&&a.isOwner);if(actors.length===1)openCharacter(actors[0]);else ui.notifications.info("Select a character or open its sheet.");}return true;}}));
