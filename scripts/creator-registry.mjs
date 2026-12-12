import {validAncestrySizes,carryAncestrySizes} from "./creator-size.mjs";
export const STAGES=["ancestry","class","background"];
export const PROMPTS={ancestry:"Who are you?",class:"What power have you awakened?",background:"What have you done?"};
const costs=[0,1,2,3,4,5,7,9];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function validScores(scores){return Array.isArray(scores)&&scores.length===6&&scores.every(v=>Number.isInteger(v)&&v>=8&&v<=15)&&scores.reduce((n,v)=>n+costs[v-8],0)===27;}
const worlds=[["Ocean world","#318bbb","#88e9df"],["Verdant world","#458a6a","#b5e6a0"],["Desert world","#bc8254","#f4d3a2"],["Glacial world","#6eabd1","#e0f5ff"],["Volcanic world","#a95555","#ffb66e"],["Twilight world","#7558ae","#d0b4f8"]];
const roll=(r,n)=>Math.floor(r()*n);
export function generateOrigins(r=Math.random){
 const first=roll(r,worlds.length),used=new Set();
 return Array.from({length:3},(_,i)=>{
  let number=100+roll(r,999999900),letter=String.fromCharCode(65+roll(r,26)),universe=number+"-"+letter;
  while(used.has(universe))universe=(++number)+"-"+letter;
  used.add(universe);
  return {universe,kind:worlds[(first+2*i)%worlds.length][0],seed:roll(r,2147483647),rings:roll(r,3)===0,moons:roll(r,3)};
 });
}
export function setBirthplace(s,bornOnOrenthis){
 if(s.group!=="Extraplanar"||typeof bornOnOrenthis!=="boolean")return false;
 s.bornOnOrenthis=bornOnOrenthis;
 if(bornOnOrenthis){s.origins=null;s.originIndex=null;s.planetName="";}
 return true;
}
export function originRecord(s){
 if(s.group!=="Extraplanar"||s.bornOnOrenthis!==false)return null;
 const card=s.origins?.[s.originIndex],planet=s.planetName?.trim();return card&&planet&&planet.length<=80?{...card,planet}:null;
}
export function missingStageRequirements(s){
 const missing=[];
 if(!STAGES.includes(s.step))return ["Complete the current registration step."];
 if(!s.name?.trim())missing.push("Enter your character's first name.");
 if(!s.race)missing.push(!s.group?"Select an ancestry.":s.group==="Extraplanar"?"Select and confirm your extraplanar ancestry.":"Select an ancestry variant.");
 if(s.race&&!validAncestrySizes(s.race,s.raceSizes))missing.push("Select your ancestry size.");
 if(s.step==="ancestry")return missing;
 if(!s.class)missing.push("Select a class.");
 if(!validScores(s.scores)){
  const usable=Array.isArray(s.scores)&&s.scores.length===6&&s.scores.every(v=>Number.isInteger(v)&&v>=8&&v<=15);
  const remaining=usable?27-s.scores.reduce((n,v)=>n+costs[v-8],0):null;
  missing.push(remaining>0?"Spend "+remaining+" remaining attribute point"+(remaining===1?"":"s")+".":remaining<0?"Refund "+(-remaining)+" excess attribute point"+(remaining===-1?"":"s")+".":"Allocate all 27 attribute points within the allowed scores.");
 }
 if(s.step==="class")return missing;
 if(!s.background)missing.push("Select a background.");
 if((s.background?.training?.kit||s.background?.training?.choice)&&!s.kit)missing.push(s.background.training.choice?"Choose a crafting profession.":"Choose an artisan’s kit.");
 if(s.group==="Extraplanar"&&s.bornOnOrenthis!==true&&!originRecord(s)){
  if(s.bornOnOrenthis!==false)missing.push("Answer whether you were born on Orenthis.");
  else{
   if(!s.origins?.[s.originIndex])missing.push("Select your universe.");
   if(!s.planetName?.trim())missing.push("Enter your homeworld's name.");
   else if(s.planetName.trim().length>80)missing.push("Shorten your homeworld's name to 80 characters or fewer.");
  }
 }
 return missing;
}
export function stageValid(s){return missingStageRequirements(s).length===0;}
export const MINISTRY_STAMP='<div class="ts-stamp ts-ministry-stamp">MINISTRY OF EXTRAPLANAR DEFENSE<strong>APPROVED</strong>EXTRAPLANAR REGISTRY • LAVSTEAD</div>';
export const NATIVE_BORN_STAMP='<div class="ts-stamp ts-ministry-stamp ts-lineage-stamp">MINISTRY OF EXTRAPLANAR DEFENSE<span class="ts-lineage-title">LINEAGE VERIFICATION</span><strong>NATIVE BORN</strong><span>ORENTHIS • LAVSTEAD REGISTRY</span></div>';
export function birthRecord(s){
 if(s.group!=="Extraplanar"||typeof s.bornOnOrenthis!=="boolean")return {};
 const o=originRecord(s);return {bornOnOrenthis:s.bornOnOrenthis,...(o?{planetOrigin:o}:{})};
}
export function auditBirthRecord(actor,s){
 const expected=birthRecord(s),born=actor.getFlag("the-system","bornOnOrenthis"),saved=actor.getFlag("the-system","planetOrigin"),issues=[];
 if(s.group==="Extraplanar"&&(typeof expected.bornOnOrenthis!=="boolean"||expected.bornOnOrenthis!==born||(!expected.bornOnOrenthis&&!expected.planetOrigin)))issues.push("Birthplace verification is incomplete.");
 if(s.group!=="Extraplanar"&&born!==undefined&&born!==null)issues.push("Unexpected extraplanar birthplace record.");
 const o=expected.planetOrigin;
 if(o?Object.keys(o).some(k=>o[k]!==saved?.[k]):saved!=null)issues.push("Extraplanar origin registration is inconsistent.");
 return issues;
}
export function starChart(o,scope="creator"){
 if(!o||!/^\d+-[A-Z]$/.test(o.universe)||!Number.isInteger(o.seed))return "";
 const [,color,accent]=worlds.find(w=>w[0]===o.kind)??worlds[0];
 let seed=o.seed>>>0;const r=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const id="ts-world-"+String(scope).replace(/[^a-zA-Z0-9_-]/g,"")+"-"+o.universe+"-"+o.seed;
 const stars=Array.from({length:45},()=>'<circle cx="'+(r()*260).toFixed(1)+'" cy="'+(r()*130).toFixed(1)+'" r="'+(.35+r()*1.1).toFixed(1)+'" fill="#bceaff" opacity="'+(.25+r()*.7).toFixed(2)+'"/>').join("");
 const bands=Array.from({length:7},(_,i)=>'<path d="M94 '+(26+i*12)+' Q117 '+(12+i*12+r()*14)+' 145 '+(30+i*12)+' T190 '+(30+i*12)+'" stroke="'+accent+'" stroke-width="'+(2+r()*9).toFixed(1)+'" opacity=".38" fill="none"/>').join("");
 const moons=Array.from({length:Math.min(2,Math.max(0,Math.floor(Number(o.moons)||0)))},(_,i)=>'<circle cx="'+(47+i*31)+'" cy="'+(24+i*13)+'" r="'+(3+i)+'" fill="#a2bdd5" stroke="#d9efff" stroke-width=".5"/>').join("");
 return '<svg class="ts-origin-chart" viewBox="0 0 260 130" aria-hidden="true"><defs><radialGradient id="'+id+'g" cx="32%" cy="25%" r="80%"><stop stop-color="'+accent+'"/><stop offset=".53" stop-color="'+color+'"/><stop offset="1" stop-color="#091a2e"/></radialGradient><clipPath id="'+id+'c"><circle cx="145" cy="64" r="36"/></clipPath></defs><rect width="260" height="130" rx="7" fill="#081a2b"/>'+stars+'<g fill="none" stroke="#5793b7" opacity=".55"><ellipse cx="145" cy="64" rx="93" ry="44" transform="rotate(-20 145 64)" stroke-dasharray="3 5"/><ellipse cx="145" cy="64" rx="70" ry="24" transform="rotate(20 145 64)"/><path d="M145 7V18M145 110V123M95 64H82M195 64H208M10 22V10H22M238 120H250V108"/></g>'+moons+'<circle cx="145" cy="64" r="39" fill="none" stroke="'+color+'"/><circle cx="145" cy="64" r="36" fill="url(#'+id+'g)"/><g clip-path="url(#'+id+'c)">'+bands+'</g>'+(o.rings?'<ellipse cx="145" cy="64" rx="55" ry="12" transform="rotate(-23 145 64)" stroke="'+accent+'" stroke-width="3" fill="none"/>':"")+'<circle cx="145" cy="64" r="36" fill="none" stroke="'+accent+'" opacity=".6"/><path d="M12 110H73M12 115H43" stroke="#699cb5"/></svg>';
}
export function originProfile(actor,scope="profile"){
 if(actor.getFlag("the-system","origin")!=="extraplanar")return "";
 if(actor.getFlag("the-system","bornOnOrenthis")===true)return '<section class="ts-profile-origin ts-profile-lineage"><small>S.I.D.E. // LINEAGE REGISTRY</small><h3>Born on Orenthis</h3>'+NATIVE_BORN_STAMP+'</section>';
 const o=actor.getFlag("the-system","planetOrigin");
 return '<section class="ts-profile-origin"><small>S.I.D.E. // EXTRAPLANAR ORIGIN REGISTRY</small>'+(o?'<h3>'+esc(o.planet)+'</h3><p>Universe '+esc(o.universe)+' · '+esc(o.kind)+'</p>'+starChart(o,scope):'<p>Planet of origin not recorded.</p>')+MINISTRY_STAMP+'</section>';
}
export function auditReferences(items){
 const ids=new Set(items.map(i=>i.id??i._id)),issues=[];
 for(const i of items){const data=i.toObject?.()??i;for(const a of Object.values(data.system?.advancement??{})){if(!["ItemGrant","ItemChoice"].includes(a.type))continue;for(const [id,v] of Object.entries(a.value?.added??{})){for(const ref of typeof v==="string"?[id]:v&&typeof v==="object"?Object.keys(v):[])if(!ids.has(ref))issues.push(i.name+": missing advancement grant ("+ref+").");}}}
 return issues;
}
export function auditIdentity(actor,s,origin,p,training){
 const items=[...actor.items],issues=[],flag=(i,k)=>i.getFlag?.("the-system",k),match=(types,name)=>items.filter(i=>types.includes(i.type)&&i.name===name);
 if(actor.name!==fullCharacterName(s)||match(["race","species"],s.race.name).length!==1||match(["background"],s.background.name).length!==1)issues.push("Identity, ancestry or background is missing.");
 const cls=items.filter(i=>i.type==="class");if(cls.length!==1||Number(cls[0]?.system.levels)!==1||String(cls[0]?.system.identifier??cls[0]?.name).toLowerCase().replace(/[^a-z0-9]/g,"")!==s.class.key)issues.push("Initial class or level is incorrect.");
 if(origin&&!match(["subclass"],origin).length)issues.push("Initial specialization is missing.");
 if(p?.initial!==s.class.key||p?.level!==1||!p?.lines?.[s.class.key])issues.push("Initial attunement is missing.");
 if(!items.some(i=>i.type==="feat"&&flag(i,"backgroundId")===s.background.id)||training?.id!==s.background.id)issues.push("Background feature or occupational training is missing.");
 if(s.background.training?.choice&&training?.kit!==s.kit)issues.push("Chosen training profession is missing.");
 if(s.background.training?.kit&&(training?.kit!==s.kit||!items.some(i=>flag(i,"backgroundKit")===s.background.id)))issues.push("Starting artisan kit is missing.");
 if(!validScores(s.scores)||["str","dex","con","int","wis","cha"].some(k=>!Number.isInteger(actor.system.abilities?.[k]?.value)||actor.system.abilities[k].value<1))issues.push("Attribute allocation is invalid.");
 const hp=actor.system.attributes?.hp;if(!Number.isFinite(hp?.max)||hp.max<1||hp.value!==hp.max)issues.push("Starting HP is incomplete.");
 issues.push(...auditBirthRecord(actor,s));
 return issues;
}
export function auditTraits(actor){
 const issues=[];
 for(const i of actor.items){const data=i.toObject?.()??i;for(const a of Object.values(data.system?.advancement??{})){if(a.type!=="Trait")continue;for(const key of Array.from(a.value?.chosen??[])){const [kind,...parts]=String(key).split(":"),id=parts.at(-1);let value;if(kind==="skills")value=actor.system.skills?.[id]?.value;else if(kind==="saves")value=actor.system.abilities?.[id]?.proficient;else if(kind==="tool"||kind==="tools")value=actor.system.tools?.[id]?.value;else if(kind==="languages"&&actor.system.traits?.languages?.value)value=Array.from(actor.system.traits.languages.value).some(x=>String(x).split(":").at(-1)===id)?1:0;if(value!==undefined&&Number(value)<(a.configuration?.mode==="expertise"?2:1))issues.push(i.name+": recorded proficiency not applied ("+key+").");}}}
 return issues;
}


