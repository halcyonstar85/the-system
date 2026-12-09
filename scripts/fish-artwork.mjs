import {materialIcon} from "./item-icons.mjs";
const ID="the-system";
export function isWholeFish(item){
 if(item?.type!=="loot"||item.flags?.[ID]?.material)return false;
 const html=String(item.system?.description?.value??"");
 return !!item.flags?.[ID]?.fishingCatch||(/fish-description/i.test(html)&&/class=["'][^"']*\bweight\b/i.test(html)&&/class=["'][^"']*\blevel\b/i.test(html));
}
export function defaultFishArtwork(img){
 return !img||/^(?:systems\/dnd5e\/icons\/svg\/items\/loot\.svg|icons\/svg\/(?:item-bag|mystery-man)\.svg)$/i.test(img);
}
export function fishArtwork(item){
 if(!isWholeFish(item)||!defaultFishArtwork(item.img))return item?.img;
 return materialIcon("fish");
}
export async function repairFishArtwork(){
 if(!game.user.isGM||game.user.id!==(game.users.activeGM??game.users.find(u=>u.active&&u.isGM))?.id)return 0;
 const actors=new Map([...game.actors].map(a=>[a.uuid,a]));
 for(const scene of game.scenes??[])for(const token of scene.tokens??[])if(!token.actorLink&&token.actor)actors.set(token.actor.uuid,token.actor);
 let count=0;
 for(const actor of actors.values()){
  const updates=[];
  for(const item of actor.items??[]){const img=fishArtwork(item);if(img&&img!==item.img)updates.push({_id:item.id,img});}
  if(updates.length)try{await actor.updateEmbeddedDocuments("Item",updates);count+=updates.length;}catch(e){console.warn(ID,"Fish artwork repair",actor.uuid,e);}
 }
 return count;
}
