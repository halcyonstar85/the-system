import {storageItemArtwork,guildBankView,nearbyObelisk,migrateOwnedLegacyBank,initializeInventory,inventoryView,storageTargets,bankWithdrawalDestination,PACKED_KEY,packedTransferAccess,inventoryJob,bankDeposit,bankDepositAllowed,INVENTORY_DRAG_MIME,BANK_DRAG_MIME,readStorageDrag,bankWithdraw,moveGuildBankItem,renameGuildBankBag} from "./inventory-storage.mjs";
import {registerWindow,raiseWindow,windowViewport} from "./window-manager.mjs";
import {itemRarity} from "./item-rarity-frame.mjs";
const ID="the-system",PAGE=60,windows=new Map();
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const button=(action,label,ico="",disabled=false,extra="")=>'<button type="button" data-bank-action="'+esc(action)+'" '+(disabled?"disabled":"")+' '+extra+'>'+(ico?'<i class="fas fa-'+ico+'" aria-hidden="true"></i> ':"")+esc(label)+'</button>';
function visibleName(i,isGM){return isGM||i.system?.identified!==false?i.name:i.system?.unidentified?.name||"Unidentified item";}
export function bankPage(items,query="",page=0,isGM=false){
 const matches=items.filter(i=>String(visibleName(i,isGM)).toLowerCase().includes(query.toLowerCase())).sort((a,b)=>String(visibleName(a,isGM)).localeCompare(String(visibleName(b,isGM))));
 const pages=Math.max(1,Math.ceil(matches.length/PAGE)),index=Math.max(0,Math.min(pages-1,page));
 return {items:matches.slice(index*PAGE,(index+1)*PAGE),count:matches.length,pages,page:index};
}
function close(w){w.root.remove();if(windows.get(w.actor.uuid)===w)windows.delete(w.actor.uuid);}
function paint(w){
 if(!w.root.isConnected)return;
 if(!nearbyObelisk(w.actor,w.tile)){close(w);return;}
 const data=guildBankView(),bag=data.bags[w.bag]??data.bags[0],v=inventoryView(w.actor),open=packedTransferAccess(w.actor),blocked=w.busy||data.pending,job=inventoryJob(w.actor);
 const page=bankPage(bag.items,w.search,w.page,game.user.isGM);w.page=page.page;
 const root=w.root;
 root.querySelector(".ts-guild-bank-slots").innerHTML=data.bags.map(b=>button("bag",b.name,b.key?"bag-shopping":"landmark",w.busy,'data-bag="'+b.key+'" class="'+(b.key===bag.key?"selected":"")+'" aria-pressed="'+(b.key===bag.key)+'" title="'+esc(b.name+" · "+b.used+" slots")+'"') .replace("</button>","<small>"+b.used+"</small></button>")).join("");
 root.querySelector(".ts-guild-bank-count").textContent=bag.name+" · "+bag.used+" slots · "+data.used+" total · Unlimited capacity";
 const rename=root.querySelector(".ts-guild-bank-rename");rename.hidden=bag.key===0;
 const input=rename.querySelector("input");if(root.ownerDocument.activeElement!==input)input.value=bag.name;input.disabled=blocked;rename.querySelector("button").disabled=blocked;
 root.querySelector(".ts-guild-bank-grid").innerHTML=page.items.map(i=>{
  const n=visibleName(i,game.user.isGM),targets=storageTargets(v,i,"bank").filter(([key])=>open||key!==PACKED_KEY),rarity=itemRarity(i,game.user.isGM),automatic=bankWithdrawalDestination(v,i),autoTarget=targets.find(([key])=>key===automatic);
  return '<article class="ts-guild-bank-card" data-bank-key="'+esc(i._id)+'"><div class="ts-guild-bank-item" draggable="'+(!blocked&&!job)+'" title="Drag to inventory or another bank bag"><img src="'+esc(storageItemArtwork(i))+'" alt=""><div><b>'+esc(n)+'</b><small>'+esc(rarity||"")+" · ×"+esc(i.system?.quantity??1)+'</small></div></div><div class="ts-guild-bank-transfer"><select data-destination aria-label="Withdrawal destination" '+(!targets.length||blocked||job?"disabled":"")+'>'+(!targets.length?'<option>No space available</option>':(autoTarget?'<option value="auto">Automatic · '+esc(autoTarget[1].name)+'</option>':"")+targets.map(([key,z])=>'<option value="'+esc(key)+'">'+esc(z.name)+'</option>').join(""))+'</select>'+button("withdraw","Withdraw","arrow-down",!targets.length||blocked||!!job)+'</div><div class="ts-guild-bank-transfer"><select data-organize aria-label="Move to bank bag" '+(blocked?"disabled":"")+'>'+data.bags.filter(b=>b.key!==bag.key).map(b=>'<option value="'+b.key+'">'+esc(b.name)+'</option>').join("")+'</select>'+button("move","Move","right-left",blocked)+'</div></article>';
 }).join("")||'<p class="ts-guild-bank-empty">No items in this bag.</p>';
 root.querySelector(".ts-guild-bank-pages").innerHTML=button("previous","Previous","chevron-left",w.page===0||w.busy)+'<span>Page '+(w.page+1)+' / '+page.pages+' · '+page.count+' stacks</span>'+button("next","Next","chevron-right",w.page>=page.pages-1||w.busy);
}
async function handle(w,e){
 const b=e.target.closest("button[data-bank-action]"),action=b?.dataset.bankAction;
 if(!action||b.disabled||w.busy)return;
 if(action==="close"){close(w);return;}
 if(action==="minimize"){w.root.classList.toggle("collapsed");return;}
 if(!nearbyObelisk(w.actor,w.tile)){close(w);return;}
 if(action==="bag"){w.bag=Number(b.dataset.bag);w.page=0;w.search="";w.root.querySelector("[data-search]").value="";paint(w);return;}
 if(action==="previous"||action==="next"){w.page+=action==="next"?1:-1;paint(w);return;}
 if(action==="inventory"){await game.modules.get(ID).api.openBag(w.actor);return;}
 const card=b.closest("[data-bank-key]"),key=card?.dataset.bankKey;
 const destination=card?.querySelector("[data-destination]")?.value,bag=Number(card?.querySelector("[data-organize]")?.value);
 const name=w.root.querySelector(".ts-guild-bank-rename input").value.trim();
 w.busy=true;paint(w);
 try{
  if(action==="withdraw"&&key&&destination)await bankWithdraw(w.actor,key,destination);
  else if(action==="move"&&key)await moveGuildBankItem(w.actor,key,bag);
  else if(action==="rename"&&w.bag)await renameGuildBankBag(w.actor,w.bag,name);
 }catch(err){console.error(ID,"Guild bank",err);ui.notifications.error(err.message??String(err));}
 finally{w.busy=false;paint(w);}
}
export async function openGuildBank(actor,tile){
 if(!tile||!nearbyObelisk(actor,tile))throw Error("Approach the Obelisk to access the guild bank.");
 await initializeInventory(actor);await migrateOwnedLegacyBank(actor);
 if(!nearbyObelisk(actor,tile))throw Error("The Obelisk is out of range.");
 const existing=windows.get(actor.uuid);
 if(existing?.root.isConnected){existing.tile=tile;existing.root.classList.remove("collapsed");raiseWindow(existing.root);paint(existing);return;}
 const root=document.createElement("section");root.className="ccs-cs ts-guild-bank-window";root.setAttribute("role","dialog");root.setAttribute("aria-label","Guild Bank");
 root.style.left=Math.max(0,(innerWidth-680)/2)+"px";root.style.top=Math.max(0,(innerHeight-580)/2)+"px";
 root.innerHTML='<header><span><i class="fas fa-landmark"></i> SYSTEM // GUILD BANK</span><div>'+button("minimize","","minus",false,'title="Minimize" aria-label="Minimize"')+button("close","","xmark",false,'title="Close" aria-label="Close"')+'</div></header><div class="ccs-cs-main ts-guild-bank-body"><div class="ts-guild-bank-toolbar"><b>'+esc(actor.name)+'</b>'+button("inventory","Open Inventory","backpack")+'</div><div class="ts-guild-bank-slots"></div><div class="ts-guild-bank-rename"><input maxlength="32" aria-label="Bank bag name">'+button("rename","Rename","pen")+'</div><input data-search type="search" placeholder="Search this bag" aria-label="Search bank items"><div class="ts-guild-bank-count"></div><small class="ts-guild-bank-drag-hint">Drag items between inventory and bank bags.</small><div class="ts-guild-bank-grid"></div><footer class="ts-guild-bank-pages"></footer></div>';
 document.body.append(root);const w={actor,tile,root,bag:0,page:0,search:"",busy:false};windows.set(actor.uuid,w);registerWindow(root,"guild-bank");
 root.addEventListener("click",e=>handle(w,e).catch(err=>ui.notifications.error(err.message)));
 root.addEventListener("dragstart",e=>{
  const row=e.target.closest(".ts-guild-bank-item")?.closest("[data-bank-key]");
  if(!row||w.busy||inventoryJob(actor)||!nearbyObelisk(actor,w.tile)||!e.dataTransfer){e.preventDefault();return;}
  const data=JSON.stringify({type:"TheSystemBankItem",actor:actor.uuid,key:row.dataset.bankKey});
  e.dataTransfer.setData(BANK_DRAG_MIME,data);e.dataTransfer.setData("text/plain",data);e.dataTransfer.effectAllowed="move";e.stopPropagation();
 });
 const dropBag=target=>{const slot=target.closest("button[data-bag]");return slot?Number(slot.dataset.bag):target.closest(".ts-guild-bank-grid")?w.bag:null;};
 root.addEventListener("dragover",e=>{
  if(w.busy||inventoryJob(actor)||!nearbyObelisk(actor,w.tile)||dropBag(e.target)===null||!Array.from(e.dataTransfer?.types??[]).some(t=>t===BANK_DRAG_MIME||t===INVENTORY_DRAG_MIME))return;
  e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect="move";root.classList.add("ccs-cs-drop");
 });
 root.addEventListener("dragleave",e=>{if(!root.contains(e.relatedTarget))root.classList.remove("ccs-cs-drop");});
 root.addEventListener("drop",async e=>{
  root.classList.remove("ccs-cs-drop");const bag=dropBag(e.target),stored=readStorageDrag(e,BANK_DRAG_MIME),owned=readStorageDrag(e,INVENTORY_DRAG_MIME);
  if(!stored&&!owned)return;e.preventDefault();e.stopPropagation();
  if(bag===null||w.busy)return;
  try{
   if(!nearbyObelisk(actor,w.tile))throw Error("The Obelisk is out of range.");
   if((stored??owned).actor!==actor.uuid)throw Error("Use the inventory for the character accessing this bank.");
   w.busy=true;paint(w);
   if(stored)await moveGuildBankItem(actor,stored.key,bag);
   else{const item=actor.items.get(owned.key);if(!bankDepositAllowed(actor,item))throw Error("This item cannot be deposited.");await bankDeposit(actor,owned.key,bag);}
  }catch(err){ui.notifications.error(err.message??String(err));}
  finally{w.busy=false;paint(w);}
 });
 root.querySelector("[data-search]").addEventListener("input",e=>{w.search=e.target.value;w.page=0;paint(w);});
 const header=root.querySelector("header");header.addEventListener("pointerdown",e=>{if(e.button!==0||e.target.closest("button")||root.classList.contains("ccs-external-window"))return;const r=root.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;header.setPointerCapture(e.pointerId);const move=e=>{const view=windowViewport(root);root.style.left=Math.max(0,Math.min(view.innerWidth-80,e.clientX-dx))+"px";root.style.top=Math.max(0,Math.min(view.innerHeight-35,e.clientY-dy))+"px";};header.addEventListener("pointermove",move);header.addEventListener("lostpointercapture",()=>header.removeEventListener("pointermove",move),{once:true});});
 paint(w);
}
function refresh(actor){const w=windows.get(actor?.uuid);if(w?.root.isConnected&&!w.busy)paint(w);}
Hooks.on("tsGuildBankChanged",()=>{for(const w of windows.values())if(!w.busy)paint(w);});
Hooks.on("updateActor",refresh);
for(const event of ["createItem","updateItem","deleteItem","createActiveEffect","updateActiveEffect","deleteActiveEffect"])Hooks.on(event,d=>refresh(d.actor??d.parent));
Hooks.on("updateToken",t=>refresh(t.actor));
for(const event of ["updateTile","deleteTile","updateCombat","deleteCombat"])Hooks.on(event,()=>{for(const w of windows.values())if(!w.busy)paint(w);});
Hooks.on("canvasTearDown",()=>{for(const w of windows.values())close(w);});
