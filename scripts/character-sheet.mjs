import {spellEntitlement} from "./advancement.mjs";
import {preparationPools,spellOwner,restriction} from "./spell-preparation.mjs";
import {isTorch,litTorch,torchPatch} from "./timed-effects.mjs";
import {GATHERING} from "./foraging-rules.mjs";
import {sideConfirm,sidePrompt,sideChoice,bankTransferOptions} from "./side-dialogs.mjs";
import {inventoryAvailabilityCheck,POTION_BELT_KEY,isPotion,isPotionBelt,potionBeltCapacity,storageItemArtwork,migrateOwnedLegacyBank,PACKED_KEY,isPreparedLocation,inventoryView,inventoryAvailable,requirePrepared,overflowItem,isStorageBag,isEquippedStorageBag,availableStorageBags,equipStorageBag,replacePrimaryBackpack,isBackpackReplacement,isPrimaryBackpack,backpackCapacity,bagCapacity,slotCost,initializeInventory,inventoryTabs,inventoryBagBar,chooseStorage,displayedInventoryZones,inventoryDragScrollVelocity,highlightInventoryDragSlot,inventoryActionPosition,storageTargets,inventoryJob,moveInventory,splitInventoryStack,stackSize,toggleStorageBag,bankDeposit,bankDepositAllowed,bankWithdraw,atGuildBank,packedTransferAccess,inventoryDropDestination,storageSlotLayout,INVENTORY_DRAG_MIME,BANK_DRAG_MIME,readStorageDrag,packingState,packedAccess,packedItemAccess,packingControls,startBagPhase,unequipPatch,requirePackedAccess} from "./inventory-storage.mjs";
import {isSpellScroll,castSpellScroll,canOfferCopy,copyScrollToSpellbook} from "./spell-scrolls.mjs";
import {shatterEffectDescription} from "./shatter-effects.mjs";
import {materialInfoHTML} from "./material-knowledge.mjs";
import {materialView,renderItemTooltip,placeItemTooltip} from "./inventory-tooltip.mjs";
import {itemRarity,rarityAttribute} from "./item-rarity-frame.mjs";
import {raiseWindow,registerWindow,windowViewport,characterWindowRoots} from "./window-manager.mjs";
import {hpShield,heartShield} from "./hp-shield.mjs";
import {prepareCraftedConsumable} from "./crafted-consumables.mjs";
import { abilityArtwork, standardArtwork, actionGlyph, skillProficiencyClass, basicActionArtwork } from "./ability-artwork.mjs";
import { conditionRule } from "./condition-rules.mjs";
import { levelReady, levelUpFighter, state, characterLevel, useProgressionItem, learnedSkills, bookCapacity, skillLineDisplay } from "./progression.mjs";
import {originProfile} from "./creator-registry.mjs";
const ID="the-system";
import {shellFeature,activeShell,toggleShellDefense,installShellRules} from "./shell-defense.mjs";
import {wrapTemplatePlacement} from "./template-window.mjs";
const windows=new Map();
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sign=v=>Number(v??0)>=0?"+"+Number(v??0):String(v);
const icon=n=>'<i class="fas fa-'+n+'"></i>';
export function shortcutParts(action){
 if(typeof action!=="string")return null;
 const [op,k,i,...extra]=action.split(":");if(extra.length)return null;
 if(["activity","basicattack"].includes(op))return k&&i?[op,k,i]:null;
 if(["item","gearitem","useitem","rule","announce","check","save","skill","tool"].includes(op))return k&&!i?[op,k]:null;
 if(op==="forage")return GATHERING.includes(k)&&!i?[op,k]:null;
 if(op==="rest")return ["short","long"].includes(k)&&!i?[op,k]:null;
 if(op==="unarmed")return ["action","reaction"].includes(k)&&!i?[op,k]:null;
 if(["initiative","deathroll","endturn"].includes(op))return (!k||k==="roll")&&!i?[op,"roll"]:null;
 return null;
}
const draggableAction=action=>!!shortcutParts(action);
export const END_TURN_ICON="modules/the-system/assets/end-turn.svg";
export function shortcutArtwork(action,img){return shortcutParts(action)?.[0]==="endturn"?END_TURN_ICON:img||"icons/svg/d20.svg";}
export function shortcutDragData(a,action,name,img,native=null){
 if(!a?.uuid||!shortcutParts(action))return null;
 return {type:"TheSystemAction",actorUuid:a.uuid,action,name:name||"Character Action",img:shortcutArtwork(action,img),...(native?{native}:{})};
}
export function shortcutCommand(actorUuid,action){
 if(typeof actorUuid!=="string"||!actorUuid||!shortcutParts(action))throw Error("Invalid character shortcut.");
 return "await game.modules.get(\"the-system\").api.runShortcut("+JSON.stringify(actorUuid)+","+JSON.stringify(action)+");";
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
const btn=(action,label,body,extra="")=>'<button type="button" data-do="'+esc(action)+'" title="'+esc(/^(item|gearitem|useitem|activity|basicattack):/.test(action)?"":label)+'" aria-label="'+esc(label)+'" '+(draggableAction(action)?'draggable="true" ':"")+extra+'>'+body+'</button>';
const categories=[["skills","book","Proficiencies"],["action","swords","Actions"],["bonus","bolt","Bonus Actions"],["reaction","shield","Reactions"],["passive","sparkles","Passive Abilities"],["conditions","heart-pulse","Conditions"]];
const legacyExhaustionEffects=["Disadvantage on ability checks","Movement speed halved","Disadvantage on attacks and saving throws","Maximum HP halved","Movement speed reduced to zero","Death"];
function exhaustionEffects(){return legacyExhaustionEffects;}
const label=(x)=>game.i18n.localize(x?.label??x??"");
function trait(t,config={}){if(!t)return "—";const values=Array.from(t.value??[]).map(k=>label(config[k]??k));return [...values,t.custom].filter(Boolean).join(", ")||"—";}
function languages(a){const t=a.system.traits?.languages;return t?.labels?.languages?.join(", ")||trait(t,CONFIG.DND5E.languages);}
function sense(a){const s=a.system.attributes.senses??{};const types=[["truesight","eye-low-vision","Truesight"],["blindsight","satellite-dish","Blindsight"],["tremorsense","wave-square","Tremorsense"],["darkvision","moon","Darkvision"]];const active=types.filter(([k])=>Number(s[k])>0);return {icon:active[0]?.[1]??"eye",title:active.map(([k,,n])=>n+" "+s[k]+" "+(s.units??"ft")).concat(s.special||[]).join(", ")||"Normal vision"};}
function activities(a,type){const out=[],available=inventoryAvailabilityCheck(a);for(const item of a.items){if(["class","race","background","subclass"].includes(item.type)||!available(item))continue;if(type==="passive"){if(item.type==="feat")out.push({item});continue;}if(["weapon","equipment"].includes(item.type)&&!item.system.equipped)continue;for(const activity of item.system.activities??[]){if(activity.activation?.type===type)out.push({item,activity});}}return out;}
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
 const root=document.createElement("section");root.className="ccs-cs ccs-action-popup";
 root.innerHTML='<header><span>'+esc(name)+'</span><div>'+btn("popupclose","Close",icon("xmark"))+'</div></header><div class="ccs-cs-main"><div class="ccs-cs-items">'+choices.map(([action,title,img])=>'<div>'+btn(action,title,(img?'<img src="'+esc(img)+'">':icon("dice-d20"))+'<span>'+esc(title)+'</span>')+'</div>').join("")+'</div></div>';
 document.body.append(root);actionPopups.set(a.uuid,root);moveWindow(root);registerWindow(root,"action-popup",{actor:a,restore:false});
 const anchor=event?.target?.closest?.("button")?.getBoundingClientRect()??w.root?.getBoundingClientRect();
 const r=root.getBoundingClientRect(),view=windowViewport(root);root.style.left=Math.max(4,Math.min(view.innerWidth-r.width-4,anchor?anchor.right+6:(view.innerWidth-r.width)/2))+"px";root.style.top=Math.max(4,Math.min(view.innerHeight-r.height-4,anchor?.top??(view.innerHeight-r.height)/2))+"px";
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
 if(item?.getFlag(ID,"systemCache"))return game.modules.get(ID).api.openSystemCache(item);
 requirePrepared(item);
 if(isTorch(item)&&item.isOwner)return toggleEquip(item.actor,item);
 if(item?.getFlag(ID,"consumable"))return useProgressionItem(item);
 if(item?.getFlag(ID,"professionAbility")==="harvest")return game.modules.get(ID).api.harvestTarget(item.actor);

 if(!item?.isOwner)return;
 if(shellFeature(item))return toggleShellDefense(item);
 if(activeShell(item.actor)){ui.notifications.warn("Emerge from Shell Defense before using an item.");return;}
 if(isSpellScroll(item))return castSpellScroll(item,event);
 const api=game.modules.get(ID)?.api;if(api?.isRawFood?.(item))return api.eatRawMaterial(item);if(api?.isMeal?.(item))return api.useMeal(item);
 if(item.type==="consumable"&&item.getFlag(ID,"craftedRecipe")&&!item.system.activities?.size){const data=prepareCraftedConsumable(item.toObject(),!!item.getFlag(ID,"meal")||/food\/|stew|meal|feast|banquet|ramen|broth/i.test(item.img+" "+item.name));if(Object.keys(data.system.activities??{}).length)await item.update({"system.activities":data.system.activities,"system.type":data.system.type,"system.uses":data.system.uses});}
 const choices=item.system.activities?.filter(a=>a.canUse)??[];
 if(choices.length<=1||event?.shiftKey){
  const slot=w?.codex&&w.chosen===item.id?w.castKey:null;
  return item.use(slot?{event,spell:{slot}}:{event});
 }
 return pickAction(w??{actor:item.actor},item.name,choices.map(a=>["activity:"+item.id+":"+a.id,a.name||item.name,abilityArtwork(item,a)]),event);
}
async function basicAction(w,name,event){const a=w.actor;if(activeShell(a)){ui.notifications.warn("Emerge from Shell Defense before taking another action.");return;}
 if(name==="Attack"||name==="Opportunity Attack"){
 const choices=[];
 const available=inventoryAvailabilityCheck(a);
 for(const item of a.items){if(!available(item)||item.type==="spell"||item.type==="weapon"&&!item.system.equipped)continue;for(const activity of item.system.activities??[]){if(activity.type!=="attack"||!activity.canUse)continue;if(name==="Opportunity Attack"&&(activity.attack?.type?.value!=="melee"||item.type!=="weapon"&&!/unarmed strike/i.test(item.name)))continue;choices.push(["basicattack:"+item.id+":"+activity.id,item.name+(activity.name&&activity.name!==item.name?" — "+activity.name:""),abilityArtwork(item,activity)]);}}
 if(!choices.some(x=>/unarmed strike/i.test(x[1])))choices.push(["unarmed:"+ (name==="Opportunity Attack"?"reaction":"action"),"Unarmed Strike","icons/skills/melee/unarmed-punch-fist.webp"]);
 pickAction(w,name,choices,event);return;
 }
 if(name==="Forage")return game.modules.get(ID).api.useForaging(a);
 if(name==="Harvest")return game.modules.get(ID).api.harvestTarget(a);
 if(name==="Search"){pickAction(w,name,[["skill:prc","Perception",standardArtwork("Perception")],["skill:inv","Investigation",standardArtwork("Investigation")]],event);return;}
 if(name==="Hide"){await a.rollSkill({skill:"ste",event});return;}
 if(name==="Use an Object"){const available=inventoryAvailabilityCheck(a),choices=a.items.filter(i=>available(i)&&["equipment","consumable","tool","loot","container"].includes(i.type)).map(i=>["useitem:"+i.id,i.name,i.img]);choices.push(["announce:Use an Object","Other object",standardArtwork("Use an Object")]);pickAction(w,name,choices,event);return;}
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



const bags=new Map(),packedBags=new Map();
const inventoryWindows=()=>[...bags.values(),...packedBags.values()];
let packingDisplayTimer=0;
const packingDisplays=new Set();
function trackPackingDisplay(w,job){
 if(w.packedWindow&&job&&w.root.isConnected)packingDisplays.add(w);else packingDisplays.delete(w);
 if(packingDisplays.size&&!packingDisplayTimer)packingDisplayTimer=setTimeout(tickPackingDisplays,250);
}
function tickPackingDisplays(){
 packingDisplayTimer=0;
 const now=Date.now();
 for(const w of packingDisplays){
  const node=w.root.isConnected&&w.root.querySelector(".ts-inv-job"),job=node&&inventoryJob(w.actor);
  if(!job){packingDisplays.delete(w);continue;}
  const left=Math.max(0,Math.ceil((job.end-now)/1000)),pct=Math.max(0,Math.min(100,100*(now-job.start)/Math.max(1,job.end-job.start)));
  const span=node.querySelector("span"),progress=node.querySelector("progress"),text=(job.phase==="packing"?"Packing":"Unpacking")+" bag · "+left+"s";
  if(span&&span.textContent!==text)span.textContent=text;
  if(progress&&progress.value!==pct)progress.value=pct;
 }
 if(packingDisplays.size)packingDisplayTimer=setTimeout(tickPackingDisplays,250);
}
const gearSlots=[["head","Head","helmet-safety"],["neck","Neck","gem"],["back","Back","shirt"],["body","Armor","shield-halved"],["wrists","Wrists","hands"],["hands","Hands","hand"],["waist","Belt","grip-lines"],["feet","Feet","shoe-prints"],["ring1","Ring","ring"],["ring2","Ring","ring"],["main","Main Hand","sword"],["off","Off Hand","shield"],["focus","Focus","wand-sparkles"],["other","Accessory","gem"],["artisan","Artisan’s Kit","toolbox"]];
const bagTypes=["weapon","equipment","consumable","loot","container","tool","backpack"];
function isBagItem(i){return bagTypes.includes(i.type)&&i.system.identifier!=="unarmed-strike"&&!isStorageBag(i);}
function possibleSlots(i){
 if(isTorch(i))return ["off"];
 if(isPotionBelt(i))return ["waist"];
 if(i.getFlag(ID,"artisanKit"))return ["artisan"];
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
 const items=a.items.filter(i=>isBagItem(i)&&(i.system.equipped||litTorch(i)));
 // Explicit assignments take priority; older equipped items are placed by their type or name.
 for(const i of items){const slot=i.getFlag(ID,"gearSlot");if(gearSlots.some(s=>s[0]===slot)&&!placed.has(slot)&&(slot!=="artisan"||i.getFlag(ID,"artisanKit"))&&(!i.getFlag(ID,"artisanKit")||slot==="artisan"))placed.set(slot,i);}
 for(const i of items){if([...placed.values()].includes(i))continue;const slot=possibleSlots(i).find(s=>!placed.has(s));if(slot)placed.set(slot,i);else overflow.push(i);}
 return {placed,overflow};
}
function potionSlotsHTML(a,v=inventoryView(a),equipment=false){
 const zone=v.zones.get(POTION_BELT_KEY);if(!zone)return "";
 const slots=storageSlotLayout(zone).cells.map((cell,n)=>{const i=cell?.item;if(!i)return btn("refillpotions","Empty potion slot "+(n+1)+" · Open packed bag",icon("flask"),'class="ts-potion-slot empty" data-inventory-slot="'+n+'"');const name=game.user.isGM||i.system?.identified!==false?i.name:i.system?.unidentified?.name??"Unidentified potion";return btn("useitem:"+i.id,name,'<img'+rarityAttribute(itemRarity(i,game.user.isGM))+' src="'+esc(i.img)+'" alt="">','class="ts-potion-slot filled" data-inventory-slot="'+n+'" data-storage-id="'+esc(i.id)+'"');}).join("");
 return '<div class="ts-potion-rack'+(equipment?" ts-potion-rack-equipment":" ts-potion-rack-inventory")+'" data-potion-belt-drop title="Potion belt · '+zone.used+' / '+zone.capacity+' slots"><small>'+btn("viewpotionbelt","Manage potion belt","Potions <span>"+zone.used+"/"+zone.capacity+"</span>",'class="ts-potion-rack-label"')+'</small><div class="ts-potion-slots">'+slots+'</div></div>';
}
function paperDoll(a){
 const {placed,overflow}=equippedSlots(a),att=a.system.attributes.attunement??{},attuned=a.items.filter(i=>i.system.attuned),max=Number(att.max??3);
 const slot=([key,name,ico])=>{const i=placed.get(key),title=i?name+" — "+i.name+(isPotionBelt(i)?" · "+potionBeltCapacity(i)+" potion slots":""):name;
 return '<div class="ccs-gear-slot" data-gear-slot="'+key+'" title="'+esc(title)+'">'+btn(i?"gearitem:"+i.id:"slot:"+key,title,i?'<img'+rarityAttribute(itemRarity(i,game.user.isGM))+' src="'+esc(i.img)+'">':icon(ico))+'<small>'+esc(name)+'</small>'+(i?'<div class="ccs-gear-controls">'+btn("equip:"+i.id,"Unequip "+i.name,icon("xmark"))+(i.system.attunement?btn("attune:"+i.id,i.system.attuned?"Unattune":"Attune",icon("link"),i.system.attuned?'class="selected"':""):"")+'</div>':"")+'</div>';};
 return '<div class="ccs-paper-doll"><div class="ccs-gear-side">'+gearSlots.slice(0,7).map(slot).join("")+potionSlotsHTML(a,inventoryView(a),true)+'</div><div class="ccs-gear-center">'+btn("bag","Open Inventory · Right-click to edit artwork",'<img src="'+esc(equipmentArt(a).path??a.img)+'">','class="ccs-gear-portrait"')+'</div><div class="ccs-gear-side">'+gearSlots.slice(7).map(slot).join("")+'</div>'+'<div class="ccs-gear-attunement"><small>Attunement · '+esc(att.value??attuned.length)+' / '+esc(max)+'</small><div>'+Array.from({length:Math.min(max,30)},(_,j)=>{const i=attuned[j];return i?btn("attune:"+i.id,"Unattune "+i.name,'<img'+rarityAttribute(itemRarity(i,game.user.isGM))+' src="'+esc(i.img)+'">','class="selected"'):'<span title="Available attunement slot">'+icon("link")+'</span>';}).join("")+'</div></div>'+'</div>'+(overflow.length?'<div class="ccs-cs-caption">Other equipped items</div><div class="ccs-cs-items">'+overflow.map(i=>inventoryRow(i,"equipment")).join("")+'</div>':"");
}
function bagCategory(i){if(isStorageBag(i))return "containers";if(i.type==="weapon")return "weapons";if(i.type==="equipment")return "gear";if(i.type==="consumable")return "consumables";if(["container","backpack"].includes(i.type))return "containers";if(i.type==="tool")return "tools";return "materials";}
const bagFilters=[["all","All","border-all"],["weapons","Weapons","swords"],["gear","Gear","shirt"],["consumables","Consumables","flask"],["tools","Tools","hammer"],["materials","Materials & Loot","gem"],["containers","Containers","bag-shopping"]];
const COIN_LABELS={pp:"Platinum",gp:"Gold",ep:"Electrum",sp:"Silver",cp:"Copper"};
export function coinPurseRows(currency={}){
 return [...new Set(["pp","gp","ep","sp","cp",...Object.keys(currency)])].map(key=>({key,name:COIN_LABELS[key]??key.toUpperCase(),amount:Math.max(0,Number(currency[key])||0)}));
}
function purseHTML(a){
 const coins=a.system.currency??{},total=Number(coins.pp??0)*10+Number(coins.gp??0)+Number(coins.ep??0)*.5+Number(coins.sp??0)*.1+Number(coins.cp??0)*.01;
 return '<div class="ts-coin-purse-head"><i class="fas fa-coins" aria-hidden="true"></i><div><b>Coin Balance</b><small>'+esc(total.toLocaleString(undefined,{maximumFractionDigits:2}))+' GP total value</small></div></div><div class="ts-coin-purse-grid">'+coinPurseRows(coins).map(({key,name,amount})=>'<label class="ts-coin-purse-row" data-coin="'+esc(key)+'"><i class="fas fa-coins" aria-hidden="true"></i><span>'+esc(name)+' <small>'+esc(key.toUpperCase())+'</small></span><input type="number" min="0" step="1" data-currency="'+esc(key)+'" value="'+esc(amount)+'" aria-label="'+esc(name)+' coins"></label>').join("")+'</div>';
}
export function inventorySlotHTML({key,name,img,quantity=1,rarity="",selected=false,slot=null}){
 return '<div class="ccs-bag-card ts-inv-card'+(selected?" selected":"")+'" data-storage-id="'+esc(key)+'"'+(Number.isInteger(slot)?' data-inventory-slot="'+slot+'"':'')+'>'+btn("item:"+key,name,'<img draggable="false"'+rarityAttribute(rarity)+' src="'+esc(img||"icons/svg/item-bag.svg")+'" alt=""><span class="ts-inv-item-name">'+esc(name)+'</span>'+(Number(quantity)>1?'<small class="ts-inv-stack-count">'+esc(quantity)+'</small>':""),'aria-pressed="'+selected+'"')+'</div>';
}
function dismissInventoryActions(w){
 w.selectedItem=null;
 const detail=w.root.querySelector(".ts-inv-selection");
 if(detail)detail.hidden=true;
 for(const card of w.root.querySelectorAll(".ts-inv-card.selected")){
  card.classList.remove("selected");card.querySelector("button")?.setAttribute("aria-pressed","false");
 }
}
function positionInventoryActions(w){
 const root=w.root,detail=root.querySelector(".ts-inv-selection"),grid=root.querySelector(".ccs-cs-main > .ccs-bag-grid");
 const card=grid?.querySelector(".ts-inv-card.selected");
 if(!detail||detail.hidden||!card||!grid)return;
 const r=root.getBoundingClientRect(),c=card.getBoundingClientRect(),g=grid.getBoundingClientRect();
 if(c.bottom<=g.top||c.top>=g.bottom){dismissInventoryActions(w);return;}
 const sx=r.width/(root.offsetWidth||r.width)||1,sy=r.height/(root.offsetHeight||r.height)||1;
 const anchor={left:(c.left-r.left)/sx,right:(c.right-r.left)/sx,top:(Math.max(c.top,g.top)-r.top)/sy,bottom:(Math.min(c.bottom,g.bottom)-r.top)/sy};
 const p=inventoryActionPosition(anchor,{width:detail.offsetWidth,height:detail.offsetHeight},{left:0,top:root.querySelector("header").offsetHeight,right:root.clientWidth,bottom:root.clientHeight});
 detail.style.left=p.left+"px";detail.style.top=p.top+"px";
}
function paintBag(w){
 const a=w.actor,v=inventoryView(a),query=w.search.toLowerCase();
 if(w.storage==="overflow"&&!v.overflow.length&&!v.inactive.length)w.storage="prepared";
 const zone=chooseStorage(w,v),sections=displayedInventoryZones(w,v),combined=zone.key==="prepared",job=inventoryJob(a),open=packedTransferAccess(a),coins=zone.key==="coins";
 const visibleName=i=>game.user.isGM||i.system?.identified!==false?i.name:i.system?.unidentified?.name||"Unidentified item";
 const visibleItems=z=>z.items.filter(i=>(w.filter==="all"||bagCategory(i)===w.filter)&&String(visibleName(i)).toLowerCase().includes(query)).sort((x,y)=>String(visibleName(x)).localeCompare(String(visibleName(y))));
 const shown=sections.flatMap(visibleItems);
 w.root.querySelector(".ts-inv-navigation").innerHTML=w.packedWindow?packingControls(a):inventoryBagBar(w,v)+potionSlotsHTML(a,v);
 trackPackingDisplay(w,job);
 const tools=w.root.querySelector(".ccs-bag-tools"),grid=w.root.querySelector(".ccs-bag-grid"),purse=w.root.querySelector(".ts-inv-purse"),detail=w.root.querySelector(".ts-inv-selection"),count=w.root.querySelector(".ccs-bag-count");
 tools.hidden=coins;grid.hidden=coins;purse.hidden=!coins;count.hidden=coins||combined;
 grid.classList.toggle("ts-inv-grouped-grid",combined);
 if(coins){w.selectedItem=null;detail.hidden=true;detail.innerHTML="";grid.innerHTML="";purse.innerHTML=purseHTML(a);return;}
 purse.innerHTML="";
 w.root.querySelector(".ccs-bag-filters").innerHTML=bagFilters.map(([k,n,ico])=>btn("filter:"+k,n,icon(ico),w.filter===k?'class="selected"':"")).join("");
 const status=z=>'<div class="ts-inv-status ts-inv-section-heading"><div class="ts-inv-section-title">'+(z.key==="prepared"?'<img alt="" src="'+esc(v.base?storageItemArtwork(v.base):"modules/the-system/assets/bags/backpack.webp")+'">':z.bag?'<img alt="" src="'+esc(storageItemArtwork(z.bag))+'">':'')+'<b>'+esc(z.name)+'</b></div><div class="ts-inv-section-capacity">'+'<span>'+z.used+(z.capacity?" / "+z.capacity:"")+' slots</span></div></div>';
 count.innerHTML=combined?"":status(zone)+(zone.key===POTION_BELT_KEY?'<div class="ts-inv-notice">One potion per slot · Ready to use. Transfer packed potions here at a safe area or Obelisk.</div>':"")+(w.storage==="packed"?'<div class="ts-inv-notice">'+(atGuildBank(a)&&!job?"Obelisk access · Transfer items freely.":open?"Packed bag open · Transfer or drop items freely.":"Unpack the packed bag in a safe crafting area to move or drop its items.")+'</div>':w.storage==="overflow"?'<div class="ts-inv-notice">Overencumbered · Movement speed halved until this pouch is empty. Move items into prepared storage, or unpack the packed bag.</div>':"");
 const selected=shown.find(i=>(i.id??i._id)===w.selectedItem);
 if(!selected)w.selectedItem=null;
 const renderSlots=z=>{
  const layout=storageSlotLayout(z),card=i=>inventorySlotHTML({slot:layout.positions.get(i.id??i._id),key:i.id??i._id,name:visibleName(i),img:storageItemArtwork(i),quantity:i.system?.quantity??1,rarity:itemRarity(i,game.user.isGM),selected:i===selected});
  const full=!query&&w.filter==="all"&&z.capacity;
  return full?layout.cells.map((cell,n)=>cell?(cell.primary?card(cell.item):'<div class="ts-inv-empty-slot" aria-label="Reserved stack slot"></div>'):'<div class="ts-inv-empty-slot" data-inventory-slot="'+n+'" aria-label="Empty slot '+(n+1)+'"></div>').join(""):visibleItems(z).map(card).join("")||'<p>No items in this storage.</p>';
 };
 const scroll=grid.scrollTop;
 grid.innerHTML=combined?sections.map(z=>'<section class="ts-inv-bag-section" data-inventory-zone="'+esc(z.key)+'">'+status(z)+'<div class="ccs-bag-grid ts-inv-section-grid">'+renderSlots(z)+'</div></section>').join(""):renderSlots(zone);
 grid.scrollTop=scroll;
 detail.hidden=!selected;if(!selected){detail.innerHTML="";return;}
 const i=selected,k=i.id??i._id,t=i.system??{},identified=game.user.isGM||t.identified!==false,n=visibleName(i),bag=isStorageBag(i);
 const selectedZone=sections.find(z=>z.items.includes(i))??zone,prepared=isPreparedLocation(v,selectedZone.key);
 const overflow=selectedZone.key==="overflow",targets=storageTargets(v,i,selectedZone.key).filter(([key])=>open||key!==PACKED_KEY),inactive=v.inactive.some(x=>x.id===k);
 const move=targets.length&&!inactive?'<div class="ts-inv-transfer"><select class="ts-inv-target" aria-label="Destination">'+targets.map(([key,z])=>'<option value="'+esc(key)+'">'+esc(z.name)+'</option>').join("")+'</select>'+btn("transfer:"+k,"Move",icon("right-left"),zone.key===PACKED_KEY&&!open?"disabled":"")+'</div>':"";

 const access=!overflow&&(prepared||zone.key===PACKED_KEY&&packedAccess(a));
 const controls=overflow&&!inactive?"":(prepared?("quantity" in t&&!i.getFlag(ID,"systemCache")?'<input data-quantity="'+esc(k)+'" type="number" min="0" step="1" value="'+esc(t.quantity)+'" title="Quantity">':"")+(!bag&&"equipped" in t?btn("equip:"+k,t.equipped?"Unequip":"Equip",icon("shirt")):"")+(!bag&&t.attunement&&identified?btn("attune:"+k,t.attuned?"Unattune":"Attune",icon("link"),t.attuned?'class="selected"':""):"")+(!bag&&(isTorch(i)||t.activities?.size||i.type==="consumable"||i.getFlag(ID,"consumable")||rawFoodItem(i))?btn("useitem:"+k,"Use "+n,icon("dice-d20")):""):"")+(bag&&isBackpackReplacement(i)&&(prepared||selectedZone.key===PACKED_KEY&&open)?btn("replacebackpack:"+k,"Replace primary backpack ("+backpackCapacity(i)+" slots)",icon("right-left"),job?"disabled":""):"")+(bag&&(!isPrimaryBackpack(i)||inactive)?btn("togglebag:"+k,inactive?"Remove bag":"Equip bag",icon(inactive?"minus":"bag-shopping"),!inactive&&(!prepared||v.extras.length>=v.maxBags)?"disabled":""):"")+(!inactive&&!overflow?btn("deposit:"+k,"Deposit in guild bank",icon("landmark"),bankDepositAllowed(a,i,v)?"":"disabled"):"")+(!inactive&&!overflow?btn("dropinventory:"+k,"Drop "+n,icon("box-open"),!access||job?"disabled":""):"");

 detail.innerHTML='<div class="ts-inv-selected-title"><b>'+esc(n)+'</b><small>×'+esc(t.quantity??1)+(bag?" · "+bagCapacity(i)+" capacity":isPotionBelt(i)?" · "+potionBeltCapacity(i)+" potion slots":"")+'</small>'+btn("clearselection","Clear selection",icon("xmark"))+'</div><div class="ts-inv-selected-actions">'+(!overflow?btn("viewitem:"+k,"View Item",icon("book-open")):"")+(i.getFlag(ID,"systemCache")&&game.modules.get(ID)?.api?.canOpenSystemCache?.(i)?btn("useitem:"+k,"Open "+n,icon("box-open")):"")+(prepared&&identified&&preparableFish(i)?btn("preparefish:"+k,"Prepare Fish",icon("fish")):"")+controls+'</div>'+move;
 positionInventoryActions(w);
}
function bodyArmor(i){return i.type==="equipment"&&possibleSlots(i)[0]==="body";}
function otherArmor(a,item){return a.items.filter(i=>i.id!==item.id&&i.system.equipped&&bodyArmor(i));}
async function equipToSlot(a,item,key){
 requirePrepared(item);if(isStorageBag(item))throw Error("Equip bags in the inventory bag slots.");
 if(!a.isOwner||!item?.isOwner||item.parent?.uuid!==a.uuid||(!("equipped" in item.system)&&!isTorch(item)))return;
 if(isTorch(item)&&key!=="off")throw Error("Torches use the off hand.");
 if(bodyArmor(item)&&key!=="body")throw Error("Armor uses the body slot.");
 const light={...("equipped" in item.system?{"system.equipped":true}:{}),...(isTorch(item)?torchPatch(item):{})};
 if(!possibleSlots(item).includes(key)&&(key!=="other"||item.getFlag(ID,"artisanKit")||isPotionBelt(item))){ui.notifications.warn("This item does not fit that slot.");return;}
 const {placed}=equippedSlots(a),existing=placed.get(key);
 if(key==="body"){
  const conflicts=otherArmor(a,item);
  if(conflicts.length)return a.updateEmbeddedDocuments("Item",[...conflicts.map(i=>unequipPatch(a,i,item)),{_id:item.id,...light,"flags.the-system.gearSlot":"body","flags.the-system.inventoryLocation":"prepared"}],{tsInventorySwap:true});
 }
 if(existing&&existing.id!==item.id){await a.updateEmbeddedDocuments("Item",[("equipped" in existing.system?unequipPatch(a,existing,item):{_id:existing.id,"flags.the-system.-=gearSlot":null}),{_id:item.id,...light,"flags.the-system.gearSlot":key,"flags.the-system.inventoryLocation":"prepared"}],{tsInventorySwap:true});return;}
 await item.update({...light,"flags.the-system.gearSlot":key,"flags.the-system.inventoryLocation":"prepared"});
}
async function toggleEquip(a,item){if(!item)return;if(isTorch(item)&&!("equipped" in item.system)){if(litTorch(item))return item.update({"flags.the-system.-=gearSlot":null});return equipToSlot(a,item,"off");}if(!("equipped" in item.system))return;if(!item.system.equipped)requirePrepared(item);if(item.system.equipped){const {_id,...patch}=unequipPatch(a,item);return item.update(patch);}if(isTorch(item))return equipToSlot(a,item,"off");if(item.getFlag(ID,"artisanKit"))return equipToSlot(a,item,"artisan");if(isPotionBelt(item))return equipToSlot(a,item,"waist");if(bodyArmor(item))return equipToSlot(a,item,"body");const {placed}=equippedSlots(a),slot=possibleSlots(item).find(k=>!placed.has(k));if(slot)return equipToSlot(a,item,slot);return item.update({"system.equipped":true,"flags.the-system.inventoryLocation":"prepared"});}
function installWindowLock(root){
 if(root.classList.contains("ccs-action-popup")||root.querySelector(".ccs-lock"))return;
 const controls=root.querySelector("header>div");if(!controls)return;
 const b=document.createElement("button");b.type="button";b.className="ccs-lock";controls.insertBefore(b,controls.querySelector('[data-do="minimize"]')??controls.querySelector('[data-do="close"]'));
 const key=root.classList.contains("ccs-spellbook")||root.classList.contains("ccs-learned-skills")?"spellbook":root.classList.contains("ccs-bag")?"inventory":"sheet";
 const paint=()=>{const locked=root.classList.contains("ccs-locked");b.title=locked?"Unlock window":"Lock window";b.innerHTML=icon(locked?"lock":"lock-open");b.setAttribute("aria-pressed",String(locked));};
 root.classList.toggle("ccs-locked",!!game.settings.get(ID,"windowLocks")[key]);paint();
 b.onclick=async()=>{root.classList.toggle("ccs-locked");paint();await game.settings.set(ID,"windowLocks",{...game.settings.get(ID,"windowLocks"),[key]:root.classList.contains("ccs-locked")});};
}
function moveWindow(root){installWindowLock(root);
 const header=root.querySelector("header");header.addEventListener("pointerdown",e=>{if(e.button!==0||root.classList.contains("ccs-locked")||e.target.closest("button"))return;const r=root.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;header.setPointerCapture(e.pointerId);const move=e=>{root.style.left=Math.max(0,Math.min(windowViewport(root).innerWidth-80,e.clientX-dx))+"px";root.style.top=Math.max(0,Math.min(windowViewport(root).innerHeight-35,e.clientY-dy))+"px";};header.addEventListener("pointermove",move);header.addEventListener("lostpointercapture",()=>header.removeEventListener("pointermove",move),{once:true});});
}
function selectBagInventory(w,key){
 if(key===PACKED_KEY&&!w.packedWindow)return openBag(w.actor,"all",PACKED_KEY);
 if(w.packedWindow&&key!==PACKED_KEY)return openBag(w.actor,"all",key==="prepared"?"prepared":key===POTION_BELT_KEY?POTION_BELT_KEY:"bag").then(()=>{const main=bags.get(w.actor.uuid);if(main&&key!=="prepared"&&key!==POTION_BELT_KEY)selectBagInventory(main,key);});
 w.selectedItem=null;w.storage=key===PACKED_KEY?"packed":key===POTION_BELT_KEY?POTION_BELT_KEY:key==="prepared"?"prepared":"bag";w.bagId=key;w.filter="all";w.search="";
 const input=w.root.querySelector("input[type=search]");if(input)input.value="";
 paintBag(w);const grid=w.root.querySelector(".ccs-bag-grid");if(grid)grid.scrollTop=0;
}
async function choosePrimaryBackpack(w){
 const a=w.actor,v=inventoryView(a),open=packedTransferAccess(a);
 const candidates=Array.from(a.items??[]).filter(i=>isBackpackReplacement(i)&&Number(i.system?.quantity??1)===1&&(v.where.get(i.id)==="prepared"||open&&v.where.get(i.id)===PACKED_KEY));
 if(!candidates.length){ui.notifications.info("No replacement backpack in prepared or accessible packed storage.");return;}
 const chosen=await sideChoice({window:{title:"Replace Primary Backpack"},content:'<p>Contents stay in your backpack. The old backpack returns to the vacated slot.</p><div class="form-group"><label>Backpack</label><select name="bag">'+candidates.map(i=>'<option value="'+esc(i.id)+'">'+esc(i.name)+" · "+backpackCapacity(i)+' slots</option>').join("")+'</select></div>',buttons:[{action:"equip",label:"Replace Backpack",callback:(event,button)=>button.form.elements.bag.value},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
 if(chosen){await replacePrimaryBackpack(a,chosen);await selectBagInventory(w,"prepared");}
}
async function chooseBagForSlot(w,index){
 const a=w.actor,v=inventoryView(a);
 if(!Number.isInteger(index)||index<0||index>=v.maxBags||v.slots[index])throw Error("Choose an empty bag slot.");
 const candidates=availableStorageBags(a,v,index);
 if(!candidates.length){ui.notifications.info(index===0?"Move a profession bag or Tackle Box into prepared inventory first.":"Move a crafted bag into prepared inventory first.");return;}
 const chosen=await sideChoice({window:{title:index===0?"Equip Profession Bag":"Equip Bag · Slot "+(index+1)},content:'<div class="form-group"><label>Bag</label><select name="bag">'+candidates.map(i=>'<option value="'+esc(i.id)+'">'+esc(i.name)+" · "+bagCapacity(i)+' slots</option>').join("")+'</select></div>',buttons:[{action:"equip",label:"Equip Bag",callback:(event,button)=>button.form.elements.bag.value},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
 if(chosen){await equipStorageBag(a,chosen,index);selectBagInventory(w,chosen);}
}
function toggleBag(a){const w=bags.get(a.uuid);if(w?.root.isConnected){w.root.remove();bags.delete(a.uuid);return;}return openBag(a);}
export function inventoryHotkeyActor(targets,controlled){
 const eligible=a=>a?.type==="character"&&a.isOwner;
 const targeted=Array.from(targets??[]);
 // An explicit target takes priority. Never fall through to another actor
 // when a target is not owned or more than one owned actor is targeted.
 const tokens=targeted.length?targeted:Array.from(controlled??[]);
 const owned=[...new Map(tokens.map(t=>t.actor).filter(eligible).map(a=>[a.uuid,a])).values()];
 return owned.length===1?owned[0]:null;
}
const pendingCharacterHotkeys=new Set();
function registerCharacterWindowHotkey(id,key,label,action){
 game.keybindings.register(ID,id,{
  name:"Toggle System "+label,hint:"Open or close the "+label+" of an owned targeted or selected character token.",
  editable:[{key}],repeat:false,onDown:()=>{
   const a=inventoryHotkeyActor(game.user.targets,canvas?.tokens?.controlled);
   if(!a){ui.notifications.info("Target or select one character token you own.");return true;}
   if(pendingCharacterHotkeys.has(id))return true;
   pendingCharacterHotkeys.add(id);
   Promise.resolve().then(()=>action(a)).catch(e=>{console.error(ID,e);ui.notifications.error(e.message);}).finally(()=>pendingCharacterHotkeys.delete(id));
   return true;
  }
 });
}
Hooks.once("init",()=>{
 registerCharacterWindowHotkey("inventory","KeyB","inventory",toggleBag);
 registerCharacterWindowHotkey("spellbook","KeyK","spellbook",toggleSpellbook);
 registerCharacterWindowHotkey("professions","KeyP","professions",async a=>{
  const api=game.modules.get(ID).api;
  if(typeof api?.toggleProfessions==="function")return api.toggleProfessions(a);
  const professions=await import("./professions.mjs");return professions.toggleProfessions(a);
 });
});

async function openBag(a,filter="all",storage=null){
 if(!a?.isOwner)return;if(storage==="bank")storage="prepared";
 try{await initializeInventory(a);await migrateOwnedLegacyBank(a);}catch(e){console.error(ID,e);ui.notifications.error(e.message);return;}
 const packedWindow=storage===PACKED_KEY,registry=packedWindow?packedBags:bags;
 let w=registry.get(a.uuid);if(w?.root.isConnected){w.filter=filter;if(storage){w.storage=storage;w.bagId=null;w.search="";w.selectedItem=null;const input=w.root.querySelector("input[type=search]");if(input)input.value="";}raiseWindow(w.root);w.root.classList.remove("collapsed");paintBag(w);return;}
 const root=document.createElement("section");root.className="ccs-cs ccs-bag ts-inventory-window"+(packedWindow?" ts-packed-window":"");root.innerHTML='<header><span>◆ '+(packedWindow?"PACKED BAG":"INVENTORY")+' · '+esc(a.name)+'</span><div>'+btn("minimize","Minimize",icon("minus"))+btn("close","Close",icon("xmark"))+'</div></header><div class="ccs-cs-main"><div class="ts-inv-navigation"></div><div class="ccs-bag-tools"><input type="search" placeholder="Search inventory" aria-label="Search inventory"><nav class="ccs-bag-filters"></nav>'+btn("newitem","Create Item",icon("plus"))+'</div><small class="ccs-bag-count"></small><div class="ccs-bag-grid"></div><div class="ts-inv-purse" hidden></div></div><div class="ts-inv-selection" role="group" aria-label="Item actions" hidden></div>';document.body.append(root);w={actor:a,root,filter,storage:storage??"prepared",packedWindow,search:"",selectedItem:null,paint:()=>paintBag(w)};registry.set(a.uuid,w);moveWindow(root);installDragDrop(w);paintBag(w);registerWindow(root,packedWindow?"packed-inventory":"inventory",{actor:a});
 if(packedWindow){const main=bags.get(a.uuid)?.root;if(main?.isConnected){const r=main.getBoundingClientRect(),viewport=windowViewport(root);root.style.left=Math.max(0,Math.min(viewport.innerWidth-root.offsetWidth,r.right+12))+"px";root.style.top=Math.max(0,Math.min(viewport.innerHeight-35,r.top+22))+"px";}}
 root.querySelector('input[type=search]').addEventListener("input",e=>{w.search=e.target.value;paintBag(w);});
 root.querySelector(".ccs-cs-main > .ccs-bag-grid").addEventListener("scroll",()=>positionInventoryActions(w),{passive:true});
 root.addEventListener("pointerdown",e=>{if(w.selectedItem&&!e.target.closest(".ts-inv-selection,.ts-inv-card"))dismissInventoryActions(w);},true);
 root.addEventListener("keydown",e=>{if(e.key==="Escape"&&w.selectedItem){dismissInventoryActions(w);e.stopPropagation();}});
 root.addEventListener("dragstart",()=>dismissInventoryActions(w),true);
 const resize=new ResizeObserver(()=>{if(root.isConnected)positionInventoryActions(w);else resize.disconnect();});resize.observe(root);
 const dispose=new MutationObserver(()=>{if(!root.isConnected){resize.disconnect();dispose.disconnect();}});dispose.observe(root.ownerDocument.body,{childList:true});
 root.addEventListener("dblclick",e=>{const b=e.target.closest(".ts-inv-card button[data-do]");if(!b)return;const i=a.items.get(b.dataset.do.split(":")[1]);if(i?.getFlag(ID,"systemCache"))Promise.resolve(useItemOptions(i,e,w)).catch(err=>ui.notifications.error(err.message));else if(i&&!overflowItem(i))Promise.resolve(showItemDescription(a,i)).catch(err=>ui.notifications.error(err.message));});
 root.addEventListener("click",async e=>{const b=e.target.closest("button[data-do]");if(!b)return;const [op,k]=b.dataset.do.split(":");const i=a.items.get(k);try{switch(op){case "close":registry.delete(a.uuid);root.remove();break;case "minimize":dismissInventoryActions(w);root.classList.toggle("collapsed");break;case "filter":w.filter=k;paintBag(w);break;case "packmode":await startBagPhase(a);paintBag(w);break;case "dropinventory":if(i&&packedItemAccess(i))await game.modules.get(ID).api.dropItem(i);break;case "storage":w.storage=k;w.bagId=null;w.selectedItem=null;w.filter="all";w.search="";root.querySelector("input[type=search]").value="";paintBag(w);break;case "storagebag":if(inventoryView(a).zones.has(k))await selectBagInventory(w,k);break;case "refillpotions":await selectBagInventory(w,PACKED_KEY);break;case "viewpotionbelt":selectBagInventory(w,POTION_BELT_KEY);break;case "equipbagslot":await chooseBagForSlot(w,Number(k));break;case "replacebackpack":if(k){await replacePrimaryBackpack(a,k);await selectBagInventory(w,"prepared");}else await choosePrimaryBackpack(w);break;case "togglebag":{const equipped=await toggleStorageBag(a,k);if(equipped)selectBagInventory(w,equipped);else paintBag(w);break;}case "transfer":{const dest=b.closest(".ts-inv-selection")?.querySelector(".ts-inv-target")?.value;if(dest)await moveInventory(a,k,dest,()=>{if(root.isConnected)paintBag(w);});break;}case "deposit":{if(i)await confirmBankDeposit(a,i);paintBag(w);break;}case "newitem":await createInventoryItem(a);break;case "item":w.selectedItem=w.selectedItem===k?null:k;paintBag(w);break;case "clearselection":w.selectedItem=null;paintBag(w);break;case "viewitem":if(i&&!overflowItem(i))await showItemDescription(a,i);break;case "preparefish":if(i&&inventoryAvailable(i)&&preparableFish(i))await game.modules.get(ID).api.prepareFish(i);break;case "equip":await toggleEquip(a,i);break;case "attune":await toggleAttune(a,i);break;case "useitem":await useItemOptions(i,e,w);break;case "deleteitem":if(i&&await sideConfirm({window:{title:"Remove "+i.name},content:"<p>Remove "+esc(i.name)+"?</p>"}))await i.delete();break;}}catch(err){console.error(ID,err);ui.notifications.error(err.message);}});
}
async function confirmBankDeposit(a,item){
 if(!bankDepositAllowed(a,item))throw Error("This item cannot be deposited.");
 const name=game.user.isGM||item.system.identified!==false?item.name:item.system.unidentified?.name??"Unidentified item";
 if(await sideConfirm(bankTransferOptions(name,item.system.quantity))){await bankDeposit(a,item.id);ui.notifications.info("Deposited in Guild Bank.");}
}
async function createInventoryItem(a){
 if(!a.isOwner)return;
 const types=bagTypes.filter(t=>game.system.documentTypes.Item.includes(t));
 const data=await sideChoice({window:{title:"Create Item"},content:'<div class="form-group"><label>Name</label><input name="name" value="New Item"></div><div class="form-group"><label>Type</label><select name="type">'+types.map(t=>'<option value="'+esc(t)+'">'+esc(game.i18n.localize(CONFIG.Item.typeLabels[t]??t))+'</option>').join("")+'</select></div>',buttons:[{action:"create",label:"Create",callback:(event,button)=>({name:button.form.elements.name.value.trim(),type:button.form.elements.type.value})}],close:()=>null});
 if(!data?.name||!types.includes(data.type))return;
 const [item]=await a.createEmbeddedDocuments("Item",[data]);item?.sheet.render(true);
}
async function toggleAttune(a,item){if(!item?.system.attunement)return;if(!item.system.attuned)requirePrepared(item);const t=a.system.attributes.attunement;if(!item.system.attuned&&t&&t.value>=t.max){ui.notifications.warn("Attunement limit reached.");return;}await item.update({"system.attuned":!item.system.attuned});}


function walletSummary(a){
 const currencies=a.system.currency??{}, names=["pp","gp","ep","sp","cp"], total=Number(currencies.pp??0)*10+Number(currencies.gp??0)+Number(currencies.ep??0)*.5+Number(currencies.sp??0)*.1+Number(currencies.cp??0)*.01;
 return btn("coinpurse",names.map(k=>Number(currencies[k]??0)+" "+k.toUpperCase()).join(" · "),icon("coins")+" "+esc(total.toLocaleString(undefined,{maximumFractionDigits:2}))+" GP",'class="ccs-cs-wealth"');
}
async function gearMenu(item,event){
 if(!item?.isOwner)return;
 const visible=game.user.isGM||item.system.identified!==false;
 const name=visible?item.name:item.system.unidentified?.name||"Unidentified item";
 const buttons=[{action:"chat",label:"Display in Chat",icon:"fas fa-comment"},{action:"description",label:"Item Description",icon:"fas fa-book-open"}];
 if(preparableFish(item)&&item.isOwner)buttons.push({action:"preparefish",label:"Prepare Fish",icon:"fas fa-fish"});
 if(isTorch(item))buttons.push({action:"use",label:litTorch(item)?"Extinguish Torch":"Light Torch",icon:"fas fa-fire"});
 else if(item.system.activities?.size||item.type==="consumable"||item.getFlag(ID,"consumable")||rawFoodItem(item))buttons.push({action:"use",label:rawFoodItem(item)?"Eat Raw":isSpellScroll(item)?"Cast Spell Scroll":"Use Item",icon:"fas fa-dice-d20"});
 if(visible&&canOfferCopy(item))buttons.push({action:"copyspell",label:"Copy to Spellbook",icon:"fas fa-book-open"});
 const choice=await sideChoice({window:{title:name},content:"",buttons,close:()=>null});
 if(choice==="preparefish")await game.modules.get(ID).api.prepareFish(item);
 else if(choice==="copyspell")await copyScrollToSpellbook(item);
 else if(choice==="chat"){const info=materialView(item,item.actor);if(info&&game.user.isGM)await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:item.actor}),content:materialInfoHTML(info),whisper:[game.user.id]});else await item.displayCard();}
 else if(choice==="description")item.sheet.render(true);
 else if(choice==="use")await useItemOptions(item,event,windows.get(item.actor?.uuid));
}
const rawFoodItem=item=>!!game.modules.get(ID)?.api?.isRawFood?.(item);
const preparableFish=item=>!!game.modules.get(ID)?.api?.isPreparableFish?.(item);
function showItemDescription(a,item){if(!item)return;const info=materialView(item,a);if(info&&!game.user.isGM)return sidePrompt({window:{title:item.name},content:materialInfoHTML(info,{heading:false}),ok:{label:"Close",callback:()=>true},rejectClose:false});return item.sheet.render(true);}
let activeTooltip=null;
function installItemTips(w){
 const root=w.root,a=w.actor;
 let timer,hover,serial=0;
 function hide(){clearTimeout(timer);serial++;hover=null;if(activeTooltip?.owner===root){activeTooltip.el.remove();activeTooltip=null;}}
 function show(b){
 const [op,k,i]=(b.dataset.do??"").split(":");
 const condition=b.dataset.condition, effectId=b.dataset.conditionEffect, exhaustion=b.dataset.exhaustionLevel;
 const effect=effectId?[...a.allApplicableEffects()].find(e=>e.uuid===effectId):null;
 const status=condition?CONFIG.statusEffects.find(e=>e.id===condition):null;
 const effectRules=effect?[...effect.statuses??[]].map(conditionRule).filter(Boolean):[];
 const conditionDescription=condition?(conditionRule(condition)||status?.description||"No condition description available."):null;
 const runeEffectDescription=effect?.getFlag("the-system","shatterRune")?shatterEffectDescription(effect.getFlag("the-system","shatterRune"),effect.getFlag("the-system","shatterSeconds")):"";
 const effectDescription=effect?([effect.description||effect.system?.description||runeEffectDescription,...effectRules].filter(Boolean).join("\n\n")||conditionRule(effect.name)||"No effect description available."):null;
 const exhaustionDescription=exhaustion?exhaustionEffects().slice(0,Number(exhaustion)).join("\n"):null;
 const item=["item","gearitem","useitem","activity","basicattack"].includes(op)?a.items.get(k):null;
 const rule=op==="rule"?actionText[k]:null;
 if(!item&&!rule&&!conditionDescription&&!effectDescription&&!exhaustionDescription)return;
 const visible=item&&(game.user.isGM||item.system.identified!==false);
 const title=item?(visible?item.name:item.system.unidentified?.name||"Unidentified item"):effect?effect.name:condition?label(status?.name??condition):exhaustion?"Exhaustion — Level "+exhaustion:k;
 const activity=visible&&i?item.system.activities?.get(i):null;
 const desc=item?(visible?(item.getFlag(ID,"lootSpell")?.description||item.system.description?.value):item.system.unidentified?.description):conditionDescription??effectDescription??exhaustionDescription??rule;
 const el=renderItemTooltip({item,a,visible,title,activity,desc,effect,condition,exhaustion});
 if(activeTooltip)activeTooltip.el.remove();root.ownerDocument.body.append(el);activeTooltip={el,owner:root};
 placeItemTooltip(el,b);
 }
 const tipSelector="[data-condition],[data-condition-effect],[data-exhaustion-level],button[data-do]";
 root.addEventListener("pointerover",e=>{const b=e.target.closest("[data-condition-effect]")??e.target.closest(tipSelector);if(!b||b===hover)return;const [op,id]=(b.dataset.do??"").split(":");if(["item","gearitem","useitem","activity","basicattack"].includes(op)&&a.items.get(id))b.setAttribute("title","");hide();hover=b;const s=serial;timer=setTimeout(()=>{if(serial===s&&b.isConnected)show(b);},350);});
 root.addEventListener("pointerout",e=>{if(hover&&!hover.contains(e.relatedTarget))hide();});
 root.addEventListener("focusin",e=>{const b=e.target.closest(tipSelector);if(b){hide();hover=b;show(b);}});
 root.addEventListener("focusout",hide);root.addEventListener("pointerdown",hide);root.addEventListener("dragstart",hide);root.addEventListener("scroll",hide,true);
}


import {mountCodex,paintCodex} from "./spellbook-codex.mjs";
const spellbooks=new Map(),preparing=new Set();
const poolsFor=a=>preparationPools(a,spellEntitlement);
async function togglePrepared(i){
 if(!i?.isOwner||!i.system.canPrepare||!i.system.level||i.system.prepared===2||preparing.has(i.actor.uuid))return;
 const a=i.actor;
 if(!spellOwner(i,poolsFor(a)))return;
 preparing.add(a.uuid);
 try{
  if(!i.system.prepared){
   const reason=restriction(i,spellOwner(i,poolsFor(a)));
   if(reason)return ui.notifications.warn(reason);
  }
  await i.update({"system.prepared":Number(!i.system.prepared)});
 }finally{preparing.delete(a.uuid);}
}
Hooks.on("preUpdateItem",(i,changes,options)=>{
 if(i.type!=="spell"||!i.actor||options?.isAdvancement||i.system.prepared||Number(changes["system.prepared"]??changes.system?.prepared)!==1)return;
 const reason=restriction(i,spellOwner(i,poolsFor(i.actor)));
 if(reason){ui.notifications.warn(reason);return false;}
});
Hooks.on("preCreateItem",(i,data,options)=>{
 if(i.type!=="spell"||!i.actor||options?.isAdvancement||i.system.prepared!==1)return;
 const pool=spellOwner(i,poolsFor(i.actor));
 if(pool&&(pool.used>=pool.limit||i.system.level>pool.max))i.updateSource({"system.prepared":0});
});
Hooks.on("dnd5e.preUseActivity",(activity,config)=>{
 const i=activity.item;
 if(i?.type!=="spell"||!i.actor||!i.system.level||i.system.prepared===2||config?.cause?.activity)return;
 const pool=spellOwner(i,poolsFor(i.actor));
 if(pool?.key==="wizard"&&i.system.properties?.has("ritual")&&i.system.level<=pool.max){
  // Casting an unprepared ritual uses no spell slot, so start with that box unticked.
  if(!i.system.prepared&&typeof config?.consume==="object")config.consume.spellSlot=false;
  return;
 }
 const reason=restriction(i,pool,true);
 if(reason){ui.notifications.warn(reason);return false;}
});
Hooks.on("dnd5e.preActivityConsumption",(activity,config)=>{
 const i=activity.item;
 if(i?.type!=="spell"||!i.actor||!i.system.properties?.has("ritual")||config?.cause?.activity||!(config?.consume===true||config?.consume?.spellSlot))return;
 const reason=restriction(i,spellOwner(i,poolsFor(i.actor)),true);
 if(reason){ui.notifications.warn(reason);return false;}
});
Hooks.once("init",()=>game.settings.register(ID,"spellbookLayout",{
 name:"Spellbook Layout",scope:"client",config:true,type:String,default:"codex",
 choices:{codex:"Arcane Codex",tactical:"Tactical Roster",classic:"Classic Grid"},
 onChange:()=>{for(const w of [...spellbooks.values()]){closeSpellbook(w.actor);openSpellbook(w.actor);}}
}));
function closeSpellbook(a){const w=spellbooks.get(a.uuid);if(w){w.root.remove();spellbooks.delete(a.uuid);}}
function toggleSpellbook(a){if(spellbooks.get(a.uuid)?.root.isConnected)return closeSpellbook(a);return openSpellbook(a);}
function wildShapePool(a){
 const item=a.items.find(i=>i.type==="feat"&&(i.system.identifier==="wild-shape"||/^wild shape$/i.test(i.name.trim())));
 if(!item)return null;
 const level=Number(a.classes?.druid?.system.levels);
 const uses=item.system.uses??{},max=level>=20?Infinity:Number(uses.max)||2;
 return {item,max,left:Math.max(0,max-(Number(uses.spent)||0))};
}
function wildShapeSlots(a){
 const pool=wildShapePool(a);
 if(!pool)return "";
 const {left,max}=pool;
 return '<div class="ccs-spell-slot"><small>Wild Shape</small><div>'+(max===Infinity?"∞":Array.from({length:Math.min(max,30)},(_,i)=>{
  const full=i<left,label=(full?"Spend":"Restore")+" one Wild Shape use";
  return '<button type="button" class="ccs-slot-toggle '+(full?"filled":"")+'" data-do="wildshape" data-slot-index="'+i+'" title="'+label+'" aria-label="'+label+'" aria-pressed="'+full+'"></button>';
 }).join(""))+'</div></div>';
}
function paintSpellbook(w){
 const a=w.actor,s=a.system,items=a.items.filter(i=>i.type==="spell"),q=w.search.trim().toLowerCase();
 w.pools=poolsFor(a);
 const prep=w.root.querySelector(".ccs-spell-prepared"),filter=w.root.querySelector(".sc-filter");
 prep.hidden=!!filter||!w.pools.size;
 if(filter)filter.hidden=!w.pools.size;
 if(!w.pools.size)w.prepared=false;
 const shown=items.filter(i=>(w.level==="all"||String(i.system.level)===w.level)&&(!w.prepared||!spellOwner(i,w.pools)||i.system.prepared>0)&&[i.name,label(CONFIG.DND5E.spellSchools?.[i.system.school]),i.system.method].some(v=>String(v??"").toLowerCase().includes(q))).sort((x,y)=>x.system.level-y.system.level||x.name.localeCompare(y.name));
 const slots=Object.entries(s.spells??{}).filter(([k,v])=>v&&Number(v.max)>0);
 w.root.querySelector(".ccs-spell-slots").innerHTML=wildShapeSlots(a)+slots.map(([k,v])=>'<div class="ccs-spell-slot"><small>'+esc(k==="pact"?"Pact":/^spell[1-9]$/.test(k)?"Level "+k.slice(5):k)+'</small><div>'+Array.from({length:Math.min(30,Number(v.max))},(_,i)=>'<button type="button" class="ccs-slot-toggle '+(i<Number(v.value)?"filled":"")+'" data-do="spellslot:'+esc(k)+'" data-slot-index="'+i+'" title="'+(i<Number(v.value)?"Spend one slot":"Restore one slot")+'" aria-label="'+(i<Number(v.value)?"Spend one slot":"Restore one slot")+'" aria-pressed="'+(i<Number(v.value))+'"></button>').join("")+'</div></div>').join("");
 w.root.querySelector(".ccs-spell-filters").innerHTML=[["all","All"],["0","Cantrips"],...Array.from({length:9},(_,i)=>[String(i+1),String(i+1)])].map(([k,n])=>btn("level:"+k,n,n,w.level===k?'class="selected"':"")).join("");
 w.root.querySelector(".ccs-spell-count").textContent=shown.length+" / "+items.length+" spells";
 const meter=w.root.querySelector(".ts-preparation");
 meter.innerHTML=[...w.pools.values()].map(p=>'<span class="'+(p.used>p.limit?"over":"")+'">'+esc(p.name)+' · Prepared <b>'+p.used+' / '+p.limit+'</b> · Max spell level '+p.max+'</span>').join("");
 meter.hidden=!w.pools.size;
 if(w.codex)return paintCodex(w,shown,items,{btn,esc,icon,label,abilityArtwork,isFavorite});
 w.root.querySelector(".ccs-bag-grid").innerHTML=shown.map(i=>{
 const t=i.system,canPrepare=!!spellOwner(i,w.pools);
 const school=label(CONFIG.DND5E.spellSchools?.[t.school]??t.school),tags=[t.level===0?"Cantrip":"Level "+t.level,school,t.properties?.has("ritual")?"Ritual":null,t.properties?.has("concentration")?"Concentration":null].filter(Boolean);
 return '<div class="ccs-bag-card ccs-spell-card '+(canPrepare&&t.prepared>0?"equipped":"")+'">'+btn("useitem:"+i.id,i.name,'<img src="'+esc(abilityArtwork(i))+'"><span>'+esc(i.name)+'</span>')+'<small class="ccs-spell-tags">'+esc(tags.join(" · "))+'</small><div class="ccs-bag-controls">'+(canPrepare?btn("prepare:"+i.id,t.prepared?"Unprepare":"Prepare",icon("check"),t.prepared?'class="selected"':""):"")+btn("item:"+i.id,"Spell Description",icon("book-open"))+btn("spellchat:"+i.id,"Display in Chat",icon("comment"))+btn("deleteitem:"+i.id,"Remove Spell",icon("trash"))+'</div></div>';
 }).join("")||'<div class="ccs-spell-empty">No spells found.</div>';
}
async function tacticalChoice(w,item,event){
 if(!item||w.spellPrompt||event.detail>1)return;
 w.spellPrompt=true;
 try{
  const choice=await sideChoice({window:{title:item.name},content:"",buttons:[
   {action:"cast",label:"Cast Spell",icon:"fas fa-wand-magic-sparkles"},
   {action:"details",label:"View Details",icon:"fas fa-book-open"}
  ],rejectClose:false,close:()=>null});
  const current=w.actor.items.get(item.id);
  if(!w.root.isConnected||current?.type!=="spell")return;
  if(choice==="cast")await useItemOptions(current,event,w);
  if(choice==="details")await showItemDescription(w.actor,current);
 }finally{w.spellPrompt=false;}
}
function openSpellbook(a){
 if(!a?.isOwner)return;
 let w=spellbooks.get(a.uuid);if(w?.root.isConnected){w.root.classList.remove("collapsed");raiseWindow(w.root);return;}
 const root=document.createElement("section");root.className="ccs-cs ccs-bag ccs-spellbook";
 root.innerHTML='<header><span>◆ SPELLBOOK · '+esc(a.name)+'</span><div>'+btn("minimize","Minimize",icon("minus"))+btn("close","Close",icon("xmark"))+'</div></header><div class="ccs-cs-main"><div class="ccs-spell-slots"></div><div class="ccs-bag-tools"><input type="search" placeholder="Search spells" aria-label="Search spells"><nav class="ccs-spell-filters"></nav><label class="ccs-spell-prepared"><input type="checkbox"> Prepared / available</label></div><div class="ts-preparation"></div><small class="ccs-spell-count"></small><div class="ccs-bag-grid"></div></div>';
 document.body.append(root);w={actor:a,root,level:"all",search:"",prepared:false,paint:()=>paintSpellbook(w)};w.layout=game.settings.get(ID,"spellbookLayout");w.codex=["codex","tactical"].includes(w.layout);
 if(w.codex)mountCodex(w);
 spellbooks.set(a.uuid,w);moveWindow(root);installDragDrop(w);paintSpellbook(w);registerWindow(root,"spellbook",{actor:a});
 root.querySelector('input[type=search]').addEventListener("input",e=>{w.search=e.target.value;w.folds?.clear();paintSpellbook(w);});
 root.querySelector('input[type=checkbox]').addEventListener("change",e=>{w.prepared=e.target.checked;paintSpellbook(w);});
 root.addEventListener("click",async e=>{const b=e.target.closest("button[data-do]");if(!b)return;const [op,k]=b.dataset.do.split(":");const i=a.items.get(k);try{switch(op){
 case "close":closeSpellbook(a);break;
 case "minimize":root.classList.toggle("collapsed");break;
 case "sortspell":w.dir=(w.column??1)===Number(k)?-(w.dir??1):1;w.column=Number(k);paintSpellbook(w);break;
 case "fold":w.folds.has(k)?w.folds.delete(k):w.folds.add(k);paintSpellbook(w);break;
 case "slotchoice":w.castKey=w.castKey===k?null:k;paintSpellbook(w);break;
 case "codexfav":if(i)await toggleFavorite(a,i);paintSpellbook(w);break;
 case "level":w.folds?.clear();w.level=k;paintSpellbook(w);break;
 case "wildshape":{
  const pool=wildShapePool(a);
  if(!pool||!a.isOwner||w.slotPending||!Number.isFinite(pool.max))break;
  const {item,max,left}=pool,spent=max-left+(Number(b.dataset.slotIndex)<left?1:-1);
  const patch={"system.uses.spent":Math.max(0,Math.min(max,spent))};
  if(!item.system.uses?.max)patch["system.uses.max"]=String(max);
  if(!item.system.uses?.recovery?.length)patch["system.uses.recovery"]=[{period:"sr",type:"recoverAll"}];
  w.slotPending=true;
  try{await item.update(patch);}finally{w.slotPending=false;if(w.root.isConnected)paintSpellbook(w);}
  break;
 }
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
 case "useitem":if(w.layout==="tactical")await tacticalChoice(w,i,e);else await useItemOptions(i,e,w);break;
 case "item":
  if(b.hasAttribute("data-choose")){
   if(w.layout!=="tactical"&&e.detail===2){await useItemOptions(i,e,w);break;}
   if(w.chosen!==k){
    w.chosen=k;w.castKey=null;
    const copy=root.querySelector(".codex-copy");if(copy)copy.scrollTop=0;
    w.keepList=true;try{paintSpellbook(w);}finally{w.keepList=false;}
   }
   if(w.layout==="tactical")await tacticalChoice(w,i,e);
  }else await showItemDescription(a,i);
  break;
 case "spellchat":await i?.displayCard();break;
 case "prepare":await togglePrepared(i);break;
 case "deleteitem":if(i&&await sideConfirm({window:{title:"Remove "+i.name},content:"<p>Remove "+esc(i.name)+"?</p>"}))await i.delete();break;
 }}catch(err){console.error(ID,err);ui.notifications.error(err.message);}});
}


const learnedSkillWindows=new Map();
function closeLearnedSkills(a){const w=learnedSkillWindows.get(a.uuid);if(w){w.root.remove();learnedSkillWindows.delete(a.uuid);}}
function paintLearnedSkills(w){
 const a=w.actor,q=w.search.trim().toLowerCase(),records=learnedSkills(a);
 const shown=records.filter(b=>b.name.toLowerCase().includes(q)).sort((a,b)=>a.name.localeCompare(b.name));
 w.root.querySelector(".ccs-spell-count").textContent=records.length+" / "+bookCapacity(a)+" learned Skill Books";
 w.root.querySelector(".ccs-bag-grid").innerHTML=shown.map(b=>{
 const i=b.item,tier=b.tier??i?.getFlag(ID,"bookTier"),desc=(b.inactive?"Inactive — requirements not met":"Learned")+(tier?" · "+tier.charAt(0).toUpperCase()+tier.slice(1):"");
 const content='<img'+rarityAttribute(tier??itemRarity(i,game.user.isGM))+' src="'+esc(i?.img??"icons/svg/book.svg")+'"><span>'+esc(b.name)+'</span>';
 return '<div class="ccs-bag-card ccs-learned-card '+(b.inactive?"inactive":"")+'">'+(i?btn("item:"+i.id,b.name,content):'<div class="ccs-learned-missing">'+content+'</div>')+'<small>'+esc(desc)+'</small><div class="ccs-bag-controls">'+(i?btn("item:"+i.id,"View Description",icon("book-open"))+(!b.inactive&&i.system.activities?.size?btn("useitem:"+i.id,"Use Skill",icon("dice-d20")):""):"")+'</div></div>';
 }).join("")||'<div class="ccs-spell-empty">'+(records.length?"No matching skills.":"No Skill Books learned.")+'</div>';
}
function toggleLearnedSkills(a){
 if(!a?.isOwner)return;
 if(learnedSkillWindows.get(a.uuid)?.root.isConnected)return closeLearnedSkills(a);
 const root=document.createElement("section");root.className="ccs-cs ccs-bag ccs-learned-skills";
 root.innerHTML='<header><span>◆ SKILLS · '+esc(a.name)+'</span><div>'+btn("minimize","Minimize",icon("minus"))+btn("close","Close",icon("xmark"))+'</div></header><div class="ccs-cs-main"><div class="ccs-bag-tools"><input type="search" placeholder="Search skills" aria-label="Search skills"></div><small class="ccs-spell-count"></small><div class="ccs-bag-grid"></div></div>';
 document.body.append(root);const w={actor:a,root,search:"",paint:()=>paintLearnedSkills(w)};learnedSkillWindows.set(a.uuid,w);moveWindow(root);installDragDrop(w);paintLearnedSkills(w);registerWindow(root,"skills",{actor:a});
 root.querySelector('input[type=search]').addEventListener("input",e=>{w.search=e.target.value;paintLearnedSkills(w);});
 root.addEventListener("click",async e=>{const b=e.target.closest("button[data-do]");if(!b)return;const [op,k]=b.dataset.do.split(":");const item=a.items.get(k);try{
 if(op==="close")closeLearnedSkills(a);else if(op==="minimize")root.classList.toggle("collapsed");else if(op==="item")item?.sheet.render(true);else if(op==="useitem"&&learnedSkills(a).some(b=>b.item?.id===k&&!b.inactive))await useItemOptions(item,e,w);
 }catch(err){console.error(ID,err);ui.notifications.error(err.message);}});
}

function inventoryRow(i,page){
 const s=i.system, canEquip="equipped" in s, canAttune=!!s.attunement, identified=game.user.isGM||s.identified!==false;
 const name=identified?i.name:(s.unidentified?.name||i.name);
 return '<div class="ccs-cs-inventory-row">'+btn("item:"+i.id,name,'<img'+rarityAttribute(itemRarity(i,game.user.isGM))+' src="'+esc(i.img)+'"><span>'+esc(name)+'</span>')+
 ("quantity" in s?'<input class="ccs-cs-quantity" data-quantity="'+esc(i.id)+'" type="number" min="0" step="1" value="'+esc(s.quantity)+'" title="Quantity">':"")+
 (canEquip?btn("equip:"+i.id,s.equipped?"Unequip":"Equip",icon("shirt"),s.equipped?'class="selected"':""):"")+
 (canAttune&&identified?btn("attune:"+i.id,s.attuned?"Unattune":"Attune",icon("link"),s.attuned?'class="selected"':""):"")+
 (s.activities?.size||rawFoodItem(i)?btn("useitem:"+i.id,rawFoodItem(i)?"Eat Raw":"Use "+name,icon("dice-d20")):"")+
 btn("deleteitem:"+i.id,"Remove "+name,icon("trash"))+'</div>';
}
function inventorySlotTarget(target){const slot=target.closest("[data-inventory-slot]");return slot?Number(slot.dataset.inventorySlot):null;}
async function dropOnCharacter(w,event){
 const a=w.actor;if(!a.isOwner)return;
 const stored=readStorageDrag(event,BANK_DRAG_MIME);
 if(stored){if((!w.root.classList.contains("ts-inventory-window")&&!event.target.closest("[data-potion-belt-drop]"))||stored.actor!==a.uuid)throw Error("Drop the bank item into the inventory of the character accessing the bank.");const target=inventoryDropDestination(w,inventoryView(a),event.target);if(!target)throw Error("Drop onto a prepared or packed bag.");await bankWithdraw(a,stored.key,target);(w.paint??(()=>paint(w)))();return;}
 // Inventory moves use the explicit local item ID rather than round-tripping a
 // Foundry drag payload through compendium/document resolution.
 const local=readStorageDrag(event,INVENTORY_DRAG_MIME);
 if(local?.actor===a.uuid&&typeof local.key==="string"&&(w.root.classList.contains("ts-inventory-window")||event.target.closest("[data-potion-belt-drop]"))){
  const item=a.items.get(local.key);if(!item)throw Error("Item unavailable.");
  if(event.target.closest(".ts-inv-base-bag")&&isBackpackReplacement(item)){await replacePrimaryBackpack(a,item.id);await selectBagInventory(w,"prepared");return;}
  if(event.target.closest("[data-bag-equip-slot]")){await equipStorageBag(a,item.id,Number(event.target.closest("[data-bag-equip-slot]").dataset.bagEquipSlot));selectBagInventory(w,item.id);return;}
  const destination=inventoryDropDestination(w,inventoryView(a),event.target);
  if(destination){if(destination===POTION_BELT_KEY&&!isPotion(item))throw Error("Only potions can be placed on the potion belt.");await moveInventory(a,item.id,destination,()=>{(w.paint??(()=>paintBag(w)))();},inventorySlotTarget(event.target),event.target.closest("[data-storage-id]")?.dataset.storageId??null);return;}
 }
 let data=foundry.applications.ux.TextEditor.implementation.getDragEventData(event);
 if(data.type==="TheSystemAction"&&data.native?.type==="Item")data=data.native;
 if(data.type!=="Item")return;
 const item=await Item.implementation.fromDropData(data);if(!item)return;if(event.target.closest("[data-potion-belt-drop]")){if(item.parent?.uuid!==a.uuid)throw Error("Add the potion to this character first.");if(!isPotion(item))throw Error("Only potions can be placed on the potion belt.");await moveInventory(a,item.id,POTION_BELT_KEY,()=>{(w.paint??(()=>paint(w)))();},inventorySlotTarget(event.target),event.target.closest("[data-storage-id]")?.dataset.storageId??null);return;}const slot=event.target.closest("[data-gear-slot]")?.dataset.gearSlot;if(item.parent?.uuid===a.uuid){if(event.target.closest(".ts-inv-base-bag")&&isBackpackReplacement(item)){await replacePrimaryBackpack(a,item.id);await selectBagInventory(w,"prepared");return;}const bagSlot=event.target.closest("[data-bag-equip-slot]");if(bagSlot&&w.root.classList.contains("ccs-bag")){await equipStorageBag(a,item.id,Number(bagSlot.dataset.bagEquipSlot));selectBagInventory(w,item.id);return;}if(slot)await equipToSlot(a,item,slot);else if(w.root.classList.contains("ccs-bag")){const view=inventoryView(a),target=w.root.classList.contains("ts-inventory-window")?inventoryDropDestination(w,view,event.target):null;if(target)await moveInventory(a,item.id,target,()=>paintBag(w),inventorySlotTarget(event.target),event.target.closest("[data-storage-id]")?.dataset.storageId??null);}return;}
 // Delegate to the system's own item-drop implementation for advancement, containers and stacking.
 if(event.target.closest("[data-bag-equip-slot]"))throw Error("Add the bag to your prepared inventory before equipping it.");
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
 const parts=shortcutParts(action);if(!parts)throw Error("Invalid or obsolete shortcut. Drag the action onto the hotbar again.");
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
 if(op==="forage"){if(activeShell(a))throw Error("Emerge from Shell Defense before taking another action.");return game.modules.get(ID).api.useForaging(a,k);}
 if(op==="rule")return basicAction(w,k,event);
 if(op==="announce")return announce(a,k,actionText[k]??k);
 const item=a.items.get(k);if(!item?.isOwner)throw Error("This item or ability is no longer available.");
 if(op==="activity"||op==="basicattack"){
  requirePrepared(item);if(op==="activity"&&item.getFlag(ID,"professionAbility")==="harvest")return game.modules.get(ID).api.harvestTarget(a);
  const activity=item.system.activities?.get(i);if(!activity?.use)throw Error("This activity is no longer available. Drag it onto the hotbar again.");
  return activity.use({event});
 }
 if(op==="useitem"||(op==="item"&&item.type==="spell"))return useItemOptions(item,event,w);
 if(op==="gearitem")return gearMenu(item,event);
 if(op==="item")return showItemDescription(a,item);
}
async function runShortcut(actorUuid,action){return runActorShortcut(await fromUuid(actorUuid),action);}
Hooks.once("ready",()=>{const m=game.modules.get(ID);m.api??={};m.api.runShortcut=async(...args)=>{try{return await runShortcut(...args);}catch(e){console.error(ID,e);ui.notifications.error(e.message);}};m.api.openCharacter=openCharacter;m.api.openBag=openBag;m.api.openSpellbook=openSpellbook;m.api.raiseWindow=raiseWindow;});
function hotbarSpell(node){
 const slot=Number(node.dataset.slot??node.closest("[data-slot]")?.dataset.slot);
 const id=node.dataset.macroId||node.querySelector("[data-macro-id]")?.dataset.macroId||game.user.hotbar?.[slot];
 const macro=game.macros.get(id);
 const shortcut=macro?.getFlag(ID,"shortcut");
 if(!shortcut||macro.canExecute===false)return;
 const [op,key]=shortcutParts(shortcut.action)??[];
 if(!["item","useitem","activity"].includes(op))return;
 const actor=fromUuidSync(shortcut.actorUuid),item=actor?.items?.get(key);
 if(actor?.isOwner&&item?.type==="spell")return item;
}
const boundHotbars=new WeakSet();
Hooks.on("renderHotbar",(_app,root)=>{
 if(!root?.addEventListener||boundHotbars.has(root))return;
 boundHotbars.add(root);
 let hover,timer;
 const hide=()=>{
  clearTimeout(timer);hover=null;
  if(activeTooltip?.owner===root){activeTooltip.el.remove();activeTooltip=null;}
 };
 root.addEventListener("pointerover",e=>{
  const node=e.target.closest("[data-macro-id],[data-slot]");
  if(!node||node===hover)return;
  hide();hover=node;
  timer=setTimeout(()=>{
   if(!node.isConnected||node!==hover)return;
   const item=hotbarSpell(node);if(!item)return;
   const el=renderItemTooltip({item,a:item.actor,visible:true,title:item.name,desc:item.system.description?.value,activity:item.system.activities?.contents?.[0]});
   game.tooltip?.deactivate?.();activeTooltip?.el.remove();
   node.ownerDocument.body.append(el);activeTooltip={el,owner:root};placeItemTooltip(el,node);
  },350);
 });
 root.addEventListener("pointerout",e=>{if(hover&&!hover.contains(e.relatedTarget))hide();});
 for(const event of ["pointerdown","dragstart","pointerleave"])root.addEventListener(event,hide);
});
Hooks.on("hotbarDrop",(bar,data,slot)=>{
 if(data.type!=="TheSystemAction")return;
 (async()=>{
 const a=await fromUuid(data.actorUuid);if(!a?.isOwner||!draggableAction(data.action))throw Error("Invalid character shortcut.");
 const command=shortcutCommand(a.uuid,data.action);
 const legacy="game.modules.get("+JSON.stringify(ID)+").api.runShortcut("+JSON.stringify(a.uuid)+","+JSON.stringify(data.action)+")";
 const existing=game.macros.find(m=>m.isAuthor&&(m.command===command||m.command===legacy));
 const img=shortcutArtwork(data.action,data.img),patch={};
 if(existing&&existing.command!==command)patch.command=command;
 if(existing&&!existing.getFlag(ID,"shortcut"))patch["flags.the-system.shortcut"]={actorUuid:a.uuid,action:data.action};
 if(existing&&shortcutParts(data.action)?.[0]==="endturn"&&existing.img!==img)patch.img=img;
 const macro=existing?(Object.keys(patch).length?await existing.update(patch):existing):await Macro.create({name:data.name||"Character Action",type:"script",img,command,flags:{[ID]:{shortcut:{actorUuid:a.uuid,action:data.action}}}});
 if(macro)await game.user.assignHotbarMacro(macro,slot);
 })().catch(e=>{console.error(ID,e);ui.notifications.error(e.message);});
 return false;
});

let itemContext=null;
function closeItemContext(){if(!itemContext)return;itemContext.controller.abort();itemContext.menu.remove();itemContext=null;}
function favoriteId(a,i){return foundry.utils.buildRelativeUuid(i,a);}
function isFavorite(a,i){return !!a.system.hasFavorite?.(favoriteId(a,i));}
async function toggleFavorite(a,i){const id=favoriteId(a,i);if(a.system.hasFavorite(id))return a.system.removeFavorite(id);return a.system.addFavorite({type:"item",id});}
function favoriteStrip(a){
 const available=inventoryAvailabilityCheck(a),items=a.items.filter(i=>isFavorite(a,i)&&available(i)).sort((x,y)=>x.name.localeCompare(y.name));
 if(!items.length)return "";
 return '<div class="ccs-favorites-strip"><small>Favorites</small><div>'+items.map(i=>btn(i.type==="spell"||i.system.activities?.size?"useitem:"+i.id:"item:"+i.id,i.name,'<img'+rarityAttribute(itemRarity(i,game.user.isGM))+' src="'+esc(abilityArtwork(i))+'"><span>'+esc(i.name)+'</span>')).join("")+'</div></div>';
}
function itemContextTarget(a,target){
 const button=target.closest("button[data-do]")??target.closest(".ccs-bag-card,.ccs-cs-inventory-row,.ccs-gear-slot")?.querySelector("button[data-do]");
 if(!button)return null;
 const [op,id]=button.dataset.do.split(":");
 if(!["item","useitem","gearitem","activity","basicattack","equip","attune","prepare","deleteitem","spellchat"].includes(op))return null;
 const item=a.items.get(id);if(!item)return null;return {item,button};
}
function openItemSheet(a,item,edit=false){
 if(!game.user.isGM&&materialView(item,a))return showItemDescription(a,item);
 const native=getNativeSheet(a),mode=item.sheet.constructor.MODES?.[edit?"EDIT":"PLAY"]??(edit?1:0);
 return typeof native._openDocumentSheet==="function"?native._openDocumentSheet(item,{mode}):item.sheet.render({force:true});
}
function toggleInlineItem(w,item,button){
 const host=button.closest(".ccs-bag-card,.ccs-cs-inventory-row,.ccs-gear-slot")??button.parentElement;
 const previous=host.querySelector(':scope > .ccs-inline-description[data-item-id="'+CSS.escape(item.id)+'"]');
 if(previous){previous.remove();return;}
 const description=(game.user.isGM||item.system.identified!==false)?item.system.description?.value:item.system.unidentified?.description;
 const el=document.createElement("div");el.className="ccs-inline-description";el.dataset.itemId=item.id;
 const info=materialView(item,w.actor);if(info){el.innerHTML=materialInfoHTML(info,{heading:false});host.append(el);return;}
 const parsed=new DOMParser().parseFromString(String(description??""),"text/html");
 parsed.querySelectorAll("section.secret,.secret,script,style").forEach(n=>n.remove());
 el.textContent=parsed.body.textContent.trim()||"No description.";host.append(el);
}
// Conditions are actor effects, not inventory items. Never delete an item's
// permanent transferred effect when the player merely wants to end a condition.
function openConditionContext(w,event){
 const a=w.actor,row=event.target.closest("[data-condition-effect],[data-condition],[data-exhaustion-level]");
 if(w.page!=="conditions"||!row||!w.root.contains(row))return false;
 event.preventDefault();event.stopPropagation();closeItemContext();
 if(!a.isOwner)return true;
 const effectId=row.dataset.conditionEffect,status=row.dataset.condition,exhaustion=row.dataset.exhaustionLevel;
 const findEffect=()=>[...a.allApplicableEffects()].find(e=>e.uuid===effectId);
 const options=[];
 if(effectId){
  const effect=findEffect();
  if(!effect?.isOwner)return true;
  if(effect.parent?.documentName==="Actor"&&effect.parent.uuid===a.uuid){
   options.push({label:"Remove Condition / Effect",icon:"trash",run:async()=>{const current=findEffect();if(current?.isOwner&&current.parent?.uuid===a.uuid)await current.delete();}});
  }else if(effect.parent?.documentName==="Item"){
   options.push({label:effect.disabled?"Enable Source Effect":"Disable Source Effect",icon:effect.disabled?"toggle-on":"toggle-off",run:async()=>{const current=findEffect();if(current?.isOwner)await current.update({disabled:!current.disabled});}});
  }
 }else if(status){
  options.push({label:"Remove Condition",icon:"trash",run:async()=>{if(a.isOwner&&a.statuses?.has(status))await a.toggleStatusEffect(status,{active:false});}});
 }else if(exhaustion){
  options.push({label:"Remove One Level of Exhaustion",icon:"minus",run:async()=>{if(!a.isOwner)return;const level=Number(a.system.attributes.exhaustion??0);if(level>0)await a.update({"system.attributes.exhaustion":level-1});}});
 }
 if(!options.length)return true;
 const menu=document.createElement("div");menu.className="ccs-item-context";menu.setAttribute("role","menu");menu.style.zIndex="10000";
 const controller=new AbortController();itemContext={menu,controller};
 for(const option of options){
  const b=document.createElement("button");b.type="button";b.setAttribute("role","menuitem");
  const symbol=document.createElement("i");symbol.className="fa-solid fa-"+option.icon;b.append(symbol,document.createTextNode(option.label));
  b.addEventListener("click",async e=>{e.stopPropagation();closeItemContext();try{await option.run();refresh(a);}catch(err){console.error(ID,err);ui.notifications.error(err.message);}});menu.append(b);
 }
 const doc=w.root.ownerDocument,view=windowViewport(w.root);doc.body.append(menu);const rect=menu.getBoundingClientRect();menu.style.left=Math.max(4,Math.min(view.innerWidth-rect.width-4,event.clientX))+"px";menu.style.top=Math.max(4,Math.min(view.innerHeight-rect.height-4,event.clientY))+"px";
 doc.addEventListener("pointerdown",e=>{if(!menu.contains(e.target))closeItemContext();},{signal:controller.signal,capture:true});
 doc.addEventListener("keydown",e=>{if(e.key==="Escape")closeItemContext();},{signal:controller.signal});
 view.addEventListener("resize",closeItemContext,{signal:controller.signal});
 return true;
}
function installItemContext(w){
 const {root,actor:a}=w;
 root.addEventListener("contextmenu",event=>{
 if(event.defaultPrevented||event.target.closest(".ccs-gear-portrait"))return;
 if(openConditionContext(w,event))return;
 const target=itemContextTarget(a,event.target);if(!target)return;
 const {item,button}=target;
 event.preventDefault();event.stopPropagation();closeItemContext();
 const t=item.system,owned=a.isOwner&&item.isOwner&&!overflowItem(item),accessible=packedItemAccess(item),usable=inventoryAvailable(item),identified=game.user.isGM||t.identified!==false;
 const cache=item.getFlag(ID,"systemCache");
 const options=[];
 const add=(label,iconName,onClick,visible=true,group="standard")=>options.push({label,icon:"fa-solid fa-"+iconName,onClick,visible:()=>visible,group});
 if(w.layout==="tactical"&&item.type==="spell"){
  add("Cast Spell","wand-magic-sparkles",()=>useItemOptions(item,event,w),owned,"action");
  add("View Details","book-open",()=>showItemDescription(a,item));
 }else add("View Item","eye",()=>openItemSheet(a,item),!overflowItem(item));
 add("Edit","edit",()=>openItemSheet(a,item,true),!cache&&owned&&accessible&&(game.user.isGM||!item.getFlag(ID,"material")));
 add("Duplicate","copy",()=>item.clone({name:"Copy of "+item.name},{save:true,addSource:true}),!cache&&owned&&accessible&&item.canDuplicate!==false);
 if(root.classList.contains("ts-inventory-window")){
  add("Send to Guild Bank","landmark",()=>confirmBankDeposit(a,item),owned&&bankDepositAllowed(a,item),"action");
 }
 add("Drop Item","box-open",()=>game.modules.get(ID).api.dropItem(item),owned&&accessible&&!!game.modules.get(ID)?.api?.canDropItem?.(item),"action");
 add("Delete","trash",()=>item.deleteDialog({sheet:getNativeSheet(a)}),owned&&accessible&&item.canDelete!==false&&!(cache?.kind==="error"&&cache.contents?.length));
 if(cache)add("Open Cache","box-open",()=>useItemOptions(item,event,w),a.isOwner&&item.isOwner&&game.modules.get(ID)?.api?.canOpenSystemCache?.(item),"action");
 add("Display in Chat","message",()=>{const info=materialView(item,a);return info?ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:materialInfoHTML(info),...(game.user.isGM?{whisper:[game.user.id]}:{})}):item.displayCard();});
 if(isTorch(item))add(litTorch(item)?"Extinguish Torch":"Light Torch","fire",(e)=>useItemOptions(item,e,w),owned&&usable,"action");
 else if(item.type==="feat"&&t.activities?.size)add("Use Ability","dice-d20",(e)=>useItemOptions(item,e,w),owned,"action");
  else if(isSpellScroll(item)&&identified){
 add("Cast Spell Scroll","scroll",(e)=>castSpellScroll(item,e),owned&&usable,"action");
 add("Copy to Spellbook","book-open",()=>copyScrollToSpellbook(item),owned&&usable&&canOfferCopy(item),"action");
 }
 else if(item.type==="consumable"||item.getFlag(ID,"consumable")||rawFoodItem(item))add(rawFoodItem(item)?"Eat Raw":"Use Item","dice-d20",(e)=>useItemOptions(item,e,w),owned&&usable,"action");
 if(owned&&usable&&identified&&preparableFish(item))add("Prepare Fish","fish",()=>game.modules.get(ID).api.prepareFish(item),true,"action");
 if(item.type==="spell"&&!item.getFlag("dnd5e","cachedFor"))add("Create Scroll","scroll",async()=>{const data=await Item.implementation.createScrollFromSpell(item);if(data)await Item.implementation.create(data,{parent:a});},owned,"action");
 if(accessible&&t.quantity>1&&stackSize(item)>1)add("Split Stack","arrows-split-up-and-left",async()=>{
 const n=t.quantity===2?1:await sidePrompt({window:{title:"Split Stack"},content:'<label>Quantity <input name="quantity" type="number" min="1" max="'+(t.quantity-1)+'" value="1"></label>',ok:{callback:(e,b)=>Number(b.form.elements.quantity.value)}});
 if(Number.isInteger(n)&&n>0&&n<t.quantity)await splitInventoryStack(a,item.id,n,()=>{(w.paint??(()=>paint(w)))();});
 },owned,"action");
 if(a.concentration?.items?.has(item))add("Break Concentration","bolt",()=>a.endConcentration(item),owned,"state");
 if(isBackpackReplacement(item))add("Replace Primary Backpack ("+backpackCapacity(item)+" slots)","right-left",async()=>{await replacePrimaryBackpack(a,item.id);if(w.root.classList.contains("ccs-bag"))await selectBagInventory(w,"prepared");else (w.paint??(()=>paint(w)))();},owned&&(usable||packedTransferAccess(a)&&inventoryView(a).where.get(item.id)===PACKED_KEY),"state");
 if(isStorageBag(item)&&!isPrimaryBackpack(item)&&!isEquippedStorageBag(item))add("Equip Bag","bag-shopping",async()=>{const key=await equipStorageBag(a,item.id);if(w.root.classList.contains("ccs-bag"))selectBagInventory(w,key);},owned&&usable,"state");
 else if(!isTorch(item)&&"equipped" in t&&!isStorageBag(item))add(t.equipped?"Unequip":"Equip","shield-halved",()=>toggleEquip(a,item),owned&&usable,"state");
 if(identified&&t.attunement)add(t.attuned?"Unattune":"Attune","sun",()=>toggleAttune(a,item),owned&&usable,"state");
 if(item.hasRecharge)add(item.isOnCooldown?"Charge":"Expend Charge","bolt",()=>item.update({"system.uses.spent":1-t.uses.spent}),owned,"state");
 if(item.type==="spell"&&spellOwner(item,poolsFor(a)))add(t.prepared?"Unprepare":"Prepare","sun",()=>togglePrepared(item),owned,"state");
 if("identified" in t&&!t.identified)add("Identify","magnifying-glass",()=>item.update({"system.identified":true}),owned,"state");
 if(typeof a.system.addFavorite==="function")add(isFavorite(a,item)?"Remove Favorite":"Favorite","bookmark",()=>toggleFavorite(a,item),owned,"state");
 if(item.type!=="spell"&&!root.classList.contains("ts-inventory-window"))add("Expand / Collapse","expand",()=>toggleInlineItem(w,item,button),true,"collapsible");
 // The stock dnd5e context hook allows installed modules to append actions
 // (including spellwrought tattoo creation when supplied by an add-on).
 Hooks.callAll("dnd5e.getItemContextOptions",item,options);
 const menu=document.createElement("div");menu.className="ccs-item-context";menu.setAttribute("role","menu");menu.style.zIndex="10000";
 button.dataset.itemId=item.id;const controller=new AbortController();itemContext={menu,controller};
 let previousGroup=null;
 for(const o of options){
 try{if(o.visible===false||typeof o.visible==="function"&&!o.visible())continue;}catch(err){console.warn(ID,"Context option visibility",err);continue;}
 if(typeof o.onClick!=="function"&&typeof o.callback!=="function")continue;
 if(previousGroup!==null&&o.group&&o.group!==previousGroup){const hr=document.createElement("hr");menu.append(hr);}previousGroup=o.group??"standard";
 const b=document.createElement("button");b.type="button";b.setAttribute("role","menuitem");
 const symbol=document.createElement("i");symbol.className=/^[\w -]+$/.test(String(o.icon??""))?String(o.icon):"fa-solid fa-circle";b.append(symbol,document.createTextNode(game.i18n.localize(o.label??o.name??"Action")));
 b.addEventListener("click",async e=>{e.stopPropagation();closeItemContext();try{if(o.onClick)await o.onClick(e,button);else await o.callback(button);}catch(err){console.error(ID,err);ui.notifications.error(err.message);}});menu.append(b);
 }
 const doc=w.root.ownerDocument,view=windowViewport(w.root);doc.body.append(menu);const rect=menu.getBoundingClientRect();menu.style.left=Math.max(4,Math.min(view.innerWidth-rect.width-4,event.clientX))+"px";menu.style.top=Math.max(4,Math.min(view.innerHeight-rect.height-4,event.clientY))+"px";
 doc.addEventListener("pointerdown",e=>{if(!menu.contains(e.target))closeItemContext();},{signal:controller.signal,capture:true});
 doc.addEventListener("keydown",e=>{if(e.key==="Escape")closeItemContext();},{signal:controller.signal});
 view.addEventListener("resize",closeItemContext,{signal:controller.signal});
 });
}

// HTML dragover events can arrive only a few times a second. Animate the
// scroll independently while the pointer remains in an edge zone, then
// stop on leave, drop, dragend, window blur or stale drag input.
function installInventoryDragScroll(w){
 const root=w.root;if(!root.classList.contains("ts-inventory-window"))return;
 let frame=null,viewport=null,lastEvent=0,lastFrame=0,velocity=0,grid=null,hovered=null,point=null,cleanup=null;
 const highlight=target=>{hovered=highlightInventoryDragSlot(root,target,hovered);};
 const stop=()=>{
  if(frame!==null)viewport?.cancelAnimationFrame(frame);
  frame=null;lastFrame=0;velocity=0;grid=null;point=null;highlight(null);
  cleanup?.abort();cleanup=null;root.classList.remove("ccs-cs-drop");
 };
 const step=now=>{
  frame=null;
  if(!root.isConnected||!grid?.isConnected||Date.now()-lastEvent>1000){stop();return;}
  const elapsed=lastFrame?Math.min(50,now-lastFrame):16;lastFrame=now;
  if(velocity){
   const before=grid.scrollTop,next=Math.max(0,Math.min(grid.scrollHeight-grid.clientHeight,before+velocity*elapsed/1000));
   grid.scrollTop=next;
   if(grid.scrollTop!==before&&point)highlight(root.ownerDocument.elementFromPoint(point.x,point.y));
  }
  if(point&&!hovered?.isConnected)highlight(root.ownerDocument.elementFromPoint(point.x,point.y));
  frame=viewport.requestAnimationFrame(step);
 };
 root.addEventListener("dragover",e=>{
  const types=Array.from(e.dataTransfer?.types??[]);
  if(!types.includes(INVENTORY_DRAG_MIME)&&!types.includes(BANK_DRAG_MIME)){stop();return;}
  const target=root.querySelector(".ccs-cs-main > .ccs-bag-grid");
  if(!target||target.hidden){stop();return;}
  const bounds=root.getBoundingClientRect();
  if(e.clientX<bounds.left||e.clientX>bounds.right||e.clientY<bounds.top||e.clientY>bounds.bottom){stop();return;}
  if(w.selectedItem)dismissInventoryActions(w);
  grid=target;point={x:e.clientX,y:e.clientY};lastEvent=Date.now();viewport=windowViewport(root);
  highlight(e.target);
  const r=target.getBoundingClientRect();
  velocity=target.scrollHeight>target.clientHeight?inventoryDragScrollVelocity(e.clientY,r.top,r.bottom):0;
  if(!cleanup){
   cleanup=new AbortController();
   const options={capture:true,signal:cleanup.signal};
   root.ownerDocument.addEventListener("drop",stop,options);
   root.ownerDocument.addEventListener("dragend",stop,options);
   viewport.addEventListener("blur",stop,{signal:cleanup.signal});
  }
  if(frame===null)frame=viewport.requestAnimationFrame(step);
 });
 root.addEventListener("dragleave",e=>{
  if(!root.contains(e.relatedTarget)){
   const r=root.getBoundingClientRect();
   if(e.relatedTarget||e.clientX<=r.left||e.clientX>=r.right||e.clientY<=r.top||e.clientY>=r.bottom)stop();
  }
 });
 root.addEventListener("drop",stop,true);root.addEventListener("dragend",stop,true);
 root.addEventListener("pointerdown",stop,true);
}
function installDragDrop(w){
 const {root,actor:a}=w;if(!w.codex||w.root.classList.contains("ts-compact"))installItemTips(w);installItemContext(w);installInventoryDragScroll(w);
 root.addEventListener("dragstart",e=>{
 const b=e.target.closest("button[data-do]");if(!b||!draggableAction(b.dataset.do))return;
 const [op,k,i]=b.dataset.do.split(":");const item=a.items.get(k),activity=item?.system.activities?.get?.(i);
 const inventoryDrag=item&&(root.classList.contains("ts-inventory-window")&&op==="item"||b.closest("[data-potion-belt-drop]"));
 // Register the local drag before constructing optional shortcut data. Plain
 // inventory materials need no native activity or Foundry drag document.
 if(inventoryDrag&&e.dataTransfer){e.stopPropagation();e.dataTransfer.setData(INVENTORY_DRAG_MIME,JSON.stringify({actor:a.uuid,key:item.id}));e.dataTransfer.effectAllowed="copyMove";}
 const native=(["item","gearitem","useitem"].includes(op)&&item)?item.toDragData?.():null;
 const action=op==="item"&&item?.type==="spell"?"useitem:"+item.id:b.dataset.do;
 const data=shortcutDragData(a,action,b.getAttribute("aria-label")||b.title||b.textContent.trim(),b.querySelector("img")?.getAttribute("src")||(item?abilityArtwork(item,activity):null),native);
 if(!data||!e.dataTransfer)return;e.stopPropagation();e.dataTransfer.setData("text/plain",JSON.stringify(data));if(!inventoryDrag)e.dataTransfer.effectAllowed="copy";
 });
 root.addEventListener("dragover",e=>{const types=Array.from(e.dataTransfer?.types??[]),bank=types.includes(BANK_DRAG_MIME);if(bank&&((!root.classList.contains("ts-inventory-window")&&!e.target.closest("[data-potion-belt-drop]"))||!atGuildBank(a)||!inventoryDropDestination(w,inventoryView(a),e.target)))return;e.preventDefault();e.dataTransfer.dropEffect=bank||types.includes(INVENTORY_DRAG_MIME)?"move":"copy";root.classList.add("ccs-cs-drop");});
 root.addEventListener("dragleave",e=>{if(!root.contains(e.relatedTarget))root.classList.remove("ccs-cs-drop");});
 root.addEventListener("drop",e=>{e.preventDefault();e.stopPropagation();root.classList.remove("ccs-cs-drop");dropOnCharacter(w,e).catch(err=>{console.error(ID,err);ui.notifications.error(err.message);});});
 root.addEventListener("change",async e=>{const input=e.target.closest("[data-quantity],[data-currency],[data-hp],[data-xp]");if(!input)return;const value=Number(input.value);if(!Number.isFinite(value)||value<0||!Number.isInteger(value)){(w.paint??(()=>paint(w)))();return;}try{
 if(input.dataset.quantity)await a.items.get(input.dataset.quantity)?.update({"system.quantity":value});
 else if(input.dataset.currency)await a.update({["system.currency."+input.dataset.currency]:value});
 else if(input.hasAttribute("data-hp"))await a.update({"system.attributes.hp.value":Math.min(value,a.system.attributes.hp.max)});
 else if(input.hasAttribute("data-xp"))await a.update({"system.details.xp.value":value});
 }catch(err){ui.notifications.error(err.message);(w.paint??(()=>paint(w)))();}});
}

function effectsPanel(a){
 const effects=[...a.allApplicableEffects()];
 return '<div class="ccs-effects">'+effects.map(e=>'<div class="ccs-effect-row" tabindex="0" data-condition-effect="'+esc(e.uuid)+'"><img src="'+esc(e.img||"icons/svg/aura.svg")+'"><span>'+esc(e.name)+'</span>'+btn("effecttoggle:"+encodeURIComponent(e.uuid),e.disabled?"Enable effect":"Disable effect",icon(e.disabled?"toggle-off":"toggle-on"),e.disabled?'':'class="selected"')+'</div>').join("")+'</div>';
}

const featureGroups=["Skills","Metamagic","Feats","Class & Subclass Features","Ancestry & Background Features","Other Abilities"];
function passiveFeatureGroup(item){
 const type=item.system.type?.value,subtype=item.system.type?.subtype,group=item.getFlag(ID,"choiceGroup");
 const name=String(item.name??"").trim();
 if(subtype==="metamagic"||group==="metamagic"||/^metamagic\s*[:–—-]/i.test(name))return "Metamagic";
 if(type==="feat")return "Feats";
 if(type==="race"||type==="background")return "Ancestry & Background Features";
 const source=String(item.getFlag(ID,"progressionSource")??"");
 if(type==="class"||/^(class|ascension):/.test(source))return "Class & Subclass Features";
 if(!type)return "Feats";
 return "Other Abilities";
}
// Short labels are presentation only: item and activity names and IDs stay intact.
function compactAbilityLabel(item,activity){
 const clean=s=>String(s??"").replace(/^(?:(?:Fighting Style|Metamagic|Combat Maneuver|Maneuver|Eldritch Invocation)\s*:\s*)+/i,"").trim();
 const base=clean(item?.name),action=clean(activity?.name),key=s=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
 const p=key(base),a=key(action);
 const generic=new Set(["use","apply","cast","heal","save","attack","damage","check","utility","enchant","summon","teleport","transform","inspire"]);
 if(!action||a===p||generic.has(a))return base||action;
 if(p&&a.includes(p))return action;
 if(a&&p.includes(a))return base;
 return base?base+" — "+action:action;
}

function passiveFeaturePanel(a){
 const groups=new Map(featureGroups.map(n=>[n,[]]));
 const books=new Map(learnedSkills(a).filter(b=>b.item).map(b=>[b.item.id,b]));
 for(const {item} of activities(a,"passive"))groups.get(books.has(item.id)?"Skills":passiveFeatureGroup(item)).push(item);
 return '<section class="ccs-feature-group"><h3>Combat Controls</h3><div class="ccs-cs-activities">'+btn("endturn:roll","End Turn",'<img src="'+esc(END_TURN_ICON)+'" alt=""><span>End Turn</span>')+'</div></section>'+([...groups].filter(([,items])=>items.length).map(([name,items])=>{
 const cards=items.sort((a,b)=>a.name.localeCompare(b.name)).map(item=>{const b=books.get(item.id);return btn("item:"+item.id,item.name+(b?.inactive?" — Inactive":""),'<img src="'+esc(abilityArtwork(item))+'"><span>'+esc(compactAbilityLabel(item))+'</span>')+(b&&!b.inactive&&item.system.activities?.size?btn("useitem:"+item.id,"Use "+item.name,'<span>Use</span>'):"");}).join("");
 return '<section class="ccs-feature-group"><h3>'+esc(name)+(name==="Skills"?' <small>'+books.size+' / '+bookCapacity(a)+'</small>':"")+'</h3><div class="ccs-cs-activities">'+cards+'</div></section>';
 }).join("")||'<div class="ccs-feature-empty">No learned features or feats.</div>');
}

function gatheringActionCards(a){return (game.modules.get(ID)?.api?.gatheringActions?.(a)??[]).map(r=>btn(r.action,"Search Area · Nature check · One dungeon-turn action",'<img src="'+esc(r.img)+'" alt=""><span>'+esc(r.name)+'</span>')).join("");}
function body(a,page){const s=a.system,attr=s.attributes,c=CONFIG.DND5E;
 if(page==="passive")return passiveFeaturePanel(a);
 if(page==="skills"){return '<div class="ccs-cs-skills">'+Object.entries(s.skills??{}).sort((a,b)=>label(c.skills[a[0]]).localeCompare(label(c.skills[b[0]]))).map(([k,v])=>btn("skill:"+k,label(c.skills[k])+(Number(v.value)>=2?" (Expertise)":Number(v.value)>=1?" (Proficient)":""),'<span class="'+(v.value?"trained":"")+'">'+'<i aria-hidden="true" class="ccs-skill-proficiency '+skillProficiencyClass(v.value)+'"></i> '+esc(label(c.skills[k]))+'</span><b>'+sign(v.total??v.mod)+'</b>')).join("")+'</div><div class="ccs-cs-traits">'+[["Armor",trait(s.traits?.armorProf,c.armorProficiencies)],["Weapons",trait(s.traits?.weaponProf,c.weaponProficiencies)],["Tools",Object.entries(s.tools??{}).filter(([,v])=>v.value).map(([k,v])=>label(v.label??c.toolProficiencies?.[k]??k)).join(", ")||"—"]].map(([k,v])=>'<div><small>'+k+'</small> '+esc(v)+'</div>').join("")+'</div>';}
 if(page==="conditions"){return effectsPanel(a)+'<div class="ccs-cs-traits">'+Array.from(a.statuses??[]).map(x=>'<div tabindex="0" data-condition="'+esc(x)+'">'+esc(label(CONFIG.statusEffects.find(e=>e.id===x)?.name??x))+'</div>').join("")+exhaustionEffects().slice(0,attr.exhaustion??0).map((x,i)=>'<div tabindex="0" data-exhaustion-level="'+(i+1)+'">'+esc(x)+'</div>').join("")+[["Resistances","dr"],["Immunities","di"],["Vulnerabilities","dv"]].map(([n,k])=>'<div><small>'+n+'</small> '+esc(trait(s.traits?.[k],c.damageTypes))+'</div>').join("")+'</div>';}
 if(page==="equipment"||page==="inventory")return paperDoll(a);
 if(page==="spells"){
 const items=a.items.filter(i=>i.type==="spell");
 const att=attr.attunement??{};
 const currency=page==="inventory"?'<div class="ccs-cs-money">'+Object.entries(s.currency??{}).map(([k,v])=>'<label>'+esc(k.toUpperCase())+' <input type="number" min="0" step="1" data-currency="'+esc(k)+'" value="'+esc(v)+'"></label>').join("")+'</div>':"";
 const slots=page==="spells"?'<div class="ccs-cs-traits">'+Object.entries(s.spells??{}).filter(([,v])=>v.max>0).map(([k,v])=>'<div>'+esc(k)+' '+esc(v.value)+' / '+esc(v.max)+'</div>').join("")+'</div>':'<div class="ccs-cs-traits"><small>Attunement</small> '+esc(att.value??0)+' / '+esc(att.max??3)+'</div>';
 return currency+slots+'<div class="ccs-cs-items">'+items.map(i=>inventoryRow(i,page)).join("")+'</div>';
 }
 if(page==="profile")return '<div class="ccs-cs-traits"><div>'+esc(s.details?.background?.name??a.items.find(i=>i.type==="background")?.name??"")+'</div>'+originProfile(a,a.id)+btn("native","Edit character profile","Edit Profile")+'</div>';
 return '<div class="ccs-cs-activities">'+(page==="action"?gatheringActionCards(a):"")+(universal[page]??[]).map(n=>btn("rule:"+n,n,'<img src="'+esc(basicActionArtwork(n))+'" alt=""><span>'+esc(n)+'</span>')).join("")+((page==="action"&&!activeShell(a)||page==="bonus"&&activeShell(a))&&a.items.some(shellFeature)?btn("useitem:"+a.items.find(shellFeature).id,activeShell(a)?"Emerge from Shell (Bonus Action)":"Shell Defense (Action)",'<img src="'+esc(a.items.find(shellFeature).img)+'"><span>'+(activeShell(a)?"Emerge from Shell":"Shell Defense")+'</span>'):"")+(page==="action"&&a.type==="character"&&!activities(a,"action").some(({item})=>item.getFlag(ID,"professionAbility")==="harvest")?btn("rule:Harvest","Harvest targeted defeated enemy",'<img src="icons/svg/item-bag.svg" alt=""><span>Harvest</span>'):"")+activities(a,page).filter(({item})=>!shellFeature(item)).map(({item,activity})=>btn(activity?"activity:"+item.id+":"+activity.id:"item:"+item.id,activity?.name&&activity.name!==item.name?item.name+" — "+activity.name:item.name,'<img src="'+esc(abilityArtwork(item,activity))+'"><span>'+esc(compactAbilityLabel(item,activity))+'</span>')).join("")+'</div>';
}

const nativeSheets=new WeakMap();
function getNativeSheet(a){let sheet=nativeSheets.get(a);if(!sheet){const C=dnd5e.applications.actor.CharacterActorSheet;sheet=new C({document:a});nativeSheets.set(a,sheet);}return sheet;}
async function sheetOptions(a){
 const choice=await sideChoice({window:{title:"Character Sheet Options"},content:"",buttons:[...(game.user.isGM?[{action:"native",label:"Open Original Sheet",icon:"fas fa-book-open"}]:[]),...(a.isOwner||game.user.isGM?[{action:"edit",label:"Edit Character",icon:"fas fa-pen-to-square"}]:[]),{action:"settings",label:"Module Settings",icon:"fas fa-gear"}],close:()=>null});
 if(choice==="native"&&game.user.isGM)return showNative(a);
 if(choice==="edit")return editCharacter(a);
 if(choice==="settings"){const app=new foundry.applications.settings.SettingsConfig({initialCategory:ID});await app.render({force:true});const category=app.element?.querySelector(`[data-category="${ID}"]`);if(category)category.click();app.bringToFront?.();return app;}
}
async function showNative(a,tab){const sheet=getNativeSheet(a);await sheet.render({force:true});if(tab){const nav=sheet.element?.querySelector(`[data-action="tab"][data-tab="${tab}"],nav [data-tab="${tab}"]`);if(nav)nav.click();}return sheet;}
function systemLevelButton(a){return levelReady(a)?btn("levelup","Level Up Available",icon("arrow-up")):"";}
async function advanceCharacter(a){if(levelReady(a))return levelUpFighter(a);}
function registerCompactSheet(){
 const Base=dnd5e.applications.actor.CharacterActorSheet;
 class CompactCharacterSheet extends Base {
  render(options={},...args){
   if(!this.document?.isOwner)return super.render(options,...args);
   openCharacter(this.document);return this;
  }
  async close(options={}){const w=windows.get(this.document.uuid);if(w?.root.classList.contains("ccs-locked"))return this;if(w){w.root.remove();windows.delete(this.document.uuid);}return super.close(options);}
 }
 foundry.applications.apps.DocumentSheetConfig.registerSheet(Actor,ID,CompactCharacterSheet,{types:["character"],makeDefault:true,label:"The System"});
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
 const choice=await sideChoice({window:{title:"Equipment Portrait"},content:"",buttons,close:()=>null});
 if(!choice||!a.isOwner)return;
 if(choice==="reset")return a.unsetFlag(ID,"equipmentArt");
 if(choice==="browse")return pickArtwork(a,"equipment");
 if(choice==="edit")return editStandaloneArt(a,"equipment");
}
async function editCharacterArt(a){
 if(!a?.isOwner)return;
 const api=tokenizerAPI();
 const choice=await sideChoice({window:{title:"Character Artwork"},content:"",buttons:[{action:"avatar",label:"Avatar"},{action:"token",label:"Token"},{action:"equipment",label:"Equipment Portrait"}],close:()=>null});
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

function renderCharacter(w){const levelControl=w.root.querySelector(".ccs-system-level");if(levelControl)levelControl.innerHTML=systemLevelButton(w.actor);const a=w.actor,s=a.system,at=s.attributes,h=at.hp,x=s.details.xp??{},level=characterLevel(a),ancestry=a.items.find(i=>i.type==="race")?.name??"",cls=Object.values(a.classes??{}).map(i=>{const k=String(i.system.identifier??i.name).toLowerCase().replace(/[^a-z0-9]/g,"");const line=state(a)?.lines?.[k];if(!line)return esc(i.name);const display=skillLineDisplay(a,k,line.ascension);return '<span'+(display.pending?' class="ts-ascension-reserved" title="Subclass abilities unlock at rank '+display.required+'"':"")+'>'+esc(display.name)+'</span>';}).join(" / "),v=sense(a),ex=Number(at.exhaustion??0),death=at.death??{},speed=at.movement?.speeds?.walk??at.movement?.speed??at.movement?.walk??0;
 const showXP=game.settings.get(ID,"showXP");
 const progress=(value,max,min=0)=>Math.max(0,Math.min(100,100*(value-min)/Math.max(1,max-min)));
 const bar=(name,value,max,kind,min=0,temp=0)=>{
 const hp=kind==="hp",style=hp?game.settings.get(ID,"hpDisplayStyle"):"standard",shield=hpShield(value,max,hp?temp:0);
 let visual='<b style="width:'+progress(value,max,min)+'%"></b>'+(hp&&shield.width?'<i class="ccs-hp-shield" style="left:'+shield.left+'%;width:'+shield.width+'%"></i>':"");
 if(hp&&style==="hearts"){
 const count=Math.max(0,Math.ceil(Number(max)/10));
 visual=Array.from({length:count},(_,i)=>{
 const capacity=Math.max(0,Math.min(10,Number(max)-10*i)),filled=Math.max(0,Math.min(capacity,Number(value)-10*i));
 const absorb=heartShield(shield,i);
 return '<span class="ccs-hp-heart" title="'+filled+' / '+capacity+' HP" style="--hp-fill:'+filled*10+'%;--hp-capacity:'+capacity*10+'%"><i class="ccs-heart-fill"></i>'+(absorb.visible?'<i class="ccs-heart-shield" style="--shield-top:'+absorb.top+'%;--shield-bottom:'+absorb.bottom+'%"></i>':"")+'<i class="ccs-heart-outline"></i></span>';
 }).join("");
 }
 return '<div class="ccs-cs-bar '+kind+(hp?' ccs-hp-'+style:'')+'"><span>'+name+'</span><div'+(hp?' role="img" aria-label="'+esc(value)+' of '+esc(max)+' hit points, '+esc(shield.shield)+' temporary hit points"':'')+'>'+visual+'</div><span><input type="number" min="0" step="1" data-'+kind+' value="'+esc(value)+'"> / '+esc(max)+(hp&&shield.shield?' <span class="ccs-hp-temp" title="Temporary hit points — damage is absorbed before normal HP">['+esc(shield.shield)+']</span>':"")+'</span></div>';
 };
 const abilities=[["str","Strength","hand-fist"],["dex","Dexterity","person-running"],["con","Constitution","heart-pulse"],["int","Intelligence","brain"],["wis","Wisdom","eye"],["cha","Charisma","comments"]];
 const stats=abilities.map(([k,name,glyph])=>{const t=s.abilities[k]??{};const check=sign(t.check?.value??t.mod),save=sign(t.save?.value??t.mod);return '<div class="ccs-cs-stat"><div class="ccs-stat-value" title="'+esc(name)+'"><span class="ccs-stat-glyph" aria-label="'+esc(name)+'">'+icon(glyph)+'</span><strong>'+esc(t.value)+'</strong><small>'+sign(t.mod)+'</small></div><aside>'+btn("check:"+k,name+" check ("+check+")",icon(actionGlyph("check")))+btn("save:"+k,name+" saving throw ("+save+")",icon(actionGlyph("save")),(t.save?.prof?.multiplier??t.proficient)>=1?'class="trained"':"")+'</aside></div>';}).join("");
 const dots=(k)=>[1,2,3].map(i=>btn("death:"+k+":"+i,k+" "+i,"",'class="ccs-cs-dot '+k+((death[k]??0)>=i?" filled":"")+'"')).join("");
 w.root.classList.toggle("ccs-hide-xp",!showXP);
 w.root.querySelector(".ccs-cs-main").innerHTML='<div class="ccs-cs-top">'+btn("art","Edit avatar and token",'<img src="'+esc(a.img)+'" alt="">','class="ccs-cs-portrait ccs-portrait-edit"')+'<div class="ccs-cs-head"><div class="ccs-cs-identity"><div><h2>'+esc(a.name)+'</h2><small>Level '+level+' '+esc(ancestry)+' · '+cls+'</small><small class="ccs-cs-background">'+esc(a.items.find(i=>i.type==="background")?.name??"")+'</small></div>'+defenseGlyphs(a)+btn("inspiration",at.inspiration?"Spend Inspiration":"Grant Inspiration",icon("star"),'class="ccs-inspiration '+(at.inspiration?"selected":"")+'" aria-pressed="'+Boolean(at.inspiration)+'"')+'</div>'+bar("HP",h.value,h.max,"hp",0,h.temp)+(showXP?bar("XP",x.value??0,x.max??0,"xp",x.min??0):"")+'<div class="ccs-cs-summary"><div class="ccs-cs-stats">'+stats+'</div><div class="ccs-cs-trackers"><small>Death Saves</small><div class="ccs-cs-dots">'+dots("failure")+btn("deathroll","Roll Death Saving Throw",icon(actionGlyph("deathroll")),'class="ccs-death-roll"')+dots("success")+'</div><div class="ccs-cs-rests">'+btn("rest:short","Short Rest",icon(actionGlyph("rest","short")))+btn("rest:long","Long Rest",icon(actionGlyph("rest","long")))+'</div>'+walletSummary(a)+'</div><div class="ccs-fatigue-column" title="Exhaustion '+ex+' / 6"><small>'+icon("battery-quarter")+'</small><div class="ccs-cs-fatigue">'+[1,2,3,4,5,6].map(i=>btn("fatigue:"+i,"Exhaustion "+i+" · "+exhaustionEffects().slice(0,i).join("; "),"",'class="'+(ex>=i?"filled":"")+'" aria-pressed="'+(ex>=i)+'"')).join("")+'</div><small>'+ex+'/6</small></div><div class="ccs-cs-defense"><div class="ccs-cs-ac" title="Armor Class">'+icon("shield")+'<strong>'+esc(at.ac?.value??10)+'</strong></div>'+btn("initiative:roll","Roll Initiative ("+sign(at.init?.total??at.init?.mod??s.abilities.dex?.mod??0)+")",icon(actionGlyph("initiative"))+' <span>Init '+sign(at.init?.total??at.init?.mod??s.abilities.dex?.mod??0)+'</span>','class="ccs-cs-initiative"')+hitDicePanel(a)+'<div class="ccs-cs-senses"><span title="Movement">'+icon("shoe-prints")+' '+esc(speed)+' '+esc(at.movement?.units??"ft")+'</span><span title="'+esc(languages(a))+'">'+icon("comment")+'</span><span title="'+esc(v.title)+'">'+icon(v.icon)+'</span></div></div></div></div></div><nav class="ccs-cs-tabs">'+categories.map(([k,i,n])=>btn("page:"+k,n,icon(i),w.page===k?'class="selected"':"")).join("")+'</nav><section class="ccs-cs-content"><div class="ccs-cs-caption">'+esc(categories.find(t=>t[0]===w.page)?.[2]??w.page.charAt(0).toUpperCase()+w.page.slice(1))+(w.page==="skills"?' <small>Prof. '+sign(at.prof)+'</small>':"")+'</div>'+body(a,w.page)+'</section>'+favoriteStrip(a)+'<nav class="ccs-cs-footer">'+[["equipment","shirt","Equipment"],["bag","bag-shopping","Bag"],["spells","book-open","Spells"],["talents","sitemap","Progression"],["professions","hammer","Professions"],["quests","scroll","Quests"],["huntinglog","paw","Hunting Log"],["achievements","trophy","Achievements"],["profile","user","Profile"]].map(([k,i,n])=>btn(k==="bag"?"bag":k==="spells"?"spellbook":k==="learnedskills"?"learnedskills":k==="talents"?"talents":k==="professions"?"professions":k==="quests"?"quests":k==="huntinglog"?"huntinglog":k==="achievements"?"achievements":"page:"+k,n,icon(i)+"<small>"+n+"</small>",w.page===k?'class="selected"':"")).join("")+'</nav>';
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
 root.style.left=Math.max(0,Math.min(Math.max(0,innerWidth-b.width-0),left))/z+"px";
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
export function openCharacter(a){if(!a?.isOwner||a.type!=="character")return;if(windows.get(a.uuid)?.root.isConnected){const w=windows.get(a.uuid);w.root.classList.remove("collapsed");raiseWindow(w.root);return;}const root=document.createElement("section");root.className="ccs-cs ccs-character-window";root.innerHTML='<header><span>◆ CHARACTER</span><div>'+'<span class="ccs-system-level">'+systemLevelButton(a)+'</span>'+btn("sheetoptions","Character Sheet Options",icon("gear"))+btn("minimize","Minimize",icon("minus"))+btn("close","Close",icon("xmark"))+'</div></header><div class="ccs-cs-main"></div>';document.body.append(root);const w={actor:a,root,page:"skills"};windows.set(a.uuid,w);
 root.addEventListener("contextmenu",async e=>{if(!e.target.closest(".ccs-gear-portrait"))return;e.preventDefault();e.stopPropagation();try{await editEquipmentArt(a);}catch(err){console.error(ID,err);ui.notifications.error(err.message);}});
 const header=root.querySelector("header");

 function dragCharacter(e){
 if(e.button!==0||root.classList.contains("ccs-locked")||e.target.closest("button"))return;
 e.preventDefault();
 const rect=root.getBoundingClientRect(),dx=e.clientX-rect.left,dy=e.clientY-rect.top,handle=e.currentTarget;
 handle.setPointerCapture(e.pointerId);
 const move=e=>{const z=Number(root.style.zoom)||1,b=root.getBoundingClientRect(),extra=0;root.style.left=Math.max(0,Math.min(Math.max(0,innerWidth-b.width-extra),e.clientX-dx))/z+"px";root.style.top=Math.max(0,Math.min(Math.max(0,innerHeight-b.height),e.clientY-dy))/z+"px";};
 handle.addEventListener("pointermove",move);handle.addEventListener("lostpointercapture",()=>handle.removeEventListener("pointermove",move),{once:true});
 }
 header.addEventListener("pointerdown",dragCharacter);



 root.addEventListener("click",async e=>{const b=e.target.closest("button[data-do]");if(!b)return;const [op,k,i]=b.dataset.do.split(":");try{if(draggableAction(b.dataset.do)){await runActorShortcut(a,b.dataset.do,e);return;}switch(op){case "close":windows.delete(a.uuid);root.remove();break;case "minimize":root.classList.toggle("collapsed");break;case "native":showNative(a);break;case "sheetoptions":await sheetOptions(a);break;case "inspiration":await a.update({"system.attributes.inspiration":!a.system.attributes.inspiration});break;case "effecttoggle":{const effect=[...a.allApplicableEffects()].find(e=>e.uuid===decodeURIComponent(k));if(effect?.isOwner)await effect.update({disabled:!effect.disabled});break;}case "art":await editCharacterArt(a);break;case "levelup":await advanceCharacter(a);break;case "page":w.page=k;paint(w);break;case "bag":toggleBag(a);break;case "coinpurse":await openBag(a,"all","coins");break;case "refillpotions":await openBag(a,"all",PACKED_KEY);break;case "viewpotionbelt":await openBag(a,"all",POTION_BELT_KEY);break;case "spellbook":toggleSpellbook(a);break;case "learnedskills":toggleLearnedSkills(a);break;case "talents":await game.modules.get(ID).api.toggleTalents(a);break;case "quests":game.modules.get(ID).api.openQuestLog(a);break;case "huntinglog":game.modules.get(ID).api.openHuntingLog(a);break;case "achievements":game.modules.get(ID).api.openAchievementLog(a);break;case "professions":{const api=game.modules.get(ID).api;if(typeof api?.toggleProfessions!=="function"){const professions=await import("./professions.mjs");professions.toggleProfessions(a);}else api.toggleProfessions(a);break;}case "slot":openBag(a);break;case "gearitem":await gearMenu(a.items.get(k),e);break;case "check":await a.rollAbilityCheck({ability:k,event:e});break;case "save":await a.rollSavingThrow({ability:k,event:e});break;case "skill":await a.rollSkill({skill:k,event:e});break;case "death":await a.update({["system.attributes.death."+k]:Number(a.system.attributes.death[k])===Number(i)?Number(i)-1:Number(i)});break;case "fatigue":await a.update({"system.attributes.exhaustion":a.system.attributes.exhaustion===Number(k)?Number(k)-1:Number(k)});break;case "item":await showItemDescription(a,a.items.get(k));break;case "equip":await toggleEquip(a,a.items.get(k));break;case "attune":{const item=a.items.get(k);if(item?.system.attunement){const t=a.system.attributes.attunement;if(!item.system.attuned&&t&&t.value>=t.max){ui.notifications.warn("Attunement limit reached.");break;}await item.update({"system.attuned":!item.system.attuned});}break;}case "deleteitem":{const item=a.items.get(k);if(item&&await sideConfirm({window:{title:"Remove "+item.name},content:"<p>Remove "+esc(item.name)+" from "+esc(a.name)+"?</p>"}))await item.delete();break;}case "rest":await (k==="short"?a.shortRest():a.longRest());break;case "initiative":await a.rollInitiative();break;case "deathroll":await a.rollDeathSave();break;case "tool":await a.rollToolCheck({tool:k,event:e});break;case "activity":{const source=a.items.get(k);if(source?.getFlag(ID,"professionAbility")==="harvest"){await game.modules.get(ID).api.harvestTarget(a);break;}const activity=source?.system.activities.get(i);if(activity?.use)await activity.use({event:e});break;}case "rule":await basicAction(w,k,e);break;case "announce":await announce(a,k,actionText[k]??k);break;case "basicattack":await a.items.get(k)?.system.activities.get(i)?.use({event:e});break;case "unarmed":await unarmed(a,e);break;case "useitem":await useItemOptions(a.items.get(k),e,w);break;}}catch(err){console.error(ID,err);ui.notifications.error(err.message);}});
 try{installDragDrop(w);installWindowLock(root);installCharacterScaling(root);}catch(err){console.error(ID,"Character controls setup failed",err);root.classList.remove("ccs-locked");}
 paint(w);registerWindow(root,"character",{actor:a});
}
// Shared HUD entry points: keep item rules, multi-activity choices and equipment slots identical to the character sheet.
export async function useHUDItem(a,id,event){if(!a?.isOwner)return;return useItemOptions(a.items.get(id),event,windows.get(a.uuid));}
export async function equipHUDItem(a,id){if(!a?.isOwner)return;return toggleEquip(a,a.items.get(id));}
export async function useHUDRule(a,name,event){if(!a?.isOwner)return;return basicAction(windows.get(a.uuid)??{actor:a},name,event);}
export async function useHUDUnarmed(a,event){if(!a?.isOwner)return;return unarmed(a,event);}
export const raiseModuleWindow=raiseWindow;

const pendingRefresh=new Map();let refreshFrame=false;
function refresh(a){if(!a?.uuid||![windows,bags,packedBags,spellbooks,learnedSkillWindows].some(map=>map.get(a.uuid)?.root.isConnected))return;pendingRefresh.set(a.uuid,a);if(refreshFrame)return;refreshFrame=true;requestAnimationFrame(()=>{refreshFrame=false;const actors=[...pendingRefresh.values()];pendingRefresh.clear();for(const actor of actors)refreshNow(actor);});}
function refreshNow(a){const w=windows.get(a?.uuid);if(w&&w.root.isConnected)paint(w);for(const registry of [bags,packedBags]){const b=registry.get(a?.uuid);if(b?.root.isConnected)paintBag(b);}const sp=spellbooks.get(a?.uuid);if(sp?.root.isConnected)paintSpellbook(sp);const sk=learnedSkillWindows.get(a?.uuid);if(sk?.root.isConnected)paintLearnedSkills(sk);}
Hooks.on("updateActor",refresh);

for(const event of ["createItem","updateItem","deleteItem","createActiveEffect","updateActiveEffect","deleteActiveEffect"])Hooks.on(event,d=>refresh(d.parent?.documentName==="Actor"?d.parent:d.parent?.parent));
Hooks.on("deleteActor",a=>{closeLearnedSkills(a);closeSpellbook(a);closeActionPopup(a);windows.get(a.uuid)?.root.remove();windows.delete(a.uuid);bags.get(a.uuid)?.root.remove();bags.delete(a.uuid);packedBags.get(a.uuid)?.root.remove();packedBags.delete(a.uuid);});
Hooks.on("renderApplicationV2",(app,html)=>{const a=app.document;if(a?.type!=="character"||!a.isOwner||app!==a.sheet)return;const h=app.element?.querySelector(".window-header");if(!h||h.querySelector(".ccs-cs-launch"))return;const b=document.createElement("button");b.className="ccs-cs-launch header-control";b.title="The System";b.innerHTML=icon("user");b.onclick=()=>openCharacter(a);h.append(b);});
Hooks.once("init",()=>{game.settings.register(ID,"showXP",{name:"Show XP bar",hint:"Hide for milestone advancement.",scope:"client",config:true,type:Boolean,default:true,onChange:()=>{for(const w of windows.values())paint(w);}});registerCompactSheet();game.keybindings.register(ID,"character",{name:"Open System character sheet",editable:[{key:"KeyC",modifiers:["Alt"]}],onDown:()=>{const a=canvas?.tokens?.controlled?.[0]?.actor??game.user.character;if(a?.isOwner)openCharacter(a);else{const actors=game.actors.filter(a=>a.type==="character"&&a.isOwner);if(actors.length===1)openCharacter(actors[0]);else ui.notifications.info("Select a character or open its sheet.");}return true;}});});

Hooks.once("init",()=>{
 game.settings.register(ID,"windowLocks",{scope:"client",config:false,type:Object,default:{}});
 game.settings.register(ID,"characterScale",{scope:"client",config:false,type:Number,default:1});
 game.settings.register(ID,"tokenizerIntegration",{name:"Tokenizer 2 integration",hint:"Use Tokenizer 2 when editing character artwork, if installed.",scope:"client",config:true,type:Boolean,default:true});
 game.settings.register(ID,"hudFade",{name:"Fade inactive HUD windows",hint:"Fade floating toolbars, hotbar, chat and sidebar windows when not in use.",scope:"client",config:true,type:Boolean,default:false,onChange:enabled=>document.body.classList.toggle("ccs-no-hud-fade",!enabled)});
});
Hooks.once("ready",()=>document.body.classList.toggle("ccs-no-hud-fade",!game.settings.get(ID,"hudFade")));

function characterScreenSize(){return [620,720];}
function fitCharacterScreen(root){
 const b=root.getBoundingClientRect(),[width,height]=characterScreenSize();
 const z=Math.max(.1,Math.min(Number(root.style.zoom)||1,(innerWidth-8)/width,(innerHeight-8)/height));
 root.style.zoom=String(z);const next=root.getBoundingClientRect();
 root.style.left=Math.max(0,Math.min(innerWidth-next.width-0,b.left))/z+"px";
 root.style.top=Math.max(0,Math.min(innerHeight-next.height,b.top))/z+"px";
}
Hooks.once("ready",()=>window.addEventListener("resize",()=>{for(const w of windows.values())fitCharacterScreen(w.root);}));



Hooks.once("ready",()=>{document.body.dataset.ccsSkin="holographic";});

Hooks.once("init",()=>game.settings.register(ID,"hpDisplayStyle",{name:"HP display style",hint:"Choose hearts representing 10 HP each or the standard liquid health bar.",scope:"client",config:true,type:String,choices:{tube:"Standard",hearts:"Hearts"},default:"tube",onChange:()=>{for(const w of windows.values())paint(w);}}));

Hooks.once("ready",()=>{
 installShellRules();
 // BasePlacement is shared by native spell areas (regions), summoned tokens,
 // and future dnd5e placement implementations. Only character-owned UI is included.
 const roots=()=>[...characterWindowRoots(),...document.querySelectorAll(".ts-actor-hud")];
 const placement=globalThis.dnd5e?.canvas;
 if(!wrapTemplatePlacement(placement?.BasePlacement?.prototype,roots)){
  wrapTemplatePlacement(placement?.TemplatePlacement?.prototype,roots);
  wrapTemplatePlacement(placement?.TokenPlacement?.prototype,roots);
 }
});

function thunderCaster(activity){
 const doc=activity.getUsageToken?.()??activity.actor?.token;
 if(doc&&doc.parent?.id===canvas.scene?.id)return doc;
 return null;
}
function thunderwave(activity){
 const item=activity?.item;
 return item?.system?.identifier==="thunderwave"||/^(?:spell scroll(?: of|:) )?thunderwave(?: \(legacy\))?$/i.test(item?.name?.trim()??"");
}
function waveReach(grid){return (/^(m|meters?|metres?)$/i.test(grid.units)?4.5:15)*grid.size/grid.distance;}
function inWaveReach(source,target,grid){
 const gap=axis=>Math.abs(source[axis]-target[axis]);
 const distance=(axis,dim)=>Math.max(source[axis]-target[axis]-target[dim]*grid.size,target[axis]-source[axis]-source[dim]*grid.size);
 return Math.max(distance("x","width"),distance("y","height"),gap("elevation")*grid.size/grid.distance||0)<waveReach(grid);
}
function anchorWave(shape,doc,grid){
 const size=waveReach(grid),h=size/2,angle=(shape.rotation||0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
 const w=doc.width*grid.size/2,b=doc.height*grid.size/2,x=doc.x+w,y=doc.y+b;
 const dx=shape.x+shape.width/2-x,dy=shape.y+shape.height/2-y;
 const u=dx*c+dy*s,v=dy*c-dx*s;
 // Use the nearest point on the caster footprint as the origin on a cube face.
 const clamp=(value,limit)=>Math.min(limit,Math.max(-limit,value));
 const px=clamp(dx,w),py=clamp(dy,b);
 const du=u-px*c-py*s,dv=v+px*s-py*c;
 const horizontal=Math.abs(u)>=Math.abs(v);
 const a=horizontal?(Math.sign(u)||1)*h:clamp(du,h),d=horizontal?clamp(dv,h):(Math.sign(v)||1)*h;
 Object.assign(shape,{width:size,height:size,x:x+px+a*c-d*s-h,y:y+py+a*s+d*c-h});
}
Hooks.on("dnd5e.preUseActivity",activity=>{
 if(!thunderwave(activity)||!globalThis.canvas?.scene)return;
 const caster=thunderCaster(activity);
 if(!caster){ui.notifications.warn("Select the casting token for Thunderwave.");return false;}
 if([...game.user.targets].some(t=>!inWaveReach(caster,t.document,canvas.scene.grid))){
  ui.notifications.warn("Thunderwave must originate at the caster. Clear distant targets.");return false;
 }
});
Hooks.on("dnd5e.createMeasuredTemplate",(activity,regions)=>{
 if(!thunderwave(activity))return;
 const caster=thunderCaster(activity);
 if(!caster)return false;
 for(const region of regions)for(const shape of region.shapes){
  if(shape.type!=="rectangle")return false;
  anchorWave(shape,caster,canvas.scene.grid);
 }
});
Hooks.on("dnd5e.preUseActivity",activity=>{const item=activity?.item;if(item&&!inventoryAvailable(item)){ui.notifications.warn(isPotion(item)?"Transfer this potion to an equipped potion belt before using it.":"Unpack this item before using it.");return false;}});

for(const hook of ["canvasReady","updateCombat","deleteCombat","updateScene"])Hooks.on(hook,()=>{for(const w of inventoryWindows())if(w.root.isConnected)paintBag(w);});
Hooks.on("updateToken",t=>{const a=t.actor;if(a?.uuid&&(bags.get(a.uuid)?.root.isConnected||packedBags.get(a.uuid)?.root.isConnected))refresh(a);});

Hooks.on("preUpdateItem",(item,changes,options)=>{
 if(options?.tsInventorySwap||item.actor?.type!=="character"||!(changes["system.equipped"]??changes.system?.equipped))return;
 if(bodyArmor(item)&&otherArmor(item.actor,item).length){ui.notifications.warn("Remove your current armor first.");return false;}
});
Hooks.on("preCreateItem",item=>{
 if(item.actor?.type==="character"&&item.system.equipped&&bodyArmor(item)&&otherArmor(item.actor,item).length)item.updateSource({"system.equipped":false,"flags.the-system.gearSlot":null});
});
// Packing progress is driven only while an open packed-bag window has an active job.
Hooks.on("preUpdateItem",(item,changes,options)=>{const a=item.actor;if(a?.type!=="character"||!item.system.equipped||options?.tsInventorySwap)return;const equipped=changes["system.equipped"]??changes.system?.equipped;if(equipped!==false)return;try{const {_id,...patch}=unequipPatch(a,item);for(const [key,value] of Object.entries(patch))if(key.startsWith("flags."))foundry.utils.setProperty(changes,key,value);}catch(e){ui.notifications.warn(e.message);return false;}});
