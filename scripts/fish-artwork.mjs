import {GENERIC_FISH_ICON,FISH_MEAT_ICON,isPreparedFishMaterial,fishCompendiumId,fishMaterialArtwork,genericFishIcon,lookupFishIcon} from "./fish-species-icons.mjs";
const ID="the-system";
function sourceId(item){
 return [item?.uuid,item?.flags?.[ID]?.fishingCatch?.source,item?._stats?.compendiumSource,item?.flags?.core?.sourceId].map(fishCompendiumId).find(Boolean);
}
export function isWholeFish(item){
 if(item?.type!=="loot"||item.flags?.[ID]?.material)return false;
 const html=String(item.system?.description?.value??"");
 return !!sourceId(item)||!!item.flags?.[ID]?.fishingCatch||(/fish-description/i.test(html)&&/class=["'][^"']*\bweight\b/i.test(html)&&/class=["'][^"']*\blevel\b/i.test(html));
}
export function defaultFishArtwork(img){return genericFishIcon(img);}
export function isPreparedFishItem(item){
 const f=item?.flags?.[ID];
 return item?.type==="loot"&&!!f?.material&&isPreparedFishMaterial(f.material,f.materialDefinition??{});
}
// Normalize a copied bank item without changing its identity, quantity or storage metadata.
export function applyPreparedFishArtwork(data){
 if(!isPreparedFishItem(data))return data;
 data.img=FISH_MEAT_ICON;
 const m=data.flags[ID].materialDefinition;if(m)m.img=FISH_MEAT_ICON;
 return data;
}
export function fishArtwork(item){
 if(isPreparedFishItem(item))return FISH_MEAT_ICON;
 if(!item||item.type!=="loot"||!defaultFishArtwork(item.img))return item?.img;
 const f=item.flags?.[ID];
 if(f?.material){
  const definition=f.materialDefinition??{};
  return fishMaterialArtwork(f.material,{...definition,name:definition.name??item.name})??item.img;
 }
 if(!isWholeFish(item))return item.img;
 return lookupFishIcon(item.name,sourceId(item))??GENERIC_FISH_ICON;
}
function artworkUpdate(item){
 const img=fishArtwork(item);
 const f=item.flags?.[ID],m=f?.materialDefinition;
 const patch={_id:item.id};
 if(img&&img!==item.img)patch.img=img;
 if(m&&f.material&&(isPreparedFishItem(item)||genericFishIcon(m.img))){
  const materialArt=fishMaterialArtwork(f.material,{...m,name:m.name??item.name,img:undefined});
  if(materialArt&&m.img!==materialArt)patch["flags."+ID+".materialDefinition.img"]=materialArt;
 }
 return Object.keys(patch).length>1?patch:null;
}
export async function repairFishArtwork(){
 if(!game.user.isGM||game.user.id!==(game.users.activeGM??game.users.find(u=>u.active&&u.isGM))?.id)return 0;
 const actors=new Map([...game.actors].map(a=>[a.uuid,a]));
 for(const scene of game.scenes??[])for(const token of scene.tokens??[])if(!token.actorLink&&token.actor)actors.set(token.actor.uuid,token.actor);
 let count=0;
 for(const actor of actors.values()){
  const updates=Array.from(actor.items??[],artworkUpdate).filter(Boolean);
  if(updates.length)try{await actor.updateEmbeddedDocuments("Item",updates);count+=updates.length;}catch(e){console.warn(ID,"Fish artwork repair",actor.uuid,e);}
 }
 for(const item of game.items??[]){
  const patch=artworkUpdate(item);if(!patch)continue;delete patch._id;
  try{await item.update(patch);count++;}catch(e){console.warn(ID,"World fish artwork repair",item.uuid,e);}
 }
 return count;
}
