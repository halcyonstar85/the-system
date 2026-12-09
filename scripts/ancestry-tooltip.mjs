import {readableRulesText,itemDescription} from "./advancement.mjs";
const list=v=>Array.isArray(v)?v:typeof v==="string"?[v]:v?.values?[...v.values()]:Object.values(v??{});
const clean=v=>String(v??"").replace(/\s+/g," ").trim();
const title=v=>String(v??"").replace(/[-_]/g," ").replace(/\b\w/g,c=>c.toUpperCase());
const shorten=(v,n)=>{const s=clean(v);if(s.length<=n)return s;const cut=s.slice(0,n);const stop=cut.lastIndexOf(" ");return cut.slice(0,stop>n*.65?stop:n)+"…";};
const abilities={str:"STR",dex:"DEX",con:"CON",int:"INT",wis:"WIS",cha:"CHA"};
const sizes={tiny:"Tiny",sm:"Small",med:"Medium",lg:"Large",huge:"Huge",grg:"Gargantuan"};
const labels={skills:"Skill proficiency",languages:"Languages",tool:"Tool proficiency",tools:"Tool proficiency",weapon:"Weapon proficiency",armor:"Armor proficiency",saves:"Saving throw proficiency",dr:"Damage resistance",di:"Damage immunity",dv:"Damage vulnerability",ci:"Condition immunity"};
const localize=v=>globalThis.game?.i18n?.localize?.(v)??v;
function traitName(v){
 const parts=String(v).split(":"),kind=parts[0],key=parts.at(-1);
 const config=globalThis.CONFIG?.DND5E??{};
 const map=({skills:config.skills,saves:config.abilities,dr:config.damageTypes,di:config.damageTypes,dv:config.damageTypes,ci:config.conditionTypes})[kind];
 const label=map?.[key]?.label??(typeof map?.[key]==="string"?map[key]:null);
 const name=key==="*"?"Any "+(labels[kind]??kind).toLowerCase():label?localize(label):abilities[key]??title(key);
 return name;
}
export function ancestryBenefits(system={}, {full=false}={}){
 const hint=(value,limit)=>full?readableRulesText(String(value??"")):shorten(value,limit);
 const stats=[],features=[],grants=[];
 const add=(label,value)=>{if(value&& !stats.some(r=>r.label===label&&r.value===value))stats.push({label,value});};
 const speed=system.movement??{},senses=system.senses??{};
 const speeds=Object.entries(speed.speeds??speed).filter(([k,v])=>["walk","fly","swim","climb","burrow"].includes(k)&&Number(v)>0).map(([k,v])=>title(k)+" "+v+" "+(speed.units??"ft"));
 const ranges=Object.entries(senses.ranges??senses).filter(([k,v])=>["darkvision","blindsight","tremorsense","truesight"].includes(k)&&Number(v)>0).map(([k,v])=>title(k)+" "+v+" "+(senses.units??"ft"));
 add("Movement",speeds.join(" · "));add("Senses",[...ranges,clean(senses.special)].filter(Boolean).join(" · "));
 for(const a of list(system.advancement)){
  const c=a.configuration??{},level=Number(a.level??0),suffix=level>1?" (level "+level+")":"";
  if(a.type==="AbilityScoreImprovement"){
   const fixed=Object.entries(c.fixed??{}).filter(([,v])=>Number(v)!==0).map(([k,v])=>(Number(v)>0?"+":"")+v+" "+(abilities[k]??title(k)));
   const points=Number(c.points??0);if(points>0)fixed.push("+"+points+" to allocate"+(Number(c.cap)>0?" (max +"+c.cap+" per ability)":""));
   add("Ability scores"+suffix,fixed.join(", "));
  }else if(a.type==="Size")add("Size"+suffix,list(c.sizes).map(k=>sizes[k]??title(k)).join(" or "));
  else if(a.type==="Trait"){
   const byKind=new Map();
   for(const key of list(c.grants)){const kind=String(key).split(":")[0];if(!byKind.has(kind))byKind.set(kind,[]);byKind.get(kind).push(traitName(key));}
   for(const [kind,names] of byKind)add((labels[kind]??title(kind))+suffix,names.join(", "));
   for(const choice of list(c.choices)){
    const pool=list(choice.pool),kinds=[...new Set(pool.map(v=>String(v).split(":")[0]))];
    const name=kinds.length===1?labels[kinds[0]]??title(kinds[0]):"Proficiency";
    if(Number(choice.count)>0)add(name+" choice"+suffix,"Choose "+choice.count+(pool.length?": "+pool.map(traitName).join(", "):""));
   }
   if(a.hint&&a.name)features.push({name:a.name+suffix,description:hint(a.hint,190)});
  }else if(a.type==="ItemGrant"){
   for(const item of list(c.items))if(item?.uuid)grants.push({uuid:item.uuid,optional:!!(c.optional||item.optional),suffix});
  }else if(a.type==="ItemChoice"){
   for(const [rank,choice] of Object.entries(c.choices??{}))if(Number(choice?.count)>0)features.push({name:(a.name||title(c.type??"Feature")+" choice")+(Number(rank)>1?" (level "+rank+")":suffix),description:"Choose "+choice.count+(a.hint?" — "+hint(a.hint,160):"")});
  }
 }
 if(!stats.some(x=>x.label==="Size")&&system.size){const values=list(system.size);add("Size",values.map(k=>sizes[k]??title(k)).join(" or "));}
 return {stats,features,grants};
}
const docs=new Map(),cache=new Map();
function fetchDoc(uuid){if(!docs.has(uuid))docs.set(uuid,Promise.resolve().then(()=>fromUuid(uuid)).then(doc=>{if(!doc)docs.delete(uuid);return doc??null;}).catch(()=>{docs.delete(uuid);return null;}));return docs.get(uuid);}
function overview(doc){
 const raw=doc.system?.description?.value??"";
 const parsed=new DOMParser().parseFromString(String(raw),"text/html");
 parsed.querySelectorAll(".secret,script,style,iframe,object,template").forEach(n=>n.remove());
 const p=[...parsed.querySelectorAll("p")].find(p=>!p.closest("table,li")&&clean(p.textContent).length>40);
 return shorten(readableRulesText(p?.textContent??itemDescription(doc)),240);
}
async function loadSummary(entry){
 const doc=await fetchDoc(entry.uuid);if(!doc)throw Error("Ancestry details unavailable.");
 const system=doc.toObject().system??{},model=ancestryBenefits(system);
 const resolved=await Promise.all(model.grants.map(async g=>{
  const item=await fetchDoc(g.uuid);if(!item)return null;
  return {name:item.name+g.suffix+(g.optional?" (optional)":""),description:shorten(itemDescription(item),180)};
 }));
 const features=[...model.features,...resolved.filter(Boolean)];
 const unique=[...new Map(features.map(v=>[v.name,v])).values()];
 return {name:entry.name,overview:overview(doc),stats:model.stats,features:unique,missing:resolved.filter(v=>!v).length,description:!model.stats.length&&!unique.length?shorten(itemDescription(doc),550):""};
}
function summary(entry){
 if(!cache.has(entry.uuid))cache.set(entry.uuid,loadSummary(entry).catch(e=>{cache.delete(entry.uuid);throw e;}));
 return cache.get(entry.uuid);
}
function node(parent,tag,text,cls){const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;parent.append(el);return el;}
const tooltipBindings=new WeakMap();
export function clearAncestryTooltips(root){
 tooltipBindings.get(root)?.();
 tooltipBindings.delete(root);
}
export function bindAncestryTooltips(root,entries){
 clearAncestryTooltips(root);
 if(root.querySelector(".ts-ancestry-full-panel"))return;
 const controller=new AbortController(),options={signal:controller.signal};
 const byId=new Map(entries.map(e=>[e.uuid,e]));
 const windowEl=root.querySelector(".ts-window");if(!windowEl)return;
 let active=null,tip=null,timer=null,seq=0;
 tooltipBindings.set(root,()=>{controller.abort();hide();});
 function hide(){seq++;clearTimeout(timer);if(active?.getAttribute("aria-describedby")==="ts-ancestry-tooltip")active.removeAttribute("aria-describedby");active=null;tip?.remove();tip=null;}
 function position(button){if(!tip)return;const b=button.getBoundingClientRect(),r=tip.getBoundingClientRect(),gap=10;
  const x=b.right+r.width+gap<=innerWidth?b.right+gap:b.left-r.width-gap>=0?b.left-r.width-gap:Math.max(8,Math.min(b.left,innerWidth-r.width-8));
  const y=Math.max(8,Math.min(b.top,innerHeight-r.height-8));tip.style.left=x+"px";tip.style.top=y+"px";
 }
 function show(button){
  if(controller.signal.aborted||root.querySelector(".ts-ancestry-full-panel")||active===button)return;hide();active=button;const entry=byId.get(button.dataset.ancestryTip);if(!entry)return;const ticket=++seq;
  timer=setTimeout(async()=>{
   if(controller.signal.aborted||ticket!==seq||!button.isConnected||!root.isConnected||root.querySelector(".ts-ancestry-full-panel"))return;
   tip=node(windowEl,"div","","ts-ancestry-tooltip");tip.id="ts-ancestry-tooltip";tip.setAttribute("role","tooltip");button.setAttribute("aria-describedby",tip.id);
   node(tip,"strong",entry.name,"ts-ancestry-tip-title");node(tip,"p","Loading ancestry details…");position(button);
   try{
    const data=await summary(entry);if(controller.signal.aborted||ticket!==seq||!tip?.isConnected||!button.isConnected||root.querySelector(".ts-ancestry-full-panel"))return;
    tip.replaceChildren();node(tip,"strong",data.name,"ts-ancestry-tip-title");
    if(data.overview)node(tip,"p",data.overview,"ts-ancestry-tip-overview");
    if(data.stats.length){node(tip,"div","Racial benefits","ts-ancestry-tip-heading");const dl=node(tip,"dl");for(const row of data.stats){node(dl,"dt",row.label);node(dl,"dd",row.value);}}
    if(data.features.length){node(tip,"div","Racial traits & choices","ts-ancestry-tip-heading");for(const feature of data.features){const row=node(tip,"div","","ts-ancestry-tip-feature");node(row,"b",feature.name);if(feature.description)node(row,"span",feature.description);}}
    if(data.description)node(tip,"p",data.description);
    if(data.missing)node(tip,"small",data.missing+" linked feature(s) unavailable in the installed compendiums.");
    position(button);
   }catch{if(ticket===seq&&tip?.isConnected){tip.replaceChildren();node(tip,"strong",entry.name,"ts-ancestry-tip-title");node(tip,"p","Ancestry details unavailable from the installed compendium.");position(button);}}
  },180);
 }
 for(const b of root.querySelectorAll("button[data-ancestry-tip]")){
  b.addEventListener("pointerenter",()=>show(b),options);b.addEventListener("pointerleave",hide,options);
  b.addEventListener("focus",()=>show(b),options);b.addEventListener("blur",hide,options);
  b.addEventListener("click",hide,options);b.addEventListener("keydown",e=>{if(e.key==="Escape")hide();},options);
 }
 // Hide when moving the list; the tooltip must never become detached from its card.
 for(const area of root.querySelectorAll("main,.ts-ancestry-list,.ts-ancestry-detail"))area.addEventListener("scroll",hide,{...options,passive:true});
}

