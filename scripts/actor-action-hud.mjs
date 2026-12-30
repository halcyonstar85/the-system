import {inventoryAvailabilityCheck,isStorageBag} from "./inventory-storage.mjs";
import {openCharacter,equipHUDItem,runActorShortcut,shortcutDragData,combatTurnState,endActorTurn,END_TURN_ICON} from "./character-sheet.mjs";
import {abilityArtwork,standardArtwork,actionGlyph,skillProficiencyClass,basicActionArtwork} from "./ability-artwork.mjs";
import {renderItemTooltip,placeItemTooltip} from "./inventory-tooltip.mjs";
import {tokenPositionOnly} from "./refresh-scope.mjs";
import {preparationPools,spellOwner} from "./spell-preparation.mjs";
import {spellEntitlement} from "./advancement.mjs";
const ID="the-system",SETTING="actorActionHUD",LAYOUT="actorActionHUDLayout";
const CATS={attack:["Attack","swords"],magic:["Magic","wand-magic-sparkles"],feature:["Feature","bolt"],utility:["Utility","dice-d20"],inventory:["Inventory","box-open"]};
const UTILITY={saves:"Saves",skills:"Skills",tools:"Tools",checks:"Checks",rest:"Rest",actions:"Actions",macros:"Macros"};
const INV={weapons:"Weapons",gear:"Gear",consumables:"Consumable",loot:"Loot"};
const FEATURE={all:"All",actions:"Actions",traits:"Traits"};
const ABILITIES={str:"Strength",dex:"Dexterity",con:"Constitution",int:"Intelligence",wis:"Wisdom",cha:"Charisma"};
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let root=null,actor=null,category=null,filter="",query="",favoritesOnly=false,queued=false,busy=false,layout={},tip=null,tipTimer=null,rows=new Map(),localFavorites={},lastActor=null,portraitMenu=null;
const key=()=>ID+":actor-action-favorites:"+game.world.id+":"+game.user.id;
const cfg=()=>CONFIG.DND5E;
const label=(v,fallback="")=>game.i18n.localize(v?.label??v?.name??(typeof v==="string"?v:fallback));
const sign=v=>Number.isFinite(Number(v))?(Number(v)>=0?"+":"")+Number(v):"";
const identified=i=>game.user.isGM||i.system.identified!==false;
const itemName=i=>identified(i)?i.name:i.system.unidentified?.name||"Unidentified item";
export function equippedWeapons(items){return [...items].filter(i=>i.type==="weapon"&&i.system?.equipped);}
export function availableSpells(items,a){const pools=preparationPools(a,spellEntitlement),ritual=i=>{const pool=pools.size&&i.system?.properties?.has("ritual")&&spellOwner(i,pools);return pool?.key==="wizard"&&i.system.level<=pool.max;};return [...items].filter(i=>i.type==="spell"&&(Number(i.system?.level)===0||!i.system?.canPrepare||Number(i.system?.prepared)>0||ritual(i)));}
function itemActions(i){return [...(i.system.activities??[])].filter(a=>a.canUse!==false);}
function itemFavorite(a,i){try{return !!a.system.hasFavorite?.(foundry.utils.buildRelativeUuid(i,a));}catch{return false;}}
function favorite(row){return row.item?itemFavorite(actor,row.item):!!localFavorites[actor.uuid]?.includes(row.id);}
async function toggleFavorite(row){if(row.item){const id=foundry.utils.buildRelativeUuid(row.item,actor);if(typeof actor.system.addFavorite!=="function")return;if(itemFavorite(actor,row.item))await actor.system.removeFavorite(id);else await actor.system.addFavorite({type:"item",id});}else{const list=new Set(localFavorites[actor.uuid]??[]);if(list.has(row.id))list.delete(row.id);else list.add(row.id);localFavorites[actor.uuid]=[...list];try{localStorage.setItem(key(),JSON.stringify(localFavorites));}catch{}}}
function activeToken(){const selected=canvas?.ready?canvas.tokens?.controlled??[]:[];return selected.length===1&&selected[0].actor?.isOwner&&selected[0].actor.type==="character"?selected[0]:null;}
function rowItem(i,group,meta="",action="use"){return {id:"item:"+i.id,item:i,name:itemName(i),img:identified(i)?abilityArtwork(i):"icons/svg/mystery-man.svg",group,meta,action};}
function uses(i){const u=i.system.uses;if(!u||!(Number(u.max)>0))return "";return Math.max(0,Number(u.max)-Number(u.spent??0))+"/"+u.max;}
function spellLevel(i){const n=Number(i.system.level)||0;return n===0?"Cantrips":"Level "+n;}
function getRows(a,cat,sub){
 const needsItems=cat!=="utility"||sub==="tools",available=inventoryAvailabilityCheck(a),items=needsItems?[...a.items].filter(i=>!isStorageBag(i)&&available(i)):[],s=a.system,results=[];
 if(cat==="attack"){
  for(const i of equippedWeapons(items)){const aTypes=itemActions(i).filter(x=>x.type==="attack");const dmg=i.system.damage?.base?.formula??"";results.push(rowItem(i,"Equipped weapons",[dmg,uses(i)].filter(Boolean).join(" · "),aTypes.length||i.system.activities?.size?"use":"inspect"));}
  if(!results.some(r=>r.item.system.identifier==="unarmed-strike"))results.push({id:"unarmed",name:"Unarmed Strike",img:standardArtwork("Unarmed Strike")||"icons/skills/melee/unarmed-punch-fist.webp",group:"Basic attacks",action:"unarmed"});
 }
 if(cat==="magic"){for(const i of availableSpells(items,actor)){const n=Number(i.system.level)||0;if(sub!=="all"&&sub!==String(n))continue;const tags=[i.system.properties?.has("concentration")?"Concentration":"",i.system.properties?.has("ritual")?"Ritual":"",uses(i)].filter(Boolean);results.push(rowItem(i,spellLevel(i),tags.join(" · ")));}}
 if(cat==="feature"){for(const i of items.filter(i=>i.type==="feat")){const usable=!!i.system.activities?.size||!!i.getFlag(ID,"professionAbility")||!!i.getFlag(ID,"consumable");const g=usable?"actions":"traits";if(sub!=="all"&&sub!==g)continue;results.push(rowItem(i,FEATURE[g],uses(i),usable?"use":"inspect"));}}
 if(cat==="inventory"){for(const i of items){let g=i.type==="weapon"?"weapons":["equipment","tool","container"].includes(i.type)?"gear":i.type==="consumable"||i.getFlag(ID,"consumable")||game.modules.get(ID)?.api?.isRawFood?.(i)?"consumables":i.type==="loot"?"loot":null;if(!g||g!==sub)continue;const canUse=i.system.activities?.size||g==="consumables"||i.getFlag(ID,"consumable");results.push(rowItem(i,INV[g],("quantity" in i.system?"×"+i.system.quantity:"")+(uses(i)?" · "+uses(i):""),canUse?"use":"inspect"));}}
 if(cat==="utility"){
  const add=(action,id,name,meta="",img="icons/svg/d20.svg",proficiency=null)=>results.push({id:action+":"+id,action,k:id,name,meta,img,glyph:actionGlyph(action,id),proficiency,group:UTILITY[sub]});
  if(sub==="saves"||sub==="checks")for(const [k,n] of Object.entries(ABILITIES)){const d=s.abilities?.[k];if(!d)continue;add(sub==="saves"?"save":"check",k,n+(sub==="saves"?" Save":" Check"),sign(sub==="saves"?d.save?.value??d.save:d.check?.value??d.mod),"icons/svg/d20.svg",sub==="saves"?d.save?.prof?.multiplier??d.proficient??0:null);}
  if(sub==="skills")for(const [k,d] of Object.entries(s.skills??{}))add("skill",k,label(cfg().skills?.[k],k),sign(d.total??d.mod),"icons/svg/d20.svg",d.value??0);
  if(sub==="tools"){for(const [k,d] of Object.entries(s.tools??{})){if(!(Number(d.value)>0))continue;add("tool",k,label(cfg().tools?.[k],k),sign(d.total??d.mod));}for(const i of items.filter(i=>i.type==="tool"))results.push(rowItem(i,"Tools",uses(i),"use"));}
  if(sub==="rest"){add("rest","short","Short Rest");add("rest","long","Long Rest");}
  if(sub==="actions"){for(const n of ["Dash","Disengage","Dodge","Help","Hide","Ready","Search","Use an Object","Opportunity Attack","Harvest"])add("rule",n,n,"",basicActionArtwork(n));for(const r of game.modules.get(ID)?.api?.gatheringActions?.(a)??[])add("forage",r.profession,r.name,"Rank "+r.rank+" · "+r.radius+" ft · "+(r.minor?"Minor action":"1 dungeon turn"),r.img);add("initiative","roll","Roll Initiative");add("death","roll","Death Saving Throw");}
  if(sub==="macros")for(const m of game.macros){if(!m.isOwner||m.canExecute===false)continue;add("macro",m.id,m.name,"",m.img);}
 }
 if(cat==="utility"&&sub==="rest")return results;
 return results.sort((x,y)=>cat==="magic"?((Number(x.item?.system.level)||0)-(Number(y.item?.system.level)||0)||x.name.localeCompare(y.name)):x.group.localeCompare(y.group)||x.name.localeCompare(y.name));
}
function tabs(a,cat){if(cat==="magic"){const spells=availableSpells(a.items,a),slots=a.system.spells??{},levels=[...new Set(spells.map(i=>Number(i.system.level)||0))].sort((x,y)=>x-y);return {all:"All",...Object.fromEntries(levels.map(n=>[String(n),n===0?"Cantrips":"Lv "+n+(slots["spell"+n]?.max?" ("+slots["spell"+n].value+"/"+slots["spell"+n].max+")":"")]))};}return cat==="feature"?FEATURE:cat==="utility"?UTILITY:cat==="inventory"?INV:{all:"All"};}
function clearTip(){clearTimeout(tipTimer);tip?.remove();tip=null;}
function showTip(el){clearTip();const row=rows.get(el.dataset.row);if(!row?.item)return;const item=row.item,visible=identified(item);tip=renderItemTooltip({item,a:actor,visible,title:itemName(item),desc:visible?item.system.description?.value:item.system.unidentified?.description});document.body.append(tip);placeItemTooltip(tip,el);}
function schedule(){if(!game.ready||queued)return;queued=true;requestAnimationFrame(()=>{queued=false;try{render();}catch(e){console.error(ID,"Actor HUD",e);}});}
function remove(){closePortraitMenu();clearTip();root?.remove();root=null;actor=null;category=null;filter="";query="";favoritesOnly=false;}
// The rail is the persistent anchor; flyout dimensions never affect its position.
export function actorHUDAnchor(layout,rail,vw,vh){
 const bound=(n,max)=>Math.max(6,Math.min(Math.max(6,max),n));
 return {left:bound(Number.isFinite(layout.left)?layout.left:vw-rail.width-32,vw-rail.width-6),top:bound(Number.isFinite(layout.top)?layout.top:Math.max(50,(vh-rail.height)/2),vh-rail.height-6)};
}
// Full-height flyouts align with the entire expanded rail, including its identity header.
export function actorHUDPanel(anchor,rail,vw,vh,mirrored=false){
 const left=Math.max(0,anchor.left-16),right=Math.max(0,vw-anchor.left-rail.width-16);
 const preferred=mirrored?right:left,other=mirrored?left:right;
 const opensRight=preferred<Math.min(160,vw*.25)&&other>preferred?!mirrored:mirrored;
 const width=Math.min(425,vw*.57,opensRight?right:left);
 return {opensRight,width:Math.max(1,width),top:0,height:Math.max(1,Math.min(rail.height,vh-anchor.top-6))};
}
// Keep the saved position in expanded-rail coordinates, even while minimized.
export function actorHUDVisibleAnchor(anchor,expandedHeight,visibleHeight){
 return {left:anchor.left,top:anchor.top+Math.max(0,expandedHeight-visibleHeight)};
}
function railGeometry(){
 const rail=root?.querySelector(".ts-ah-rail");if(!rail)return null;
 const visible=rail.getBoundingClientRect(),minimized=root.classList.contains("ts-ah-minimized");
 let expanded=visible;
 if(minimized){
  // Synchronous measurement: the hidden category stack never flashes on screen.
  root.classList.remove("ts-ah-minimized");
  try{expanded=rail.getBoundingClientRect();}finally{root.classList.add("ts-ah-minimized");}
 }
 const anchor=actorHUDAnchor(layout,expanded,innerWidth,innerHeight);
 const actual=actorHUDVisibleAnchor(anchor,expanded.height,visible.height);
 return {visible,expanded,anchor,actual};
}
function clamp(){
 if(!root)return;const g=railGeometry();if(!g)return;
 const {expanded,anchor,actual}=g;
 root.style.left=actual.left+"px";root.style.top=actual.top+"px";
 const panel=root.querySelector(".ts-ah-panel");if(!panel||layout.minimized)return;
 const p=actorHUDPanel(anchor,expanded,innerWidth,innerHeight,!!layout.mirrored);
 root.classList.toggle("opens-right",p.opensRight);
 panel.style.width=p.width+"px";panel.style.top=p.top+"px";
 panel.style.height=p.height+"px";panel.style.maxHeight=p.height+"px";
}
export function actorHUDPreference(layout,field,value,anchor){
 return {...layout,...(anchor&&Number.isFinite(anchor.left)&&Number.isFinite(anchor.top)?{left:anchor.left,top:anchor.top}:{}),[field]:!!value};
}
function closePortraitMenu(){portraitMenu?.remove();portraitMenu=null;}
async function setHUDPreference(field,value){
 const anchor=railGeometry()?.anchor;
 layout=actorHUDPreference(layout,field,value,field==="minimized"?anchor:null);
 if(field==="minimized"){category=null;filter="";query="";favoritesOnly=false;}
 closePortraitMenu();paint();
 await game.settings.set(ID,LAYOUT,layout);
}
function openPortraitMenu(x,y){
 closePortraitMenu();clearTip();if(!root||!actor)return;
 const menu=document.createElement("div");menu.className="ts-ah-portrait-menu";
 const options=[["lock",layout.locked?"Unlock HUD movement":"Lock HUD movement",layout.locked?"lock-open":"lock",!!layout.locked],["mirror","Mirror windows", "right-left",!!layout.mirrored],["close","Close HUD","xmark",false]];
 menu.setAttribute("role","menu");menu.setAttribute("aria-label","Actor HUD options");
 menu.innerHTML=options.map(([cmd,name,icon,active])=>'<button type="button" data-portrait-action="'+cmd+'" role="'+(cmd==="mirror"?"menuitemcheckbox":"menuitem")+'" '+(cmd==="mirror"?'aria-checked="'+active+'"':"")+'><i class="fas fa-'+icon+'"></i><span>'+esc(name)+'</span>'+(cmd==="mirror"&&active?'<i class="fas fa-check"></i>':"")+'</button>').join("");
 document.body.append(menu);portraitMenu=menu;
 const box=menu.getBoundingClientRect();menu.style.left=Math.max(6,Math.min(x,innerWidth-box.width-6))+"px";menu.style.top=Math.max(6,Math.min(y,innerHeight-box.height-6))+"px";
 menu.addEventListener("click",async e=>{
 const cmd=e.target.closest("[data-portrait-action]")?.dataset.portraitAction;if(!cmd)return;
 closePortraitMenu();try{if(cmd==="lock")await setHUDPreference("locked",!layout.locked);else if(cmd==="mirror")await setHUDPreference("mirrored",!layout.mirrored);else if(cmd==="close"){await game.settings.set(ID,SETTING,false);remove();ui.notifications.info("Actor HUD disabled. Re-enable Selected actor action HUD in The System module settings.");}}catch(err){console.error(ID,"Actor HUD preference",err);ui.notifications.error(err.message??String(err));}
 });
}
function mount(){root=document.createElement("aside");root.className="ts-actor-hud";root.setAttribute("aria-label","Selected character actions");document.body.append(root);
 root.addEventListener("click",async e=>{const b=e.target.closest("button");if(!b)return;clearTip();const d=b.dataset;try{if(d.cmd==="endturn"){if(busy)return;busy=true;try{await endActorTurn(actor);}finally{busy=false;schedule();}return;}if(d.cmd==="minimize"){await setHUDPreference("minimized",!layout.minimized);return;}if(d.category){category=category===d.category?null:d.category;filter="";query="";favoritesOnly=false;paint();return;}if(d.filter){filter=d.filter;query="";paint();return;}if(d.cmd==="close"){category=null;paint();return;}if(d.cmd==="sheet"){openCharacter(actor);return;}if(d.cmd==="favorites"){favoritesOnly=!favoritesOnly;paint();return;}if(d.cmd==="spellbook"){game.modules.get(ID).api.openSpellbook(actor);return;}if(d.cmd==="bag"){game.modules.get(ID).api.openBag(actor);return;}const row=rows.get(d.row);if(!row||busy||!actor?.isOwner)return;busy=true;try{if(d.cmd==="star")await toggleFavorite(row);else if(d.cmd==="equip")await equipHUDItem(actor,row.item.id);else await execute(row,e);}finally{busy=false;schedule();}}catch(err){console.error(ID,"Actor HUD",err);ui.notifications.error(err.message??String(err));}});
 root.addEventListener("input",e=>{if(e.target.matches("[data-search]")){query=e.target.value;paintList();}});
 root.addEventListener("pointerover",e=>{const b=e.target.closest("[data-row].ts-ah-use");if(!b||b.contains(e.relatedTarget))return;clearTip();tipTimer=setTimeout(()=>{if(b.isConnected)showTip(b);},350);});
 root.addEventListener("pointerout",e=>{const b=e.target.closest("[data-row].ts-ah-use");if(b&&!b.contains(e.relatedTarget))clearTip();});
 root.addEventListener("contextmenu",e=>{if(e.target.closest('[data-cmd="sheet"]')){e.preventDefault();e.stopPropagation();openPortraitMenu(e.clientX,e.clientY);return;}const b=e.target.closest("[data-row]");const row=rows.get(b?.dataset.row);if(!row?.item)return;e.preventDefault();clearTip();row.item.sheet?.render(true);});
 root.addEventListener("dragstart",e=>{
 const b=e.target.closest("[data-row].ts-ah-use,[data-cmd=endturn]"),r=rows.get(b?.dataset.row);
 if(!b||!actor||!e.dataTransfer)return;clearTip();
 if(r?.action==="macro"){const m=game.macros.get(r.k);if(m?.isOwner&&m.canExecute!==false){e.stopPropagation();e.dataTransfer.setData("text/plain",JSON.stringify(m.toDragData()));e.dataTransfer.effectAllowed="copy";}return;}
 const action=b.dataset.cmd==="endturn"?"endturn:roll":hudShortcut(r);
 const data=shortcutDragData(actor,action,r?.name??"End Turn",r?.img,r?.item?.toDragData?.());
 if(!data){e.preventDefault();return;}e.stopPropagation();e.dataTransfer.setData("text/plain",JSON.stringify(data));e.dataTransfer.effectAllowed="copy";
 });
 root.addEventListener("pointerdown",e=>{const handle=e.target.closest(".ts-ah-handle");if(!handle||layout.locked||e.button!==0||e.target.closest("button"))return;const g=railGeometry();if(!g)return;const dx=e.clientX-g.anchor.left,dy=e.clientY-g.anchor.top;handle.setPointerCapture(e.pointerId);const move=p=>{layout={...layout,left:p.clientX-dx,top:p.clientY-dy};clamp();};handle.addEventListener("pointermove",move);handle.addEventListener("lostpointercapture",()=>{handle.removeEventListener("pointermove",move);const r=railGeometry()?.anchor;if(r){layout={...layout,left:r.left,top:r.top};game.settings.set(ID,LAYOUT,layout).catch(console.error);}},{once:true});});
}
export function hudShortcut(r){
 if(!r)return null;
 if(r.item)return (r.action==="use"?"useitem:":"item:")+r.item.id;
 if(r.action==="unarmed")return "unarmed:action";
 if(r.action==="death")return "deathroll:roll";
 if(r.action==="endturn")return "endturn:roll";
 if(["check","save","skill","tool","rest","rule","initiative","forage"].includes(r.action))return r.action+":"+r.k;
 return null;
}
async function execute(r,e){
 const a=actor;if(!a?.isOwner)return;
 if(r.action==="macro"){const m=game.macros.get(r.k);if(m?.isOwner&&m.canExecute!==false)return m.execute();return;}
 const action=hudShortcut(r);if(action)return runActorShortcut(a,action,e);
}
function stats(){if(category==="magic"){const a=actor.system.attributes,atk=a.spell?.attack??a.spellAttack,dc=a.spelldc??a.spell?.dc;return [Number.isFinite(Number(atk))?"ATK "+sign(atk):"",Number.isFinite(Number(dc))?"DC "+dc:""].filter(Boolean).join(" · ");}if(category==="inventory"){const att=actor.system.attributes?.attunement;return att?"ATTUNE "+(att.value??0)+"/"+(att.max??3):"";}return "";}
export function rowSymbol(r){
 if(r.action==="skill")return '<span class="ts-ah-symbol"><i class="ts-ah-proficiency '+skillProficiencyClass(r.proficiency)+'" aria-hidden="true"></i></span>';
 if(r.glyph)return '<span class="ts-ah-symbol '+(r.action==="save"&&Number(r.proficiency)>=1?"trained":"")+'"><i class="fas fa-'+esc(r.glyph)+'" aria-hidden="true"></i></span>';
 return '<img src="'+esc(r.img||"icons/svg/d20.svg")+'" alt="">';
}
function paintList(){const list=root?.querySelector(".ts-ah-list");if(!list||!actor||!category)return;clearTip();rows.clear();const search=query.trim().toLowerCase(),rs=getRows(actor,category,filter).filter(r=>(!favoritesOnly||favorite(r))&&(!search||(r.name+" "+r.meta+" "+r.group).toLowerCase().includes(search)));let group=null,html="";for(const r of rs){rows.set(r.id,r);if(r.group!==group){group=r.group;html+='<h4>'+esc(group)+'</h4>';}const i=r.item,equippable=category==="inventory"&&i&&"equipped" in i.system;html+='<div class="ts-ah-row"><button type="button" draggable="true" class="ts-ah-use" data-row="'+esc(r.id)+'" title="'+esc(r.name)+'">'+rowSymbol(r)+'<span>'+esc(r.name)+'</span><small>'+esc(r.meta??"")+'</small></button>'+(equippable?'<button type="button" class="ts-ah-equip '+(i.system.equipped?"equipped":"")+'" data-cmd="equip" data-row="'+esc(r.id)+'">'+(i.system.equipped?"Unequip":"Equip")+'</button>':"")+'<button type="button" class="ts-ah-star '+(favorite(r)?"selected":"")+'" data-cmd="star" data-row="'+esc(r.id)+'" aria-label="Toggle favorite" title="Toggle favorite"><i class="'+(favorite(r)?"fas":"far")+' fa-star"></i></button></div>';}list.innerHTML=html||'<p class="ts-ah-empty">No matching entries.</p>';}
// Keep each name word intact. Fit to the space remaining after the portrait
// and combat controls, rather than the screen width alone.
export function actorNameWords(name){return String(name??"").trim().split(/\s+/u).filter(Boolean);}
export function actorNameFontSize(base,available,widest){
 if(!Number.isFinite(base)||base<=0||!Number.isFinite(available)||available<=0||!Number.isFinite(widest)||widest<=available)return base;
 return Math.min(base,Math.max(Math.min(10,base),Math.floor(base*available/widest*10)/10));
}
export function actorNameHTML(name){return actorNameWords(name).map(word=>'<span>'+esc(word)+'</span>').join(" ");}
function fitActorName(){
 const name=root?.querySelector(".ts-ah-name");if(!name)return;
 name.style.removeProperty("font-size");
 const width=name.clientWidth;if(!width)return;
 const base=parseFloat(getComputedStyle(name).fontSize);
 const widest=Math.max(0,...Array.from(name.children,word=>word.scrollWidth));
 const size=actorNameFontSize(base,width,widest);
 if(Number.isFinite(size)&&size<base)name.style.fontSize=size+"px";
}
function paint(){if(!root||!actor)return;clearTip();root.classList.toggle("ts-ah-minimized",!!layout.minimized);root.classList.toggle("ts-ah-locked",!!layout.locked);const previous=root.querySelector(".ts-ah-list")?.scrollTop??0,oldInput=root.querySelector("[data-search]"),focused=oldInput===document.activeElement,caret=focused?oldInput.selectionStart:null;const t=category?tabs(actor,category):{};if(category&&!Object.hasOwn(t,filter))filter=category==="utility"?"saves":category==="inventory"?"weapons":"all";const portrait=actor.img||"icons/svg/mystery-man.svg",turn=combatTurnState(actor);
 const turnButton=turn.active?'<button type="button" class="ts-ah-endturn" data-cmd="endturn" draggable="true" '+(!turn.allowed||busy?'disabled':'')+' title="'+(turn.allowed?'End your turn':'Waiting for your turn')+'" aria-label="End Turn"><img src="'+esc(END_TURN_ICON)+'" alt=""></button>':"";
 root.innerHTML='<div class="ts-ah-rail"><header class="ts-ah-handle'+(turn.active?' ts-ah-in-combat':'')+'"><button type="button" class="ts-ah-minimize" data-cmd="minimize" title="'+(layout.minimized?"Expand HUD":"Minimize HUD")+'" aria-label="'+(layout.minimized?"Expand HUD":"Minimize HUD")+'" aria-expanded="'+!layout.minimized+'"><i class="fas fa-chevron-'+(layout.minimized?"up":"down")+'"></i></button><div class="ts-ah-identity"><strong class="ts-ah-name" title="'+esc(actor.name)+'" aria-label="'+esc(actor.name)+'">'+actorNameHTML(actor.name)+'</strong><small>SELECTED ACTOR</small></div>'+turnButton+'<button type="button" data-cmd="sheet" title="Open character sheet · Right-click for HUD options"><img src="'+esc(portrait)+'" alt="Character sheet"></button></header><nav>'+Object.entries(CATS).map(([k,[name,icon]])=>'<button type="button" data-category="'+k+'" class="'+(category===k?"active ": "")+(k==="attack"?"primary":"")+'" aria-expanded="'+(category===k)+'"><span>'+name+'</span><i class="fas fa-'+(icon==="swords"?"hand-fist":icon)+'"></i></button>').join("")+'</nav></div>'+(category?'<section class="ts-ah-panel"><header><strong>'+CATS[category][0]+'</strong><small>'+esc(stats())+'</small>'+(category==="magic"?'<button data-cmd="spellbook" title="Open spellbook"><i class="fas fa-book"></i></button>':category==="inventory"?'<button data-cmd="bag" title="Open inventory"><i class="fas fa-box-open"></i></button>':"")+'<button type="button" data-cmd="close" title="Close category"><i class="fas fa-xmark"></i></button></header><div class="ts-ah-body">'+(Object.keys(t).length>1?'<nav class="ts-ah-tabs" aria-label="'+esc(CATS[category][0])+' categories">'+Object.entries(t).sort(([a],[b])=>a==="all"?-1:b==="all"?1:0).map(([k,v])=>'<button type="button" data-filter="'+esc(k)+'" class="'+(k===filter?"active":"")+'" aria-pressed="'+(k===filter)+'" title="'+esc(v)+'">'+esc(v)+'</button>').join("")+'</nav>':"")+'<div class="ts-ah-content"><div class="ts-ah-search"><input type="search" data-search placeholder="Search '+CATS[category][0].toLowerCase()+'..." value="'+esc(query)+'"><button type="button" data-cmd="favorites" class="'+(favoritesOnly?"active":"")+'" title="Show favorites only"><i class="fas fa-star"></i></button></div><div class="ts-ah-list"></div></div></div></section>':"");
 fitActorName();paintList();const list=root.querySelector(".ts-ah-list");if(list)list.scrollTop=previous;if(focused){const input=root.querySelector("[data-search]");input?.focus();if(caret!=null)input?.setSelectionRange(caret,caret);}clamp();}
