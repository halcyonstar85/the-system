import {beastFormWeapons,ddbUnarmedStrike,inventoryItemTypes,isBeastFormWeapon,isUnarmedStrike,sheetActivities,sorceryPool,updateSorceryPool} from "./native-character-data.mjs";
import {installItemContext} from "./item-context.mjs";
import {raiseWindow,registerWindow,windowViewport,characterWindowRoots} from "./window-manager.mjs";
import {abilityArtwork} from "./ability-artwork.mjs";
import {renderItemTooltip,placeItemTooltip} from "./native-item-tooltip.mjs";
import {wrapTemplatePlacement} from "./template-window.mjs";
const ID="compact-character-sheet";
const windows=new Map();
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sign=v=>Number(v??0)>=0?"+"+Number(v??0):String(v);
const icon=n=>'<i class="fas fa-'+n+'"></i>';
export function shortcutParts(action){
 if(typeof action!=="string")return null;
 const [op,k,i,...extra]=action.split(":");if(extra.length)return null;
 if(["activity","basicattack"].includes(op))return k&&i?[op,k,i]:null;
 if(["item","inspectitem","gearitem","useitem","rule","announce","check","save","skill","tool"].includes(op))return k&&!i?[op,k]:null;
 if(op==="rest")return ["short","long"].includes(k)&&!i?[op,k]:null;
 if(op==="unarmed")return ["action","reaction"].includes(k)&&!i?[op,k]:null;
 if(["initiative","deathroll","endturn"].includes(op))return (!k||k==="roll")&&!i?[op,"roll"]:null;
 return null;
}
const draggableAction=action=>!!shortcutParts(action);
export const END_TURN_ICON="modules/compact-character-sheet/assets/end-turn.svg";
export function shortcutArtwork(action,img){return shortcutParts(action)?.[0]==="endturn"?END_TURN_ICON:img||"icons/svg/d20.svg";}
export function shortcutDragData(a,action,name,img,native=null){
 if(!a?.uuid||!shortcutParts(action))return null;
 return {type:"CompactSheetAction",actorUuid:a.uuid,action,name:name||"Character Action",img:shortcutArtwork(action,img),...(native?{native}:{})};
}
export function shortcutCommand(actorUuid,action){
 if(typeof actorUuid!=="string"||!actorUuid||!shortcutParts(action))throw Error("Invalid character shortcut.");
 return "await game.modules.get(\"compact-character-sheet\").api.runShortcut("+JSON.stringify(actorUuid)+","+JSON.stringify(action)+");";
}
export function combatTurnState(actor,combat=game.combat,user=game.user,scene=canvas?.scene){
 const current=combat?.combatant,active=!!(combat&&(combat.started??Number(combat.round)>0)&&(!combat.scene||combat.scene.id===scene?.id));
 const mine=!!(active&&actor?.uuid&&current?.actor?.uuid===actor.uuid);
 return {active,mine,allowed:!!(mine&&actor.isOwner&&(user?.isGM||current?.actor?.isOwner))};
}
const turnPending=new Set();
export async function endActorTurn(actor){
 const combat=game.combat,state=combatTurnState(actor,combat);
 if(!state.allowed){ui.notifications.warn(state.active?"It is not this character's turn.":"No active combat.");return;}
 if(turnPending.has(combat.id))return;turnPending.add(combat.id);
 try{return await combat.nextTurn();}finally{turnPending.delete(combat.id);}
}
const btn=(action,label,body,extra="")=>'<button type="button" data-do="'+esc(action)+'" title="'+esc(label)+'" aria-label="'+esc(label)+'" '+(draggableAction(action)?'draggable="true" ':"")+extra+'>'+body+'</button>';
const categories=[["skills","book","Proficiencies"],["action","swords","Actions"],["bonus","bolt","Bonus Actions"],["reaction","shield","Reactions"],["other","wand-magic-sparkles","Other Abilities"],["passive","sparkles","Passive Abilities"],["conditions","heart-pulse","Conditions"]];
const legacyExhaustionEffects=["Disadvantage on ability checks","Movement speed halved","Disadvantage on attacks and saving throws","Maximum HP halved","Movement speed reduced to zero","Death"];
function exhaustionEffects(){return legacyExhaustionEffects;}
const label=(x)=>game.i18n.localize(x?.label??x??"");
function trait(t,config={}){if(!t)return "—";const values=Array.from(t.value??[]).map(k=>label(config[k]??k));return [...values,t.custom].filter(Boolean).join(", ")||"—";}
function languages(a){const t=a.system.traits?.languages;return t?.labels?.languages?.join(", ")||trait(t,CONFIG.DND5E.languages);}
function sense(a){const s=a.system.attributes.senses??{};const types=[["truesight","eye-low-vision","Truesight"],["blindsight","satellite-dish","Blindsight"],["tremorsense","wave-square","Tremorsense"],["darkvision","moon","Darkvision"]];const active=types.filter(([k])=>Number(s[k])>0);return {icon:active[0]?.[1]??"eye",title:active.map(([k,,n])=>n+" "+s[k]+" "+(s.units??"ft")).concat(s.special||[]).join(", ")||"Normal vision"};}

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
const actionPopups=new Map();
function closeActionPopup(a){const el=actionPopups.get(a.uuid);if(el){el.remove();actionPopups.delete(a.uuid);}}
function pickAction(w,name,choices,event){
 const a=w.actor;closeActionPopup(a);
 const doc=event?.target?.ownerDocument??w.root?.ownerDocument??document;
 const {innerWidth,innerHeight}=doc.defaultView;
 const root=doc.createElement("section");root.className="ccs-cs ccs-action-popup";
 root.innerHTML='<header><span>'+esc(name)+'</span><div>'+btn("popupclose","Close",icon("xmark"))+'</div></header><div class="ccs-cs-main"><div class="ccs-cs-items">'+choices.map(([action,title,img])=>'<div>'+btn(action,title,(img?'<img src="'+esc(img)+'">':icon("dice-d20"))+'<span>'+esc(title)+'</span>')+'</div>').join("")+'</div></div>';
 doc.body.append(root);actionPopups.set(a.uuid,root);moveWindow(root);registerWindow(root,null,{actor:a,restore:false});
 const anchor=event?.target?.closest?.("button")?.getBoundingClientRect()??w.root?.getBoundingClientRect();
 const r=root.getBoundingClientRect();root.style.left=Math.max(4,Math.min(innerWidth-r.width-4,anchor?anchor.right+6:(innerWidth-r.width)/2))+"px";root.style.top=Math.max(4,Math.min(innerHeight-r.height-4,anchor?.top??(innerHeight-r.height)/2))+"px";
 const popup={actor:a,root,paint:()=>{}};installDragDrop(popup);
 root.addEventListener("click",async e=>{const b=e.target.closest("button[data-do]");if(!b)return;const [op,k,i]=b.dataset.do.split(":");closeActionPopup(a);try{
 if(op==="popupclose")return;
 if(op==="skill")await a.rollSkill({skill:k,event:e});
 else if(op==="basicattack"||op==="activity")await a.items.get(k)?.system.activities?.get(i)?.use({event:e});
 else if(op==="unarmed")await unarmed(a,e);
 else if(op==="useitem")await useItemOptions(a.items.get(k),e,w);
 else if(op==="announce")await announce(a,k,actionText[k]??k);
 }catch(err){console.error(ID,err);ui.notifications.error(err.message);}});
}
async function useItemOptions(item,event,w){
 if(!item?.isOwner)return;
 const choices=item.system.activities?.filter(a=>a.canUse)??[];
 // Keep the native spell workflow, including its current target snapshot,
 // choice dialog, consumption, and automation hooks.
 if(item.type==="spell"||choices.length<=1||event?.shiftKey)return item.use({event});
 return pickAction(w??{actor:item.actor},item.name,choices.map(a=>["activity:"+item.id+":"+a.id,a.name||item.name,abilityArtwork(item,a)]),event);
}
async function basicAction(w,name,event){const a=w.actor;
 if(name==="Attack"||name==="Opportunity Attack"){
 const choices=[];
 for(const item of a.items){if(item.type==="spell"||item.type==="weapon"&&!item.system.equipped)continue;for(const activity of item.system.activities??[]){if(activity.type!=="attack"||!activity.canUse)continue;if(name==="Opportunity Attack"&&(activity.attack?.type?.value!=="melee"||item.type!=="weapon"&&!/unarmed strike/i.test(item.name)))continue;choices.push(["basicattack:"+item.id+":"+activity.id,item.name+(activity.name&&activity.name!==item.name?" — "+activity.name:""),item.img]);}}
 if(!choices.some(x=>/unarmed strike/i.test(x[1])))choices.push(["unarmed:"+ (name==="Opportunity Attack"?"reaction":"action"),"Unarmed Strike","icons/skills/melee/unarmed-punch-fist.webp"]);
 pickAction(w,name,choices,event);return;
 }
 if(name==="Search"){pickAction(w,name,[["skill:prc","Perception"],["skill:inv","Investigation"]],event);return;}
 if(name==="Hide"){await a.rollSkill({skill:"ste",event});return;}
 if(name==="Use an Object"){const choices=a.items.filter(i=>["equipment","consumable","tool","loot","container"].includes(i.type)).map(i=>["useitem:"+i.id,i.name,i.img]);choices.push(["announce:Use an Object","Other object"]);pickAction(w,name,choices,event);return;}
 if(name==="Dodge"&&CONFIG.statusEffects.some(e=>e.id==="dodging")&&!a.statuses.has("dodging")){
 await a.toggleStatusEffect("dodging",{active:true});
 }
 await announce(a,name,actionText[name]??name);
}
async function unarmed(a,event){
 let item=a.items.find(isUnarmedStrike);
 if(!item){const source=await ddbUnarmedStrike(a)??await fromUuid("Compendium.dnd5e.items.Item.GsuvwoekKZatfKwF");if(!source)throw Error("Unarmed Strike source unavailable.");const data=source.toObject();delete data._id;delete data.folder;delete data.ownership;data.system.equipped=true;data.system.proficient=1;[item]=await a.createEmbeddedDocuments("Item",[data]);}
 if(!item.system.equipped)await item.update({"system.equipped":true});await item.use({event});
}



