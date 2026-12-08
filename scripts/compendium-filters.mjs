import {normalizeRarity,itemRarity} from "./item-rarity-frame.mjs";
import {styleCompendiumWindow,prepareCompendiumScroll} from "./compendium-window.mjs";
import {entryMetadata,matchesFilters,compareEntries,filterChoices,crLabel} from "./compendium-filter-model.mjs";
const ID="the-system";
const choicesByPack=new Map(),renderState=new WeakMap(),indexLoads=new WeakMap();
const initial=()=>({sort:"native",type:"",rarity:"",cr:""});
const fields={Item:["type","system.rarity","flags.the-system.materialDefinition.rarity","flags.the-system.materialDefinition.cr","flags.the-system.materialDefinition.materialLevel","flags.the-system.rewardTier","flags.the-system.consumable.tier"],Actor:["type","system.details.cr","system.details.type.value","system.details.type.custom"]};
function getPack(app){
 const collection=app?.collection??app?.pack;
 return collection&&typeof collection.getIndex==="function"&&collection.index&&fields[collection.documentName??app.documentName]?collection:null;
}
function indexEntries(index){return index?.contents??Array.from(index?.values?.()??[]);}
function requestIndex(pack,kind){
 if(indexLoads.has(pack))return indexLoads.get(pack);
 const request=Promise.resolve().then(()=>pack.getIndex({fields:fields[kind]})).finally(()=>{indexLoads.delete(pack);});
 indexLoads.set(pack,request);return request;
}
function select(label,key,options,value){
 const input=document.createElement("select");input.className="ts-compendium-field";input.dataset.filterKey=key;input.setAttribute("aria-label",label);input.title=label;
 for(const [id,name] of options){const opt=document.createElement("option");opt.value=id;opt.textContent=name;input.append(opt);}
 input.value=options.some(([id])=>id===value)?value:options[0][0];return input;
}
function entryRows(root,metadata){
 // Foundry v14 uses directory entries with data-entry-id; older/custom templates may use document-id.
 const candidates=root.querySelectorAll("li[data-entry-id],li[data-document-id],.directory-item[data-entry-id],.directory-item[data-document-id]");
 const rows=[];const used=new Set();
 for(const el of candidates){
  if(el.matches(".folder,[data-folder-id]")&&!el.matches(".document,.entry"))continue;
  const id=el.dataset.entryId??el.dataset.documentId,meta=metadata.get(id);
  if(!meta||used.has(id))continue;used.add(id);rows.push({el,meta});
 }
 return rows;
}
function restoreOrder(rows,original,sort){
 const groups=new Map();for(const r of rows){const parent=r.el.parentElement;if(!parent)continue;if(!groups.has(parent))groups.set(parent,[]);groups.get(parent).push(r);}
 // Only reorder siblings; never change documents' folder membership or persisted sort values.
 for(const [parent,group] of groups){
  if(group.length<2)continue;
  const ordered=[...group].sort((a,b)=>sort==="native"?original.get(a.el)-original.get(b.el):compareEntries(a.meta,b.meta,sort)||original.get(a.el)-original.get(b.el));
  if(ordered.every((r,i)=>r===group[i]))continue;
  const anchors=group.map(r=>{const anchor=document.createComment("ts-compendium-entry");parent.insertBefore(anchor,r.el);return anchor;});
  ordered.forEach((r,i)=>anchors[i].replaceWith(r.el));
 }
}
function decorate(row,kind){
 const el=row.el,m=row.meta;let badge=el.querySelector(":scope > .ts-compendium-meta");
 if(!badge){badge=document.createElement("span");badge.className="ts-compendium-meta";el.append(badge);}
 const img=el.querySelector("img");if(img&&kind==="Item"){const tier=normalizeRarity(m.rarity)||itemRarity({type:m.type});if(tier)img.dataset.tsRarity=tier;else delete img.dataset.tsRarity;}if(img&&!img.dataset.tsFallback){img.dataset.tsFallback="1";const fallback=()=>{img.alt="";img.classList.add("ts-compendium-missing-image");};img.addEventListener("error",fallback,{once:true});if(img.complete&&!img.naturalWidth)fallback();}
 const parts=[m.typeLabel];if(m.rarityLabel)parts.push(m.rarityLabel);if(m.cr!==null)parts.push("CR "+crLabel(m.cr));
 badge.textContent=parts.join(" · ");badge.dataset.rarity=m.rarity;badge.title=badge.textContent;
}
async function enhance(app){
 const pack=getPack(app),root=app?.element;
 if(!pack||!(root instanceof HTMLElement)||!root.isConnected)return;
 const kind=pack.documentName??app.documentName;
 const list=root.querySelector(".directory-list,ol.directory,ul.directory");
 if(!list)return;
 styleCompendiumWindow(app,pack);
 prepareCompendiumScroll(root,list);
 const existing=renderState.get(app);
 if(existing?.root===root&&existing.list===list&&existing.toolbar.isConnected&&existing.pending)return;
 if(existing?.root===root&&existing.list===list&&existing.toolbar.isConnected&&existing.done){
  // A render may refresh only the list's children. Rebuild the view from current index metadata.
  if(existing.rows.every(r=>r.el.isConnected)&&entryRows(list,existing.metadata).length===existing.rows.length)return;
 }
 existing?.toolbar.remove();
 const toolbar=document.createElement("div");toolbar.className="ts-compendium-tools";toolbar.textContent="Loading filters…";
 root.classList.add("ts-compendium-enhanced");list.classList.add("ts-compendium-list");
 list.before(toolbar);
 const context={root,list,toolbar,pending:true};renderState.set(app,context);
 try{
  const index=await requestIndex(pack,kind);
  if(renderState.get(app)!==context||!root.isConnected||!toolbar.isConnected)return;
  const entries=indexEntries(index).map(e=>entryMetadata(e,kind)),metadata=new Map(entries.map(e=>[e.id,e]));
  const rows=entryRows(list,metadata),original=new Map(rows.map((r,i)=>[r.el,i]));
  context.metadata=metadata;context.rows=rows;context.done=true;context.pending=false;
  const key=pack.collection??pack.metadata?.id??app.id,selected=choicesByPack.get(key)??initial();
  const rarity=filterChoices(entries,"rarity"),cr=filterChoices(entries,"cr"),type=filterChoices(entries,"type");
  const sortOptions=[["native","Sort: Default"],["name","Name ↑"],["name-desc","Name ↓"],["type","Type ↑"]];
  if(kind==="Item"||rarity.length)sortOptions.push(["rarity-asc","Rarity ↑"],["rarity-desc","Rarity ↓"]);
  if(kind==="Actor"||cr.length)sortOptions.push(["cr-asc","CR ↑"],["cr-desc","CR ↓"]);
  toolbar.replaceChildren(select("Sort by","sort",sortOptions,selected.sort),select(kind==="Actor"?"Creature / actor type":"Item type","type",[["","All types"],...type],selected.type));
  if(kind==="Item"||rarity.length)toolbar.append(select("Rarity","rarity",[["","All rarities"],...rarity],selected.rarity));
  if(kind==="Actor"||cr.length)toolbar.append(select("Challenge rating","cr",[["","All CRs"],...cr],selected.cr));
  const count=document.createElement("small");count.className="ts-compendium-count";count.setAttribute("aria-live","polite");
  const reset=document.createElement("button");reset.type="button";reset.className="ts-compendium-reset";reset.title="Reset sorting and filters";reset.setAttribute("aria-label",reset.title);reset.innerHTML='<i class="fas fa-rotate-left" aria-hidden="true"></i>';toolbar.append(reset,count);
  for(const row of rows)decorate(row,kind);
  function apply(){
   const next=initial();for(const el of toolbar.querySelectorAll("select[data-filter-key]"))next[el.dataset.filterKey]=el.value;choicesByPack.set(key,next);
   let matching=0;
   for(const row of rows){const visible=matchesFilters(row.meta,next);row.el.classList.toggle("ts-compendium-filtered",!visible);if(visible)matching++;}
   restoreOrder(entryRows(list,metadata),original,next.sort);count.textContent=matching+"/"+rows.length;count.title=matching+" of "+rows.length+" entries match filters";
  }
  toolbar.addEventListener("change",apply);reset.addEventListener("click",()=>{for(const el of toolbar.querySelectorAll("select"))el.selectedIndex=0;apply();});apply();
 }catch(error){
  context.pending=false;console.warn(ID,"Compendium filters unavailable",error);toolbar.textContent="Filters unavailable — reopen the pack to retry.";
 }
}
function onRender(app){enhance(app).catch(error=>console.warn(ID,"Compendium filters",error));}
Hooks.on("renderCompendium",onRender);
Hooks.on("renderApplicationV2",onRender);
