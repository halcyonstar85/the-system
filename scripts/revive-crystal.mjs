import {reviveCrystal,deadCharacter,costOperation} from "./revive-rules.mjs";
import {requirePrepared} from "./inventory-storage.mjs";
const ID="the-system", REQUEST="reviveRequest", PACK="ts-revive-crystals";
const esc=s=>foundry.utils.escapeHTML(String(s));
const active=()=>game.user.isGM&&game.users.activeGM?.id===game.user.id;
async function seed(){
 if(!active())return;
 const pack=game.packs.get("world."+PACK)??await foundry.documents.collections.CompendiumCollection.createCompendium({
  name:PACK,label:"The System — Revive Crystals",type:"Item",package:"world",ownership:{PLAYER:"NONE",ASSISTANT:"OWNER"}
 });
 if(pack.documentName!=="Item")throw Error("Revive Crystals must be an Item compendium.");
 const index=await pack.getIndex();
 if(index.some(i=>i.name==="Revive Crystal"))return;
 if(pack.locked)await pack.configure({locked:false});
 try{await Item.createDocuments([reviveCrystal()],{pack:pack.collection});}
 finally{await pack.configure({locked:true});}
}
const ref=a=>a.isToken?{actor:null,scene:a.token.parent.id,token:a.token.id}:{actor:a.id,scene:null,token:null};
const resolve=r=>r?.scene?game.scenes.get(r.scene)?.tokens.get(r.token)?.actor:game.actors.get(r?.actor);
const busy=new Set();
function validate(r,user){
 const holder=resolve(r.holder),target=resolve(r.target),item=holder?.items.get(r.item);
 if(!holder||holder.type!=="character"||!holder.testUserPermission(user,"OWNER")||!item||item.getFlag(ID,"consumable")?.kind!=="revive")throw Error("Revive Crystal unavailable.");
 costOperation(item);requirePrepared(item);
 if(!deadCharacter(target))throw Error("Target a dead character at 0 HP with the Dead condition or three failed death saves.");
 return {holder,target,item};
}
async function perform(r,user,revive){
 if(!active())throw Error("The active GM must resolve this revival.");
 const {holder,target,item}=validate(r,user);
 if(busy.has(target.uuid)||busy.has(item.uuid))throw Error("A revival is already pending.");
 busy.add(target.uuid);busy.add(item.uuid);
 try{
  const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"Revive "+target.name+"?"},content:
   "<p>"+esc(user.name)+" requests one Revive Crystal from "+esc(holder.name)+" for <strong>"+esc(target.name)+"</strong>.</p>"+
   "<p><strong>Permanent level loss.</strong> Return at level 1 with 0 XP and one AP invested in the original line. Other lines return to rank 0. Higher class features and spells are lost. Inventory, professions, learned books and unlocked lines remain.</p>"});
  if(!ok)return false;
  const current=validate(r,user);
  if(!active()||current.target.uuid!==target.uuid||current.item.uuid!==item.uuid)throw Error("Revival changed. Please retry.");
  await revive(current.target,current.item,()=>validate(r,user));
  ui.notifications.info(target.name+" revived at level 1.");
  return true;
 }finally{busy.delete(target.uuid);busy.delete(item.uuid);}
}
export function installRevival(revive){
 Hooks.once("ready",()=>seed().catch(e=>ui.notifications.error(e.message)));
 Hooks.on("updateUser",async(user,changes,options,userId)=>{
  if(!active()||user.id!==userId||!changes.flags?.[ID]?.[REQUEST]?.id)return;
  const r=user.getFlag(ID,REQUEST);
  if(!r?.id||r.id!==changes.flags[ID][REQUEST].id)return;
  let result;
  try{result=await perform(r,user,revive)?"Revival complete.":"Revival canceled.";}
  catch(e){result=e.message;ui.notifications.error(result);}
  await user.setFlag(ID,"reviveResult",{id:r.id,result});
 });
 Hooks.on("updateUser",(user,changes,options,userId)=>{
  if(user.id===game.user.id&&userId===game.users.activeGM?.id&&changes.flags?.[ID]?.reviveResult?.id)ui.notifications.info(user.getFlag(ID,"reviveResult").result);
 });
 return async item=>{
  if(!game.users.activeGM)throw Error("A GM must be online to revive a character.");
  const targets=[...game.user.targets];
  const target=targets.length===1?targets[0].actor:targets.length===0?item.actor:null;
  if(!target)throw Error("Target exactly one dead character.");
  const r={id:foundry.utils.randomID(),holder:ref(item.actor),target:ref(target),item:item.id};
  validate(r,game.user);
  if(active())return perform(r,game.user,revive);
  if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Use Revive Crystal?"},content:"<p>Spend one crystal to resurrect "+esc(target.name)+"? Their level resets to 1 and their only AP goes into the original line. All higher class ranks, features and spells are lost. GM confirmation required.</p>"}))return;
  await game.user.setFlag(ID,REQUEST,r);
  ui.notifications.info("Revival requested from the GM.");
 };
}