function render(){const token=activeToken();if(!game.settings.get(ID,SETTING)||!token){remove();lastActor=null;return;}const changed=lastActor!==token.actor.uuid;actor=token.actor;if(changed){closePortraitMenu();lastActor=actor.uuid;category=null;filter="";query="";favoritesOnly=false;}if(!root?.isConnected)mount();paint();}
Hooks.once("init",()=>{game.settings.register(ID,SETTING,{name:"Selected actor action HUD",hint:"Show quick character actions when one owned character token is selected.",scope:"client",config:true,type:Boolean,default:true,onChange:schedule});game.settings.register(ID,LAYOUT,{scope:"client",config:false,type:Object,default:{},onChange:v=>{layout=v??{};if(layout.minimized)category=null;paint();}});});
Hooks.once("ready",()=>{layout=game.settings.get(ID,LAYOUT)??{};try{localFavorites=JSON.parse(localStorage.getItem(key())||"{}")??{};}catch{}window.addEventListener("resize",()=>{closePortraitMenu();fitActorName();clamp();});document.addEventListener("keydown",e=>{if(e.key==="Escape"&&portraitMenu){closePortraitMenu();return;}if(e.key==="Escape"&&category&&!document.querySelector("dialog[open]")){category=null;paint();}});document.addEventListener("pointerdown",e=>{if(portraitMenu&&!portraitMenu.contains(e.target))closePortraitMenu();if(category&&root&&!root.contains(e.target)&&e.target.closest("#board")){category=null;paint();}},true);schedule();});
for(const hook of ["createCombat","updateCombat","deleteCombat","createCombatant","updateCombatant","deleteCombatant","combatStart","combatTurn","combatRound"])Hooks.on(hook,schedule);
Hooks.on("controlToken",schedule);Hooks.on("canvasReady",schedule);Hooks.on("canvasTearDown",remove);
Hooks.on("updateActor",a=>{if(actor?.uuid===a.uuid)schedule();});
for(const hook of ["createItem","updateItem","deleteItem","createActiveEffect","updateActiveEffect","deleteActiveEffect"])Hooks.on(hook,d=>{if(d.parent?.uuid===actor?.uuid||d.parent?.parent?.uuid===actor?.uuid)schedule();});
Hooks.on("updateToken",(t,changes)=>{if(!tokenPositionOnly(changes)&&t.actor?.uuid===actor?.uuid)schedule();});
Hooks.on("ccsCaptureLayout",snapshot=>{snapshot.hud??={};const a=railGeometry()?.anchor;snapshot.hud.actorActions={...layout,left:a?.left??layout.left,top:a?.top??layout.top};});
Hooks.on("ccsApplyLayout",snapshot=>{const p=snapshot.hud?.actorActions;if(p&&Number.isFinite(p.left)&&Number.isFinite(p.top))game.settings.set(ID,LAYOUT,{...layout,left:p.left,top:p.top}).catch(console.error);});
