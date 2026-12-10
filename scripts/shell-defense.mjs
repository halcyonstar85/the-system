const ID="the-system";
const matchesName=name=>/^shell defen[cs]e(?:\s*\([^)]*\))?$/i.test(String(name??"").trim());
export function shellFeature(item){
 return item?.type==="feat"&&matchesName(item.name)&&[...(item.actor?.items??[])].some(i=>["race","species"].includes(i.type)&&/^tortle\b/i.test(i.name));
}
export function activeShell(actor){return [...(actor?.effects??[])].find(e=>e.getFlag(ID,"shellDefense")===true&&!e.disabled);}
export function shellEffectData(item){
 return {name:"Shell Defense",img:item.img,origin:item.uuid,type:"base",transfer:false,disabled:false,showIcon:1,statuses:["prone"],description:"<p>+4 AC, advantage on Strength and Constitution saves, disadvantage on Dexterity saves, prone, speed 0. No reactions; only the bonus action to emerge is permitted.</p>",system:{magical:false,changes:[
 {key:"system.attributes.ac.bonus",type:"add",value:"4",phase:"initial",priority:20},
 {key:"system.attributes.movement.multiplier",type:"multiply",value:"0",phase:"initial",priority:50},
 {key:"system.abilities.str.save.roll.mode",type:"add",value:"1",phase:"initial",priority:20},
 {key:"system.abilities.con.save.roll.mode",type:"add",value:"1",phase:"initial",priority:20},
 {key:"system.abilities.dex.save.roll.mode",type:"add",value:"-1",phase:"initial",priority:20}
 ]},flags:{[ID]:{shellDefense:true}}};
}
const inFlight=new Set();
export async function toggleShellDefense(item){
 const a=item?.actor;
 if(!shellFeature(item)||!item.isOwner||!a?.isOwner||inFlight.has(a.uuid))return false;
 inFlight.add(a.uuid);
 try{
  const existing=activeShell(a);
  if(existing)await existing.delete();
  else{
   const prior=[...a.effects].find(e=>e.getFlag(ID,"shellDefense")===true);
   if(prior)await prior.update({disabled:false});
   else{const [effect]=await a.createEmbeddedDocuments("ActiveEffect",[shellEffectData(item)]);if(!effect)throw Error("Shell Defense effect could not be created.");}
  }
  await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:existing?"<h3>Emerge from Shell</h3><p>Bonus action. Shell Defense ends.</p>":"<h3>Shell Defense</h3><p>Action. Withdraw into shell; +4 AC, Strength and Constitution saving throw advantage, Dexterity saving throw disadvantage, prone and speed 0. Only the bonus action to emerge is permitted.</p>"});
  return true;
 }finally{inFlight.delete(a.uuid);}
}
export function installShellRules(){
 Hooks.on("dnd5e.preUseActivity",activity=>{
  const item=activity.item,a=activity.actor??item?.actor;
  if(shellFeature(item)){
   toggleShellDefense(a?.items.get(item.id)??item).catch(e=>ui.notifications.error(e.message));return false;
  }
  if(activeShell(a)){ui.notifications.warn("Shell Defense is active. Emerge before using another action or reaction.");return false;}
 });
}
