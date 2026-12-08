import {spellCandidates,prepareSpellScrollData,scrollLevel} from "./loot-variants.mjs";
import {sourceRecord,normalizeProfessionItem} from "./profession-pack-compat.mjs";
const ID="the-system",busy=new Set();
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm=x=>String(x??"").trim().toLowerCase().replace(/\s*\((?:2014|PHB|SRD)\)$/i,"");
const activities=item=>Array.from(item?.system?.activities?.values?.()??Object.values(item?.system?.activities??{}));
const linkedActivity=item=>activities(item).find(a=>a.type==="cast"&&a.spell?.uuid);
const flag=item=>item.getFlag?.(ID,"lootSpell")??item.flags?.[ID]?.lootSpell;
const cached=item=>!!(item.getFlag?.("dnd5e","cachedFor")??item.flags?.dnd5e?.cachedFor);
const scrollName=item=>flag(item)?.name??String(item.name??"").match(/^spell scroll\s*:\s*(.+)$/i)?.[1];
export function isSpellScroll(item){
 return item?.type==="consumable"&&(item.system?.type?.value==="scroll"||!!flag(item)||/^spell scroll:/i.test(item.name))&&(!!linkedActivity(item)||!!scrollName(item));
}
const classId=item=>norm(item.system?.identifier??item.identifier??item.name);
export function wizardClass(actor){return Array.from(actor?.items??[]).find(i=>i.type==="class"&&classId(i)==="wizard"&&Number(i.system.levels)>0);}
export function wizardSpellLimit(wizard){return Math.min(9,Math.ceil(Math.max(0,Number(wizard?.system?.levels)||0)/2));}
export const scrollDC=level=>10+Number(level);
export function castingCheck(level,onList,maxLevel,ability="int"){
 if(!onList)return {skill:"arc",ability:"int",dc:scrollDC(level)};
 if(level>maxLevel)return {ability,dc:scrollDC(level)};
 return null;
}
export function spellClassIds(spell){
 const lists=Array.from(spell.system?.spellLists??[]).filter(x=>typeof x==="string"&&x.startsWith("class:")).map(x=>norm(x.slice(6)));
 // Foundry's registered list membership is authoritative. The identifier lookup
 // also supports equivalent installed 2014 spell copies from other packs.
 const registry=globalThis.dnd5e?.registry?.spellLists,identifier=spell.system?.identifier??spell.identifier;
 for(const id of ["artificer","bard","cleric","druid","paladin","ranger","sorcerer","warlock","wizard"]){
  try{if(identifier&&registry?.forType("class",id)?.identifiers?.has(identifier))lists.push(id);}catch{}
 }
 return new Set(lists);
}
function sameSpell(a,b){
 const x=a.system?.identifier??a.identifier,y=b.system?.identifier??b.identifier;
 return !!x&&!!y&&x===y||norm(a.name)===norm(b.name)&&Number(a.system?.level)===Number(b.system?.level);
}
function knownSpell(actor,spell){return Array.from(actor.items??[]).find(i=>i.type==="spell"&&!cached(i)&&sameSpell(i,spell));}
function maxCastLevel(actor){
 const slots=actor.system?.spells??{};let max=0;
 for(let level=1;level<=9;level++)if(Number(slots["spell"+level]?.max)>0)max=level;
 if(Number(slots.pact?.max)>0)max=Math.max(max,Number(slots.pact.level)||0);
 return max;
}
function castingProfile(actor,spell){
 const classes=Array.from(actor.items??[]).filter(i=>i.type==="class"&&Number(i.system?.levels)>0),ids=spellClassIds(spell),known=knownSpell(actor,spell);
 const matches=classes.filter(i=>ids.has(classId(i))),onList=!!known||matches.length>0;
 const abilityFor=i=>actor.spellcastingClasses?.[classId(i)]?.spellcasting?.ability??i?.system?.spellcasting?.ability;
 const abilities=matches.map(abilityFor).filter(x=>typeof x==="string"&&x);
 if(known){const k=known.system?.classIdentifier;if(k&&actor.spellcastingClasses?.[k]?.spellcasting?.ability)abilities.push(actor.spellcastingClasses[k].spellcasting.ability);}
 const ability=abilities.sort((a,b)=>(Number(actor.system?.abilities?.[b]?.mod)||0)-(Number(actor.system?.abilities?.[a]?.mod)||0))[0]??actor.system?.attributes?.spellcasting??"int";
 return {onList,ability:ability||"int",maxLevel:maxCastLevel(actor)};
}
function assertOwned(item){
 if(!item?.actor||!item.isOwner||!item.actor.isOwner||!isSpellScroll(item)||item.system.identified===false&&!game.user.isGM||Number(item.system.quantity??1)<1)throw Error("An identified, owned spell scroll is required.");
 if(Number(item.system.uses?.max)>0&&Number(item.system.uses?.spent??0)>=Number(item.system.uses.max))throw Error("This scroll has no uses remaining.");
}
async function withScroll(item,fn){
 assertOwned(item);const key=item.actor.uuid+":"+item.id;if(busy.has(key))throw Error("This scroll is already being used.");
 busy.add(key);try{return await fn();}finally{busy.delete(key);}
}
export async function resolveScrollSpell(item){
 const link=linkedActivity(item)?.spell?.uuid,meta=flag(item),name=scrollName(item),level=meta?.level??item.getFlag?.("dnd5e","spellLevel")?.value;
 for(const uuid of [...new Set([link,meta?.uuid].filter(Boolean))]){
  try{const spell=await fromUuid(uuid);if(spell?.type==="spell")return spell;}catch{}
 }
 if(!name||scrollLevel(item.name)!==null)throw Error("This scroll has no specific spell assigned.");
 const candidates=await spellCandidates([...game.packs],Number.isFinite(Number(level))?Number(level):null);
 for(const {pack,row} of candidates.filter(({row})=>norm(row.name)===norm(name))){
  try{const spell=await pack.getDocument(row._id??row.id);if(spell?.type==="spell"&&sourceRecord(spell.system.source).rules==="2014")return spell;}catch{}
 }
 throw Error("The original spell for "+item.name+" is not installed. Ask the GM to import that spell.");
}
async function repairScroll(item,spell){
 const current=linkedActivity(item),meta=flag(item);
 if(current?.spell.uuid===spell.uuid&&meta?.revision===2&&current.consumption?.targets?.some(t=>t.type==="itemUses"))return current;
 const cls=CONFIG.Item.documentClass,created=await cls.createScrollFromCompendiumSpell(spell.uuid,{dialog:false,level:spell.system.level,explanation:"reference"});
 if(!created)throw Error("Foundry could not create the scroll casting activity.");
 const data=prepareSpellScrollData(normalizeProfessionItem(created.toObject?.()??created,foundry.utils.deepClone),spell);
 const cast=Object.values(data.system.activities??{}).find(a=>a.type==="cast"&&a.spell?.uuid===spell.uuid);
 if(!cast)throw Error("Foundry did not create a linked Cast activity.");
 const patch={"system.type":data.system.type,"system.description.value":data.system.description.value,"system.rarity":data.system.rarity,"system.uses.max":"1","system.uses.autoDestroy":true,["flags."+ID+".lootSpell"]:data.flags[ID].lootSpell,["system.activities."+cast._id]:cast};
 for(const a of activities(item))if(a.type==="cast"&&a.id!==cast._id)patch["system.activities.-="+a.id]=null;
 await item.update(patch);
 const result=linkedActivity(item);if(!result||result.spell.uuid!==spell.uuid)throw Error("Scroll activity repair could not be verified.");
 return result;
}
async function confirmScroll(title,content){return foundry.applications.api.DialogV2.confirm({window:{title},content,rejectClose:false});}
async function checkRoll(actor,check,flavor){
 const config={configure:true},message={data:{flavor}};
 const rolls=check.skill?await actor.rollSkill({skill:check.skill,ability:check.ability},config,message):await actor.rollAbilityCheck({ability:check.ability},config,message);
 const roll=Array.isArray(rolls)?rolls[0]:rolls;
 return Number.isFinite(roll?.total)?roll.total:null;
}
async function destroyOne(item){
 assertOwned(item);const q=Number(item.system.quantity??1);
 if(q>1)await item.update({"system.quantity":q-1,"system.uses.spent":0});else await item.delete();
}
export async function castSpellScroll(item,event){
 return withScroll(item,async()=>{
  const spell=await resolveScrollSpell(item),actor=item.actor,level=Number(spell.system.level),profile=castingProfile(actor,spell);
  const activity=await repairScroll(item,spell);
  if(!activity.canUse)throw Error("The scroll cannot currently be cast. Check its activity and remaining uses.");
  const check=castingCheck(level,profile.onList,profile.maxLevel,profile.ability);
  if(check){
   const label=check.skill?"Intelligence (Arcana)":(CONFIG.DND5E.abilities[check.ability]?.label??check.ability)+" ability";
   if(!await confirmScroll("Cast "+spell.name,"<p>"+esc(label)+" check, DC "+check.dc+". Failure destroys one scroll.</p>"))return;
   const total=await checkRoll(actor,check,"Spell scroll — "+spell.name+" · DC "+check.dc);
   if(total===null)return;
   if(total<check.dc){await destroyOne(item);ui.notifications.warn("Spell scroll failed and was destroyed.");return;}
  }
  // Native Cast activity creates the linked spell, applies scroll attack/DC,
  // and handles its single item use, concentration, targeting and chat card.
  return activity.use({event});
 });
}
export function canOfferCopy(item){return isSpellScroll(item)&&!!wizardClass(item.actor);}
export async function copyScrollToSpellbook(item){
 return withScroll(item,async()=>{
  const actor=item.actor,wizard=wizardClass(actor),spell=await resolveScrollSpell(item),level=Number(spell.system.level);
  if(!wizard||!spellClassIds(spell).has("wizard"))throw Error("This spell is not on your Wizard spell list.");
  if(level<1||level>wizardSpellLimit(wizard))throw Error("Your Wizard rank cannot copy this spell level.");
  if(knownSpell(actor,spell))throw Error("This spell is already in your spell list.");
  const dc=scrollDC(level),cost=50*level,hours=2*level;
  if(Number(actor.system.currency?.gp??0)<cost)throw Error("Copying this spell requires "+cost+" GP.");
  if(!await confirmScroll("Copy "+spell.name+" to Spellbook","<p>Requires "+hours+" hours and "+cost+" GP, plus an Intelligence (Arcana) check (DC "+dc+"). One scroll is destroyed whether the check succeeds or fails. The spell will be added unprepared on success.</p>"))return;
  const total=await checkRoll(actor,{skill:"arc",ability:"int",dc},"Copy spell — "+spell.name+" · DC "+dc);
  if(total===null)return;
  assertOwned(item);
  if(Number(actor.system.currency?.gp??0)<cost||knownSpell(actor,spell))throw Error("Your spellbook or currency changed. No scroll consumed.");
  const actorData=actor.toObject();delete actorData.items;actorData.system.currency.gp-=cost;
  const creates=[],updates=[],deletes=[];
  if(total>=dc){
   const data=spell.toObject();delete data._id;delete data.folder;delete data.sort;delete data.ownership;data.flags??={};data.flags.dnd5e??={};delete data.flags.dnd5e.cachedFor;delete data.flags.dnd5e.advancementRoot;
   data._stats={...data._stats,compendiumSource:spell.uuid};data.system.sourceItem="class:"+classId(wizard);data.system.method="spell";data.system.prepared=0;creates.push(data);
  }
  if(Number(item.system.quantity)>1){const data=item.toObject();data.system.quantity--;data.system.uses.spent=0;updates.push(data);}else deletes.push(item.id);
  await actor.performBulkUpdate({actor:actorData,create:creates,item:updates,delete:deletes},{updateOptions:{diff:false,recursive:false}});
  if(total>=dc&&!knownSpell(actor,spell))throw Error("Spellbook update could not be verified. Ask the GM to inspect your inventory before retrying.");
  ui.notifications.info(total>=dc?spell.name+" copied into your spellbook.": "Copying failed; the scroll was destroyed.");
 });
}
