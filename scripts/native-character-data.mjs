// Read the character's embedded documents. Imported activities retain their
// native requirements, consumption, effects, and automation.
const ITEM_TYPES=new Set(["weapon","equipment","consumable","loot","container","tool"]);
const ACTIVATION_TABS=new Set(["action","bonus","reaction"]);
const FEATURE_TYPES=new Set(["feat","class","subclass","race","background"]);
const key=value=>String(value??"").toLowerCase().replace(/[^a-z0-9]/g,"");

export function sheetActivities(actor,page){
 const rows=[];
 for(const item of actor.items){
  const s=item.system;
  if(item.type==="spell")continue;
  if(["weapon","equipment"].includes(item.type)&&!s.equipped)continue;
  const visible=Array.from(s.activities??[]).filter(activity=>!activity.isHidden);
  if(page==="passive"){
   if(item.type==="feat"&&!visible.length)rows.push({item});
   continue;
  }
  for(const activity of visible){
   const type=activity.activation?.type;
   if(page===type||page==="other"&&!ACTIVATION_TABS.has(type))rows.push({item,activity});
  }
 }
 return rows;
}

export function isBeastFormWeapon(item){
 if(item?.type!=="weapon")return false;
 return [item.system?.identifier,item.name].map(key).some(name=>
  /^formofthebeast(?:claws?|bite|tail)(?:legacy)?$/.test(name));
}

export function beastFormWeapons(actor){
 return [...actor.items].filter(isBeastFormWeapon);
}

function positivePool(data){
 const max=Number(data?.max);
 if(!Number.isFinite(max)||max<=0)return null;
 const value=data.value??(max-Number(data.spent??0));
 if(!Number.isFinite(Number(value)))return null;
 return {max,value:Math.max(0,Math.min(max,Number(value)))};
}

export function sorceryPool(actor){
 const items=[...actor.items].filter(item=>FEATURE_TYPES.has(item.type));
 const readItem=item=>{
  const pool=positivePool(item.system?.uses);
  return pool?{...pool,item}:null;
 };
 for(const item of items){
  if([item.system?.identifier,item.name].map(key).some(name=>["sorcerypoints","sorcerypointslegacy","fontofmagicsorcerypoints","fontofmagicsorcerypointslegacy"].includes(name))){
   const pool=readItem(item);
   if(pool)return pool;
  }
 }
 for(const [resource, data] of Object.entries(actor.system?.resources??{})){
  if(!["primary","secondary","tertiary"].includes(resource)||key(data?.label)!=="sorcerypoints")continue;
  const pool=positivePool(data);
  if(pool)return {...pool,resource};
 }
 for(const item of items){
  if(![item.system?.identifier,item.name].map(key).some(name=>["fontofmagic","fontofmagiclegacy"].includes(name)))continue;
  const pool=readItem(item);
  if(pool)return pool;
 }
 return null;
}

export function updateSorceryPool(actor,value){
 const pool=sorceryPool(actor);
 if(!actor.isOwner||!pool||!Number.isInteger(value)||value<0||value>pool.max)return;
 if(pool.item?.isOwner)return pool.item.update({"system.uses.spent":pool.max-value});
 if(pool.resource)return actor.update({["system.resources."+pool.resource+".value"]:value});
}

export function inventoryItemTypes(models){
 return Object.entries(models??{}).filter(([type,model])=>ITEM_TYPES.has(type)&&model&&"inventorySection" in model).map(([type])=>type);
}

export function isUnarmedStrike(item){
 return item?.type==="weapon"&&[item.system?.identifier,item.name].map(key).some(name=>["unarmedstrike","unarmedstrikelegacy"].includes(name));
}

export async function ddbUnarmedStrike(actor,currentGame=game){
 if(!currentGame.modules.get("ddb-importer")?.active)return null;
 const keys=["entity-override-compendium","entity-item-compendium"];
 const rules=[...actor.items].find(item=>item.type==="class")?.system?.source?.rules;
 const directRules=["2014","2024"].includes(rules)?rules:null;
 for(const setting of keys){
  if(!currentGame.settings.settings.has("ddb-importer."+setting))continue;
  const pack=currentGame.packs.get(currentGame.settings.get("ddb-importer",setting));
  if(pack?.documentName!=="Item")continue;
  try{
   // Default index fields are enough to locate candidates without unsafe field projection.
   const matches=[...await pack.getIndex()].filter(isUnarmedStrike);
   const docs=await Promise.allSettled(matches.map(row=>pack.getDocument(row._id)));
   const usable=docs.flatMap(result=>result.status==="fulfilled"&&isUnarmedStrike(result.value)&&result.value.system.activities?.size?[result.value]:[]);
   if(directRules){
    const same=usable.find(item=>item.system?.source?.rules===directRules);
    if(same)return same;
    const unknown=usable.find(item=>!item.system?.source?.rules);
    if(unknown)return unknown;
   }else if(usable.length)return usable.find(item=>item.system?.source?.rules==="2014")??usable[0];
  }catch(error){console.warn("compact-character-sheet","Could not read the configured DDB Items compendium",error);}
 }
 return null;
}
