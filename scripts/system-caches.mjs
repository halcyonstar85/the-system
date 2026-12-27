import {tokenData,cacheBonus,isToken} from "./ascension-token.mjs";
import {cacheArtworkOverride} from "./cache-artwork.mjs";
import {ID,CACHE_FLAG,ACH_FLAG,ERROR_CAPACITY,KINDS,TIERS,BUILTINS,clone,flag,quantity,cacheFlag,cacheSpec,cacheData,cleanItem,checkedQuantity,occupied,depositRows,withdrawRows,matchesReward,loadCacheRewardRows,awardInto,title} from "./system-cache-model.mjs";
import {cacheInventoryTransaction,catalog,materialData} from "./professions.mjs";
import {MATERIAL_FAMILIES,materialFamilies} from "./material-families.mjs";
import {isPotion,inventoryView,PACKED_KEY,packedTransferAccess,inventoryJob,isInventoryItem,isEquippedStorageBag,INVENTORY_DRAG_MIME,readStorageDrag} from "./inventory-storage.mjs";
import {itemRarity,rarityAttribute} from "./item-rarity-frame.mjs";
import {registerWindow,raiseWindow} from "./window-manager.mjs";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const SETTING="systemAchievementDefinitions",CHANNEL="module."+ID,windows=new Map(),pending=new Map(),queues=new Map(),completed=new Map();
const uid=()=>foundry.utils.randomID(),activeGM=()=>game.users.activeGM??game.users.find(u=>u.active&&u.isGM);
const isGM=()=>game.user.isGM&&activeGM()?.id===game.user.id;
const fail=e=>{console.error(ID,"System caches",e);ui.notifications.error(e.message??String(e));};
function character(a){if(!a?.isOwner||a.type!=="character"||a.getFlag(ID,"draft"))throw Error("Select an owned, completed character.");return a;}
function accessible(item){const a=item?.actor;if(!a||inventoryJob(a))return false;const loc=inventoryView(a).where.get(item.id);return loc===PACKED_KEY?packedTransferAccess(a):!!loc&&!["equipped","bag","inactive"].includes(loc);}
function actualCache(a,id){const item=a.items.get(id),spec=cacheFlag(item);if(!item||!spec||!accessible(item)||quantity(item)!==1)throw Error("Cache is unavailable. Check its inventory location.");return {item,spec};}
function rowFor(tx,item){return tx.items.find(row=>row._id===item.id)??item.toObject();}
function candidateKey(item,pack){const p=flag(item,"consumable");return p?.key??(p?.kind==="recipe"?"recipe:"+p.recipe:p?.kind==="ascension"?"ascension:"+p.cls+":"+p.name:null)??(item.type+":"+item.name+":"+itemRarity(item,true));}
function eligiblePack(pack,spec){
 if(pack.documentName!=="Item")return false;
 const key=pack.collection;
 if(spec.kind==="recipe")return ["world.ts-prof-recipes","world.ts-recipes-drop","world.ts-recipes-trainer"].includes(key);
 if(spec.kind==="book")return ["world.ts-general-books","world.ts-class-books"].includes(key);
 if(spec.kind==="ascension")return ["world.ts-standard-ascensions","world.ts-extended-ascensions","world.ts-fishing-ascensions"].includes(key);
 if(spec.kind==="material")return key==="world.ts-prof-materials";
 if(/2024|(?:items|equipment)24/i.test(key+" "+pack.title))return false;
 return !key.startsWith("world.ts-")||["world.ts-prof-crafted","world.ts-prof-kits"].includes(key)||key.startsWith("world.ts-runes-");
}
function choose(rows){return rows[Math.floor(Math.random()*rows.length)];}
async function rewards(spec){
 if(spec.kind==="custom"){if(!spec.contents.length)throw Error("This curated cache is empty. Ask the GM to configure it.");return spec.contents.map(row=>cleanItem(row,quantity(row)));}
 if(spec.kind==="error")throw Error("An Error Cache is not consumable.");
 if(spec.kind==="material"){
  const mats=new Map(Object.entries(catalog().materials??{}).map(([id,m])=>[id,m]));
  const pack=game.packs.get("world.ts-prof-materials");if(pack)for(const item of await pack.getDocuments()){const id=flag(item,"material"),def=flag(item,"materialDefinition");if(id&&def)mats.set(id,def);}
  const pool=[...mats].filter(([id,m])=>m&&(!spec.rarity||itemRarity({type:"loot",flags:{[ID]:{materialDefinition:m}}},true)===spec.rarity)&&(!spec.family||materialFamilies(m).includes(spec.family)));
  if(!pool.length)throw Error("No matching materials are available. The cache has not been consumed.");
  const [id,m]=choose(pool);return [cleanItem(materialData(id,m),spec.count)];
 }
 const map=new Map();
 for(const pack of [...game.packs].filter(p=>eligiblePack(p,spec))){
  let rows;try{rows=await loadCacheRewardRows(pack);}catch(e){console.warn(ID,"Cache reward pack unavailable",pack.collection,e);continue;}
  for(const row of rows){if(!matchesReward(row,spec)||spec.kind==="recipe"&&flag(row,"consumable")?.source==="starter")continue;const key=candidateKey(row,pack);if(!map.has(key))map.set(key,{pack,id:row.id??row._id});}
 }
 const pool=[...map.values()],out=[];
 // Keep the matching pool reusable; resolve and revalidate each actual source.
 while(out.length<spec.count&&pool.length){
  const at=Math.floor(Math.random()*pool.length),ref=pool[at];let doc;try{doc=await ref.pack.getDocument(ref.id);}catch(e){console.warn(ID,"Cache reward source",e);}
  if(!doc||!matchesReward(doc,spec)){pool.splice(at,1);continue;}
  out.push(cleanItem(doc,1));
 }
 if(out.length!==spec.count)throw Error("No matching "+KINDS[spec.kind].toLowerCase()+" rewards are available. Check the matching compendiums and rarity; cache retained.");
 return out;
}
function serial(a,fn){const prev=queues.get(a.uuid)??Promise.resolve(),next=prev.catch(()=>{}).then(fn);queues.set(a.uuid,next);return next.finally(()=>{if(queues.get(a.uuid)===next)queues.delete(a.uuid);});}
async function operate(a,op,args){
 character(a);return serial(a,async()=>{
  if(op==="open"){
   const {item,spec}=actualCache(a,args.cache),configured=cacheSpec(spec);if(configured.kind==="error")throw Error("Open the Error Cache as storage.");
   const result=[...await rewards(configured),...cacheBonus(configured)];
   const outcome=await cacheInventoryTransaction(a,tx=>{const fresh=actualCache(a,item.id);if(JSON.stringify(fresh.spec)!==JSON.stringify(spec))throw Error("Cache contents changed. Retry.");tx.take(rowFor(tx,fresh.item),1);for(const row of result)tx.add(row,quantity(row));return {name:item.name,rewards:result.map(i=>({name:i.name,img:cacheArtworkOverride(i)??i.img,quantity:quantity(i),rarity:itemRarity(i,true)}))};});
   if(a.items.has(item.id))throw Error("Cache removal could not be verified. Ask the GM to inspect the inventory before retrying.");return outcome;
  }
  if(!["deposit","withdraw"].includes(op))throw Error("Unknown cache operation.");
  return cacheInventoryTransaction(a,tx=>{
   const {item,spec}=actualCache(a,args.cache);if(spec.kind!=="error")throw Error("Only an Error Cache can store items.");
   const row=rowFor(tx,item),contents=spec.contents??[],expected=JSON.stringify(contents);
   if(typeof args.snapshot==="string"&&args.snapshot!==expected)throw Error("Cache contents changed. Reopen the cache and retry.");
   let next;
   if(op==="deposit"){
    const source=a.items.get(args.item);if(!source||source.id===item.id||!accessible(source)||!isInventoryItem(source)||isEquippedStorageBag(source))throw Error("This item cannot be stored.");
    if(Object.values(a.getFlag(ID,"professions")?.fishingEquipment??{}).includes(source.id))throw Error("Remove this item from your fishing loadout first.");
    if((source.system?.equipped&&!isPotion(source))||source.system?.attuned||source.system?.container||a.items.some(i=>i.system?.container===source.id||i.system?.container?.id===source.id))throw Error("Unequip this item and empty any native container first.");
    const q=checkedQuantity(args.quantity,quantity(source));next=depositRows(contents,source,q,ERROR_CAPACITY);tx.take(rowFor(tx,source),q);
   }else{
    const withdrawn=withdrawRows(contents,Number(args.index),args.quantity);next=withdrawn.next;tx.add(withdrawn.reward,quantity(withdrawn.reward));
   }
   row.flags[ID][CACHE_FLAG]={...clone(spec),capacity:ERROR_CAPACITY,contents:next};tx.touch(row);return {used:occupied(next)};
  });
 });
}
async function request(a,op,args){
 character(a);
 // Use the same active-GM queue for all cache operations when possible.
 if(isGM())return operate(a,op,args);
 if(!activeGM()){if(op!=="open")return operate(a,op,args);throw Error("A GM must be online to authorize a sealed System Cache.");}
 const requestId=uid();
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{pending.delete(requestId);reject(Error("No reply from the GM. Check the inventory before retrying."));},45000);
  pending.set(requestId,{resolve,reject,timer});
  game.socket.emit(CHANNEL,{type:"systemCacheRequest",requestId,userId:game.user.id,actorUuid:a.uuid,op,args});
 });
}
async function onSocket(message){
 if(message?.type==="systemCacheResponse"&&message.userId===game.user.id){const p=pending.get(message.requestId);if(!p)return;clearTimeout(p.timer);pending.delete(message.requestId);message.error?p.reject(Error(message.error)):p.resolve(message.result);return;}
 if(message?.type!=="systemCacheRequest"||!isGM()||!["open","deposit","withdraw"].includes(message.op))return;
 const key=message.userId+":"+message.requestId;if(completed.has(key)){const response=await completed.get(key);game.socket.emit(CHANNEL,response);return;}
 const action=(async()=>{const response={type:"systemCacheResponse",requestId:message.requestId,userId:message.userId};try{
  const actor=await fromUuid(message.actorUuid),user=game.users.get(message.userId);if(!user?.active||actor?.documentName!=="Actor"||!actor.testUserPermission(user,"OWNER"))throw Error("You do not own this character.");
  const args=message.args??{};response.result=await operate(actor,message.op,{cache:String(args.cache??""),item:String(args.item??""),index:Number(args.index),quantity:Number(args.quantity),snapshot:typeof args.snapshot==="string"?args.snapshot:undefined});
 }catch(e){response.error=e.message;}return response;})();
 completed.set(key,action);setTimeout(()=>completed.delete(key),120000);game.socket.emit(CHANNEL,await action);
}
function win(key,heading,render){
 let root=windows.get(key);if(root?.isConnected){root._render=render;render(root.querySelector(".ts-cache-body"));raiseWindow(root);return root;}
 root=document.createElement("section");root.className="ccs-cs ts-cache-window";root.innerHTML='<header><span><i class="fas fa-cube"></i> '+esc(heading)+'</span><button data-close title="Close"><i class="fas fa-xmark"></i></button></header><div class="ts-cache-body"></div>';
 root._render=render;root.querySelector("[data-close]").onclick=()=>{root.remove();windows.delete(key);};
 const head=root.querySelector("header");head.addEventListener("pointerdown",e=>{if(e.button!==0||e.target.closest("button"))return;const r=root.getBoundingClientRect(),x=e.clientX,y=e.clientY;head.setPointerCapture(e.pointerId);head.onpointermove=ev=>{root.style.left=Math.max(0,Math.min(innerWidth-80,r.left+ev.clientX-x))+"px";root.style.top=Math.max(0,Math.min(innerHeight-45,r.top+ev.clientY-y))+"px";};head.onpointerup=head.onpointercancel=()=>{head.onpointermove=null;};});
 document.body.append(root);windows.set(key,root);registerWindow(root,key);render(root.querySelector(".ts-cache-body"));return root;
}
const rowArt=(row)=>'<img '+rarityAttribute(itemRarity(row,true))+' src="'+esc(cacheArtworkOverride(row)||row.img||"icons/svg/item-bag.svg")+'" alt=""><span>'+esc(row.name)+'</span>';
function rewardWindow(a,result){win("system-cache-result:"+a.uuid,"SYSTEM · CACHE RESOLVED",body=>{body.innerHTML='<h3>'+esc(result.name)+'</h3><p>Rewards transferred to inventory. Any excess has been routed to overflow.</p>'+result.rewards.map(row=>'<div class="ts-cache-row"><img '+rarityAttribute(row.rarity)+' src="'+esc(row.img)+'" alt=""><span>'+esc(row.name)+'</span><b>×'+row.quantity+'</b></div>').join("");});}
function errorWindow(a,id){
 let busy=false;
 const render=body=>{
  let item,spec;try{({item,spec}=actualCache(a,id));}catch(e){body.innerHTML="<p>"+esc(e.message)+"</p>";return;}
  const rows=spec.contents??[],snapshot=JSON.stringify(rows),items=a.items.filter(i=>i.id!==id&&isInventoryItem(i)&&accessible(i)&&(!i.system?.equipped||isPotion(i))&&!i.system?.attuned&&!isEquippedStorageBag(i)&&cacheFlag(i)?.kind!=="error");
  body.innerHTML='<h3>'+esc(item.name)+'</h3><div class="ts-cache-meter"><span>Internal storage</span><b>'+occupied(rows)+' / '+ERROR_CAPACITY+'</b></div><progress value="'+occupied(rows)+'" max="'+ERROR_CAPACITY+'"></progress><div class="ts-cache-list">'+(rows.map((row,n)=>'<div class="ts-cache-row">'+rowArt(row)+'<input data-withdraw-qty="'+n+'" type="number" min="1" max="'+quantity(row)+'" value="'+quantity(row)+'" aria-label="Withdraw quantity"><button data-withdraw="'+n+'">Take</button></div>').join("")||'<p class="ts-cache-muted">Empty</p>')+'</div><div class="ts-cache-drop" data-drop>Drag an item or belt potion here. Each potion takes one slot.</div><div class="ts-cache-formrow"><select data-source aria-label="Item to store"><option value="">Choose an item</option>'+items.map(i=>'<option value="'+esc(i.id)+'">'+esc(i.name)+' ×'+quantity(i)+'</option>').join("")+'</select><input data-deposit-qty type="number" min="1" value="1" aria-label="Store quantity"><button data-deposit>Store</button></div>';
  const run=async(op,args)=>{if(busy)return;busy=true;for(const c of body.querySelectorAll("button,input,select"))c.disabled=true;try{await request(a,op,{cache:id,snapshot,...args});}catch(e){fail(e);}finally{busy=false;if(body.isConnected)render(body);}};
  body.querySelector("[data-deposit]").onclick=()=>run("deposit",{item:body.querySelector("[data-source]").value,quantity:Number(body.querySelector("[data-deposit-qty]").value)});
  for(const b of body.querySelectorAll("[data-withdraw]"))b.onclick=()=>run("withdraw",{index:Number(b.dataset.withdraw),quantity:Number(body.querySelector('[data-withdraw-qty="'+b.dataset.withdraw+'"]').value)});
  const drop=body.querySelector("[data-drop]");drop.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect="move";};drop.ondrop=e=>{e.preventDefault();e.stopPropagation();const d=readStorageDrag(e,INVENTORY_DRAG_MIME);if(d?.actor!==a.uuid)return ui.notifications.warn("Drag an item from this character’s inventory.");const i=a.items.get(d.key);if(i){body.querySelector("[data-source]").value=i.id;body.querySelector("[data-deposit-qty]").value=quantity(i);void run("deposit",{item:i.id,quantity:quantity(i)});}};
 };
 return win("error-cache:"+a.uuid+":"+id,"SYSTEM · ERROR CACHE",render);
}
export async function openSystemCache(item){
 const a=character(item?.actor),{spec}=actualCache(a,item.id);
 if(spec.kind==="error")return errorWindow(a,item.id);
 if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Open "+item.name},content:"<p>Resolve this sealed System Cache? The cache will be permanently consumed and its contents delivered to your inventory.</p>",rejectClose:false}))return;
 const result=await request(a,"open",{cache:item.id});rewardWindow(a,result);
}
function actorOptions(selected){return game.actors.filter(a=>a.type==="character"&&!a.getFlag(ID,"draft")).map(a=>'<option value="'+esc(a.id)+'" '+(a.id===selected?.id?"selected":"")+'>'+esc(a.name)+'</option>').join("");}
const options=(rows,value)=>rows.map(([k,label])=>'<option value="'+esc(k)+'" '+(k===value?"selected":"")+'>'+esc(label)+'</option>').join("");
function specFields(spec,{allowCustom=true,allowError=true}={}){return '<label>Cache type<select name="kind">'+options(Object.entries(KINDS).filter(([k])=>(allowCustom||k!=="custom")&&(allowError||k!=="error")),spec.kind)+'</select></label><label>Rarity<select name="rarity">'+options([["","Any"],...TIERS.map(t=>[t,title(t)])],spec.rarity??"")+'</select></label><label>Material family<select name="family">'+options([["","Any"],...Object.entries(MATERIAL_FAMILIES)],spec.family??"")+'</select></label><label>Reward quantity<input name="count" type="number" min="1" max="100" value="'+(spec.count??1)+'"></label>';}
function readSpec(body,contents=[]){const get=k=>body.querySelector('[name="'+k+'"]')?.value;return cacheSpec({kind:get("kind"),rarity:get("rarity"),family:get("family"),count:get("count"),name:get("cacheName"),contents});}
function wireSpec(body){
 const kind=body.querySelector('[name="kind"]'),rarity=body.querySelector('[name="rarity"]'),family=body.querySelector('[name="family"]'),count=body.querySelector('[name="count"]');
 const update=(reset=false)=>{const k=kind.value,material=k==="material",special=["custom","error"].includes(k);family.closest("label").hidden=!material;rarity.closest("label").hidden=special;count.closest("label").hidden=special;if(reset)count.value=material?3:1;count.max=material?100:20;const custom=body.querySelector("[data-custom]");if(custom)custom.hidden=k!=="custom";};kind.onchange=()=>update(true);update();
}
async function draggedItem(event){
 const inv=readStorageDrag(event,INVENTORY_DRAG_MIME);if(inv){const actor=await fromUuid(inv.actor);return actor?.items.get(inv.key);}
 let data;try{data=JSON.parse(event.dataTransfer.getData("text/plain")||"null");}catch{return null;}
 if(data?.type!=="Item")return null;return data.uuid?fromUuid(data.uuid):game.items.get(data.id);
}
export function openSystemCacheManager(selected){
 if(!game.user.isGM)throw Error("GM only.");let contents=[],spec={kind:"custom",count:1},actorId=selected?.id??"",name="";
 function render(body){
  body.innerHTML='<h3>Create a System Cache</h3><div class="ts-cache-fields"><label>Recipient<select name="recipient"><option value="">Select character</option>'+actorOptions(game.actors.get(actorId))+'</select></label><label>Custom name (optional)<input name="cacheName" maxlength="80" value="'+esc(name)+'"></label>'+specFields(spec)+'</div><div data-custom><div class="ts-cache-drop" data-item-drop>Drop items from a compendium, Items sidebar or inventory</div><div class="ts-cache-formrow"><select data-world-item><option value="">Or choose a world item</option>'+game.items.filter(isInventoryItem).map(i=>'<option value="'+esc(i.id)+'">'+esc(i.name)+'</option>').join("")+'</select><button data-add>Add</button></div><div data-contents></div></div><div class="ts-cache-actions"><button data-token>Grant 1 Ascension Token</button><button data-presets>Build Cache Compendium</button><button data-create>Create World Item</button><button data-give>Grant to Character</button></div>';
  const list=body.querySelector("[data-contents]");
  const redraw=()=>{list.innerHTML=contents.map((row,n)=>'<div class="ts-cache-row">'+rowArt(row)+'<input data-qty="'+n+'" type="number" min="1" max="1000" value="'+quantity(row)+'" aria-label="Reward quantity"><button data-remove="'+n+'" title="Remove"><i class="fas fa-xmark"></i></button></div>').join("");for(const i of list.querySelectorAll("[data-qty]"))i.onchange=()=>{try{contents[i.dataset.qty].system.quantity=checkedQuantity(i.value);}catch(e){fail(e);redraw();}};for(const b of list.querySelectorAll("[data-remove]"))b.onclick=()=>{contents.splice(Number(b.dataset.remove),1);redraw();};};
  const add=i=>{if(!i||!isInventoryItem(i)||cacheFlag(i)?.kind==="error")throw Error("Choose a physical item other than an Error Cache.");if(contents.length>=50)throw Error("Maximum of 50 entries.");contents.push(cleanItem(i,1));redraw();};redraw();
  const drop=body.querySelector("[data-item-drop]");drop.ondragover=e=>e.preventDefault();drop.ondrop=async e=>{e.preventDefault();e.stopPropagation();try{add(await draggedItem(e));}catch(err){fail(err);}};
  body.querySelector("[data-add]").onclick=()=>{try{add(game.items.get(body.querySelector("[data-world-item]").value));}catch(e){fail(e);}};
  wireSpec(body);
  let busy=false;const make=async give=>{if(busy)return;busy=true;try{const config=readSpec(body,contents);if(config.kind==="custom"&&!config.contents.length)throw Error("Add at least one reward to the curated cache.");const data=cacheData(config,MATERIAL_FAMILIES);if(give){const actor=character(game.actors.get(body.querySelector('[name="recipient"]').value));await serial(actor,()=>cacheInventoryTransaction(actor,tx=>tx.add(data,1)));ui.notifications.info(data.name+" granted to "+actor.name+".");}else{await Item.create(data);ui.notifications.info(data.name+" created in the Items sidebar.");}}catch(e){fail(e);}finally{busy=false;}};
  body.querySelector("[data-token]").onclick=async()=>{
   if(busy||!game.user.isGM)return;
   busy=true;
   try{
    const actor=character(game.actors.get(body.querySelector('[name="recipient"]').value));
    await serial(actor,()=>cacheInventoryTransaction(actor,tx=>tx.add(tokenData(),1)));
    ui.notifications.info("Granted one Ascension Token to "+actor.name+".");
   }catch(err){fail(err);}finally{busy=false;}
  };
  body.querySelector("[data-presets]").onclick=()=>buildCacheCompendium().then(()=>ui.notifications.info("System Cache compendium ready.")).catch(fail);body.querySelector("[data-create]").onclick=()=>make(false);body.querySelector("[data-give]").onclick=()=>make(true);
 }
 return win("system-cache-manager","SYSTEM · CACHE ALLOCATION",render);
}
function cacheArtworkUpdates(items){
 return Array.from(items).flatMap(item=>{
  const img=cacheArtworkOverride(item);
  return img?[{_id:item.id,img}]:[];
 });
}
async function refreshWorldCacheArtwork(){
 const updates=cacheArtworkUpdates(game.items);
 if(updates.length)await Item.updateDocuments(updates);
}
let building=false;
async function buildCacheCompendium(){
 if(!game.user.isGM||building)return;building=true;
 let pack,created=false;
 try{
  pack=game.packs.get("world.ts-system-caches");
  if(!pack){
   pack=await foundry.documents.collections.CompendiumCollection.createCompendium({name:"ts-system-caches",label:"The System — System Caches",type:"Item",package:"world",ownership:{PLAYER:"OBSERVER",ASSISTANT:"OWNER"}});
   created=true;
   if(pack.locked)await pack.configure({locked:false});
  }
  const presets=[{kind:"error"},{kind:"material",count:3},...Object.keys(MATERIAL_FAMILIES).map(family=>({kind:"material",family,count:3})),...TIERS.map(rarity=>({kind:"equipment",rarity})),...["weapon","armor","accessory","consumable","potion","food","tool","loot","recipe","book","ascension","bag","kit","scroll","rune"].map(kind=>({kind}))];
  const documents=await pack.getDocuments();
  const existing=new Set(documents.map(i=>flag(i,"cachePreset")));
  const rows=presets.map(spec=>{const row=cacheData(spec,MATERIAL_FAMILIES);row.flags[ID].cachePreset=[spec.kind,spec.rarity??"",spec.family??""].join(":");return row;}).filter(row=>!existing.has(row.flags[ID].cachePreset));
  if(!documents.some(isToken))rows.push(tokenData());
 const updates=cacheArtworkUpdates(documents);
  if(!rows.length&&!updates.length)return;
  if(pack.locked)throw Error("Unlock The System — System Caches in the Compendium sidebar, then run Build Cache Compendium.");
  if(rows.length)await Item.createDocuments(rows,{pack:pack.collection});
  if(updates.length)await Item.updateDocuments(updates,{pack:pack.collection});
 }finally{
  try{if(created&&pack&&!pack.locked)await pack.configure({locked:true});}
  finally{building=false;}
 }
}
function definitions(){return {...BUILTINS,...game.settings.get(ID,SETTING)};}
function announce(a,record){if(!record)return;ChatMessage.create({speaker:ChatMessage.getSpeaker({alias:"The System"}),content:'<h3><i class="fas fa-trophy"></i> Achievement Unlocked: '+esc(record.title)+'</h3><p>'+esc(a.name)+' — '+esc(record.description)+'</p>'+(record.reward?'<p>Reward: '+esc(record.reward)+'</p>':"")}).catch(e=>console.warn(ID,"Achievement notification",e));}
export function awardRevival(a){if(!isGM())throw Error("Active GM required.");return award(a,"price-of-tomorrow");}
async function award(a,key){
 const d=definitions()[key];if(!d)throw Error("Achievement definition not found.");return serial(a,async()=>{const result=await cacheInventoryTransaction(character(a),tx=>awardInto(tx,a,key,d));if(result)announce(a,result);return result;});
}
export function openAchievementLog(a){
 character(a);return win("achievement-log:"+a.uuid,"SYSTEM · ACHIEVEMENTS",body=>{
  const entries=Object.values(a.getFlag(ID,ACH_FLAG)??{}).sort((x,y)=>y.earnedAt-x.earnedAt);
  body.innerHTML='<h3>'+esc(a.name)+'</h3><div class="ts-cache-meter"><span>Achievements unlocked</span><b>'+entries.length+'</b></div>'+(entries.map(row=>'<article class="ts-cache-ach"><i class="fas fa-trophy"></i><div><b>'+esc(row.title)+'</b><p>'+esc(row.description)+'</p>'+(row.reward?'<small>Reward: '+esc(row.reward)+'</small>':"")+'<small>'+esc(new Date(row.earnedAt).toLocaleDateString())+'</small></div></article>').join("")||'<p class="ts-cache-muted">No achievements unlocked.</p>');
 });
}
export function openAchievementManager(selected){
 if(!game.user.isGM)throw Error("GM only.");let selectedId=selected?.id??"";
 const render=body=>{
  const defs=definitions();body.innerHTML='<h3>Award Achievement</h3><div class="ts-cache-fields"><label>Character<select name="actor"><option value="">Select character</option>'+actorOptions(game.actors.get(selectedId))+'</select></label><label>Achievement<select name="achievement">'+options(Object.entries(defs).map(([k,d])=>[k,d.title]),"")+'</select></label></div><button data-award>Award Once</button><hr><h3>Create Achievement</h3><label>Title<input name="title" maxlength="80"></label><label>Description<textarea name="description" maxlength="500" rows="3"></textarea></label><label class="ts-cache-check"><input type="checkbox" name="reward" checked> Grant a reward cache</label><label>Existing prepared cache (optional)<select name="preparedCache"><option value="">Configure reward below</option>'+game.items.filter(i=>cacheFlag(i)&&!(cacheFlag(i).kind==="error"&&cacheFlag(i).contents?.length)).map(i=>'<option value="'+esc(i.id)+'">'+esc(i.name)+'</option>').join("")+'</select></label><div class="ts-cache-fields">'+specFields({kind:"equipment",rarity:"uncommon",count:1},{allowCustom:false,allowError:true})+'</div><button data-save>Save Achievement</button><div class="ts-cache-list">'+Object.entries(defs).map(([k,d])=>'<article class="ts-cache-ach"><i class="fas fa-trophy"></i><div><b>'+esc(d.title)+'</b><p>'+esc(d.description)+'</p><small>'+(Object.hasOwn(BUILTINS,k)?"Automatic":"GM awarded")+'</small></div></article>').join("")+'</div>';
  wireSpec(body);let busy=false;const run=async fn=>{if(busy)return;busy=true;try{await fn();}catch(e){fail(e);}finally{busy=false;}};
  body.querySelector("[data-award]").onclick=()=>run(async()=>{selectedId=body.querySelector('[name="actor"]').value;const a=character(game.actors.get(selectedId));const key=body.querySelector('[name="achievement"]').value;const record=await award(a,key);ui.notifications.info(record?record.title+" awarded to "+a.name+".":a.name+" already earned this achievement.");});
  body.querySelector("[data-save]").onclick=()=>run(async()=>{const title=body.querySelector('[name="title"]').value.trim(),description=body.querySelector('[name="description"]').value.trim();if(!title||!description)throw Error("Enter a title and description.");const custom=clone(game.settings.get(ID,SETTING)??{});const picked=game.items.get(body.querySelector('[name="preparedCache"]').value);const reward=body.querySelector('[name="reward"]').checked?(picked?cacheSpec({...cacheFlag(picked),name:picked.name}):readSpec(body)):null;custom["gm-"+uid()]={title,description,reward};await game.settings.set(ID,SETTING,custom);ui.notifications.info("Achievement saved.");render(body);});
 };
 return win("system-achievement-manager","SYSTEM · ACHIEVEMENT REGISTRY",render);
}
// Combat detection uses a transition from living to defeated, not an existing corpse.
const encounters=new Map();
const hp=c=>Number(c?.actor?.system?.attributes?.hp?.value);
const hostile=c=>c?.actor?.type==="npc"&&Number(c.token?.disposition??c.token?.document?.disposition)===-1;
const party=c=>c?.actor?.type==="character"&&c.actor.hasPlayerOwner&&!c.actor.getFlag(ID,"draft");
function observeCombat(combat,allowAward=true){
 if(!isGM()||!combat?.started)return;
 const combatants=[...combat.combatants],hostiles=combatants.filter(hostile),allies=combatants.filter(party);
 let state=encounters.get(combat.id);
 if(!state){state={hp:new Map(hostiles.map(c=>[c.id,hp(c)])),foes:new Set(hostiles.filter(c=>hp(c)>0).map(c=>c.id)),defeated:new Set(),victory:false};encounters.set(combat.id,state);return;}
 for(const c of hostiles){const before=state.hp.get(c.id),now=hp(c);if(now>0)state.foes.add(c.id);if(before>0&&now<=0){state.defeated.add(c.id);
  if(allowAward&&Number(combat.round)===1&&Number(combat.turn)===0&&/^giant spider$/i.test(c.actor.name.trim()))for(const ally of allies.filter(x=>hp(x)>0))void award(ally.actor,"web-of-regret").catch(fail);
 }state.hp.set(c.id,now);}
 if(allowAward&&!state.victory&&state.foes.size&&[...state.foes].every(id=>state.defeated.has(id))&&hostiles.every(c=>hp(c)<=0)){state.victory=true;for(const ally of allies.filter(c=>hp(c)===1&&Number(c.actor.system.attributes.hp.max)>1))void award(ally.actor,"last-thread").catch(fail);}
}
function refreshActor(a){
 for(const [key,root] of windows){if(!root.isConnected){windows.delete(key);continue;}if(key==="achievement-log:"+a?.uuid||key.startsWith("error-cache:"+a?.uuid+":")){if(root.querySelector("button:disabled"))continue;root._render(root.querySelector(".ts-cache-body"));}}
}
Hooks.once("init",()=>game.settings.register(ID,SETTING,{scope:"world",config:false,type:Object,default:{}}));
Hooks.once("ready",()=>{
 Object.assign(game.modules.get(ID).api??={}, {openSystemCache,openSystemCacheManager,openAchievementLog,openAchievementManager,canOpenSystemCache:accessible,announceSystemAchievement:announce});
 game.socket.on(CHANNEL,message=>void onSocket(message).catch(fail));
 if(isGM()){
  const pack=game.packs.get("world.ts-system-caches");
  void refreshWorldCacheArtwork().catch(e=>console.warn(ID,"Cache artwork update",e));
  if(!pack)void buildCacheCompendium().catch(e=>console.warn(ID,"Cache compendium initialization",e));
 }
 for(const combat of game.combats)observeCombat(combat,false);
});
Hooks.on("updateCombat",combat=>observeCombat(combat));
Hooks.on("combatStart",combat=>observeCombat(combat,false));
Hooks.on("updateCombatant",c=>observeCombat(c.parent));
Hooks.on("deleteCombat",c=>encounters.delete(c.id));
Hooks.on("updateActor",a=>{refreshActor(a);for(const combat of game.combats??[])if(combat.started&&combat.combatants.some(c=>c.actor?.uuid===a.uuid))observeCombat(combat);});
Hooks.on("updateToken",t=>{if(t.actor){refreshActor(t.actor);for(const combat of game.combats??[])if(combat.started&&combat.combatants.some(c=>c.tokenId===t.id&&c.token?.parent?.id===t.parent?.id))observeCombat(combat);}});
for(const hook of ["createItem","updateItem","deleteItem"])Hooks.on(hook,i=>{if(i.actor)refreshActor(i.actor);});
