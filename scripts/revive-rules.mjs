const ID="the-system";
export const REVIVE_KEY="revive-crystal";
export function reviveCrystal(){
 return {name:"Revive Crystal",type:"consumable",img:"modules/the-system/assets/illustrated/revive-crystal.svg",
  system:{identifier:REVIVE_KEY,type:{value:"other"},quantity:1,rarity:"artifact",identified:true,
   description:{value:"<p>Target one dead character and use the crystal. The holder of the crystal may also be revived with it.</p><p>The System restores life and full health at level 1 with 0 XP. The sole AP remains invested in the original skill line. Other unlocked lines return to rank 0. Class grants above the starting rank are lost. Inventory, professions, learned Skill Books and unlocked specializations are retained.</p><p>Consumed on revival. Requires GM confirmation.</p>"},
   uses:{max:"1",spent:0,autoDestroy:false}},
  flags:{[ID]:{consumable:{kind:"revive",key:REVIVE_KEY,tier:"mythic"},rewardTier:"mythic"}}};
}
export function rollReviveCrystal(token,random=Math.random){
 const raid=[token,token?.actor,token?.baseActor].some(d=>d?.getFlag?.(ID,"raidBoss")===true);
 return raid&&random()<0.01;
}
export function deadCharacter(actor){
 const a=actor?.system?.attributes;
 return actor?.type==="character"&&a?.hp?.value===0&&
  (Number(a.death?.failure)>=3||actor.statuses?.has("dead")||
   actor.effects?.some(e=>!e.disabled&&(e.statuses?.has("dead")||e.system?.type==="dead")))===true;
}
export function reviveState(s,k){
 if(!k||!s?.lines?.[k]||s.recoveryIncomplete)throw Error("Restore the original Tower attunement before revival.");
 return {...s,initial:k,level:1,approved:false,respecAuthorization:null};
}
export function costOperation(item){
 const quantity=Number(item.system.quantity);
 if(item.type!=="consumable"||item.getFlag(ID,"consumable")?.key!==REVIVE_KEY||!Number.isInteger(quantity)||quantity<1)throw Error("Revive Crystal unavailable.");
 const common={documentName:"Item",parent:item.actor};
 return quantity===1?{...common,action:"delete",ids:[item.id]}:
  {...common,action:"update",updates:[{_id:item.id,"system.quantity":quantity-1}]};
}
export function revivalCleanup(actor,removed,combats){
 const effects=actor.effects.filter(e=>{
  const status=["dead","unconscious"].some(k=>e.system?.type===k||e.statuses?.has(k));
  const origin=String(e.origin??"");
  return status||e.statuses?.has("concentrating")||e.getFlag("dnd5e","concentration")||
   removed.some(id=>origin===actor.uuid+".Item."+id||origin.startsWith(actor.uuid+".Item."+id+"."));
 });
 const ops=effects.length?[{action:"delete",documentName:"ActiveEffect",parent:actor,ids:effects.map(e=>e.id)}]:[];
 for(const combat of combats){
  const updates=combat.combatants.filter(c=>c.defeated&&c.actor?.uuid===actor.uuid).map(c=>({_id:c.id,defeated:false}));
  if(updates.length)ops.push({action:"update",documentName:"Combatant",parent:combat,updates});
 }
 return ops;
}
