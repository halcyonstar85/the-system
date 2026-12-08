import {featureKeys,sourceName,isAstralArmsWeapon} from "./progression-source-model.mjs";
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
 {parents:["Bard","Fighter","Sorcerer"],children:[]},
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
 if(rule.name==="Bottled Respite"&&!main.length&&sys.source?.rules==="2014"&&norm(data.name)==="geniesvessel"){
  const html=description(sys.description?.value,rule.name);if(!text(html))return reject("no isolated rules description");
  return {feature:{name:rule.name,type:"feat",img:data.img,system:{description:{value:html},source:clone(sys.source),type:{value:"class"},uses:{max:"1",spent:0,recovery:[{period:"lr",type:"recoverAll"}]},activities:{tsBottledRespite:{_id:"tsBottledRespite",type:"utility",name:"Enter vessel",activation:{type:"action",value:1},consumption:{targets:[{type:"itemUses",target:"",value:"1"}],spellSlot:false},description:{value:html}},tsExitGenieVessl:{_id:"tsExitGenieVessl",type:"utility",name:"Leave vessel",activation:{type:"bonus",value:1},consumption:{targets:[],spellSlot:false},description:{value:"<p>Leave the vessel and appear in the nearest unoccupied space. Track the extradimensional space and its contents manually.</p>"}}},advancement:{}},effects:[]}};
 }
 if(main.length!==1)return reject(main.length?"multiple matching activities; cannot isolate safely":"no exact matching activity");
 const acts=[...main,...extra];
 if(acts.some(a=>!allowed.has(a.type)||!activityID(a)))return reject("unsupported or unidentified activity");
 // Teleport distance roll is mandatory if the imported move is explicitly conditioned on it.
 if(rule.name==="Psychic Teleportation"&&/after rolling/i.test(main[0].activation?.condition??"")&&!extra.length)return reject("missing linked distance roll");
 const html=description(sys.description?.value,rule.name)||acts.map(a=>a.description?.value??"").filter(x=>text(x)).join("");
 if(!text(html))return reject("no isolated rules description");
 const selected=clone(acts),usedEffects=new Set(),effects=vals(data.effects);
 const channel=rule.resource==="parent"&&norm(sys.identifier)==="channeldivinitypaladin";
 const psi=["Homing Strikes","Psychic Teleportation"].includes(rule.name)&&norm(data.name)==="soulblades"&&sys.source?.rules==="2014";
 // DDB supplies the dice and teleport activities but omits consumption. Homing spends only on a hit.
 if(psi&&selected.every(a=>!(a.consumption?.targets??[]).length)){
  const spend={type:"itemUses",target:"psionic-power",value:"1"};
  if(rule.name==="Homing Strikes")selected.push({_id:"tsHomingSpendDie",type:"utility",name:"Expend die (if attack hits)",activation:{type:"special",condition:"Only when Homing Strikes turns a miss into a hit"},consumption:{targets:[spend],spellSlot:false},description:{value:"<p>Expend one Psionic Energy die only if the modified attack hits.</p>"}});
  else {const roll=selected.find(a=>exact(a,rule.optional??[]));if(!roll)return reject("missing linked distance roll");roll.consumption={...roll.consumption,targets:[spend],spellSlot:false};}
 }
 if(channel)for(const a of selected){
  // The source repeats sibling effects on unrelated activities. Review the two known cases by effect identity.
  if(rule.name==="Inspiring Smite") {a.effects=(a.effects??[]).filter(link=>{const id=typeof link==="string"?link:link._id??link.id;return norm(effects.find(e=>e._id===id)?.name)!=="peerlessathlete";});a.activation={...a.activation,type:"bonus",condition:"After dealing damage with Divine Smite"};}
  if(rule.name==="Conquering Presence"){a.activation={...a.activation,type:"action"};if(a.save?.dc)a.save.dc={...a.save.dc,calculation:"cha",formula:""};}
  if(rule.name==="Rebuke the Violent"&&a.save?.dc)a.save.dc={...a.save.dc,calculation:"cha",formula:""};
 }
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
    target.target=channel?"channel-divinity-paladin":parent.uuid;
   }else if(!/^Compendium\.|^[a-z][a-z0-9-]+(?::[a-z][a-z0-9-]+)?$/.test(target.target)||/^[a-z0-9]{16}$/i.test(target.target))return reject("unresolved external resource reference");
   spends=true;
  }
 }
 if(!spends)return reject("no imported resource consumption; cannot grant a free use");
 // Do not grant unrelated transferable effects or any advancement of the original item.
 const linked=effects.filter(e=>usedEffects.has(e._id));
 if(linked.some(e=>e.transfer))return reject("linked effect transfers automatically; needs a separate source feature");
 for(const a of all.filter(a=>!acts.includes(a)))if((a.effects??[]).some(e=>{const id=typeof e==="string"?e:e._id??e.id;if(!usedEffects.has(id))return false;const effect=effects.find(x=>x._id===id);return !(channel&&rule.name==="Conquering Presence"&&effect?.statuses?.length===1&&effect.statuses[0]==="frightened"&&!(effect.system?.changes??effect.changes??[]).length);}))return reject("effect shared by other parent activities");
 // Explicitly selected data only: fresh item, no parent identifier/advancement/uses/flags.
 const feature={name:rule.name,type:"feat",img:data.img,system:{description:{value:html},source:clone(sys.source??{}),type:{value:"class"},activities:Object.fromEntries(selected.map(a=>[activityID(a),a])),uses:{max:"",spent:0,recovery:[]},advancement:{}},effects:clone(linked)};
 return {feature};
}

