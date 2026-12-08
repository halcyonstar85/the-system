import {progressionOdds,creatureProgressionTheme,bossHarvestCrystalChance} from "./progression-loot.mjs";
import {renderLootTable,readLootDraft,editLootAction} from "./loot-bestiary-editor.mjs";
import {creatureKey} from "./harvest-bestiary.mjs";
import {MATERIAL_TIERS} from "./harvesting-foundation.mjs";
import {rarityAttribute} from "./item-rarity-frame.mjs";
import {materialIcon} from "./item-icons.mjs";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const clone=v=>JSON.parse(JSON.stringify(v));
const cap=s=>String(s??"").replace(/^./,x=>x.toUpperCase());
let active=null;
export function openHarvestBestiary(api,initialTab="harvesting"){
 if(active?.isConnected){active.focus();return active;}
 const root=document.createElement("dialog");active=root;root.className="ts-harvest-bestiary";root.innerHTML='<header><b>◆ BESTIARY</b><button type="button" data-close>Close</button></header><div class="ts-best-controls"><button type="button" data-scan>Scan NPC Compendiums</button><button type="button" data-target>Use Target</button><input data-search placeholder="Search creatures"><select data-filter><option value="">All profiles</option><option value="Automatic fallback">Fallback only</option><option value="GM override">GM overrides</option></select></div><nav class="ts-best-controls ts-best-tabs"><button type="button" data-best-tab="harvesting">Harvesting</button><button type="button" data-best-tab="loot">Loot Tables</button></nav><small data-status aria-live="polite"></small><div class="ts-best-layout"><aside data-list></aside><main data-detail></main></div>';
 document.body.append(root);
 let state=clone(api.read()),selected="",busy=false,editing=false,draft=null,tab=initialTab;
 const $=s=>root.querySelector(s),status=s=>{$("[data-status]").textContent=s;};
 state.records??={};state.overrides??={};state.lootOverrides??={};
 for(const info of api.examples)state.records[creatureKey(info)]??={info,sources:["Built-in example"]};
 for(const info of api.targets())state.records[creatureKey(info)]??={info,sources:["Scene target"]};
 const resolution=info=>tab==="loot"?api.resolveLoot(info):api.resolve(info);
 const records=()=>Object.entries(state.records).sort((a,b)=>a[1].info.name.localeCompare(b[1].info.name));
 function renderList(){const q=$("[data-search]").value.trim().toLowerCase(),filter=$("[data-filter]").value;
  const list=records().filter(([k,v])=>{const kind=resolution(v.info).kind;return (!q||[v.info.name,v.info.type,v.info.cr,...v.sources].join(" ").toLowerCase().includes(q))&&(!filter||kind===filter);});
  $("[data-list]").innerHTML=list.map(([k,v])=>'<button type="button" data-creature="'+esc(k)+'" class="'+(selected===k?"active":"")+'"><b>'+esc(v.info.name)+'</b><small>'+esc(v.info.type||"Unknown")+' · CR '+esc(v.info.cr??"?")+' · '+esc(resolution(v.info).kind)+'</small></button>').join("")||'<p>No matching creatures.</p>';
 }
 function current(){return state.records[selected]?.info;}
 function choose(k){if(editing&&!confirm("Discard unsaved changes?"))return;selected=k;editing=false;draft=null;renderList();renderDetail();}
 function progressionPreview(info){
 const format=n=>n.toFixed(3).replace(/0+$/,"").replace(/\.$/,"")+"%";
 return '<details class="ts-loot-pool"><summary><b>Bonus progression loot</b><span>'+esc(creatureProgressionTheme(info).label)+'</span></summary>'+["normal","boss","minion"].map(role=>{const odds=progressionOdds(info,role);return '<p><b>'+esc(cap(role))+'</b> · Skill book '+format(odds.book)+' · Ascension crystal '+format(odds.crystal)+'</p>';}).join("")+'<small>Token designation determines this separate roll. One bonus reward at most; unaffected by Investigation or loot table overrides. Requires a matching installed reward.</small><p>Boss harvesting: '+format(bossHarvestCrystalChance(info,"boss"))+' independent ascension crystal chance on the first harvest only.</p></details>';
}
function renderDetail(){for(const b of root.querySelectorAll("[data-best-tab]")){b.classList.toggle("active",b.dataset.bestTab===tab);b.setAttribute("aria-pressed",String(b.dataset.bestTab===tab));}const info=current(),host=$("[data-detail]");if(!info){host.innerHTML='<p>Select a creature, or scan your compendiums.</p>';return;}
  if(tab==="loot"){
   const resolved=api.resolveLoot(info),table=editing?draft:resolved.table;
   host.innerHTML='<h2>'+esc(info.name)+'</h2><small>'+esc(info.type)+' · CR '+esc(info.cr??"?")+' · '+esc(resolved.kind)+'</small><p class="ts-best-sources">'+esc(state.records[selected].sources.join(" · "))+'</p>'+progressionPreview(info)+renderLootTable(table,api.catalog(),api.runes,editing,resolved.kind!=="GM override")+(editing?'<div class="ts-best-controls"><button type="button" data-save>Save loot table</button><button type="button" data-cancel>Cancel</button></div>':'<div class="ts-best-controls"><button type="button" data-edit>Edit loot table</button>'+(resolved.kind==="GM override"?'<button type="button" data-reset>Restore automatic loot table</button>':'')+'</div>');
   return;
  }
  const resolved=api.resolve(info),profile=editing?draft:resolved.profile,rows=api.preview(info,profile);
  host.innerHTML='<h2>'+esc(info.name)+'</h2><small>'+esc(info.type)+' · CR '+esc(info.cr??"?")+' · '+esc(info.size)+' · '+esc(resolved.kind)+'</small><p class="ts-best-sources">'+esc(state.records[selected].sources.join(" · "))+'</p>'+
  (editing?'<p>Recovery chance and yield are base values. Unique materials can only be recovered once per corpse.</p><div data-editrows></div><div class="ts-best-controls"><select data-newkey>'+Object.entries(api.catalog().materials).sort((a,b)=>a[1].name.localeCompare(b[1].name)).map(([k,m])=>'<option value="'+esc(k)+'">'+esc(m.name)+'</option>').join("")+'</select><button type="button" data-add>Add material</button></div><details><summary>Advanced property overrides (JSON)</summary><p>Optional properties per material key: [{"id":"food.hp","value":2}]. Omit a key to keep automatic properties.</p><textarea data-properties rows="6">'+esc(JSON.stringify(Object.fromEntries(Object.entries(draft).filter(([,r])=>Array.isArray(r.properties)).map(([k,r])=>[k,r.properties])),null,2))+'</textarea></details><div class="ts-best-controls"><button type="button" data-save>Save profile</button><button type="button" data-cancel>Cancel</button></div>':'<div class="ts-best-materials">'+rows.map(({key,id,material,stats})=>'<article><img'+rarityAttribute(material.rarity)+' src="'+esc(materialIcon(id,material))+'" alt=""><div><b>'+esc(material.name)+'</b><small>'+esc(cap(material.rarity))+' · Lv. '+esc(material.materialLevel??material.cr??0)+' · '+stats.minimum+'–'+stats.maximum+' · '+stats.chance+'%'+(stats.unique?' · Unique':'')+'</small>'+[...(material.craftProperties??[]),...(material.foodBonuses??[])].map(p=>'<small>'+esc(p.label)+'</small>').join("")+'</div></article>').join("")+'</div><div class="ts-best-controls"><button type="button" data-edit>Edit profile</button>'+(resolved.kind==="GM override"?'<button type="button" data-reset>Restore automatic profile</button>':'')+'</div>');
  if(editing)renderRows();
 }
 function renderRows(){const host=$("[data-editrows]");host.innerHTML=Object.entries(draft).map(([k,r])=>'<div class="ts-best-editrow" data-row="'+esc(k)+'"><b>'+esc(api.catalog().materials[k]?.name??k)+'</b><input data-field="name" value="'+esc(r.name??"")+'" placeholder="Automatic name" aria-label="Material name"><label>Rarity<select data-field="rarity">'+MATERIAL_TIERS.map(t=>'<option '+(t===(r.rarity??api.catalog().materials[k].rarity)?"selected":"")+' value="'+t+'">'+cap(t)+'</option>').join("")+'</select></label><label>Min<input type="number" min="1" max="100" data-field="minimum" value="'+esc(r.minimum??1)+'"></label><label>Max<input type="number" min="1" max="100" data-field="quantity" value="'+esc(r.quantity??1)+'"></label><label>%<input type="number" min="0" max="100" data-field="chance" value="'+esc(r.chance??75)+'"></label><label>Unique<input type="checkbox" data-field="unique" '+(r.unique?"checked":"")+'></label><button type="button" data-remove="'+esc(k)+'" title="Remove">×</button></div>').join("");}
 function readDraft(){for(const el of root.querySelectorAll("[data-row]")){const r=draft[el.dataset.row];for(const input of el.querySelectorAll("[data-field]"))r[input.dataset.field]=input.type==="checkbox"?input.checked:input.type==="number"?Number(input.value):input.value;}
  const properties=JSON.parse($("[data-properties]").value||"{}");if(!properties||typeof properties!=="object"||Array.isArray(properties))throw Error("Property overrides must be an object.");
  for(const k of Object.keys(draft)){delete draft[k].properties;if(Object.hasOwn(properties,k))draft[k].properties=properties[k];}
 }
 function setBusy(v){busy=v;for(const b of root.querySelectorAll("[data-scan],[data-target],[data-save],[data-reset]"))b.disabled=v;}
 async function persist(){await api.write(state);}
 root.addEventListener("click",async e=>{const b=e.target.closest("button");if(!b||busy)return;
  try{
   if(b.hasAttribute("data-close")){if(!editing||confirm("Discard unsaved changes?"))root.close();return;}
   if(b.dataset.bestTab){if(tab===b.dataset.bestTab)return;if(editing&&!confirm("Discard unsaved changes?"))return;tab=b.dataset.bestTab;editing=false;draft=null;renderList();renderDetail();return;}
   if(b.dataset.creature){choose(b.dataset.creature);return;}
   if(b.hasAttribute("data-scan")){if(editing&&!confirm("Discard unsaved changes?"))return;setBusy(true);editing=false;draft=null;status("Scanning NPC compendiums…");const result=await api.scan(name=>status("Scanning "+name+"…"));state.records={...state.records,...result.records};await persist();status(Object.keys(result.records).length+" creatures found"+(result.failures.length?" · "+result.failures.length+" unreadable entries; see console":""));if(result.failures.length)console.warn("Harvesting Bestiary scan",result.failures);renderList();renderDetail();return;}
   if(b.hasAttribute("data-target")){const targets=api.targets();if(targets.length!==1)throw Error("Target exactly one NPC.");const info=targets[0],key=creatureKey(info);state.records[key]??={info,sources:["Scene target"]};choose(key);return;}
   if(!current())return;
   if(tab==="loot"){
    if(editing&&editLootAction(b,root,draft)){const top=$("[data-detail]").scrollTop;renderDetail();$("[data-detail]").scrollTop=top;return;}
    if(b.hasAttribute("data-edit")){draft=clone(api.resolveLoot(current()).table);editing=true;renderDetail();}
    else if(b.hasAttribute("data-cancel")){editing=false;draft=null;renderDetail();}
    else if(b.hasAttribute("data-save")){readLootDraft(root,draft);const valid=api.validateLoot(draft);setBusy(true);const next={...state,lootOverrides:{...state.lootOverrides,[selected]:valid}};await api.write(next);state=next;editing=false;draft=null;status("Loot table saved for future corpse searches.");renderList();renderDetail();}
    else if(b.hasAttribute("data-reset")){if(!confirm("Restore automatic loot for this creature?"))return;setBusy(true);const next={...state,lootOverrides:{...state.lootOverrides}};delete next.lootOverrides[selected];await api.write(next);state=next;status("Automatic loot restored.");renderList();renderDetail();}
    return;
   }
   if(b.hasAttribute("data-edit")){draft=Object.fromEntries(Object.entries(api.resolve(current()).profile).filter(([,r])=>Number(typeof r==="number"?r:r?.quantity)>0).map(([k,r])=>[k,typeof r==="number"?{quantity:r}:clone(r)]));editing=true;renderDetail();}
   if(b.hasAttribute("data-cancel")){editing=false;draft=null;renderDetail();}
   if(b.hasAttribute("data-add")){readDraft();const k=$("[data-newkey]").value;if(Object.hasOwn(draft,k))throw Error("Material already in profile.");draft[k]={quantity:1,minimum:1,chance:75,rarity:api.catalog().materials[k].rarity};renderRows();}
   if(b.dataset.remove){readDraft();delete draft[b.dataset.remove];const props=$("[data-properties]");const obj=JSON.parse(props.value||"{}");delete obj[b.dataset.remove];props.value=JSON.stringify(obj,null,2);renderRows();}
   if(b.hasAttribute("data-save")){readDraft();const valid=api.validate(current(),draft);setBusy(true);state.overrides[selected]=valid;await persist();editing=false;draft=null;status("Profile saved for future harvests.");renderList();renderDetail();}
   if(b.hasAttribute("data-reset")){if(!confirm("Restore the automatic harvesting profile?"))return;setBusy(true);delete state.overrides[selected];await persist();status("Automatic profile restored.");renderList();renderDetail();}
  }catch(err){status(err.message);console.error("Harvesting Bestiary",err);}finally{setBusy(false);}
 });
 $("[data-search]").addEventListener("input",renderList);$("[data-filter]").addEventListener("change",renderList);
 root.addEventListener("cancel",e=>{if(busy||editing&&!confirm("Discard unsaved changes?"))e.preventDefault();});root.addEventListener("close",()=>{root.remove();if(active===root)active=null;});
 renderList();renderDetail();root.showModal();return root;
}
