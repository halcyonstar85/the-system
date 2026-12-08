import {entryMetadata,matchesFilters,compareEntries,filterChoices,crLabel} from "./compendium-filter-model.mjs";
const ID="the-system";
const choicesByPack=new Map(),renderState=new WeakMap(),indexLoads=new WeakMap();
const initial=()=>({sort:"native",type:"",rarity:"",cr:""});
const fields={Item:["type","system.rarity","flags.the-system.materialDefinition.rarity","flags.the-system.materialDefinition.cr"],Actor:["type","system.details.cr","system.details.type.value","system.details.type.custom"]};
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
 const wrap=document.createElement("label");wrap.className="ts-compendium-field";
 const title=document.createElement("span");title.textContent=label;
 const input=document.createElement("select");input.dataset.filterKey=key;input.setAttribute("aria-label",label);
 for(const [id,name] of options){const opt=document.createElement("option");opt.value=id;opt.textContent=name;input.append(opt);}
 input.value=options.some(([id])=>id===value)?value:options[0][0];wrap.append(title,input);return wrap;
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
 const parts=[m.typeLabel];if(m.rarityLabel)parts.push(m.rarityLabel);if(m.cr!==null)parts.push("CR "+crLabel(m.cr));
 badge.textContent=parts.join(" · ");badge.dataset.rarity=m.rarity;badge.title=badge.textContent;
}
async function enhance(app){
 const pack=getPack(app),root=app?.element;
 if(!pack||!(root instanceof HTMLElement)||!root.isConnected)return;
 const kind=pack.documentName??app.documentName;
 const list=root.querySelector(".directory-list,ol.directory,ul.directory");
 if(!list)return;
 const header=root.querySelector(".directory-header")??root.querySelector("[data-application-part=\"header\"]");
 const existing=renderState.get(app);
 if(existing?.root===root&&existing.list===list&&existing.toolbar.isConnected&&existing.pending)return;
 if(existing?.root===root&&existing.list===list&&existing.toolbar.isConnected&&existing.done){
  // A render may refresh only the list's children. Rebuild the view from current index metadata.
  if(existing.rows.every(r=>r.el.isConnected)&&entryRows(list,existing.metadata).length===existing.rows.length)return;
 }
 existing?.toolbar.remove();
 const toolbar=document.createElement("div");toolbar.className="ts-compendium-tools";toolbar.textContent="Loading filters…";
 root.classList.add("ts-compendium-enhanced");list.classList.add("ts-compendium-list");
 if(header&&!list.contains(header)){header.classList.add("ts-compendium-filter-header");header.append(toolbar);}
 else{list.parentElement.classList.add("ts-compendium-filter-layout");list.before(toolbar);}
 const context={root,list,toolbar,pending:true};renderState.set(app,context);
 try{
  const index=await requestIndex(pack,kind);
  if(renderState.get(app)!==context||!root.isConnected||!toolbar.isConnected)return;
  const entries=indexEntries(index).map(e=>entryMetadata(e,kind)),metadata=new Map(entries.map(e=>[e.id,e]));
  const rows=entryRows(list,metadata),original=new Map(rows.map((r,i)=>[r.el,i]));
  context.metadata=metadata;context.rows=rows;context.done=true;context.pending=false;
  const key=pack.collection??pack.metadata?.id??app.id,selected=choicesByPack.get(key)??initial();
  const rarity=filterChoices(entries,"rarity"),cr=filterChoices(entries,"cr"),type=filterChoices(entries,"type");
  const sortOptions=[["native","Default"],["name","Name A–Z"],["name-desc","Name Z–A"],["type","Type A–Z"]];
  if(kind==="Item"||rarity.length)sortOptions.push(["rarity-asc","Rarity: low to high"],["rarity-desc","Rarity: high to low"]);
  if(kind==="Actor"||cr.length)sortOptions.push(["cr-asc","CR: low to high"],["cr-desc","CR: high to low"]);
  toolbar.replaceChildren(select("Sort by","sort",sortOptions,selected.sort),select(kind==="Actor"?"Creature / actor type":"Item type","type",[["","All types"],...type],selected.type));
  if(kind==="Item"||rarity.length)toolbar.append(select("Rarity","rarity",[["","All rarities"],...rarity],selected.rarity));
  if(kind==="Actor"||cr.length)toolbar.append(select("Challenge rating","cr",[["","All CRs"],...cr],selected.cr));
  const footer=document.createElement("div");footer.className="ts-compendium-footer";const count=document.createElement("small");count.setAttribute("aria-live","polite");
  const reset=document.createElement("button");reset.type="button";reset.textContent="Reset";footer.append(count,reset);toolbar.append(footer);
  for(const row of rows)decorate(row,kind);
  function apply(){
   const next=initial();for(const el of toolbar.querySelectorAll("select[data-filter-key]"))next[el.dataset.filterKey]=el.value;choicesByPack.set(key,next);
   let matching=0;
   for(const row of rows){const visible=matchesFilters(row.meta,next);row.el.classList.toggle("ts-compendium-filtered",!visible);if(visible)matching++;}
   restoreOrder(entryRows(list,metadata),original,next.sort);count.textContent=matching+" / "+rows.length+" match filters";
  }
  toolbar.addEventListener("change",apply);reset.addEventListener("click",()=>{for(const el of toolbar.querySelectorAll("select"))el.selectedIndex=0;apply();});apply();
 }catch(error){
  context.pending=false;console.warn(ID,"Compendium filters unavailable",error);toolbar.textContent="Filters unavailable — reopen the pack to retry.";
 }
}
function onRender(app){enhance(app).catch(error=>console.warn(ID,"Compendium filters",error));}
Hooks.on("renderCompendium",onRender);
Hooks.on("renderApplicationV2",onRender);