// A reviewed exception: DDB models this Monk class feature as a weapon because it includes attacks.
export function convertAstralArms(doc){
 const data=doc.toObject?doc.toObject():doc;if(!isAstralArmsWeapon(data)||data.system?.source?.rules!=="2014")return null;
 const sys=data.system,acts=vals(sys.activities),summon=acts.find(a=>a.name==="Summon"&&a.type==="save"),physical=acts.find(a=>a.name==="DEX/STR Attack"&&a.type==="attack"),wis=acts.find(a=>a.name==="WIS Attack"&&a.type==="attack");
 if(!summon||!physical||!wis||!text(sys.description?.value)||!summon.consumption?.targets?.some(t=>t.type==="itemUses"&&norm(t.target)==="ki"))return null;
 const summonAct=clone(summon),effectIds=new Set((summonAct.effects??[]).map(e=>e._id)),effects=vals(data.effects).filter(e=>effectIds.has(e._id));
 if(effects.length!==effectIds.size||effects.some(e=>e.transfer||norm(e.name)!=="armsoftheastralselfsavemodifications"))return null;
 // The save targets enemies, but the ability-check/save modifier belongs on the Monk.
 summonAct.effects=[];summonAct.consumption.targets=summonAct.consumption.targets.map(t=>t.type==="itemUses"&&norm(t.target)==="ki"?{...t,target:"ki"}:t);
 const attack=(src,id,name,ability)=>{const a=clone(src);a._id=id;a.name=name;a.attack.ability=ability;a.damage.includeBase=false;a.activation={...a.activation,condition:"While the spectral arms are summoned"};return a;};
 const result=[summonAct,attack(physical,"tsAstralStrAtk01","Astral Strike (STR)","str"),attack(physical,"tsAstralDexAtk01","Astral Strike (DEX)","dex"),attack(wis,activityID(wis),"Astral Strike (WIS)","wis")];
 if(effects.length)result.push({_id:"tsAstralSelfBuff",type:"utility",name:"Apply spectral arms (self)",activation:{type:"special",condition:"After summoning your spectral arms; no additional ki cost"},target:{affects:{type:"self",count:"1"},prompt:false},duration:{value:"10",units:"minute"},effects:effects.map(e=>({_id:e._id})),consumption:{targets:[],spellSlot:false},description:{value:"<p>Apply the Wisdom-based Strength checks and saves to yourself after summoning the arms. End this effect when the arms disappear.</p>"}});
 return {name:data.name,type:"feat",img:data.img,system:{identifier:sys.identifier,source:clone(sys.source),type:{value:"class"},description:clone(sys.description),activities:Object.fromEntries(result.map(a=>[activityID(a),a])),uses:{max:"",spent:0,recovery:[]},advancement:{}},effects:clone(effects)};
}
