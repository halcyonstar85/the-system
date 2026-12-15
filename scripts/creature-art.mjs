// NPC artwork policy; never modifies character tokens or the source Actor/prototype.
const ID="the-system",SETTING="creatureAvatarArt";
export function creatureArtPatch(actor){
 if(actor?.type!=="npc")return null;
 const src=typeof actor.img==="string"?actor.img.trim():"";
 if(!src||/^(?:icons\/svg\/(?:mystery-man|mystery-man-black|item-bag)\.svg)(?:[?#].*)?$/i.test(src)||src.includes("*"))return null;
 return {"texture.src":src,"texture.fit":"contain","texture.scaleX":1,"texture.scaleY":1,"texture.anchorX":.5,"texture.anchorY":.5,"ring.enabled":false};
}
export function useCreatureAvatar(token,actor=token?.actor){
 if(!game.user.isGM||!game.settings.get(ID,SETTING))return false;
 const patch=creatureArtPatch(actor);if(!patch)return false;
 token.updateSource(patch);return true;
}
Hooks.once("init",()=>game.settings.register(ID,SETTING,{name:"Use creature avatar artwork",hint:"New NPC tokens use their original actor artwork without a dynamic ring. Character tokens are unaffected. Disable to retain imported prototype token art.",scope:"world",config:true,type:Boolean,default:true}));
Hooks.on("preCreateToken",(token,data,options,userId)=>{
 if(!game.user.isGM||userId!==game.user.id)return;
 try{useCreatureAvatar(token,game.actors.get(token.actorId??data.actorId)??token.actor);}catch(error){console.warn(ID,"Creature artwork could not be applied; retaining token artwork",error);}
});
export async function updateSelectedCreatureArtwork(){
 if(!game.user.isGM)throw Error("GM only.");
 const scene=canvas.scene,selected=canvas.tokens?.controlled??[];
 if(!scene||!selected.length)throw Error("Select one or more creature tokens first.");
 const updates=selected.flatMap(t=>{const patch=creatureArtPatch(game.actors.get(t.document.actorId)??t.actor);return patch?[{_id:t.id,...patch}]:[];});
 if(!updates.length)throw Error("No selected NPCs have usable actor artwork.");
 const result=await scene.updateEmbeddedDocuments("Token",updates);
 ui.notifications.info(result.length+" creature token(s) updated to avatar artwork.");
}
