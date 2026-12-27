import {FOLD,features,foldCrystal,foldFeature} from "./fold-data.mjs";

const ID="the-system",source="ts-unique-subclasses",rewards="ts-unique-ascensions";
const icon=()=>foldCrystal().img;
async function write(name,label,permission,fn){
 const pack=game.packs.get("world."+name)??await foundry.documents.collections.CompendiumCollection.createCompendium({name,label,type:"Item",package:"world",ownership:{PLAYER:permission,ASSISTANT:"OWNER"}});
 const docs=await pack.getDocuments();
 async function ensure(key,make){
  const old=docs.find(i=>i.getFlag(ID,"foldKey")===key);
  if(old)return old;
  if(pack.locked)await pack.configure({locked:false});
  const data=make();
  data.flags[ID].foldKey=key;
  return (await Item.createDocuments([data],{pack:pack.collection}))[0];
 }
 try{return await fn(ensure);}finally{if(!pack.locked)await pack.configure({locked:true});}
}
export async function buildFold(){
 if(!game.user.isActiveGM)return;
 await write(source,"The System — Unique Subclasses","OBSERVER",async ensure=>{
  const groups=new Map();
  for(const row of features){
   const [level,key]=row,feat=await ensure(key,()=>foldFeature(row));
   if(!groups.has(level))groups.set(level,[]);
   groups.get(level).push({uuid:feat.uuid,optional:false});
  }
  await ensure("subclass",()=>({name:FOLD,img:icon(),type:"subclass",flags:{[ID]:{}},
   system:{classIdentifier:"wizard",identifier:"architect-of-the-fold",source:{rules:"2014"},
    description:{value:"<p>You chart the seams between places and draw distant points together.</p>"},
    advancement:[...groups].map(([level,items])=>({_id:foundry.utils.randomID(),type:"ItemGrant",level,title:"Subclass Features",configuration:{items,optional:false},value:{}}))}}));
 });
 await write(rewards,"The System — Unique Ascension Crystals","NONE",ensure=>ensure("crystal",()=>({...foldCrystal(),img:icon()})));
}
export async function foldDoc(){
 const pack=game.packs.get("world."+source);
 const sub=(await pack?.getDocuments())?.find(i=>i.type==="subclass"&&i.getFlag(ID,"foldKey")==="subclass");
 if(!sub)throw Error("Unique subclass unavailable. Ask the GM to open the world and finish loading.");
 return sub;
}
export function installFold(){
 Hooks.once("ready",()=>buildFold().catch(e=>{console.error(ID,e);ui.notifications.error("Could not prepare unique ascensions. Check compendium permissions.");}));
 Hooks.on("dnd5e.postUseActivity",activity=>{
  const item=activity.item,a=item?.actor;
  if(!a?.isOwner||item.getFlag(ID,"foldKey")!=="domain")return;
  a.createEmbeddedDocuments("ActiveEffect",[{name:item.name,img:item.img,origin:item.uuid,duration:{value:1,units:"minutes"},flags:{[ID]:{foldDomain:true}}}])
   .catch(e=>ui.notifications.error(e.message));
 });
}
