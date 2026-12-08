import {LOOT_KINDS,NATIVE_TYPES,CURRENCIES} from "./loot-bestiary.mjs";
import {LOOT_TIERS} from "./corpse-loot-tables.mjs";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const labels={currency:"Currency",native:"Standard D&D item",crafted:"Crafted item",rune:"Rune",material:"Material",recipe:"Recipe book"};
const cap=x=>String(x??"").replace(/^./,c=>c.toUpperCase());
const options=(items,v)=>items.map(([id,label])=>'<option value="'+esc(id)+'" '+(id===v?"selected":"")+'>'+esc(label)+'</option>').join("");
const select=(field,items,v)=>'<select data-loot-field="'+field+'">'+options(items,v)+'</select>';
const input=(field,v,type="text",attrs="")=>'<input data-loot-field="'+field+'" type="'+type+'" value="'+esc(v)+'" '+attrs+'>';
function choices(kind,c,runes){
 const source=kind==="currency"?Object.fromEntries(CURRENCIES.map(id=>[id,{name:id.toUpperCase()}])):kind==="rune"?runes:kind==="material"?c.materials:c.recipes;
 return Object.entries(source??{}).filter(([id,x])=>kind!=="crafted"||!x.output?.material&&x.output?.type).map(([id,x])=>[id,x.name??id]).sort((a,b)=>a[1].localeCompare(b[1]));
}
function entryName(g,e,c,runes){if(g.kind==="native")return e.name+" · "+e.type;return choices(g.kind,c,runes).find(([id])=>id===e.id)?.[1]??e.id;}
export function blankLootGroup(kind="native"){return {name:"New "+labels[kind]+" pool",kind,chance:10,minimum:1,maximum:1,cap:"common",entries:[]};}
export function renderLootTable(table,c,runes,editing,automatic){
 const head='<p>'+ (automatic?"Automatic tables use CR scaling, themed pools and rarity weighting. Editing creates a custom table: each pool rolls independently and drops one random eligible entry.":"Each pool rolls independently and drops one random eligible entry.")+' Party Investigation adjusts drop chances: DC −10 or worse ×0.50; below DC ×0.75; meets DC ×1; DC +5 ×1.25; DC +10 ×1.50. Up to two successful assistants contribute +2 each to the lead result. Add a single-item pool for a specific drop.</p>';
 if(!editing)return '<p><b>Investigation DC '+table.dc+'</b> · '+table.groups.length+' drop pools</p>'+head+'<div class="ts-loot-bestiary-groups">'+table.groups.map(g=>'<details class="ts-loot-pool"><summary><b>'+esc(g.name)+'</b><span>'+g.chance+'% · '+g.minimum+'–'+g.maximum+' · '+esc(cap(g.cap))+' max · '+g.entries.length+' entries</span></summary><p>'+esc(labels[g.kind])+'</p><div class="ts-loot-entry-list">'+g.entries.map(e=>'<span>'+esc(entryName(g,e,c,runes))+'</span>').join("")+'</div></details>').join("")+'</div>';
 return head+'<label class="ts-loot-dc">Investigation DC '+input("dc",table.dc,"number",'min="1" max="40"')+'</label><div class="ts-loot-bestiary-groups">'+table.groups.map((g,i)=>'<details class="ts-loot-pool" data-loot-group="'+i+'" open><summary><b>'+esc(g.name)+'</b><span>'+esc(labels[g.kind])+' · '+g.entries.length+' entries</span></summary><div class="ts-loot-pool-fields"><label>Pool name'+input("name",g.name)+'</label><label>Chance %'+input("chance",g.chance,"number",'min="0" max="100"')+'</label><label>Min'+input("minimum",g.minimum,"number",'min="1"')+'</label><label>Max'+input("maximum",g.maximum,"number",'min="1"')+'</label><label>Rarity cap'+select("cap",LOOT_TIERS.map(t=>[t,cap(t)]),g.cap)+'</label><button type="button" data-loot-remove-group="'+i+'">Remove pool</button></div><div class="ts-loot-entry-list">'+g.entries.map((e,j)=>'<div class="ts-loot-entry" data-loot-entry="'+j+'">'+(g.kind==="native"?input("name",e.name)+select("type",NATIVE_TYPES.map(t=>[t,cap(t)]),e.type):'<span>'+esc(entryName(g,e,c,runes))+'</span><input type="hidden" data-loot-field="id" value="'+esc(e.id)+'">')+'<button type="button" data-loot-remove-entry="'+i+':'+j+'" title="Remove item">×</button></div>').join("")+'</div><div class="ts-best-controls">'+(g.kind==="native"?'<input data-loot-new-name placeholder="Exact compendium item name"><select data-loot-new-type>'+options(NATIVE_TYPES.map(t=>[t,cap(t)]),"loot")+'</select>':'<select data-loot-new-id>'+options(choices(g.kind,c,runes),"")+'</select>')+'<button type="button" data-loot-add-entry="'+i+'">Add item</button></div></details>').join("")+'</div><div class="ts-best-controls"><select data-loot-new-kind>'+options(LOOT_KINDS.map(k=>[k,labels[k]]),"native")+'</select><button type="button" data-loot-add-group>Add drop pool</button></div>';
}
export function readLootDraft(root,draft){
 draft.dc=Number(root.querySelector('[data-loot-field="dc"]').value);
 for(const el of root.querySelectorAll("[data-loot-group]")){
  const g=draft.groups[Number(el.dataset.lootGroup)];
  for(const field of el.querySelectorAll(".ts-loot-pool-fields [data-loot-field]"))g[field.dataset.lootField]=field.type==="number"?Number(field.value):field.value;
  g.entries=[...el.querySelectorAll("[data-loot-entry]")].map(e=>Object.fromEntries([...e.querySelectorAll("[data-loot-field]")].map(f=>[f.dataset.lootField,f.value])));
 }
}
export function editLootAction(button,root,draft){
 if(![...button.attributes].some(a=>a.name.startsWith("data-loot-")))return false;
 readLootDraft(root,draft);
 if(button.hasAttribute("data-loot-add-group"))draft.groups.push(blankLootGroup(root.querySelector("[data-loot-new-kind]").value));
 else if(button.hasAttribute("data-loot-remove-group"))draft.groups.splice(Number(button.dataset.lootRemoveGroup),1);
 else if(button.hasAttribute("data-loot-remove-entry")){const [i,j]=button.dataset.lootRemoveEntry.split(":").map(Number);draft.groups[i].entries.splice(j,1);}
 else if(button.hasAttribute("data-loot-add-entry")){
  const el=button.closest("[data-loot-group]"),g=draft.groups[Number(button.dataset.lootAddEntry)];
  const e=g.kind==="native"?{name:el.querySelector("[data-loot-new-name]").value.trim(),type:el.querySelector("[data-loot-new-type]").value}:{id:el.querySelector("[data-loot-new-id]").value};
  if(!e.id&&!e.name)throw Error("Choose an item.");
  if(g.entries.some(x=>e.id?x.id===e.id:x.name===e.name&&x.type===e.type))throw Error("Item is already in this pool.");
  g.entries.push(e);
 }else return false;
 return true;
}
