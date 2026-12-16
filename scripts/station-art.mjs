// Use a new URL for the approved art, including already placed default tiles.
const ID="the-system";
const TYPES=new Set(["alchemy","archaeology","blacksmithing","campfire","cooking","enchanting","leatherworking","mining","tailoring"]);
export function stationArt(type){return "modules/the-system/assets/stations/"+type+(TYPES.has(type)?"-v2":"")+".svg";}
export function stationArtPatch(tile){
 const type=tile?.getFlag?.(ID,"craftingStation")?.type;
 if(!TYPES.has(type))return null;
 const src=String(tile.texture?.src??"").split("?")[0];
 const old="modules/the-system/assets/stations/"+type+".svg";
 if(src!==old&&!(type==="campfire"&&src==="modules/the-system/assets/professions/cooking-fire.svg"))return null;
 return {_id:tile.id,"texture.src":stationArt(type)};
}
export async function migrateStationArt(){
 const gm=game.users.activeGM??game.users.find(u=>u.active&&u.isGM);
 if(!game.user.isGM||gm?.id!==game.user.id)return;
 for(const scene of game.scenes??[]){
  const patches=Array.from(scene.tiles??[]).map(stationArtPatch).filter(Boolean);
  if(patches.length)await scene.updateEmbeddedDocuments("Tile",patches);
 }
}
Hooks.once("ready",()=>migrateStationArt().catch(e=>{console.error(ID,"Station artwork migration",e);ui.notifications.warn("Station artwork migration failed: "+e.message);}));