const identitySessions=new WeakMap();
export function registerCreatorIdentity(root,selection){identitySessions.set(root,selection);}
export function identityHeader(s,{editable=false}={}){
 const o=originRecord(s);
 const details=[["Ancestry",s.race?.name],["Class",s.class?.name],["Background",s.background?.name],["Homeworld",s.group==="Extraplanar"&&s.bornOnOrenthis===true?"Orenthis · Native born":o?o.planet+" · Universe "+o.universe:null]].filter(([,v])=>v);
 return '<div class="ts-registration-header">'+(editable?'<div class="ts-registration-name-fields"><label class="ts-registration-name">What is your name?<input id="ts-name" maxlength="100" value="'+esc(s.name)+'" placeholder="Enter your name"></label><label class="ts-registration-name">Surname (optional)<input id="ts-surname" maxlength="100" value="'+esc(s.surname)+'" placeholder="Enter surname"></label></div>':'<div class="ts-registration-name"><small>CHARACTER</small><strong>'+esc(fullCharacterName(s)||"Unnamed character")+'</strong></div>')+(details.length?'<div class="ts-registration-details">'+details.map(([label,value])=>'<div><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>').join("")+'</div>':"")+'</div>';
}
export function attachCreatorIdentity(root){
 const s=identitySessions.get(root),header=root.querySelector(":scope > .ts-window > header");
 if(!s||!header||header.querySelector(".ts-registration-header"))return;
 const marker=header.querySelector("[data-identity-slot]");
 if(marker){marker.outerHTML=identityHeader(s,{editable:marker.dataset.identitySlot==="edit"});}
 else header.insertAdjacentHTML("beforeend",identityHeader(s));
}