const bags=new Map();
const gearSlots=[["head","Head","helmet-safety"],["neck","Neck","gem"],["back","Back","shirt"],["body","Armor","shield-halved"],["wrists","Wrists","hands"],["hands","Hands","hand"],["waist","Waist","grip-lines"],["feet","Feet","shoe-prints"],["ring1","Ring","ring"],["ring2","Ring","ring"],["main","Main Hand","sword"],["off","Off Hand","shield"],["focus","Focus","wand-sparkles"],["other","Accessory","gem"]];
const bagTypes=["weapon","equipment","consumable","loot","container","tool","backpack"];
function isBagItem(i){return bagTypes.includes(i.type)&&!isUnarmedStrike(i);}
function possibleSlots(i){
 if(i.type==="weapon")return ["main","off"];
 const t=i.system.type?.value,n=i.name.toLowerCase();
 if(t==="shield")return ["off"];
 if(["light","medium","heavy","natural"].includes(t))return ["body"];
 if(t==="ring")return ["ring1","ring2"];
 if(["wand","rod"].includes(t)||/\b(staff|focus|orb)\b/.test(n))return ["focus","main","off"];
 if(/helmet|helm|hat|crown|circlet|headband|hood|goggles|mask/.test(n))return ["head"];
 if(/amulet|necklace|pendant|periapt|choker|brooch/.test(n))return ["neck"];
 if(/cloak|cape|mantle/.test(n))return ["back"];
 if(/bracer|bracelet|wrist/.test(n))return ["wrists"];
 if(/glove|gauntlet|mitt/.test(n))return ["hands"];
 if(/belt|girdle|sash/.test(n))return ["waist"];
 if(/boot|shoe|slipper|sandal/.test(n))return ["feet"];
 if(t==="clothing"||/robe|vest|armor|armour/.test(n))return ["body"];
 return ["other"];
}
function equippedSlots(a){
 const placed=new Map(),overflow=[];
 const items=a.items.filter(i=>isBagItem(i)&&i.system.equipped);
 // Explicit assignments take priority; older equipped items are placed by their type or name.
 for(const i of items){const slot=i.getFlag(ID,"gearSlot");if(gearSlots.some(s=>s[0]===slot)&&!placed.has(slot))placed.set(slot,i);}
 for(const i of items){if([...placed.values()].includes(i))continue;const slot=possibleSlots(i).find(s=>!placed.has(s));if(slot)placed.set(slot,i);else overflow.push(i);}
 return {placed,overflow};
}
function paperDoll(a){
 const {placed,overflow}=equippedSlots(a),att=a.system.attributes.attunement??{},attuned=a.items.filter(i=>i.system.attuned),max=Number(att.max??3);
 const slot=([key,name,ico])=>{const i=placed.get(key),title=i?name+" — "+i.name:name;
 return '<div class="ccs-gear-slot" data-gear-slot="'+key+'" title="'+esc(title)+'">'+btn(i?"gearitem:"+i.id:"slot:"+key,title,i?'<img src="'+esc(i.img)+'">':icon(ico))+'<small>'+esc(name)+'</small>'+(i?'<div class="ccs-gear-controls">'+btn("equip:"+i.id,"Unequip "+i.name,icon("xmark"))+(i.system.attunement?btn("attune:"+i.id,i.system.attuned?"Unattune":"Attune",icon("link"),i.system.attuned?'class="selected"':""):"")+'</div>':"")+'</div>';};
 return '<div class="ccs-paper-doll"><div class="ccs-gear-side">'+gearSlots.slice(0,7).map(slot).join("")+'</div><div class="ccs-gear-center">'+btn("bag","Open Inventory · Right-click to edit artwork",'<img src="'+esc(equipmentArt(a).path??a.img)+'">','class="ccs-gear-portrait"')+'<div class="ccs-gear-attunement"><small>Attunement · '+esc(att.value??attuned.length)+' / '+esc(max)+'</small><div>'+Array.from({length:Math.min(max,30)},(_,j)=>{const i=attuned[j];return i?btn("attune:"+i.id,"Unattune "+i.name,'<img src="'+esc(i.img)+'">','class="selected"'):'<span title="Available attunement slot">'+icon("link")+'</span>';}).join("")+'</div></div></div><div class="ccs-gear-side">'+gearSlots.slice(7).map(slot).join("")+'</div></div>'+(overflow.length?'<div class="ccs-cs-caption">Other equipped items</div><div class="ccs-cs-items">'+overflow.map(i=>inventoryRow(i,"equipment")).join("")+'</div>':"");
}
function bagCategory(i){if(i.type==="weapon")return "weapons";if(i.type==="equipment")return "gear";if(i.type==="consumable")return "consumables";if(["container","backpack"].includes(i.type))return "containers";if(i.type==="tool")return "tools";return "materials";}
const bagFilters=[["all","All","border-all"],["weapons","Weapons","swords"],["gear","Gear","shirt"],["consumables","Consumables","flask"],["tools","Tools","hammer"],["materials","Materials & Loot","gem"],["containers","Containers","bag-shopping"]];
function paintBag(w){
 const a=w.actor,s=a.system,items=a.items.filter(isBagItem),query=w.search.toLowerCase(),shown=items.filter(i=>(w.filter==="all"||bagCategory(i)===w.filter)&&i.name.toLowerCase().includes(query)).sort((x,y)=>x.name.localeCompare(y.name)),enc=s.attributes.encumbrance;
 w.root.querySelector(".ccs-bag-wallet").innerHTML=Object.entries(s.currency??{}).map(([k,v])=>'<label>'+esc(k.toUpperCase())+' <input type="number" min="0" step="1" data-currency="'+esc(k)+'" value="'+esc(v)+'"></label>').join("");
 w.root.querySelector(".ccs-bag-filters").innerHTML=bagFilters.map(([k,n,ico])=>btn("filter:"+k,n,icon(ico),w.filter===k?'class="selected"':"")).join("");
 w.root.querySelector(".ccs-bag-count").textContent=shown.length+" / "+items.length+" items"+(Number.isFinite(enc?.value)?" · "+Math.round(enc.value*10)/10+" / "+(enc.max??"—")+" "+(enc.units??"lb"):"");
 w.root.querySelector(".ccs-bag-grid").innerHTML=shown.map(i=>{const t=i.system,identified=game.user.isGM||t.identified!==false,n=identified?i.name:(t.unidentified?.name||"Unidentified item");return '<div class="ccs-bag-card '+(t.equipped?"equipped":"")+'">'+btn("item:"+i.id,n,'<img src="'+esc(i.img)+'"><span>'+esc(n)+'</span>')+'<div class="ccs-bag-controls">'+("quantity" in t?'<input data-quantity="'+esc(i.id)+'" type="number" min="0" step="1" value="'+esc(t.quantity)+'" title="Quantity">':"")+("equipped" in t?btn("equip:"+i.id,t.equipped?"Unequip":"Equip",icon("shirt"),t.equipped?'class="selected"':""):"")+(t.attunement&&identified?btn("attune:"+i.id,t.attuned?"Unattune":"Attune",icon("link"),t.attuned?'class="selected"':""):"")+(t.activities?.size?btn("useitem:"+i.id,"Use "+n,icon("dice-d20")):"")+btn("deleteitem:"+i.id,"Remove "+n,icon("trash"))+'</div></div>';}).join("");
}
async function equipToSlot(a,item,key){
 if(!a.isOwner||!item?.isOwner||item.parent?.uuid!==a.uuid||!("equipped" in item.system))return;
 if(!possibleSlots(item).includes(key)&&key!=="other"){ui.notifications.warn("This item does not fit that slot.");return;}
 const {placed}=equippedSlots(a),existing=placed.get(key);
 if(existing&&existing.id!==item.id)await existing.update({"system.equipped":false,"flags.compact-character-sheet.-=gearSlot":null});
 await item.update({"system.equipped":true,"flags.compact-character-sheet.gearSlot":key});
}
async function toggleEquip(a,item){if(!item||!("equipped" in item.system))return;if(item.system.equipped)return item.update({"system.equipped":false,"flags.compact-character-sheet.-=gearSlot":null});const {placed}=equippedSlots(a),slot=possibleSlots(item).find(k=>!placed.has(k));if(slot)return equipToSlot(a,item,slot);return item.update({"system.equipped":true});}
function installWindowLock(root){
 if(root.classList.contains("ccs-action-popup")||root.querySelector(".ccs-lock"))return;
 const controls=root.querySelector("header>div");if(!controls)return;
 const b=document.createElement("button");b.type="button";b.className="ccs-lock";controls.insertBefore(b,controls.querySelector('[data-do="minimize"]')??controls.querySelector('[data-do="close"]'));
 const key=root.classList.contains("ccs-spellbook")?"spellbook":root.classList.contains("ccs-bag")?"inventory":"sheet";
 const paint=()=>{const locked=root.classList.contains("ccs-locked");b.title=locked?"Unlock window":"Lock window";b.innerHTML=icon(locked?"lock":"lock-open");b.setAttribute("aria-pressed",String(locked));};
 root.classList.toggle("ccs-locked",!!game.settings.get(ID,"windowLocks")[key]);paint();
 b.onclick=async()=>{root.classList.toggle("ccs-locked");paint();await game.settings.set(ID,"windowLocks",{...game.settings.get(ID,"windowLocks"),[key]:root.classList.contains("ccs-locked")});};
}
function moveWindow(root){installWindowLock(root);
 const header=root.querySelector("header");header.addEventListener("pointerdown",e=>{if(e.button!==0||root.classList.contains("ccs-locked")||e.target.closest("button"))return;const r=root.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;header.setPointerCapture(e.pointerId);const move=e=>{root.style.left=Math.max(0,Math.min(innerWidth-80,e.clientX-dx))+"px";root.style.top=Math.max(0,Math.min(innerHeight-35,e.clientY-dy))+"px";};header.addEventListener("pointermove",move);header.addEventListener("lostpointercapture",()=>header.removeEventListener("pointermove",move),{once:true});});
}
function toggleBag(a){const w=bags.get(a.uuid);if(w?.root.isConnected){w.root.remove();bags.delete(a.uuid);return;}return openBag(a);}
function openBag(a,filter="all"){
 if(!a?.isOwner)return;
 if(!game.settings.get(ID,"compactInventory"))return showNative(a,"inventory");
 let w=bags.get(a.uuid);if(w?.root.isConnected){w.filter=filter;raiseWindow(w.root);w.root.classList.remove("collapsed");paintBag(w);return;}
 const root=document.createElement("section");root.className="ccs-cs ccs-bag";root.innerHTML='<header><span>◆ INVENTORY · '+esc(a.name)+'</span><div>'+btn("minimize","Minimize",icon("minus"))+btn("close","Close",icon("xmark"))+'</div></header><div class="ccs-cs-main"><div class="ccs-bag-wallet ccs-cs-money"></div><div class="ccs-bag-tools"><input type="search" placeholder="Search inventory" aria-label="Search inventory"><nav class="ccs-bag-filters"></nav>'+btn("newitem","Create Item",icon("plus"))+'</div><small class="ccs-bag-count"></small><div class="ccs-bag-grid"></div></div>';document.body.append(root);w={actor:a,root,filter,search:"",paint:()=>paintBag(w)};bags.set(a.uuid,w);moveWindow(root);installDragDrop(w);paintBag(w);registerWindow(root,"inventory:"+a.uuid,{actor:a});
 root.querySelector('input[type=search]').addEventListener("input",e=>{w.search=e.target.value;paintBag(w);});
 root.addEventListener("click",async e=>{const b=e.target.closest("button[data-do]");if(!b)return;const [op,k]=b.dataset.do.split(":");const i=a.items.get(k);try{switch(op){case "close":bags.delete(a.uuid);root.remove();break;case "minimize":root.classList.toggle("collapsed");break;case "filter":w.filter=k;paintBag(w);break;case "newitem":await createInventoryItem(a);break;case "item":i?.sheet.render(true);break;case "equip":await toggleEquip(a,i);break;case "attune":await toggleAttune(a,i);break;case "useitem":await useItemOptions(i,e,w);break;case "deleteitem":if(i&&await foundry.applications.api.DialogV2.confirm({window:{title:"Remove "+i.name},content:"<p>Remove "+esc(i.name)+"?</p>"}))await i.delete();break;}}catch(err){console.error(ID,err);ui.notifications.error(err.message);}});
}
async function createInventoryItem(a){
 if(!a.isOwner)return;
 const types=inventoryItemTypes(CONFIG.Item.dataModels);
 if(!types.length)throw Error("No inventory item types are available.");
 return Item.implementation.createDialog({}, {types,parent:a}, {sheet:getNativeSheet(a)});
}
async function toggleAttune(a,item){if(!item?.system.attunement)return;const t=a.system.attributes.attunement;if(!item.system.attuned&&t&&t.value>=t.max){ui.notifications.warn("Attunement limit reached.");return;}await item.update({"system.attuned":!item.system.attuned});}


