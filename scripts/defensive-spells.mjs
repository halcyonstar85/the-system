const ID="the-system",KEY="defensiveCast";
export function defenseKind(item){
 if(item?.type!=="spell")return null;
 for(const text of [item.system?.identifier,item.name]){
  const key=String(text??"").toLowerCase().replace(/\s*\((legacy|2014)\)$/,"").replace(/[\s-]/g,"");
  if(["magearmor","magearmour"].includes(key))return "mage";
  if(key==="shield")return "shield";
 }
 return null;
}
export function defenseEffect(kind,item,messageId){
 const shield=kind==="shield";
 return {name:item.name,img:item.img,type:"base",origin:item.uuid,transfer:false,disabled:false,
  duration:{value:shield?1:28800,units:shield?"rounds":"seconds",expiry:"turnStart"},
  system:{changes:[shield?{key:"system.attributes.ac.bonus",type:"add",value:"5"}:{key:"system.attributes.ac.calc",type:"override",value:"mage"}]},
  flags:{[ID]:{defense:kind,castMessage:messageId}}};
}
const wearsArmor=a=>a.items.some(i=>i.type==="equipment"&&i.system.equipped&&["light","medium","heavy"].includes(i.system.type?.value));
function resolveCast(info){
 const item=fromUuidSync(info.item);
 if(!item?.actor||defenseKind(item)!==info.kind)return;
 const target=fromUuidSync(info.target);
 if(target?.documentName!=="Actor"||!target.isOwner)return;
 if(info.kind==="shield"&&target.uuid!==item.actor.uuid)return;
 return {item,target};
}
function activeDefense(a,kind){
 return a.effects.find(e=>!e.disabled&&!e.duration?.expired&&(e.getFlag(ID,"defense")===kind||
  (defenseKind({type:"spell",name:e.name})===kind&&e.system?.changes?.some(c=>c.key===(kind==="shield"?"system.attributes.ac.bonus":"system.attributes.ac.calc")))));
}
const busy=new Set();
async function apply(message,info){
 const cast=resolveCast(info);if(!cast)throw Error("Target unavailable.");
 const {target,item}=cast,key=target.uuid+":"+info.kind;
 if(busy.has(key)||message.getFlag(ID,"applied"))return;
 if(info.kind==="mage"&&wearsArmor(target))throw Error("Mage Armor requires a target without armor.");
 if(activeDefense(target,info.kind))throw Error(item.name+" is already active on "+target.name+".");
 busy.add(key);
 try{
  const [effect]=await target.createEmbeddedDocuments("ActiveEffect",[defenseEffect(info.kind,item,message.id)]);
  if(!effect)throw Error("Effect was not applied.");
  if(message.isOwner)await message.setFlag(ID,"applied",effect.uuid);
  ui.notifications.info(item.name+" applied to "+target.name+".");
 }finally{busy.delete(key);}
}
export function shieldPoint(p,index){
 if(!p||index<0)return p;
 return {...p,round:p.round-Number(p.turn<index),turn:index};
}
// Older usage messages can be rendered again without spending a spell slot.
function castFromUsage(message){
 const stored=message.getFlag(ID,KEY);
 if(stored)return stored;
 if(message.type!=="usage")return;
 const item=message.getAssociatedActivity?.()?.item??message.getAssociatedItem?.();
 const kind=defenseKind(item);
 if(!kind||!item?.actor)return;
 const targets=Array.from(message.system?.targets?.values?.()??[]);
 if(kind==="mage"&&targets.length>1)return;
 const target=kind==="shield"||!targets.length?item.actor.uuid:targets[0].actor;
 if(target)return {kind,item:item.uuid,target};
}
export function installDefenses(){
 Hooks.on("dnd5e.preCreateUsageMessage",(activity,config)=>{
  const item=activity.item,kind=defenseKind(item);
  if(!kind||!item.actor||config.create===false)return;
  const targets=[...game.user.targets];
  const target=kind==="shield"||!targets.length?item.actor:targets[0].actor;
  if(!target||kind==="mage"&&targets.length>1)return;
  foundry.utils.setProperty(config.data,"flags."+ID+"."+KEY,{kind,item:item.uuid,target:target.uuid});
 });
 Hooks.on("dnd5e.preUseActivity",activity=>{
  if(defenseKind(activity.item)!=="mage")return;
  const targets=[...game.user.targets],target=targets.length?targets[0].actor:activity.actor;
  if(targets.length>1||!target||wearsArmor(target)){ui.notifications.warn("Choose one unarmored target for Mage Armor.");return false;}
 });
 // D&D5e finishes system.getHTML after core renders the message content.
 Hooks.on("dnd5e.renderChatMessage",(message,root)=>{
  const info=castFromUsage(message);
  if(!info||message.isContentVisible===false||root.querySelector("[data-ts-defense]"))return;
  const cast=resolveCast(info);if(!cast)return;
  const button=root.ownerDocument.createElement("button");
  button.style.cssText="display:flex;align-items:center;justify-content:center;width:100%;min-height:30px;height:auto;margin:5px 0;white-space:normal;color:#dcfcff;background:#103a4d;border:1px solid #58b8cc;cursor:pointer";
  button.type="button";button.dataset.tsDefense=info.kind;
  const applied=message.getFlag(ID,"applied")||cast.target.effects.some(e=>e.getFlag(ID,"castMessage")===message.id);
  button.disabled=!!applied;
  button.textContent=(applied?"Applied":"Apply Effect")+" · "+cast.target.name;
  button.addEventListener("click",async e=>{
   e.preventDefault();e.stopPropagation();button.disabled=true;
   try{await apply(message,info);button.textContent="Applied · "+cast.target.name;}
   catch(err){button.disabled=false;ui.notifications.warn(err.message);}
  });
  const content=root.querySelector(".message-content");
  if(content)content.after(button);else root.append(button);
 });
 const check=i=>{
  if(!game.user.isActiveGM||i.type!=="equipment"||!i.actor||!i.system.equipped||!wearsArmor(i.actor))return;
  const e=activeDefense(i.actor,"mage");if(e?.getFlag(ID,"defense"))void e.delete().catch(console.warn);
 };
 Hooks.on("updateItem",check);Hooks.on("createItem",check);
}
