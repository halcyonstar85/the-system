// Slots are per recipe run. A selected stack supplies one unit per run.
import {rarityAttribute} from "./item-rarity-frame.mjs";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function ingredientSlots(costs,base=costs,keys=Object.keys(costs)){
 return keys.flatMap(key=>Array.from({length:Math.max(0,Number(costs[key])||0)},(_,index)=>({id:JSON.stringify([key,index]),key,index,extra:index>=Number(base[key]??0)})));
}
export function allocateIngredientSlots({slots,candidates,quantity=1,selections={},legacy={},eligible,rank=()=>0,label=s=>s.key}){
 const available=new Map(candidates.map(c=>[c.id,c.quantity])),use=new Map(),records=[],byId=new Map(candidates.map(c=>[c.id,c]));
 const take=(slot,c,run)=>{available.set(c.id,available.get(c.id)-1);use.set(c.id,(use.get(c.id)??0)+1);records.push({id:c.id,key:slot.key,material:c.material,run,extra:slot.extra,slot:slot.index});};
 const chosen=slots.filter(s=>selections?.[s.id]);
 // Reserve every manually selected stack before filling automatic slots.
 for(const slot of chosen){const c=byId.get(selections[slot.id]);if(!c||!eligible(slot,c))throw Error("Invalid or unavailable ingredient for "+label(slot)+".");if(available.get(c.id)<quantity)throw Error("Insufficient "+label(slot)+" in the selected stack for all slots.");for(let run=0;run<quantity;run++)take(slot,c,run);}
 for(const slot of slots.filter(s=>!selections?.[s.id])){
  const choices=candidates.filter(c=>eligible(slot,c)&&(!legacy?.[slot.key]||legacy[slot.key]===c.materialId)).sort((a,b)=>rank(a)-rank(b));
  for(let run=0;run<quantity;run++){const c=choices.find(c=>available.get(c.id)>0);if(!c)throw Error("Insufficient "+label(slot)+" of eligible quality.");take(slot,c,run);}
 }
 // Keep existing recipe ordering for refund and per-run talent calculations.
 const order=new Map(slots.map((s,i)=>[s.id,i]));records.sort((a,b)=>a.run-b.run||order.get(JSON.stringify([a.key,a.slot]))-order.get(JSON.stringify([b.key,b.slot])));
 return {use,records};
}
export function installIngredientSlotPicker(host,{actor,slots,candidates,label,notify}){
 const form=host.closest("form");if(!form)return;
 const selected=new Map();let open=null;
 const values=()=>Object.fromEntries(["qty","quality","supporting","fortify"].map(k=>[k,form.elements[k]?.value??""]));
 function paint(){
  const v=values(),list=slots(v),ids=new Set(list.map(s=>s.id));for(const id of selected.keys())if(!ids.has(id))selected.delete(id);
  const q=Math.max(1,Math.min(20,Number(v.qty)||1));
  const used=new Map();for(const id of selected.values())used.set(id,(used.get(id)??0)+q);
  const groups=new Map();for(const slot of list){if(!groups.has(slot.key))groups.set(slot.key,[]);groups.get(slot.key).push(slot);}
  host.innerHTML='<h3>Ingredients</h3><small>Click a slot to choose an ingredient, or drag an item from your inventory. Empty slots use automatic selection.</small>'+[...groups].map(([key,group])=>'<div class="ts-ingredient-group"><label>'+esc(label(group[0]))+' ×'+group.length+(q>1?' per run':'')+'</label><div class="ts-ingredient-grid">'+group.map(slot=>{const c=candidates(slot,v).find(c=>c.id===selected.get(slot.id)),invalid=selected.has(slot.id)&&(!c||used.get(c.id)>c.quantity);return '<button type="button" class="ts-ingredient-slot'+(invalid?' invalid':'')+(open===slot.id?' active':'')+'" data-ingredient-slot="'+esc(slot.id)+'" aria-label="'+esc(label(slot)+' '+(slot.index+1))+'">'+(c?'<img'+rarityAttribute(c.rarity)+' src="'+esc(c.img)+'" alt=""><span>'+esc(c.name)+'</span>':'<i class="fas fa-plus"></i><span>'+(invalid?'Unavailable':'Automatic')+'</span>')+(slot.extra?'<small>Extra</small>':'')+'</button>';}).join("")+'</div></div>').join("");
  const slot=list.find(s=>s.id===open);if(!slot)return;
  const choices=candidates(slot,v),current=selected.get(slot.id);
  host.insertAdjacentHTML("beforeend",'<div class="ts-ingredient-choices"><b>Select '+esc(label(slot))+'</b><button type="button" data-ingredient-auto>Automatic (lowest quality first)</button>'+choices.map(c=>{const remaining=c.quantity-(used.get(c.id)??0)+(current===c.id?q:0);return '<button type="button" data-ingredient-choice="'+esc(c.id)+'" '+(remaining<q?'disabled':'')+'><img'+rarityAttribute(c.rarity)+' src="'+esc(c.img)+'" alt=""><span>'+esc(c.name)+'<small style="white-space:pre-line">'+esc(c.detail||"")+'</small></span><b>×'+Math.max(0,remaining)+'</b></button>';}).join("")+'</div>');
 }
 function choose(slotId,itemId){const v=values(),slot=slots(v).find(s=>s.id===slotId);if(!slot)return;const c=candidates(slot,v).find(c=>c.id===itemId);if(!c){notify("That item does not match this ingredient slot.");return;}const q=Math.max(1,Math.min(20,Number(v.qty)||1)),used=[...selected].filter(([id,val])=>id!==slotId&&val===itemId).length*q;if(c.quantity<used+q){notify("Not enough items in that stack for the selected slots.");return;}selected.set(slotId,itemId);open=null;paint();}
 host.ingredientSelections=()=>Object.fromEntries(selected);
 host.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(b.hasAttribute("data-ingredient-slot")){open=open===b.dataset.ingredientSlot?null:b.dataset.ingredientSlot;paint();}else if(b.hasAttribute("data-ingredient-auto")){selected.delete(open);open=null;paint();}else if(b.dataset.ingredientChoice&&open)choose(open,b.dataset.ingredientChoice);});
 host.addEventListener("dragover",e=>{if(e.target.closest("[data-ingredient-slot]")){e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect="copy";}});
 host.addEventListener("drop",e=>{const b=e.target.closest("[data-ingredient-slot]");if(!b)return;e.preventDefault();e.stopPropagation();let data;try{data=JSON.parse(e.dataTransfer.getData("text/plain"));}catch{return;}const item=actor.items.find(i=>i.uuid===data.uuid);if(data.type!=="Item"||!item){notify("Drag an ingredient from this character’s own inventory.");return;}choose(b.dataset.ingredientSlot,item.id);});
 form.addEventListener("change",e=>{if(["qty","quality","supporting","fortify"].includes(e.target.name)){open=null;paint();}});paint();
}