function walletSummary(a){
 const currencies=a.system.currency??{}, names=["pp","gp","ep","sp","cp"], total=Number(currencies.pp??0)*10+Number(currencies.gp??0)+Number(currencies.ep??0)*.5+Number(currencies.sp??0)*.1+Number(currencies.cp??0)*.01;
 return btn("bag",names.map(k=>Number(currencies[k]??0)+" "+k.toUpperCase()).join(" · "),icon("coins")+" "+esc(total.toLocaleString(undefined,{maximumFractionDigits:2}))+" GP",'class="ccs-cs-wealth"');
}
async function gearMenu(item,event){
 if(!item?.isOwner)return;
 const visible=game.user.isGM||item.system.identified!==false;
 const name=visible?item.name:item.system.unidentified?.name||"Unidentified item";
 const buttons=[{action:"chat",label:"Display in Chat",icon:"fas fa-comment"},{action:"description",label:"Item Description",icon:"fas fa-book-open"}];
 if(item.system.activities?.size)buttons.push({action:"use",label:"Use Item",icon:"fas fa-dice-d20"});
 const choice=await foundry.applications.api.DialogV2.wait({window:{title:name},content:"",buttons,close:()=>null});
 if(choice==="chat")await item.displayCard();
 else if(choice==="description")item.sheet.render(true);
 else if(choice==="use")await useItemOptions(item,event,windows.get(item.actor?.uuid));
}
let activeTooltip=null;
function installItemTips(w){
 const root=w.root,a=w.actor;
 let timer,hover,serial=0;
 function hide(){clearTimeout(timer);serial++;hover=null;if(activeTooltip?.owner===root){activeTooltip.el.remove();activeTooltip=null;}}
 function show(b){
 const [op,k,i]=b.dataset.do.split(":");
 const item=["item","gearitem","useitem","activity","basicattack"].includes(op)?a.items.get(k):null;
 const rule=op==="rule"?actionText[k]:null;
 if(!item&&!rule)return;
 const visible=item&&(game.user.isGM||item.system.identified!==false);
 const title=item?(visible?item.name:item.system.unidentified?.name||"Unidentified item"):k;
 const activity=visible&&i?item.system.activities?.get(i):null;
 const desc=item?(visible?item.system.description?.value:item.system.unidentified?.description):rule;
 const el=renderItemTooltip({item,visible,title,activity,desc,doc:root.ownerDocument});
 if(activeTooltip)activeTooltip.el.remove();
 root.ownerDocument.body.append(el);activeTooltip={el,owner:root};
 placeItemTooltip(el,b);
 }
 root.addEventListener("pointerover",e=>{const b=e.target.closest("button[data-do]");if(!b||b===hover)return;hide();hover=b;const s=serial;timer=setTimeout(()=>{if(serial===s&&b.isConnected)show(b);},350);});
 root.addEventListener("pointerout",e=>{if(hover&&!hover.contains(e.relatedTarget))hide();});
 root.addEventListener("pointerdown",hide);root.addEventListener("dragstart",hide);root.addEventListener("scroll",hide,true);
}


const spellbooks=new Map();
function closeSpellbook(a){const w=spellbooks.get(a.uuid);if(w){w.root.remove();spellbooks.delete(a.uuid);}}
function toggleSpellbook(a){if(spellbooks.get(a.uuid)?.root.isConnected)return closeSpellbook(a);return openSpellbook(a);}
function paintSpellbook(w){
 const a=w.actor,s=a.system,items=a.items.filter(i=>i.type==="spell"),q=w.search.trim().toLowerCase();
 const shown=items.filter(i=>(w.level==="all"||String(i.system.level)===w.level)&&(!w.prepared||!i.system.canPrepare||i.system.level===0||i.system.prepared>0)&&[i.name,label(CONFIG.DND5E.spellSchools?.[i.system.school]),i.system.method].some(v=>String(v??"").toLowerCase().includes(q))).sort((x,y)=>x.system.level-y.system.level||x.name.localeCompare(y.name));
 const slots=Object.entries(s.spells??{}).filter(([k,v])=>v&&Number(v.max)>0);
 w.root.querySelector(".ccs-spell-slots").innerHTML=slots.map(([k,v])=>'<div class="ccs-spell-slot"><small>'+esc(k==="pact"?"Pact":/^spell[1-9]$/.test(k)?"Level "+k.slice(5):k)+'</small><div>'+Array.from({length:Math.min(30,Number(v.max))},(_,i)=>'<button type="button" class="ccs-slot-toggle '+(i<Number(v.value)?"filled":"")+'" data-do="spellslot:'+esc(k)+'" data-slot-index="'+i+'" title="'+(i<Number(v.value)?"Spend one slot":"Restore one slot")+'" aria-label="'+(i<Number(v.value)?"Spend one slot":"Restore one slot")+'" aria-pressed="'+(i<Number(v.value))+'"></button>').join("")+'</div></div>').join("");
 w.root.querySelector(".ccs-spell-filters").innerHTML=[["all","All"],["0","Cantrips"],...Array.from({length:9},(_,i)=>[String(i+1),String(i+1)])].map(([k,n])=>btn("level:"+k,n,n,w.level===k?'class="selected"':"")).join("");
 w.root.querySelector(".ccs-spell-count").textContent=shown.length+" / "+items.length+" spells";
 w.root.querySelector(".ccs-bag-grid").innerHTML=shown.map(i=>{
 const t=i.system,canPrepare=t.canPrepare&&t.level>0&&t.prepared!==2;
 const school=label(CONFIG.DND5E.spellSchools?.[t.school]??t.school),tags=[t.level===0?"Cantrip":"Level "+t.level,school,t.properties?.has("ritual")?"Ritual":null,t.properties?.has("concentration")?"Concentration":null].filter(Boolean);
 return '<div class="ccs-bag-card ccs-spell-card '+(t.prepared>0?"equipped":"")+'">'+btn("useitem:"+i.id,i.name,'<img src="'+esc(i.img)+'"><span>'+esc(i.name)+'</span>')+'<small class="ccs-spell-tags">'+esc(tags.join(" · "))+'</small><div class="ccs-bag-controls">'+(canPrepare?btn("prepare:"+i.id,t.prepared?"Unprepare":"Prepare",icon("check"),t.prepared?'class="selected"':""):t.prepared===2?'<span title="Always prepared">'+icon("lock")+'</span>':"")+btn("item:"+i.id,"Spell Description",icon("book-open"))+btn("spellchat:"+i.id,"Display in Chat",icon("comment"))+btn("deleteitem:"+i.id,"Remove Spell",icon("trash"))+'</div></div>';
 }).join("")||'<div class="ccs-spell-empty">No spells found.</div>';
}
function openSpellbook(a){
 if(!a?.isOwner)return;
 if(!game.settings.get(ID,"compactSpellbook"))return showNative(a,"spells");
 let w=spellbooks.get(a.uuid);if(w?.root.isConnected){w.root.classList.remove("collapsed");raiseWindow(w.root);return;}
 const root=document.createElement("section");root.className="ccs-cs ccs-bag ccs-spellbook";
 root.innerHTML='<header><span>◆ SPELLBOOK · '+esc(a.name)+'</span><div>'+btn("minimize","Minimize",icon("minus"))+btn("close","Close",icon("xmark"))+'</div></header><div class="ccs-cs-main"><div class="ccs-spell-slots"></div><div class="ccs-bag-tools"><input type="search" placeholder="Search spells" aria-label="Search spells"><nav class="ccs-spell-filters"></nav><label class="ccs-spell-prepared"><input type="checkbox"> Prepared / available</label></div><small class="ccs-spell-count"></small><div class="ccs-bag-grid"></div></div>';
 document.body.append(root);w={actor:a,root,level:"all",search:"",prepared:false,paint:()=>paintSpellbook(w)};spellbooks.set(a.uuid,w);moveWindow(root);installDragDrop(w);paintSpellbook(w);registerWindow(root,"spellbook:"+a.uuid,{actor:a});
 root.querySelector('input[type=search]').addEventListener("input",e=>{w.search=e.target.value;paintSpellbook(w);});
 root.querySelector('input[type=checkbox]').addEventListener("change",e=>{w.prepared=e.target.checked;paintSpellbook(w);});
 root.addEventListener("click",async e=>{const b=e.target.closest("button[data-do]");if(!b)return;const [op,k]=b.dataset.do.split(":");const i=a.items.get(k);try{switch(op){
 case "close":closeSpellbook(a);break;
 case "minimize":root.classList.toggle("collapsed");break;
 case "level":w.level=k;paintSpellbook(w);break;
 case "spellslot":{
 if(!a.isOwner||w.slotPending||!(/^(spell[1-9]|pact)$/.test(k)))break;
 const slot=a.system.spells?.[k],max=Number(slot?.max),value=Number(slot?.value),index=Number(b.dataset.slotIndex);
 if(!Number.isFinite(max)||!Number.isFinite(value)||!Number.isInteger(index)||index<0||index>=max)break;
 const target=Math.max(0,Math.min(max,value+(index<value?-1:1)));
 if(target===value)break;
 w.slotPending=true;
 try{await a.update({["system.spells."+k+".value"]:target});}finally{w.slotPending=false;if(w.root.isConnected)paintSpellbook(w);}
 break;
 }
 case "useitem":await useItemOptions(i,e,w);break;
 case "item":i?.sheet.render(true);break;
 case "spellchat":await i?.displayCard();break;
 case "prepare":if(i?.system.canPrepare&&i.system.level>0&&i.system.prepared!==2)await i.update({"system.prepared":i.system.prepared?0:1});break;
 case "deleteitem":if(i&&await foundry.applications.api.DialogV2.confirm({window:{title:"Remove "+i.name},content:"<p>Remove "+esc(i.name)+"?</p>"}))await i.delete();break;
 }}catch(err){console.error(ID,err);ui.notifications.error(err.message);}});
}

