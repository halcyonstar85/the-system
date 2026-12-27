const keyOf=value=>String(value??"").toLowerCase().replace(/[^a-z0-9]/g,"");
export function preparationLimit(actor,key,rank,rule){
 const base=["artificer","paladin"].includes(key)?Math.floor(rank/2):rank;
 return rule.max?Math.max(1,Number(actor.system.abilities[rule.prepared]?.mod??0)+base):0;
}
export function spellOwner(item,pools){
 const t=item.system,f=item.flags?.["the-system"]??{};
 if(item.type!=="spell"||!t.level||t.prepared===2||!t.canPrepare||f.bookKey||f.featSpellSource||item.flags?.dnd5e?.cachedFor)return;
 const source=f.progressionSource||t.sourceItem||"";
 if(source.startsWith("class:"))return pools.get(keyOf(source.slice(6)));
 if(source&&f.progressionSource)return;
 if(t.classIdentifier)return pools.get(keyOf(t.classIdentifier));
 if(source)return;
 const candidates=[...pools.values()].filter(p=>!t.ability||t.ability===p.ability);
 if(candidates.length===1&&!pools.ambiguous)return candidates[0];
}
export function preparationPools(actor,entitlement){
 const pools=new Map();
 if(actor?.type!=="character")return pools;
 for(const cls of actor.items){
  if(cls.type!=="class")continue;
  const key=keyOf(cls.system.identifier||cls.name),rank=Number(cls.system.levels),rule=entitlement(key,rank);
  if(key!=="wizard"){if(rank&&rule.max)pools.ambiguous=true;continue;}
  if(!rank)continue;
  pools.set(key,{key,name:cls.name,ability:rule.prepared,max:rule.max,limit:preparationLimit(actor,key,rank,rule),used:0});
 }
 for(const i of actor.items){
  if(i.type!=="spell"||i.system.prepared!==1)continue;
  const pool=spellOwner(i,pools);if(pool)pool.used++;
 }
 return pools;
}
export function restriction(i,pool,casting=false){
 if(!pool)return "";
 if(i.system.level>pool.max)return pool.name+" spells require a higher class rank. Current maximum spell level is "+pool.max+".";
 if(casting&&!i.system.prepared)return "Prepare "+i.name+" before casting it.";
 if(pool.used>pool.limit||(!i.system.prepared&&pool.used>=pool.limit))
  return pool.name+" has "+pool.used+"/"+pool.limit+" spells prepared. Unprepare a spell first.";
 return "";
}
