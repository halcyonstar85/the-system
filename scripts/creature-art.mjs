// NPC artwork policy; never modifies character tokens or the source Actor/prototype.
const ID="the-system",SETTING="creatureAvatarArt";
const SRD="preferSrdMonsterArt";
const usable=src=>typeof src==="string"&&src.trim()&&!src.includes("*")&&!/(?:^|\/)(?:icons\/svg\/(?:mystery-man(?:-black)?|item-bag|monster|cowled|d20-black)|systems\/dnd5e\/icons\/(?:svg\/)?(?:actors\/npc|creature-types\/[^/]+))\.(?:svg|webp|png)(?:[?#].*)?$/i.test(src);
const key=name=>String(name??"").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/\s*[\[(](?:legacy|2014|2024|srd(?: 5\.[12])?)[\])]\s*$/,"").replace(/['\u2019]/g,"").replace(/[^a-z0-9]+/g," ").trim();
function srdArt(actor,token){
 const flags=actor.flags??{},ddb=flags.ddbimporter;
 const source=[actor.pack,actor._stats?.compendiumSource,flags.core?.sourceId,flags[ID]?.expeditionSource].join(" ");
 const imported=ddb||flags.monsterMunch||/ddb[-_. ]?importer|ddb[-_. ]?monsters/i.test(source);
 const current=token?.texture?.src,prototype=actor.prototypeToken?.texture?.src;
 if(!imported&&(usable(current)||usable(prototype)||usable(actor.img)))return;
 const names=new Set([ddb?.originalName,ddb?.dndbeyond?.name,actor.name].map(key).filter(Boolean));
 for(const id of ["dnd5e.monsters","dnd5e.actors24"]){
  const pack=game.packs.get(id);
  if(!pack)continue;
  for(const row of pack.index.values()){
   if(row.type&&row.type!=="npc"||!names.has(key(row.name)))continue;
   const src=row.prototypeToken?.texture?.src;
   if(usable(src))return src;
   if(usable(row.img))return row.img;
  }
 }
}
export function creatureArtPatch(actor,token,avatar=true){
 if(actor?.type!=="npc")return null;
 const current=token?.texture?.src;
 const prefer=game.settings.get(ID,SRD);
 if(prefer&&usable(current)&&current!==actor.prototypeToken?.texture?.src&&current!==actor.img)return null;
 const preferred=prefer&&srdArt(actor,token);
 const src=preferred||(avatar&&actor.img?.trim());
 if(!usable(src))return null;
 return {"texture.src":src,"texture.fit":"contain","texture.scaleX":1,"texture.scaleY":1,"texture.anchorX":.5,"texture.anchorY":.5,"ring.enabled":false};
}
export function useCreatureAvatar(token,actor=token?.actor){
 if(!game.user.isGM)return false;
 const patch=creatureArtPatch(actor,token,game.settings.get(ID,SETTING));if(!patch)return false;
 token.updateSource(patch);return true;
}
Hooks.once("init",()=>game.settings.register(ID,SETTING,{name:"Use creature avatar artwork",hint:"New NPC tokens use their original actor artwork without a dynamic ring. Character tokens are unaffected. Disable to retain imported prototype token art.",scope:"world",config:true,type:Boolean,default:true}));
Hooks.once("init",()=>game.settings.register(ID,SRD,{name:"Prefer SRD token art for DDB monsters",hint:"Use matching SRD 5.1 artwork first, then SRD 5.2. Also fills missing NPC artwork. Takes priority over creature avatar artwork.",scope:"world",config:true,type:Boolean,default:true}));
Hooks.once("ready",()=>{
 if(!game.user.isGM)return;
 for(const id of ["dnd5e.monsters","dnd5e.actors24"]){
  game.packs.get(id)?.getIndex({fields:["prototypeToken.texture.src"]}).catch(error=>console.warn(ID,"Using indexed SRD portraits",error));
 }
});
// Imported scenes can arrive with tokens already embedded.
Hooks.on("preCreateScene",(scene,data,options,userId)=>{
 if(!game.user.isGM||userId!==game.user.id||!game.settings.get(ID,SRD))return;
 for(const token of scene.tokens){
  const actor=game.actors.get(token.actorId);
  const patch=creatureArtPatch(actor,token,false);
  if(patch)token.updateSource(patch);
 }
});
Hooks.on("preCreateToken",(token,data,options,userId)=>{
 if(!game.user.isGM||userId!==game.user.id)return;
 try{useCreatureAvatar(token,game.actors.get(token.actorId??data.actorId)??token.actor);}catch(error){console.warn(ID,"Creature artwork could not be applied; retaining token artwork",error);}
});
export async function updateSelectedCreatureArtwork(){
 if(!game.user.isGM)throw Error("GM only.");
 const scene=canvas.scene,selected=canvas.tokens?.controlled??[];
 if(!scene||!selected.length)throw Error("Select one or more creature tokens first.");
 const updates=selected.flatMap(t=>{const patch=creatureArtPatch(game.actors.get(t.document.actorId)??t.actor,t.document);return patch?[{_id:t.id,...patch}]:[];});
 if(!updates.length)throw Error("No selected NPCs have usable actor artwork.");
 const result=await scene.updateEmbeddedDocuments("Token",updates);
 ui.notifications.info(result.length+" creature token(s) updated with creature artwork.");
}