function inventoryRow(i,page){
 const s=i.system, canEquip="equipped" in s, canAttune=!!s.attunement, identified=game.user.isGM||s.identified!==false;
 const name=identified?i.name:(s.unidentified?.name||i.name);
 return '<div class="ccs-cs-inventory-row">'+btn("item:"+i.id,name,'<img src="'+esc(i.img)+'"><span>'+esc(name)+'</span>')+
 ("quantity" in s?'<input class="ccs-cs-quantity" data-quantity="'+esc(i.id)+'" type="number" min="0" step="1" value="'+esc(s.quantity)+'" title="Quantity">':"")+
 (canEquip?btn("equip:"+i.id,s.equipped?"Unequip":"Equip",icon("shirt"),s.equipped?'class="selected"':""):"")+
 (canAttune&&identified?btn("attune:"+i.id,s.attuned?"Unattune":"Attune",icon("link"),s.attuned?'class="selected"':""):"")+
 (s.activities?.size?btn("useitem:"+i.id,"Use "+name,icon("dice-d20")):"")+
 btn("deleteitem:"+i.id,"Remove "+name,icon("trash"))+'</div>';
}
async function dropOnCharacter(w,event){
 const a=w.actor;if(!a.isOwner)return;
 const data=foundry.applications.ux.TextEditor.implementation.getDragEventData(event);
 if(data.type!=="Item")return;
 const item=await Item.implementation.fromDropData(data);if(!item)return;const slot=event.target.closest("[data-gear-slot]")?.dataset.gearSlot;if(item.parent?.uuid===a.uuid){if(slot)await equipToSlot(a,item,slot);return;}
 // Delegate to the system's own item-drop implementation for advancement, containers and stacking.
 const sheet=getNativeSheet(a);
 if(typeof sheet._onDropCreateItems!=="function")throw Error("Native item import is unavailable.");
 // The original sheet may be on Inventory, where spells become scrolls. Import spells through its spellbook.
 const tabs=sheet.tabGroups, previous=tabs?.primary;
 if(item.type==="spell"&&tabs)tabs.primary="spells";
 try{const created=await sheet._onDropCreateItems(event,[item],"copy");if(slot&&created?.length===1)await equipToSlot(a,created[0],slot);}
 finally{if(tabs)tabs.primary=previous;}
}
export async function runActorShortcut(a,action,event){
 if(!a?.isOwner||a.type!=="character")throw Error("Character unavailable.");
 const parts=shortcutParts(action);
 if(!parts)throw Error("Invalid character shortcut.");
 const [op,k,i]=parts,w=windows.get(a.uuid)??{actor:a};
 if(op==="check")return a.rollAbilityCheck({ability:k,event});
 if(op==="save")return a.rollSavingThrow({ability:k,event});
 if(op==="skill")return a.rollSkill({skill:k,event});
 if(op==="tool")return a.rollToolCheck({tool:k,event});
 if(op==="initiative")return a.rollInitiative();
 if(op==="deathroll")return a.rollDeathSave();
 if(op==="endturn")return endActorTurn(a);
 if(op==="rest")return k==="short"?a.shortRest():a.longRest();
 if(op==="unarmed")return unarmed(a,event);
 if(op==="rule")return basicAction(w,k,event);
 if(op==="announce")return announce(a,k,actionText[k]??k);
 const item=a.items.get(k);
 if(!item?.isOwner)throw Error("Item unavailable.");
 if(op==="activity"||op==="basicattack")return item.system.activities?.get(i)?.use({event});
 if(op==="gearitem")return gearMenu(item,event);
 if(op==="useitem"||op==="item")return useItemOptions(item,event,w);
 if(op==="inspectitem")return item.sheet?.render(true);
}
async function runShortcut(actorUuid,action){return runActorShortcut(await fromUuid(actorUuid),action);}
export async function equipHUDItem(a,id){if(a?.isOwner)return toggleEquip(a,a.items.get(id));}
Hooks.once("ready",()=>{const m=game.modules.get(ID);m.api??={};m.api.runShortcut=async(...args)=>{try{return await runShortcut(...args);}catch(e){console.error(ID,e);ui.notifications.error(e.message);}};m.api.openCharacter=openCharacter;m.api.openBag=openBag;m.api.openSpellbook=openSpellbook;});
Hooks.on("hotbarDrop",(bar,data,slot)=>{
 if(data.type!=="CompactSheetAction")return;
 (async()=>{
 const a=await fromUuid(data.actorUuid);if(!a?.isOwner||!draggableAction(data.action))throw Error("Invalid character shortcut.");
 const command="game.modules.get("+JSON.stringify(ID)+").api.runShortcut("+JSON.stringify(a.uuid)+","+JSON.stringify(data.action)+")";
 const macro=game.macros.find(m=>m.isAuthor&&m.command===command)||await Macro.create({name:data.name||"Character Action",type:"script",img:data.img||"icons/svg/d20.svg",command});
 if(macro)await game.user.assignHotbarMacro(macro,slot);
 })().catch(e=>{console.error(ID,e);ui.notifications.error(e.message);});
 return false;
});
function installDragDrop(w){
 const {root,actor:a}=w;installItemTips(w);
 installItemContext(root,a,{
  use:(item,event)=>useItemOptions(item,event,w),
  equip:item=>toggleEquip(a,item),
  attune:item=>toggleAttune(a,item)
 });
 root.addEventListener("dragstart",e=>{
 const b=e.target.closest("button[data-do]");if(!b||!draggableAction(b.dataset.do))return;
 const [op,k,i]=b.dataset.do.split(":");const item=a.items.get(k),activity=item?.system.activities?.get(i);let data;
 if((op==="activity"||op==="basicattack")&&activity)data=activity.toDragData();
 else if((op==="item"||op==="gearitem"||op==="useitem")&&item)data=item.toDragData();
 else data={type:"CompactSheetAction",actorUuid:a.uuid,action:b.dataset.do,name:b.title,img:b.querySelector("img")?.getAttribute("src")||"icons/svg/d20.svg"};
 e.dataTransfer.setData("text/plain",JSON.stringify(data));e.dataTransfer.effectAllowed="copy";
 });
 root.addEventListener("dragover",e=>{e.preventDefault();e.dataTransfer.dropEffect="copy";root.classList.add("ccs-cs-drop");});
 root.addEventListener("dragleave",e=>{if(!root.contains(e.relatedTarget))root.classList.remove("ccs-cs-drop");});
 root.addEventListener("drop",e=>{e.preventDefault();e.stopPropagation();root.classList.remove("ccs-cs-drop");dropOnCharacter(w,e).catch(err=>{console.error(ID,err);ui.notifications.error(err.message);});});
 root.addEventListener("change",async e=>{const input=e.target.closest("[data-quantity],[data-currency],[data-hp],[data-xp],[data-sorcery-points]");if(!input)return;const value=Number(input.value);if(!Number.isFinite(value)||value<0||!Number.isInteger(value)){(w.paint??(()=>paint(w)))();return;}try{
 if(input.dataset.quantity)await a.items.get(input.dataset.quantity)?.update({"system.quantity":value});
 else if(input.dataset.currency)await a.update({["system.currency."+input.dataset.currency]:value});
 else if(input.hasAttribute("data-hp"))await a.update({"system.attributes.hp.value":Math.min(value,a.system.attributes.hp.max)});
 else if(input.hasAttribute("data-xp"))await a.update({"system.details.xp.value":value});
 else if(input.hasAttribute("data-sorcery-points")){await updateSorceryPool(a,value);paint(w);}
 }catch(err){ui.notifications.error(err.message);(w.paint??(()=>paint(w)))();}});
}

