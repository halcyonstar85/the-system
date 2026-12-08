import {materialIcon} from "./item-icons.mjs";
const ID="the-system";
export const NODE_ART=Object.freeze({"botanical":"modules/the-system/assets/professions/botanical-marker.webp","mining":"modules/the-system/assets/professions/mining-marker.webp","fishing":"modules/the-system/assets/professions/fishing-marker.webp","mushroom":"modules/the-system/assets/professions/mushroom-marker.svg","corpse":"modules/the-system/assets/professions/corpse-marker.svg"});
export function botanicalMarker(type){return /fungus|mushroom|spore/i.test(String(type??""))?NODE_ART.mushroom:NODE_ART.botanical;}
export function botanicalTileArt(src,type){return !src||[NODE_ART.botanical,NODE_ART.mushroom,LEGACY_BOTANICAL].includes(src)?botanicalMarker(type):src;}
const LEGACY_BOTANICAL="modules/the-system/assets/professions/botanical-node.svg";
const LEGACY_FISH="modules/the-system/assets/illustrated/material-fish.svg";
// Migrate only previously automatic artwork. A custom texture, dimensions,
// position, visibility and resource flags remain untouched.
export function defaultNodeArtPatch(tile,materials={}){
 const src=tile.texture?.src??"",plant=tile.getFlag(ID,"botanicalNode"),mine=tile.getFlag(ID,"miningNode"),fish=tile.getFlag(ID,"fishingNode");
 let target=null;
 if(plant)target=botanicalTileArt(src,plant.settings?.type??plant.definition?.plantType);
 else if(mine&&(!src||(materials[mine.material]&&src===materialIcon(mine.material,materials[mine.material]))))target=NODE_ART.mining;
 else if(fish&&(!src||src===LEGACY_FISH))target=NODE_ART.fishing;
 return target&&src!==target?{_id:tile.id,"texture.src":target}:null;
}
export async function migrateDefaultNodeArt(materials){
 const gm=game.users.activeGM??game.users.find(u=>u.active&&u.isGM);
 if(gm?.id!==game.user.id)return;
 for(const scene of game.scenes){
  const changes=[...scene.tiles].map(tile=>defaultNodeArtPatch(tile,materials)).filter(Boolean);
  if(changes.length)try{await scene.updateEmbeddedDocuments("Tile",changes);}catch(e){console.warn(ID,"Resource marker art update failed for",scene.name,e);}
 }
}
