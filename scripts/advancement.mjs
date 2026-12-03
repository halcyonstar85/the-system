// Custom advancement UI for D&D5e 6.0.6. All changes are staged on the native manager clone.
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const random=a=>a[Math.floor(Math.random()*a.length)];
const label=s=>game.i18n.localize(s||"Selection");
function choose(title,options,count=1,{optional=false}={}){
 if(count===0)return Promise.resolve([]);
 if(!options.length){if(optional)return Promise.resolve([]);throw Error("No eligible options for "+title);}
 if(!optional&&options.length<count)throw Error("Insufficient eligible options for "+title);
 return new Promise((resolve,reject)=>{
 const el=document.createElement("section");el.id="ts-creator";document.body.append(el);
 let selected=new Set();
 function render(){
 el.innerHTML='<div class="ts-window"><header><small>THE SYSTEM</small><h1>'+esc(title)+'</h1><small>'+selected.size+' / '+count+'</small></header><main><div class="ts-grid">'+options.map((o,i)=>'<button data-choice="'+i+'" class="'+(selected.has(i)?"selected":"")+'">'+(o.img?'<img src="'+esc(o.img)+'" alt="">':"")+esc(o.label)+(o.group?'<small>'+esc(o.group)+'</small>':"")+'</button>').join("")+'</div></main><footer><button data-act="cancel">Cancel</button><button data-act="fate">Let the Fates Decide</button><button data-act="next" '+((optional||selected.size===count)?"":"disabled")+'>Continue</button></footer></div>';
 }
 el.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b||b.disabled)return;
 if(b.dataset.choice!==undefined){const i=Number(b.dataset.choice);if(selected.has(i))selected.delete(i);else if(count===1){selected.clear();selected.add(i);}else if(selected.size<count)selected.add(i);render();return;}
 if(b.dataset.act==="cancel"){el.remove();reject(Error("Character initialization canceled."));}
 if(b.dataset.act==="fate"){selected.clear();const pool=options.map((_,i)=>i);while(selected.size<count&&pool.length){const i=random(pool);selected.add(i);pool.splice(pool.indexOf(i),1);}render();}
 if(b.dataset.act==="next"){el.remove();resolve([...selected].map(i=>options[i].value));}
 });render();
 });
}
const option=(value,name,img)=>({value,label:name,img});
async function applyFlow(flow){
 const a=flow.advancement,l=flow.level,c=a.configuration;
 const type=a.toObject().type;
 const title=label(a.name)||type;
 if(type==="Trait"){
 // Apply native fixed grants first, then ask for the remaining legal choices.
 await a.apply(l,{}, {initial:true});
 for(let i=0;i<100;i++){
 const available=await a.availableChoices();
 if(!available)break;
 const opts=available.choices.asOptions().filter(o=>!o.disabled&&o.value);
 if(!opts.length)break;
 const {available:slots}=await a.unfulfilledChoices();
 const keys=new Set(opts.map(o=>o.value));
 const same=slots.every(slot=>{const set=slot.choices.asSet();return set.size===keys.size&&[...set].every(k=>keys.has(k));});
 const replacement=c.allowReplacements&&slots.every(slot=>slot.choices.asSet().size===0);
 const count=Math.min(opts.length,(same||replacement)?slots.length:1);
 if(!count)break;
 const kind=opts[0].value.split(":")[0];
 const heading=({skills:"Skill Proficiencies",languages:"Languages",tool:"Tool Proficiencies",tools:"Tool Proficiencies",weapon:"Weapon Proficiencies",armor:"Armor Proficiencies",saves:"Saving Throws"})[kind]??"Proficiencies";
 const mixed=new Set(opts.map(o=>o.value.split(":")[0])).size>1;
 const name=c.mode==="expertise"?"Expertise":mixed?"Tools and Languages":heading;
 const choices=opts.map(o=>({...o,group:mixed?(o.value.startsWith("languages:")?"Language":"Tool"):kind==="languages"?o.group?.replace(/^Languages - /,""):undefined}));
 const selected=await choose(flow.item.name+" — "+name,choices,count);
 for(const key of selected){
 const current=await a.availableChoices();
 if(!current?.choices.asSet().has(key))throw Error("Invalid proficiency selection: "+key);
 await a.apply(l,{key});a.actor.reset();
 }
 if(i===99)throw Error("Too many trait selections.");
 }
 const remaining=await a.unfulfilledChoices();
 if(remaining.available.some(x=>x.choices.asSet().size>0))throw Error("Unresolved trait choices: "+title);
 return;
 }
 if(type==="AbilityScoreImprovement"){
 await a.apply(l,{}, {initial:true});
 for(let i=0;i<Number(c.points??0);i++){
 const opts=Object.entries(CONFIG.DND5E.abilities).filter(([k])=>{
 const v=a.actor.system.abilities[k];const assigned=(a.value.assignments?.[k]??0)-(c.fixed[k]??0);
 return a.canImprove(k)&&!c.locked.has(k)&&assigned<(c.cap??Infinity)&&v.value<Math.max(v.max,c.max??-Infinity);
 }).map(([k,v])=>option(k,label(v.label)+" ("+a.actor.system.abilities[k].value+" → "+(a.actor.system.abilities[k].value+1)+")"));
 const [key]=await choose("Attribute Improvement",opts);
 await a.apply(l,{type:"asi",assignments:{[key]:1}});
 }return;
 }
 if(type==="Size"){
 const sizes=Array.from(c.sizes);const [size]=sizes.length>1?await choose("Size",sizes.map(k=>option(k,label(CONFIG.DND5E.actorSizes[k]?.label??k)))):[sizes[0]??"med"];
 await a.apply(l,{size});return;
 }
 if(type==="HitPoints"){
 const data=await a.automaticApplicationValue(l);
 if(data!==false){await a.apply(l,data);return;}
 const [v]=await choose("Health Increase",[option("avg","Fixed increase"),option("roll","Roll hit die")]);
 const hp=v==="avg"?"avg":(await new Roll("1d"+a.hitDieValue).evaluate()).total;
 await a.apply(l,{[l]:hp});return;
 }
 if(type==="ItemGrant"){
 const abilities=Array.from(c.spell?.ability??[]);
 const [ability]=abilities.length>1?await choose("Spellcasting Attribute",abilities.map(k=>option(k,label(CONFIG.DND5E.abilities[k]?.label??k)))):[abilities[0]];
 const fixed=[],optional=[];
 for(const e of c.items){const d=await fromUuid(e.uuid);if(!d)throw Error("Missing granted item: "+e.uuid);if(c.optional||e.optional)optional.push(option(e.uuid,d.name,d.img));else fixed.push(e.uuid);}
 const selected=[...fixed,...(optional.length?await choose(title,optional,optional.length,{optional:true}):[])];
 await a.apply(l,{selected,ability});return;
 }
 if(type==="ItemChoice"){
 const count=Number(c.choices[l]?.count??0);if(!count)return;
 const opts=[];
 for(const e of c.pool){const d=await fromUuid(e.uuid);if(!d)continue;
 if(a._validateItemType(d,{strict:false})===false)continue;
 if(d.system.assertPrerequisites&&d.system.assertPrerequisites(a.actor,{level:l||a.actor.system.details.level})!==true)continue;
 opts.push(option(e.uuid,d.name,d.img));}
 const selected=await choose(title,opts,count);
 const abilities=Array.from(c.spell?.ability??[]);
 const [ability]=abilities.length>1?await choose("Spellcasting Attribute",abilities.map(k=>option(k,label(CONFIG.DND5E.abilities[k]?.label??k)))):[abilities[0]];
 await a.apply(l,{selected,ability});
 if(Object.keys(a.value.added?.[l]??{}).length<count)throw Error("Incomplete item selection: "+title);
 return;
 }
 if(type==="Subclass"||type==="ScaleValue")return;
 throw Error("Unsupported advancement: "+type+" ("+title+")");
}
export async function applySystemAdvancement(M,actor,data){
 return runSystemAdvancement(M,M.forNewItem(actor,data),data);
}
export async function runSystemAdvancement(M,manager,data={},options={}){
 const actor=manager.actor;
 const clone=manager.clone;
 const seen=new Set();
 const process=async(flow,level)=>{
 const key=flow.item.id+":"+flow.advancement.id+":"+flow.level;
 if(seen.has(key))return;seen.add(key);
 const prior=new Set(clone.items.map(i=>i.id));
 await applyFlow(flow);clone.reset();
 for(const item of clone.items){
 if(prior.has(item.id)||!item.hasAdvancement)continue;
 for(let l=0;l<=level;l++)for(const nested of M.flowsForLevel(item,l))await process(nested,level);
 }
 };
 for(const step of manager.steps){
 if(step.type!=="forward")throw Error("Unexpected advancement step: "+step.type);
 if(step.class){step.class.item.updateSource({"system.levels":step.class.level});clone.reset();}
 if(step.flow&&!options.skip?.(step.flow))await process(step.flow,Number(step.level??step.flow.level??clone.system.details.level??0));
 }
 if(options.prepare)await options.prepare(clone);
 if(options.confirm&&!await options.confirm(clone))return false;
 const updates=clone.toObject(),items=updates.items;delete updates.items;
 if(data.type==="race"||data.type==="species"){
 const ancestry=items.find(i=>i.type===data.type&&i.name===data.name);
 if(!ancestry)throw Error("Ancestry was not embedded: "+data.name);
 updates.system.details.race=ancestry._id;
 }
 const create=[],item=[];
 for(const d of items)(actor.items.has(d._id)?item:create).push(d);
 const keep=new Set(items.map(i=>i._id)),remove=actor.items.filter(i=>!keep.has(i.id)).map(i=>i.id);
 if(Hooks.call("dnd5e.preAdvancementManagerComplete",manager,updates,create,item,remove)===false)throw Error("Advancement prevented.");
 await actor.performBulkUpdate({actor:updates,create,item,delete:remove},{isAdvancement:true,updateOptions:{diff:false,recursive:false}});
 if(data.type==="race"||data.type==="species"){
 const ancestry=actor.items.find(i=>i.type===data.type&&i.name===data.name);
 if(!ancestry)throw Error("Ancestry was not saved: "+data.name);
 await actor.update({"system.details.race":ancestry.id});
 }
 Hooks.callAll("dnd5e.advancementManagerComplete",manager);
 return true;
}