function effectsPanel(a){
 const effects=[...a.allApplicableEffects()];
 return '<div class="ccs-effects">'+effects.map(e=>'<div class="ccs-effect-row" data-ccs-effect="'+esc(e.uuid)+'"><img src="'+esc(e.img||"icons/svg/aura.svg")+'"><span>'+esc(e.name)+'</span>'+btn("effecttoggle:"+encodeURIComponent(e.uuid),e.disabled?"Enable effect":"Disable effect",icon(e.disabled?"toggle-off":"toggle-on"),e.disabled?'':'class="selected"')+'</div>').join("")+'</div>';
}
function body(a,page){const s=a.system,attr=s.attributes,c=CONFIG.DND5E;
 if(page==="skills"){return '<div class="ccs-cs-skills">'+Object.entries(s.skills??{}).sort((a,b)=>label(c.skills[a[0]]).localeCompare(label(c.skills[b[0]]))).map(([k,v])=>btn("skill:"+k,label(c.skills[k]),'<span class="'+(v.value?"trained":"")+'">'+(v.value?"●":"○")+' '+esc(label(c.skills[k]))+'</span><b>'+sign(v.total??v.mod)+'</b>')).join("")+'</div><div class="ccs-cs-traits">'+[["Armor",trait(s.traits?.armorProf,c.armorProficiencies)],["Weapons",trait(s.traits?.weaponProf,c.weaponProficiencies)],["Tools",Object.entries(s.tools??{}).filter(([,v])=>v.value).map(([k,v])=>label(v.label??c.toolProficiencies?.[k]??k)).join(", ")||"—"]].map(([k,v])=>'<div><small>'+k+'</small> '+esc(v)+'</div>').join("")+'</div>';}
 if(page==="conditions"){return effectsPanel(a)+'<div class="ccs-cs-traits">'+Array.from(a.statuses??[]).map(x=>'<div>'+esc(label(CONFIG.statusEffects.find(e=>e.id===x)?.name??x))+'</div>').join("")+exhaustionEffects().slice(0,attr.exhaustion??0).map(x=>'<div>'+esc(x)+'</div>').join("")+[["Resistances","dr"],["Immunities","di"],["Vulnerabilities","dv"]].map(([n,k])=>'<div><small>'+n+'</small> '+esc(trait(s.traits?.[k],c.damageTypes))+'</div>').join("")+'</div>';}
 if(page==="equipment"||page==="inventory")return paperDoll(a);
 if(page==="spells"){
 const items=a.items.filter(i=>page==="spells"?i.type==="spell":page==="equipment"?["weapon","equipment"].includes(i.type):["weapon","equipment","consumable","loot","container","tool","backpack"].includes(i.type));
 const att=attr.attunement??{};
 const currency=page==="inventory"?'<div class="ccs-cs-money">'+Object.entries(s.currency??{}).map(([k,v])=>'<label>'+esc(k.toUpperCase())+' <input type="number" min="0" step="1" data-currency="'+esc(k)+'" value="'+esc(v)+'"></label>').join("")+'</div>':"";
 const slots=page==="spells"?'<div class="ccs-cs-traits">'+Object.entries(s.spells??{}).filter(([,v])=>v.max>0).map(([k,v])=>'<div>'+esc(k)+' '+esc(v.value)+' / '+esc(v.max)+'</div>').join("")+'</div>':'<div class="ccs-cs-traits"><small>Attunement</small> '+esc(att.value??0)+' / '+esc(att.max??3)+'</div>';
 return currency+slots+'<div class="ccs-cs-items">'+items.map(i=>inventoryRow(i,page)).join("")+'</div>';
 }
 if(page==="profile")return '<div class="ccs-cs-traits"><div>'+esc(s.details?.background?.name??a.items.find(i=>i.type==="background")?.name??"")+'</div>'+btn("native","Edit character profile","Edit Profile")+'</div>';
 const beast=page==="action"?beastFormWeapons(a):[];
 const beastPanel=beast.length?'<div class="ccs-cs-caption">Beast Form weapons</div><div class="ccs-cs-activities">'+beast.map(item=>{
  const action=item.system.equipped?"useitem:":"equip:";
  const label=item.system.equipped?item.name:"Equip "+item.name;
  return btn(action+item.id,label,'<img src="'+esc(abilityArtwork(item))+'"><span>'+esc(label)+'</span>');
 }).join("")+'</div>':"";
 return beastPanel+'<div class="ccs-cs-activities">'+(universal[page]??[]).map(n=>btn("rule:"+n,n,icon(page==="reaction"?"shield":"dice-d20")+'<span>'+esc(n)+'</span>')).join("")+sheetActivities(a,page).filter(({item})=>page!=="action"||!isBeastFormWeapon(item)).map(({item,activity})=>btn(activity?"activity:"+item.id+":"+activity.id:"item:"+item.id,activity?.name??item.name,'<img src="'+esc(activity?.img||item.img)+'"><span>'+esc(activity?.name&&activity.name!==item.name?item.name+" — "+activity.name:item.name)+'</span>')).join("")+'</div>';
}

const nativeSheets=new WeakMap();
function getNativeSheet(a){let sheet=nativeSheets.get(a);if(!sheet){const C=dnd5e.applications.actor.CharacterActorSheet;sheet=new C({document:a});nativeSheets.set(a,sheet);}return sheet;}
const SKINS={holographic:"Holographic",basic:"Basic",datapad:"Datapad",goblin:"Goblin",spellcaster:"Spellcaster",fighter:"Fighter",devil:"Devil",leather:"Leather"};
function applySkin(value){
 document.body.dataset.ccsSkin=Object.hasOwn(SKINS,value)?value:"holographic";
 for(const w of windows.values())fitCharacterScreen(w.root);
}
async function chooseSkin(){
 const current=game.settings.get(ID,"windowSkin");
 const result=await foundry.applications.api.DialogV2.wait({window:{title:"Interface Skin"},content:'<div class="form-group"><label>Skin</label><select name="skin">'+Object.entries(SKINS).map(([k,v])=>'<option value="'+k+'"'+(k===current?' selected':'')+'>'+esc(v)+'</option>').join("")+'</select></div>',buttons:[{action:"apply",label:"Apply",callback:(event,button)=>button.form.elements.skin.value}],close:()=>null});
 if(result&&Object.hasOwn(SKINS,result))await game.settings.set(ID,"windowSkin",result);
}
async function sheetOptions(a){
 const choice=await foundry.applications.api.DialogV2.wait({window:{title:"Character Sheet Options"},content:"",buttons:[{action:"native",label:"Open Original Sheet",icon:"fas fa-book-open"},...(a.isOwner||game.user.isGM?[{action:"edit",label:"Edit Character",icon:"fas fa-pen-to-square"}]:[]),{action:"settings",label:"Module Settings",icon:"fas fa-gear"}],close:()=>null});
 if(choice==="native")return showNative(a);
 if(choice==="edit")return editCharacter(a);
 if(choice==="settings"){const app=new foundry.applications.settings.SettingsConfig({initialCategory:ID});await app.render({force:true});const category=app.element?.querySelector(`[data-category="${ID}"]`);if(category)category.click();app.bringToFront?.();return app;}
}
async function showNative(a,tab){const sheet=getNativeSheet(a);await sheet.render({force:true});if(tab){const nav=sheet.element?.querySelector(`[data-action="tab"][data-tab="${tab}"],nav [data-tab="${tab}"]`);if(nav)nav.click();}return sheet;}
async function advanceCharacter(a){
 if(!game.user.isGM||!a.isOwner)return;
 const classes=a.items.filter(i=>i.type==="class");
 if(!classes.length){ui.notifications.warn("Add a class using the original sheet first.");return;}
 if(Number(a.system.details.level)>=20){ui.notifications.warn("Maximum character level reached.");return;}
 let id=classes[0].id;
 if(classes.length>1){id=await foundry.applications.api.DialogV2.wait({window:{title:"Advance Character"},content:"<p>Choose the class to advance.</p>",buttons:classes.map(i=>({action:i.id,label:i.name+" "+i.system.levels+" → "+(i.system.levels+1)})),close:()=>null});}
 else if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Advance Character"},content:"<p>Advance "+esc(a.name)+" to level "+(Number(a.system.details.level)+1)+"?</p>"}))return;
 if(!id||!game.user.isGM)return;
 const item=a.items.get(id);if(!item||Number(a.system.details.level)>=20)return;
 const M=dnd5e.applications.advancement.AdvancementManager;
 if(!game.settings.get("dnd5e","disableAdvancements")){
 const manager=M.forLevelChange(a,id,1);
 if(manager.steps.length)return manager.render({force:true});
 }
 return item.update({"system.levels":item.system.levels+1});
}
function registerCompactSheet(){
 const Base=dnd5e.applications.actor.CharacterActorSheet;
 class CompactCharacterSheet extends Base {
  render(options={},...args){
   if(!game.settings.get(ID,"compactSheet")||!this.document?.isOwner)return super.render(options,...args);
   openCharacter(this.document);return this;
  }
  async close(options={}){const w=windows.get(this.document.uuid);if(w?.root.classList.contains("ccs-locked"))return this;if(w){w.root.remove();windows.delete(this.document.uuid);}return super.close(options);}
 }
 foundry.applications.apps.DocumentSheetConfig.registerSheet(Actor,ID,CompactCharacterSheet,{types:["character"],makeDefault:true,label:"Compact Character Sheet"});
}

