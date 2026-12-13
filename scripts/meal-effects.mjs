import {ingredientEffect} from "./edible-materials.mjs";
import {mealBaseChange,mealBaseDescription} from "./meal-base-effects.mjs";
import {baseMealHP,WIZARD_TEA_TEXT} from "./cooking-talents.mjs";
import {itemRarity} from "./item-rarity-frame.mjs";
import {requirePrepared} from "./inventory-storage.mjs";
const ID="the-system";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const locks=new Set();
const seconds=n=>Math.max(1,Math.round(Number(n)*60));
export function mealPayload(stored,recipe,masterwork=false,rarity="common"){
 const meal=stored&&typeof stored==="object"?{...stored}:recipe?.meal?{...recipe.meal}:null;if(!meal)return null;
 if(!stored&&masterwork&&Number(meal.hp)>0)meal.hp=Number(meal.hp)+2;
 meal.hp=baseMealHP(meal,rarity);
 return meal;
}
export function hasWizardRank(actor){return Object.values(actor?.classes??{}).some(c=>String(c.system?.identifier??c.name).toLowerCase().replace(/[^a-z]/g,"")==="wizard"&&Number(c.system?.levels)>0);}
export function wizardTeaEffect(now,img){return {name:"Arcanist's Repose",img,transfer:false,disabled:false,type:"base",duration:{startTime:now},system:{magical:false,changes:[]},description:"<p>"+WIZARD_TEA_TEXT+"</p>",flags:{[ID]:{mealEffect:{kind:"wizard-tea",expiresAt:null,untilLongRest:true}}}};}
export function wizardTeaSlotPatch(actor){
 const patch={};for(let n=1;n<=9;n++){const key="spell"+n,slot=actor?.system?.spells?.[key],max=Number(slot?.max),value=Number(slot?.value);if(Number.isFinite(max)&&max>0&&Number.isFinite(value)&&value<max)patch["system.spells."+key+".value"]=max;}return patch;
}
const teaRestLocks=new Set();
export async function completeWizardTeaRest(a,result,config){
 if((config?.type??result?.type)!=="short"||!a?.isOwner||!hasWizardRank(a)||teaRestLocks.has(a.uuid))return false;
 const effects=a.effects.filter(e=>mealFlag(e)?.kind==="wizard-tea"&&!e.disabled);if(!effects.length)return false;
 teaRestLocks.add(a.uuid);
 try{
  const patch=wizardTeaSlotPatch(a);if(Object.keys(patch).length)await a.update(patch);
  await a.deleteEmbeddedDocuments("ActiveEffect",effects.map(e=>e.id));
  ui.notifications.info(a.name+" — Arcanist's Repose restored spell slots. You may prepare Wizard spells.");
  game.modules.get(ID)?.api?.openSpellbook?.(a);
  return true;
 }finally{teaRestLocks.delete(a.uuid);}
}
export function mealTempHP(current,meal){return Math.max(0,Number(current)||0,Number(meal?.hp)||0);}
export function mealEffects(meal,name,img,now){
 const rows=[];
 const add=(kind,label,minutes,changes=[],manual=false)=>{
  const duration=Number(minutes)>0?{seconds:seconds(minutes),startTime:now}:{};
  rows.push({name:name+" — "+label,img,transfer:false,disabled:false,duration,changes,description:"<p>"+esc(label)+(manual?" (apply to the relevant saving throw manually).":"")+"</p>",flags:{[ID]:{mealEffect:{kind,expiresAt:duration.seconds?now+duration.seconds:null,untilLongRest:!duration.seconds,manual}}}});
 };
 const buff=String(meal.buff??"");
 if(/resistance to cold damage/i.test(buff))add("cold","Cold Resistance",meal.minutes,[{key:"system.traits.dr.value",mode:2,value:"cold",priority:20}]);
 else if(/advantage on Constitution saving throws$/i.test(buff))add("con","Constitution Save Advantage",meal.minutes,[{key:"system.abilities.con.save.roll.mode",mode:2,value:"1",priority:20}]);
 else if(buff)add("conditional:"+buff,buff,meal.minutes,[],true);
 for(const b of meal.baseEffects??[]){const change=mealBaseChange(b);if(change)add("base:"+b.kind,b.label,b.minutes,[change]);}
 for(const b of meal.ingredientBonuses??[]){const change=ingredientEffect(b);if(!change)continue;const kind=b.kind.startsWith("resist:")?b.kind.split(":")[1]:"ingredient:"+b.kind;const existing=rows.findIndex(r=>r.flags[ID].mealEffect.kind===kind);if(existing>=0){const old=rows[existing].flags[ID].mealEffect.expiresAt;if(old===null||old>=now+seconds(b.minutes))continue;rows.splice(existing,1);}add(kind,b.source+" — "+b.label,b.minutes,[change]);}
 if(meal.wizardTea)rows.push(wizardTeaEffect(now,img));
 if(Number(meal.wisMinutes)>0)add("next-wis","Advantage on Next Wisdom Save",meal.wisMinutes,[{key:"system.abilities.wis.save.roll.mode",mode:2,value:"1",priority:20}]);
 return rows;
}
const mealFlag=e=>e.getFlag(ID,"mealEffect");
export const isWellFed=actor=>!!actor?.effects?.some(e=>mealFlag(e)?.kind==="well-fed"&&!e.disabled);
export function wellFedEffect(now){return {name:"Well Fed",img:"icons/consumables/food/bowl-stew-brown.webp",transfer:false,disabled:false,duration:{startTime:now},changes:[],description:"<p>You cannot benefit from another meal until you finish a long rest, even if its temporary HP or other benefits have expired.</p>",flags:{[ID]:{mealEffect:{kind:"well-fed",expiresAt:null,untilLongRest:true}}}};}
function checkWellFed(recipients){const fed=recipients.filter(isWellFed);if(fed.length)throw Error(fed.map(a=>a.name).join(", ")+" already Well Fed. Finish a long rest before benefiting from another meal.");}
export function isMeal(item,recipes){
 if(item?.type!=="consumable")return false;
 const stored=item.getFlag(ID,"meal"),recipe=recipes[item.getFlag(ID,"craftedRecipe")],rarity=itemRarity(item,true);
 const meal=mealPayload(stored,recipe,item.getFlag(ID,"masterwork"),rarity);
 if(meal)return meal;
 // Native food consumables (e.g. rations) share the same baseline.
 if(["food","drink"].includes(item.system?.type?.value))return {servings:1,hp:baseMealHP(null,rarity)};
 return false;
}
export async function eatMeal(item,meal){
 const actor=item?.actor;if(!actor?.isOwner||!item.isOwner||!meal)throw Error("Use this food from an owned character inventory.");
 requirePrepared(item);
 if(meal.wizardTea&&!hasWizardRank(actor))throw Error("This tea requires an attuned Wizard with at least one Wizard rank.");
 if(locks.has(actor.uuid))throw Error("A meal is already being used.");
 locks.add(actor.uuid);const reserved=[actor.uuid];
 try{
  const limit=Math.max(1,Math.floor(Number(meal.servings)||1));
  const targets=[...new Map([...game.user.targets].map(t=>t.actor).filter(a=>a?.type==="character"&&a.uuid!==actor.uuid).map(a=>[a.uuid,a])).values()];
  if(limit>1&&targets.length>limit-1)throw Error("This meal serves "+limit+" creatures including the eater. Select fewer targets.");
  if(limit>1&&targets.some(a=>!a.isOwner))throw Error("For shared meals, have the GM use the food while targeting the other recipients.");
  const recipients=[actor,...(limit>1?targets:[])];
  checkWellFed(recipients);
  for(const a of recipients.slice(1)){if(locks.has(a.uuid))throw Error(a.name+" is already eating.");locks.add(a.uuid);reserved.push(a.uuid);}
  const yes=await foundry.applications.api.DialogV2.confirm({window:{title:"Eat "+item.name},content:"<p>Consume one meal for "+recipients.map(a=>esc(a.name)).join(", ")+".</p><p>Grants "+esc(meal.hp??0)+" temporary HP (does not stack). All recipients become Well Fed until their next long rest."+(meal.wizardTea?" "+esc(WIZARD_TEA_TEXT):"")+(meal.buff?" "+esc(meal.buff)+".":"")+(meal.baseEffects??[]).map(b=>" "+esc(mealBaseDescription(b))+".").join("")+(meal.ingredientBonuses??[]).filter(b=>b.kind!=="hp").map(b=>" "+esc(b.source+": "+b.label+(b.minutes?" for "+b.minutes+" minutes":""))+".").join("")+(meal.wisMinutes?" Advantage on the next Wisdom save within "+esc(meal.wisMinutes)+" minutes.":"")+"</p>"});
  if(!yes)return false;
  checkWellFed(recipients);
  const source=actor.items.get(item.id),quantity=Number(source?.system.quantity??0);
  if(!source||quantity<1)throw Error("Food is no longer available.");
  const changes=[];
  try{
   for(const a of recipients){
    const previous=Number(a.system.attributes.hp.temp)||0,next=mealTempHP(previous,meal);
    const row={a,previous,next,created:[],old:[]};changes.push(row);
    if(next!==previous)await a.update({"system.attributes.hp.temp":next});
    const now=Number(game.time.worldTime)||0;
    const effects=[wellFedEffect(now),...mealEffects(meal,item.name,item.img,now)];
    for(const effect of effects){
     const kind=effect.flags[ID].mealEffect.kind;
     const matching=a.effects.filter(e=>mealFlag(e)?.kind===kind);
     const expiry=effect.flags[ID].mealEffect.expiresAt;
     if(matching.some(e=>!e.disabled&&(mealFlag(e).expiresAt===null||expiry!==null&&mealFlag(e).expiresAt>=expiry)))continue;
     row.old.push(...matching);
     const created=await a.createEmbeddedDocuments("ActiveEffect",[effect]);row.created.push(...created);
     if(!created.length)throw Error("Could not apply "+effect.name);
    }
   }
   if(quantity===1)await source.delete();else await source.update({"system.quantity":quantity-1});
  }catch(error){
   for(const {a,previous,next,created} of changes.reverse()){
    try{if(created.length)await a.deleteEmbeddedDocuments("ActiveEffect",created.map(e=>e.id));if(next!==previous&&Number(a.system.attributes.hp.temp)===next)await a.update({"system.attributes.hp.temp":previous});}catch(e){console.error(ID,"Meal rollback failed",e);}
   }
   throw error;
  }
  for(const {a,old} of changes)if(old.length)try{await a.deleteEmbeddedDocuments("ActiveEffect",old.map(e=>e.id));}catch(e){console.error(ID,"Could not remove superseded meal effect",e);}
  try{await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),content:"<h3>"+esc(item.name)+" consumed</h3>"+changes.map(({a,previous,next})=>"<p>"+esc(a.name)+": "+next+" temporary HP"+(next===previous?" (retained)":"")+"</p>").join("")+(meal.baseEffects??[]).map(b=>"<p>"+esc(mealBaseDescription(b))+".</p>").join("")+(meal.buff?"<p>"+esc(meal.buff)+".</p>":"")+(meal.wisMinutes?"<p>Advantage on next Wisdom save within "+esc(meal.wisMinutes)+" minutes.</p>":"")});}catch(e){console.warn(ID,"Meal chat message failed",e);}
  return true;
 }finally{for(const uuid of reserved)locks.delete(uuid);}
}
async function removeMealEffects(a,predicate){
 if(!a?.isOwner)return;
 const ids=a.effects.filter(e=>{const flag=mealFlag(e);return flag&&predicate(flag,e);}).map(e=>e.id);
 if(ids.length)await a.deleteEmbeddedDocuments("ActiveEffect",ids);
}
function cleanup(a,predicate){removeMealEffects(a,predicate).catch(e=>console.error(ID,"Food effect cleanup",e));}
export function registerMealHooks(getRecipes){
 Hooks.on("dnd5e.preUseActivity",activity=>{const item=activity?.item,meal=isMeal(item,getRecipes());if(!meal)return;eatMeal(item,meal).catch(e=>ui.notifications.error(e.message));return false;});
 Hooks.on("dnd5e.rollSavingThrow",(rolls,data)=>{if(rolls?.length&&data?.ability==="wis")cleanup(data.subject,(f,e)=>f.kind==="next-wis"&&!e.disabled);});
 Hooks.on("dnd5e.restCompleted",(a,result,config)=>{if((config?.type??result?.type)==="long")cleanup(a,f=>f.untilLongRest);else completeWizardTeaRest(a,result,config).catch(err=>{console.error(ID,"Wizard tea rest",err);ui.notifications.error(err.message);});});
 const expire=()=>{const gm=game.users.activeGM??game.users.find(u=>u.active&&u.isGM);if(gm&&gm.id!==game.user.id)return;const actors=new Map([...game.actors,...(canvas?.tokens?.placeables??[]).map(t=>t.actor).filter(Boolean)].map(a=>[a.uuid,a]));const now=Number(game.time.worldTime)||0;for(const a of actors.values())cleanup(a,f=>f.expiresAt!==null&&f.expiresAt<=now);};
 Hooks.once("ready",expire);Hooks.on("updateWorldTime",expire);Hooks.on("canvasReady",expire);
}