export function extraGalleryChoice(family,preferred=null,selected={}){
 const race=family?.variants.find(v=>v.uuid===preferred?.uuid)??(family?.variants.length===1?family.variants[0]:null);
 return {family:family??null,race,raceSizes:carryAncestrySizes(preferred,race,selected)};
}
export function confirmExtraChoice(s,choice){
 const race=choice?.family?.variants.find(v=>v.uuid===choice.race?.uuid);
 if(!race||!validAncestrySizes(race,choice.raceSizes))return false;
 s.group="Extraplanar";s.extraGroup=choice.family.name;s.race=race;s.raceSizes={...choice.raceSizes};return true;
}
export function fullCharacterName(s){return [s.name,s.surname].map(v=>String(v??"").trim()).filter(Boolean).join(" ");}
export function rerollOrigins(s,rng=Math.random){
 if(s.group!=="Extraplanar"||s.bornOnOrenthis!==false)return false;
 const used=new Set((s.origins??[]).map(o=>o.universe));
 s.origins=generateOrigins(rng).map(o=>{
  let [n,l]=o.universe.split("-");n=Number(n);
  while(used.has(n+"-"+l))n++;
  const universe=n+"-"+l;used.add(universe);return {...o,universe};
 });
 s.originIndex=null;s.planetName="";return true;
}


const REVIEW_FALLBACK="icons/svg/mystery-man.svg";
export function reviewPortraitSources(actor,selection){
 return [...new Set([selection?.race?.img,actor?.getFlag?.("the-system","equipmentArt")?.path,actor?.img,REVIEW_FALLBACK].filter(p=>typeof p==="string"&&p.trim()).map(p=>p.trim()))];
}
export function reviewPortraitMarkup(actor,selection){
 const [src]=reviewPortraitSources(actor,selection);
 return '<figure class="ts-review-portrait"><div class="ts-review-portrait-label"><i class="fas fa-id-card" aria-hidden="true"></i> S.I.D.E. // IDENTITY RECORD</div><div class="ts-review-portrait-frame"><img class="ts-review-race-image" src="'+esc(src)+'" alt="'+esc(selection.race.name)+' portrait"></div><figcaption><strong>'+esc(selection.race.name)+'</strong><small><i class="fas fa-check-circle" aria-hidden="true"></i> ANCESTRY VERIFIED</small></figcaption></figure>';
}