function equipmentArt(a){return a.getFlag(ID,"equipmentArt")??{};}
function tokenizerAPI(){if(!game.settings.get(ID,"tokenizerIntegration"))return null;const m=game.modules.get("tokenizer-2");return m?.active?(m.api??globalThis.Tokenizer2):null;}
async function pickArtwork(a,choice){
 const isToken=choice==="token",doc=isToken&&a.isToken?a.token:a;
 const field=isToken?(a.isToken?"texture.src":"prototypeToken.texture.src"):"img";
 const current=choice==="equipment"?equipmentArt(a).path??a.img:isToken?(a.isToken?a.token?.texture?.src:a.prototypeToken?.texture?.src):a.img;
 const Picker=foundry.applications.apps.FilePicker.implementation;
 new Picker({type:"image",current,callback:async path=>{
 if(!a.isOwner||!doc?.isOwner)return;
 if(choice==="equipment")await a.setFlag(ID,"equipmentArt",{path,avatarLayerStack:null});
 else await doc.update({[field]:path});
 }}).render(true);
}
async function editStandaloneArt(a,kind){
 if(!a?.isOwner)return;
 const api=tokenizerAPI(),equipment=kind==="equipment",previous=equipment?equipmentArt(a):(a.getFlag(ID,"avatarArt")??{});
 if(typeof api?.openEditorStandalone!=="function")return pickArtwork(a,kind);
 if(!game.user.isGM&&(typeof api.saveNeedsApproval!=="function"||await api.saveNeedsApproval(game.user)||!game.user.can("FILES_UPLOAD"))){
 ui.notifications.warn("Ask your GM to edit this artwork in Tokenizer 2, or select an existing image.");return pickArtwork(a,kind);
 }
 const label=equipment?"Equipment Portrait":"Avatar";
 // Standalone mode deliberately receives no actor or token document.
 // Distinct filenames avoid overwriting existing actor artwork on disk.
 const result=await api.openEditorStandalone({
 name:"CCS "+label+" "+a.id+" "+foundry.utils.randomID(8),
 type:a.type,sourceImage:equipment?(previous.path??a.img):a.img,
 hasPlayerOwner:a.hasPlayerOwner,userId:game.user.id,
 ...(previous.avatarLayerStack?{avatarLayerStack:previous.avatarLayerStack}:{}),
 ...(previous.layerStack?{layerStack:previous.layerStack}:{})
 });
 if(!result||!a.isOwner)return;
 // The standalone editor may start on Token. Either saved image is routed
 // exclusively to the requested artwork destination, never to the prototype.
 const path=result.avatarPath||result.tokenPath;
 if(typeof path!=="string"||!path)return;
 const state={path,avatarLayerStack:result.avatarLayerStack??null,layerStack:result.layerStack??null};
 if(equipment)await a.setFlag(ID,"equipmentArt",state);
 else await a.update({img:path,["flags."+ID+".avatarArt"]:state});
}
async function editEquipmentArt(a){
 if(!a?.isOwner)return;
 const api=tokenizerAPI(),previous=equipmentArt(a);
 const buttons=[];
 if(typeof api?.openEditorStandalone==="function")buttons.push({action:"edit",label:"Tokenizer 2"});
 buttons.push({action:"browse",label:"Choose Image"});
 if(previous.path)buttons.push({action:"reset",label:"Use Avatar"});
 const choice=await foundry.applications.api.DialogV2.wait({window:{title:"Equipment Portrait"},content:"",buttons,close:()=>null});
 if(!choice||!a.isOwner)return;
 if(choice==="reset")return a.unsetFlag(ID,"equipmentArt");
 if(choice==="browse")return pickArtwork(a,"equipment");
 if(choice==="edit")return editStandaloneArt(a,"equipment");
}
async function editCharacterArt(a){
 if(!a?.isOwner)return;
 const api=tokenizerAPI();
 const choice=await foundry.applications.api.DialogV2.wait({window:{title:"Character Artwork"},content:"",buttons:[{action:"avatar",label:"Avatar"},{action:"token",label:"Token"},{action:"equipment",label:"Equipment Portrait"}],close:()=>null});
 if(!choice||!a.isOwner)return;
 if(choice==="equipment")return editEquipmentArt(a);
 if(choice==="avatar")return editStandaloneArt(a,"avatar");
 if(typeof api?.openEditor==="function")return api.openEditor(a,a.isToken?a.token:undefined);
 return pickArtwork(a,choice);
}
function hitDicePanel(a){
 const groups=new Map();
 for(const item of Object.values(a.classes??{})){
 const h=item.system.hd;if(!h?.denomination)continue;
 const die=h.denomination,max=Math.max(0,Number(h.max??item.system.levels??0)),value=Math.max(0,Math.min(max,Number(h.value??max-Number(h.spent??0))));
 const g=groups.get(die)??{value:0,max:0};g.value+=value;g.max+=max;groups.set(die,g);
 }
 const rows=[...groups].sort(([a],[b])=>Number(a.slice(1))-Number(b.slice(1)));
 return '<div class="ccs-cs-hd" title="'+esc(rows.map(([d,h])=>h.value+" / "+h.max+" "+d).join(" · ")||"No Hit Dice")+'"><small>Hit Dice</small>'+ (rows.length?rows.map(([d,h])=>'<strong>'+esc(h.value+" / "+h.max+" "+d)+'</strong>').join(""):'<strong>—</strong>')+'</div>';
}

function renderDefenseGlyphs(a){
 const traits=a.system?.traits??{},config=CONFIG.DND5E??{};
 const glyphs={acid:"flask",bludgeoning:"hammer",cold:"snowflake",fire:"fire",force:"burst",lightning:"bolt",necrotic:"skull",piercing:"arrow-up",poison:"skull-crossbones",psychic:"brain",radiant:"sun",slashing:"swords",thunder:"volume-high",blinded:"eye-slash",charmed:"heart",deafened:"ear-deaf",frightened:"face-fearful",grappled:"hand",incapacitated:"ban",invisible:"ghost",paralyzed:"lock",petrified:"mountain",poisoned:"skull-crossbones",prone:"person-falling",restrained:"link",stunned:"stars",unconscious:"bed",exhaustion:"battery-empty",disease:"virus"};
 const groups=[["dr","Resistance","resist",config.damageTypes,"shield-halved"],["di","Immunity","immune",config.damageTypes,"shield"],["dv","Vulnerability","weak",config.damageTypes,"triangle-exclamation"],["ci","Condition Immunity","immune",config.conditionTypes??config.conditions,"shield"]];
 const rows=[];
 for(const [key,title,style,labels,fallback] of groups){
  try{
  const t=traits[key];if(!t)continue;
  const raw=t.value;
  const keys=typeof raw==="string"?[raw]:raw&&typeof raw[Symbol.iterator]==="function"?Array.from(raw):raw&&typeof raw==="object"?Object.keys(raw).filter(k=>raw[k]===true):[];
  const values=keys.filter(k=>typeof k==="string").map(k=>{
   const entry=labels?.[k],name=typeof entry==="string"?entry:typeof entry?.label==="string"?entry.label:typeof entry?.name==="string"?entry.name:k;
   let localized=name;try{localized=game.i18n.localize(name);}catch(_){}
   return {name:typeof localized==="string"?localized:k,glyph:Object.hasOwn(glyphs,k)?glyphs[k]:fallback};
  });
  if(t.custom)for(const name of String(t.custom).split(";").map(s=>s.trim()).filter(Boolean))values.push({name,glyph:fallback});
  if(!values.length)continue;
  const all=title+": "+values.map(v=>v.name).join(", ");
  const badges=values.slice(0,5).map(v=>'<span class="ccs-trait-icon" title="'+esc(title+": "+v.name)+'" aria-label="'+esc(title+": "+v.name)+'">'+icon(v.glyph)+'</span>').join("");
  rows.push('<div class="ccs-trait-row '+style+'" title="'+esc(all)+'">'+badges+(values.length>5?'<span class="ccs-trait-more" title="'+esc(all)+'">+'+(values.length-5)+'</span>':"")+'</div>');
 }catch(err){console.warn(ID,"Skipping malformed defense trait",key,err);}
 }
 return rows.length?'<div class="ccs-defense-glyphs" aria-label="Damage defenses and condition immunities">'+rows.join("")+'</div>':"";
}
function defenseGlyphs(a){try{return renderDefenseGlyphs(a);}catch(err){console.warn(ID,"Defense glyph rendering failed",err);return "";}}
async function editCharacter(a){
 if(!a.isOwner&&!game.user.isGM)return;
 const sheet=await showNative(a);
 // Use the native sheet's own mode switch, respecting its permission and data validation.
 if(sheet.mode==="edit"||sheet._mode==="edit"||sheet.element?.classList.contains("edit-mode"))return sheet;
 const toggle=sheet.element?.querySelector('[data-action="toggleMode"],[data-action="changeMode"],[data-action="toggleSheetMode"],[data-action="editMode"],[data-action="sheetMode"]');
 if(toggle){toggle.click();return sheet;}
 ui.notifications.info("Use the original sheet's Edit Mode control to edit all character details.");
 return sheet;
}

