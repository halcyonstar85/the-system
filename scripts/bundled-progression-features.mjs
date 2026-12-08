import {featureKeys,sourceName} from "./progression-source-model.mjs";
const norm=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]/g,"");
// Explicit parent/child relationships only. Do not infer a feature from arbitrary prose.
const groups=[
 {parents:["Channel Divinity","Channel Divinity (Paladin)","Paladin Channel Divinity","Channel Divinity: Oath of Conquest","Channel Divinity: Oath of Glory","Channel Divinity: Oath of the Watchers","Channel Divinity: Oath of Redemption"],children:[
  {name:"Conquering Presence",activities:["Conquering Presence","Channel Divinity: Conquering Presence"],resource:"parent"},
  {name:"Inspiring Smite",activities:["Inspiring Smite","Channel Divinity: Inspiring Smite"],resource:"parent"},
  {name:"Watcher's Will",activities:["Watcher's Will","Activate Watcher's Will","Channel Divinity: Watcher's Will"],resource:"parent"},
  {name:"Rebuke the Violent",activities:["Rebuke the Violent","Channel Divinity: Rebuke the Violent"],resource:"parent"}
 ]},
 {parents:["Soul Blades"],children:[
  {name:"Homing Strikes",activities:["Homing Strikes","Soul Blades: Homing Strikes"],resource:"external"},
  {name:"Psychic Teleportation",activities:["Psychic Teleportation","Soul Blades: Psychic Teleportation"],optional:["Roll Psychic Teleportation Distance"],resource:"external"}
 ]},
 {parents:["Genie's Vessel"],children:[{name:"Bottled Respite",activities:["Bottled Respite","Genie's Vessel: Bottled Respite"],resource:"parent"}]},
 {parents:["Metamagic"],children:[{name:"Seeking Spell",activities:["Seeking Spell","Metamagic: Seeking Spell"],resource:"external"},{name:"Transmuted Spell",activities:["Transmuted Spell","Metamagic: Transmuted Spell"],resource:"external"}]},
 {parents:["Bardic Inspiration","Ability Score Improvement"],children:[{name:"Bardic Versatility",activities:["Bardic Versatility"],diagnosticOnly:true},{name:"Martial Versatility",activities:["Martial Versatility"],diagnosticOnly:true},{name:"Sorcerous Versatility",activities:["Sorcerous Versatility"],diagnosticOnly:true}]},
 {parents:["Ranger's Companion","Primal Companion"],children:[{name:"Primal Companion",activities:["Primal Companion"],diagnosticOnly:true}]}
];
export function bundledCandidates(name){
 const keys=new Set(featureKeys(name));const n=norm(sourceName(name));
 return groups.filter(g=>g.parents.some(p=>keys.has(norm(p))||n===norm(p))).flatMap(g=>g.children);
}
const clone=x=>JSON.parse(JSON.stringify(x));
const vals=x=>Array.isArray(x)?x:Object.values(x??{});
const activityID=a=>a._id??a.id;
function exact(a,names){const key=norm(sourceName(a.name));return names.some(n=>norm(n)===key);}
const allowed=new Set(["utility","heal","save","damage","attack","teleport"]);
function text(html){return String(html??"").replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;/g," ").trim();}
// Read the exact child section (if present); never copy the whole parent description.
export function childDescription(html,name){
 if(typeof document==="undefined")return "";
 const root=document.createElement("div");root.innerHTML=html??"";
 root.querySelectorAll(".secret").forEach(n=>n.remove());
 const wanted=norm(name);
 for(const node of root.querySelectorAll("h1,h2,h3,h4,h5,h6,p")){
  const heading=node.matches("h1,h2,h3,h4,h5,h6"),lead=heading?node:node.firstElementChild;
  if(!lead||!heading&&!lead.matches("strong,b,em"))continue;
  if(!featureKeys(lead.textContent).includes(wanted))continue;
  const out=[];
  if(!heading&&norm(node.textContent)!==norm(lead.textContent))out.push(node.outerHTML);
  let next=node.nextElementSibling;
  while(next&&!next.matches("h1,h2,h3,h4,h5,h6")&&!(next.matches("p")&&next.firstElementChild?.matches("strong,b,em"))){out.push(next.outerHTML);next=next.nextElementSibling;}
  if(text(out.join("")))return out.join("");
 }
 return "";
}
export function isolateBundledFeature(parent,rule,description=childDescription){
 const data=parent.toObject?parent.toObject():parent,sys=data.system??{},all=vals(sys.activities);
 const main=all.filter(a=>exact(a,rule.activities));
 const extra=all.filter(a=>exact(a,rule.optional??[]));
 const reject=reason=>({reason});
 if(rule.diagnosticOnly)return reject("parent feature contains choices or replacements; needs a separately imported feature");
 if(main.length!==1)return reject(main.length?"multiple matching activities; cannot isolate safely":"no exact matching activity");
 const acts=[...main,...extra];
 if(acts.some(a=>!allowed.has(a.type)||!activityID(a)))return reject("unsupported or unidentified activity");
 // Teleport distance roll is mandatory if the imported move is explicitly conditioned on it.
 if(rule.name==="Psychic Teleportation"&&/after rolling/i.test(main[0].activation?.condition??"")&&!extra.length)return reject("missing linked distance roll");
 const html=description(sys.description?.value,rule.name)||acts.map(a=>a.description?.value??"").filter(x=>text(x)).join("");
 if(!text(html))return reject("no isolated rules description");
 const selected=clone(acts),usedEffects=new Set(),effects=vals(data.effects);
 let spends=false;
 for(const a of selected){
  for(const link of a.effects??[]){const id=typeof link==="string"?link:link._id??link.id;if(!id||!effects.some(e=>e._id===id))return reject("unresolved linked effect");usedEffects.add(id);}
  for(const target of a.consumption?.targets??[]){
   if(target.type==="activityUses"){spends=true;continue;}
   if(target.type!=="itemUses"){if(!["attribute","spellSlots","hitDice"].includes(target.type))return reject("unsupported consumption target");spends=true;continue;}
   const self=!target.target||target.target===data._id||target.target===parent.uuid;
   if(self){
    if(rule.resource!=="parent"||!parent.uuid||!sys.uses?.max)return reject("shared resource could not be linked safely");
    // Native dnd5e resolves compendium UUID targets to the corresponding embedded actor item.
    target.target=parent.uuid;
   }else if(!/^Compendium\.|^[a-z][a-z0-9-]+(?::[a-z][a-z0-9-]+)?$/.test(target.target)||/^[a-z0-9]{16}$/i.test(target.target))return reject("unresolved external resource reference");
   spends=true;
  }
 }
 if(!spends)return reject("no imported resource consumption; cannot grant a free use");
 // Do not grant unrelated transferable effects or any advancement of the original item.
 const linked=effects.filter(e=>usedEffects.has(e._id));
 if(linked.some(e=>e.transfer))return reject("linked effect transfers automatically; needs a separate source feature");
 for(const a of all.filter(a=>!acts.includes(a)))if((a.effects??[]).some(e=>usedEffects.has(typeof e==="string"?e:e._id??e.id)))return reject("effect shared by other parent activities");
 // Explicitly selected data only: fresh item, no parent identifier/advancement/uses/flags.
 const feature={name:rule.name,type:"feat",img:data.img,system:{description:{value:html},source:clone(sys.source??{}),type:{value:"class"},activities:Object.fromEntries(selected.map(a=>[activityID(a),a])),uses:{max:"",spent:0,recovery:[]},advancement:[]},effects:clone(linked)};
 return {feature};
}