/* Full detail is deliberately separate from the compact hover preview. */
export async function fullAncestryDetails(entry,{fetch=fetchDoc,describe=itemDescription}={}){
 const doc=await fetch(entry.uuid);if(!doc)throw Error("Ancestry details unavailable from the installed compendium.");
 const model=ancestryBenefits(doc.toObject().system??{},{full:true});
 const resolved=await Promise.all(model.grants.map(async g=>{
  const item=await fetch(g.uuid);
  if(!item)return {name:"Unavailable linked feature"+g.suffix,description:"Source: "+g.uuid,missing:true};
  return {name:item.name+g.suffix+(g.optional?" (optional)":""),description:describe(item)};
 }));
 const features=[...model.features,...resolved];
 const unique=[...new Map(features.map(f=>[f.name+"\n"+f.description,f])).values()];
 return {name:entry.name,description:describe(doc),stats:model.stats,features:unique};
}
export async function renderFullAncestry(container,entry){
 container.replaceChildren();
 const loading=node(container,"p","Retrieving complete ancestry record…","ts-ancestry-full-status");
 container.setAttribute("aria-busy","true");
 try{
  const data=await fullAncestryDetails(entry);
  if(!container.isConnected)return;
  container.replaceChildren();
  node(container,"h2",data.name);
  if(data.stats.length){
   node(container,"h3","Racial benefits");const dl=node(container,"dl","","ts-ancestry-full-stats");
   for(const row of data.stats){node(dl,"dt",row.label);node(dl,"dd",row.value);}
  }
  if(data.features.length){
   node(container,"h3","Racial traits & choices");
   for(const feature of data.features){const row=node(container,"section","","ts-ancestry-full-feature");node(row,"h4",feature.name);node(row,"div",feature.description||"No description provided by the source.","ts-ancestry-full-text");}
  }
  if(data.description){node(container,"h3","Ancestry description");node(container,"div",data.description,"ts-ancestry-full-text");}
  if(!data.stats.length&&!data.features.length&&!data.description)node(container,"p","No racial information provided by the installed compendium.");
 }catch(error){
  if(container.isConnected){loading.textContent=error.message||"Unable to load ancestry information.";}
 }finally{if(container.isConnected)container.removeAttribute("aria-busy");}
}