function renderCharacter(w){const a=w.actor,s=a.system,at=s.attributes,h=at.hp,x=s.details.xp??{},level=s.details.level??Object.values(a.classes??{}).reduce((n,i)=>n+i.system.levels,0),ancestry=a.items.find(i=>i.type==="race")?.name??"",cls=Object.values(a.classes??{}).map(i=>i.name).join(" / "),v=sense(a),ex=Number(at.exhaustion??0),death=at.death??{},speed=at.movement?.speeds?.walk??at.movement?.speed??at.movement?.walk??0;
 const showXP=game.settings.get(ID,"showXP"),sorcery=sorceryPool(a);
 const sorceryTracker=sorcery?'<label class="ccs-sorcery-points"><span>Sorcery Points</span><input type="number" min="0" max="'+sorcery.max+'" step="1" data-sorcery-points aria-label="Sorcery Points remaining" value="'+sorcery.value+'" '+(sorcery.item&&!sorcery.item.isOwner?"disabled":"")+'><small>/ '+sorcery.max+'</small></label>':"";
 const progress=(value,max,min=0)=>Math.max(0,Math.min(100,100*(value-min)/Math.max(1,max-min)));
 const bar=(name,value,max,kind,min=0)=>{
 const hp=kind==="hp",style=hp?game.settings.get(ID,"hpDisplayStyle"):"standard";
 let visual='<b style="width:'+progress(value,max,min)+'%"></b>';
 if(hp&&style==="hearts"){
 const count=Math.max(0,Math.ceil(Number(max)/10));
 visual=Array.from({length:count},(_,i)=>{
 const capacity=Math.max(0,Math.min(10,Number(max)-10*i)),filled=Math.max(0,Math.min(capacity,Number(value)-10*i));
 return '<span class="ccs-hp-heart" title="'+filled+' / '+capacity+' HP" style="--hp-fill:'+filled*10+'%;--hp-capacity:'+capacity*10+'%"><i class="ccs-heart-fill"></i><i class="ccs-heart-outline"></i></span>';
 }).join("");
 }
 return '<div class="ccs-cs-bar '+kind+(hp?' ccs-hp-'+style:'')+'"><span>'+name+'</span><div'+(hp?' role="img" aria-label="'+esc(value)+' of '+esc(max)+' hit points"':'')+'>'+visual+'</div><span><input type="number" min="0" step="1" data-'+kind+' value="'+esc(value)+'"> / '+esc(max)+'</span></div>';
 };
 const abilities=[["str","Strength","hand-fist"],["dex","Dexterity","person-running"],["con","Constitution","heart-pulse"],["int","Intelligence","brain"],["wis","Wisdom","eye"],["cha","Charisma","comments"]];
 const stats=abilities.map(([k,name,glyph])=>{const t=s.abilities[k]??{};const check=sign(t.check?.value??t.mod),save=sign(t.save?.value??t.mod);return '<div class="ccs-cs-stat"><div class="ccs-stat-value" title="'+esc(name)+'"><span class="ccs-stat-glyph" aria-label="'+esc(name)+'">'+icon(glyph)+'</span><strong>'+esc(t.value)+'</strong><small>'+sign(t.mod)+'</small></div><aside>'+btn("check:"+k,name+" check ("+check+")",icon("dice-d20"))+btn("save:"+k,name+" saving throw ("+save+")",icon("shield-halved"),(t.save?.prof?.multiplier??t.proficient)>=1?'class="trained"':"")+'</aside></div>';}).join("");
 const dots=(k)=>[1,2,3].map(i=>btn("death:"+k+":"+i,k+" "+i,"",'class="ccs-cs-dot '+k+((death[k]??0)>=i?" filled":"")+'"')).join("");
 w.root.classList.toggle("ccs-hide-xp",!showXP);
 w.root.querySelector(".ccs-cs-main").innerHTML='<div class="ccs-cs-top">'+btn("art","Edit avatar and token",'<img src="'+esc(a.img)+'" alt="">','class="ccs-cs-portrait ccs-portrait-edit"')+'<div class="ccs-cs-head"><div class="ccs-cs-identity"><div><h2>'+esc(a.name)+'</h2><small>Level '+level+' '+esc(ancestry)+' · '+esc(cls)+'</small><small class="ccs-cs-background">'+esc(a.items.find(i=>i.type==="background")?.name??"")+'</small></div>'+defenseGlyphs(a)+btn("inspiration",at.inspiration?"Spend Inspiration":"Grant Inspiration",icon("star"),'class="ccs-inspiration '+(at.inspiration?"selected":"")+'" aria-pressed="'+Boolean(at.inspiration)+'"')+'</div>'+bar("HP",h.value,h.max,"hp")+(showXP?bar("XP",x.value??0,x.max??0,"xp",x.min??0):"")+sorceryTracker+'<div class="ccs-cs-summary"><div class="ccs-cs-stats">'+stats+'</div><div class="ccs-cs-trackers"><small>Death Saves</small><div class="ccs-cs-dots">'+dots("failure")+'<span>'+icon("skull")+'</span>'+dots("success")+'</div><div class="ccs-cs-rests">'+btn("rest:short","Short Rest",icon("hourglass-half"))+btn("rest:long","Long Rest",icon("bed"))+'</div>'+walletSummary(a)+'</div><div class="ccs-fatigue-column" title="Exhaustion '+ex+' / 6"><small>'+icon("battery-quarter")+'</small><div class="ccs-cs-fatigue">'+[1,2,3,4,5,6].map(i=>btn("fatigue:"+i,"Exhaustion "+i+" · "+exhaustionEffects().slice(0,i).join("; "),"",'class="'+(ex>=i?"filled":"")+'" aria-pressed="'+(ex>=i)+'"')).join("")+'</div><small>'+ex+'/6</small></div><div class="ccs-cs-defense"><div class="ccs-cs-ac" title="Armor Class">'+icon("shield")+'<strong>'+esc(at.ac?.value??10)+'</strong></div>'+btn("initiative:roll","Roll Initiative ("+sign(at.init?.total??at.init?.mod??s.abilities.dex?.mod??0)+")",icon("dice-d20")+' <span>Init '+sign(at.init?.total??at.init?.mod??s.abilities.dex?.mod??0)+'</span>','class="ccs-cs-initiative"')+hitDicePanel(a)+'<div class="ccs-cs-senses"><span title="Movement">'+icon("shoe-prints")+' '+esc(speed)+' '+esc(at.movement?.units??"ft")+'</span><span title="'+esc(languages(a))+'">'+icon("comment")+'</span><span title="'+esc(v.title)+'">'+icon(v.icon)+'</span></div></div></div></div></div><nav class="ccs-cs-tabs">'+categories.map(([k,i,n])=>btn("page:"+k,n,icon(i),w.page===k?'class="selected"':"")).join("")+'</nav><section class="ccs-cs-content"><div class="ccs-cs-caption">'+esc(categories.find(t=>t[0]===w.page)?.[2]??w.page.charAt(0).toUpperCase()+w.page.slice(1))+(w.page==="skills"?' <small>Prof. '+sign(at.prof)+'</small>':"")+'</div>'+body(a,w.page)+'</section><nav class="ccs-cs-footer">'+[["equipment","shirt","Equipment"],["bag","bag-shopping","Bag"],["spells","book-open","Spells"],["profile","user","Profile"]].map(([k,i,n])=>btn(k==="bag"?"bag":k==="spells"?"spellbook":"page:"+k,n,icon(i)+"<small>"+n+"</small>",w.page===k?'class="selected"':"")).join("")+'</nav>';
}
function paint(w){
 try{return renderCharacter(w);}catch(err){
  console.error(ID,"Character rendering failed",err);
  const main=w.root.querySelector(".ccs-cs-main");
  if(main&&!main.querySelector(".ccs-cs-top")){main.innerHTML='<p>Unable to render this character. You can still close this window or open the original sheet.</p>'+btn("native","Open Original Sheet","Open Original Sheet");}
  return false;
 }
}
function installCharacterScaling(root){
 const limit=()=>{const [width,height]=characterScreenSize();return Math.min(2.2,(innerWidth-8)/width,(innerHeight-8)/height);};
 function place(scale,left,top){
 const z=Math.max(.1,Math.min(limit(),Math.max(.55,scale)));
 root.style.zoom=String(z);
 const b=root.getBoundingClientRect();
 root.style.left=Math.max(0,Math.min(Math.max(0,innerWidth-b.width-(document.body.dataset.ccsSkin==="datapad"?61*z:0)),left))/z+"px";
 root.style.top=Math.max(0,Math.min(Math.max(0,innerHeight-b.height),top))/z+"px";
 }
 const initial=root.getBoundingClientRect();
 place(Number(game.settings.get(ID,"characterScale"))||1,initial.left,initial.top);
 const grip=document.createElement("span");grip.className="ccs-sheet-scale-grip";grip.title="Resize character sheet";root.append(grip);
 grip.addEventListener("pointerdown",e=>{
 if(e.button!==0||root.classList.contains("ccs-locked")||root.classList.contains("collapsed"))return;
 e.preventDefault();e.stopPropagation();
 const b=root.getBoundingClientRect(),start=Number(root.style.zoom)||1,x=e.clientX,y=e.clientY;
 const den=b.width*b.width+b.height*b.height;
 grip.setPointerCapture(e.pointerId);
 const move=e=>place(start*(1+((e.clientX-x)*b.width+(e.clientY-y)*b.height)/den),b.left,b.top);
 const end=()=>{grip.removeEventListener("pointermove",move);game.settings.set(ID,"characterScale",Number(root.style.zoom)||1).catch(console.error);};
 grip.addEventListener("pointermove",move);grip.addEventListener("lostpointercapture",end,{once:true});
 });
}
export function openCharacter(a){if(!a?.isOwner||a.type!=="character")return;if(!game.settings.get(ID,"compactSheet"))return showNative(a);if(windows.has(a.uuid)){const w=windows.get(a.uuid);raiseWindow(w.root);return;}const root=document.createElement("section");root.className="ccs-cs ccs-character-window";root.innerHTML='<header><span>◆ CHARACTER</span><div>'+(game.user.isGM?btn("levelup","Advance one level",icon("arrow-up")):"")+btn("sheetoptions","Character Sheet Options",icon("gear"))+btn("minimize","Minimize",icon("minus"))+btn("close","Close",icon("xmark"))+'</div></header><div class="ccs-cs-main"></div>';document.body.append(root);const w={actor:a,root,page:"skills"};windows.set(a.uuid,w);
 root.addEventListener("contextmenu",async e=>{if(!e.target.closest(".ccs-gear-portrait"))return;e.preventDefault();e.stopPropagation();try{await editEquipmentArt(a);}catch(err){console.error(ID,err);ui.notifications.error(err.message);}});
 const header=root.querySelector("header");
 const addon=document.createElement("span");addon.className="ccs-datapad-addon";addon.setAttribute("aria-hidden","true");root.append(addon);
 function dragCharacter(e){
 if(e.button!==0||root.classList.contains("ccs-locked")||e.target.closest("button"))return;
 e.preventDefault();
 const rect=root.getBoundingClientRect(),dx=e.clientX-rect.left,dy=e.clientY-rect.top,handle=e.currentTarget;
 handle.setPointerCapture(e.pointerId);
 const move=e=>{const z=Number(root.style.zoom)||1,b=root.getBoundingClientRect(),extra=document.body.dataset.ccsSkin==="datapad"&&!root.classList.contains("collapsed")?61*z:0;root.style.left=Math.max(0,Math.min(Math.max(0,innerWidth-b.width-extra),e.clientX-dx))/z+"px";root.style.top=Math.max(0,Math.min(Math.max(0,innerHeight-b.height),e.clientY-dy))/z+"px";};
 handle.addEventListener("pointermove",move);handle.addEventListener("lostpointercapture",()=>handle.removeEventListener("pointermove",move),{once:true});
 }
 header.addEventListener("pointerdown",dragCharacter);
 addon.addEventListener("pointerdown",dragCharacter);
 root.addEventListener("pointerdown",e=>{if(e.target===root&&document.body.dataset.ccsSkin==="datapad")dragCharacter(e);});

 root.addEventListener("click",async e=>{const b=e.target.closest("button[data-do]");if(!b)return;const [op,k,i]=b.dataset.do.split(":");try{switch(op){case "close":windows.delete(a.uuid);root.remove();break;case "minimize":root.classList.toggle("collapsed");break;case "native":showNative(a);break;case "sheetoptions":await sheetOptions(a);break;case "inspiration":await a.update({"system.attributes.inspiration":!a.system.attributes.inspiration});break;case "effecttoggle":{const effect=[...a.allApplicableEffects()].find(e=>e.uuid===decodeURIComponent(k));if(effect?.isOwner)await effect.update({disabled:!effect.disabled});break;}case "art":await editCharacterArt(a);break;case "levelup":await advanceCharacter(a);break;case "page":w.page=k;paint(w);break;case "bag":toggleBag(a);break;case "spellbook":toggleSpellbook(a);break;case "slot":openBag(a);break;case "gearitem":await gearMenu(a.items.get(k),e);break;case "check":await a.rollAbilityCheck({ability:k,event:e});break;case "save":await a.rollSavingThrow({ability:k,event:e});break;case "skill":await a.rollSkill({skill:k,event:e});break;case "death":await a.update({["system.attributes.death."+k]:Number(a.system.attributes.death[k])===Number(i)?Number(i)-1:Number(i)});break;case "fatigue":await a.update({"system.attributes.exhaustion":a.system.attributes.exhaustion===Number(k)?Number(k)-1:Number(k)});break;case "item":a.items.get(k)?.sheet.render(true);break;case "equip":await toggleEquip(a,a.items.get(k));break;case "attune":{const item=a.items.get(k);if(item?.system.attunement){const t=a.system.attributes.attunement;if(!item.system.attuned&&t&&t.value>=t.max){ui.notifications.warn("Attunement limit reached.");break;}await item.update({"system.attuned":!item.system.attuned});}break;}case "deleteitem":{const item=a.items.get(k);if(item&&await foundry.applications.api.DialogV2.confirm({window:{title:"Remove "+item.name},content:"<p>Remove "+esc(item.name)+" from "+esc(a.name)+"?</p>"}))await item.delete();break;}case "rest":await (k==="short"?a.shortRest():a.longRest());break;case "initiative":await a.rollInitiative();break;case "deathroll":await a.rollDeathSave();break;case "tool":await a.rollToolCheck({tool:k,event:e});break;case "activity":{const activity=a.items.get(k)?.system.activities.get(i);if(activity?.use)await activity.use({event:e});break;}case "rule":await basicAction(w,k,e);break;case "announce":await announce(a,k,actionText[k]??k);break;case "basicattack":await a.items.get(k)?.system.activities.get(i)?.use({event:e});break;case "unarmed":await unarmed(a,e);break;case "useitem":await useItemOptions(a.items.get(k),e,w);break;}}catch(err){console.error(ID,err);ui.notifications.error(err.message);}});
 try{installDragDrop(w);installWindowLock(root);installCharacterScaling(root);}catch(err){console.error(ID,"Character controls setup failed",err);root.classList.remove("ccs-locked");}
 paint(w);
 registerWindow(root,"character:"+a.uuid,{actor:a});
}
const pendingRefresh=new Map();let refreshFrame=false;
function refresh(a){
 if(!a?.uuid||![windows,bags,spellbooks].some(map=>map.get(a.uuid)?.root.isConnected))return;
 pendingRefresh.set(a.uuid,a);
 if(refreshFrame)return;
 refreshFrame=true;
 requestAnimationFrame(()=>{
  refreshFrame=false;const actors=[...pendingRefresh.values()];pendingRefresh.clear();
  for(const actor of actors){
   const w=windows.get(actor.uuid);if(w?.root.isConnected)paint(w);
   const b=bags.get(actor.uuid);if(b?.root.isConnected)paintBag(b);
   const sp=spellbooks.get(actor.uuid);if(sp?.root.isConnected)paintSpellbook(sp);
  }
 });
}
Hooks.on("updateActor",refresh);
for(const event of ["createItem","updateItem","deleteItem","createActiveEffect","updateActiveEffect","deleteActiveEffect"])Hooks.on(event,d=>refresh(d.parent?.documentName==="Actor"?d.parent:d.parent?.parent));
Hooks.on("deleteActor",a=>{closeSpellbook(a);closeActionPopup(a);windows.get(a.uuid)?.root.remove();windows.delete(a.uuid);bags.get(a.uuid)?.root.remove();bags.delete(a.uuid);});
Hooks.on("renderApplicationV2",(app,html)=>{if(!game.settings.get(ID,"compactSheet"))return;const a=app.document;if(a?.type!=="character"||!a.isOwner||app!==a.sheet)return;const h=app.element?.querySelector(".window-header");if(!h||h.querySelector(".ccs-cs-launch"))return;const b=document.createElement("button");b.className="ccs-cs-launch header-control";b.title="Compact Character Sheet";b.innerHTML=icon("user");b.onclick=()=>openCharacter(a);h.append(b);});
Hooks.once("init",()=>{game.settings.register(ID,"showXP",{name:"Show XP bar",hint:"Hide for milestone advancement.",scope:"client",config:true,type:Boolean,default:true,onChange:()=>{for(const w of windows.values())paint(w);}});registerCompactSheet();game.keybindings.register(ID,"character",{name:"Open compact character sheet",editable:[{key:"KeyC",modifiers:["Alt"]}],onDown:()=>{if(!game.settings.get(ID,"compactSheet"))return false;const a=canvas?.tokens?.controlled?.[0]?.actor??game.user.character;if(a?.isOwner)openCharacter(a);else{const actors=game.actors.filter(a=>a.type==="character"&&a.isOwner);if(actors.length===1)openCharacter(actors[0]);else ui.notifications.info("Select a character or open its sheet.");}return true;}});});

Hooks.once("init",()=>{
 for(const [key,name,code,enabled,toggle] of [
  ["inventoryShortcut","Toggle compact inventory","KeyB","compactInventory",toggleBag],
  ["spellbookShortcut","Toggle compact spellbook","KeyK","compactSpellbook",toggleSpellbook]
 ]){
  game.keybindings.register(ID,key,{name,editable:[{key:code}],onDown:()=>{
   if(!game.settings.get(ID,enabled))return false;
   const selected=canvas?.tokens?.controlled??[];
   if(selected.length>1)return false;
   const actor=selected[0]?.actor??game.user.character;
   if(actor?.type!=="character"||!actor.isOwner)return false;
   toggle(actor);
   return true;
  }});
 }
});
Hooks.once("init",()=>{
 game.settings.register(ID,"windowLocks",{scope:"client",config:false,type:Object,default:{}});
 game.settings.register(ID,"characterScale",{scope:"client",config:false,type:Number,default:1});
 const clearWindows=collection=>{for(const w of collection.values())w.root.remove();collection.clear();};
 game.settings.register(ID,"compactSheet",{name:"Compact character sheet",hint:"Use the compact character sheet instead of the original D&D sheet.",scope:"client",config:true,type:Boolean,default:true,onChange:enabled=>{if(!enabled){clearWindows(windows);for(const el of actionPopups.values())el.remove();actionPopups.clear();document.querySelectorAll(".ccs-cs-launch").forEach(el=>el.remove());}}});
 game.settings.register(ID,"compactInventory",{name:"Compact inventory",hint:"Use the separate compact inventory window; disable to open the native inventory.",scope:"client",config:true,type:Boolean,default:true,onChange:enabled=>{if(!enabled)clearWindows(bags);}});
 game.settings.register(ID,"compactSpellbook",{name:"Compact spellbook",hint:"Use the separate compact spellbook; disable to open the native spell list.",scope:"client",config:true,type:Boolean,default:true,onChange:enabled=>{if(!enabled)clearWindows(spellbooks);}});
 game.settings.register(ID,"tokenizerIntegration",{name:"Tokenizer 2 integration",hint:"Use Tokenizer 2 when editing character artwork, if installed.",scope:"client",config:true,type:Boolean,default:true});
 game.settings.register(ID,"hudFade",{name:"Fade inactive HUD windows",hint:"Fade floating toolbars, hotbar, chat and sidebar windows when not in use.",scope:"client",config:true,type:Boolean,default:true,onChange:enabled=>document.body.classList.toggle("ccs-no-hud-fade",!enabled)});
});
Hooks.once("ready",()=>document.body.classList.toggle("ccs-no-hud-fade",!game.settings.get(ID,"hudFade")));

function characterScreenSize(){return document.body.dataset.ccsSkin==="datapad"?[763,802]:[620,720];}
function fitCharacterScreen(root){
 if(root.ownerDocument!==document)return;
 const b=root.getBoundingClientRect(),[width,height]=characterScreenSize();
 const z=Math.max(.1,Math.min(Number(game.settings.get(ID,"characterScale"))||1,(innerWidth-8)/width,(innerHeight-8)/height));
 root.style.zoom=String(z);const next=root.getBoundingClientRect();
 root.style.left=Math.max(0,Math.min(innerWidth-next.width-(document.body.dataset.ccsSkin==="datapad"?61*z:0),b.left))/z+"px";
 root.style.top=Math.max(0,Math.min(innerHeight-next.height,b.top))/z+"px";
}
Hooks.once("ready",()=>window.addEventListener("resize",()=>{for(const w of windows.values())fitCharacterScreen(w.root);}));


Hooks.once("init",()=>game.settings.register(ID,"windowSkin",{name:"Interface skin",hint:"Choose the appearance of your compact windows, mini-HUD, toolbars and hotbar.",scope:"client",config:true,type:String,choices:SKINS,default:"holographic",onChange:applySkin}));
Hooks.once("ready",()=>applySkin(game.settings.get(ID,"windowSkin")));

Hooks.once("init",()=>game.settings.register(ID,"hpDisplayStyle",{name:"HP display style",hint:"Choose hearts representing 10 HP each or the standard liquid health bar.",scope:"client",config:true,type:String,choices:{hearts:"Hearts",tube:"Standard"},default:"hearts",onChange:()=>{for(const w of windows.values())paint(w);}}));

Hooks.once("ready",()=>{
 const roots=()=>[...characterWindowRoots(),...document.querySelectorAll(".ts-actor-hud")];
 const placement=globalThis.dnd5e?.canvas;
 if(!wrapTemplatePlacement(placement?.BasePlacement?.prototype,roots)){
  wrapTemplatePlacement(placement?.TemplatePlacement?.prototype,roots);
  wrapTemplatePlacement(placement?.TokenPlacement?.prototype,roots);
 }
});
