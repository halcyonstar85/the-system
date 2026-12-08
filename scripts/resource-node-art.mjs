import {materialIcon} from "./item-icons.mjs";
const ID="the-system";
export const NODE_ART=Object.freeze({"botanical":"modules/the-system/assets/professions/botanical-marker.webp","mining":"modules/the-system/assets/professions/mining-marker.webp","fishing":"modules/the-system/assets/professions/fishing-marker.webp","mushroom":"modules/the-system/assets/professions/mushroom-marker.svg","corpse":"modules/the-system/assets/professions/corpse-cleaver-marker.webp"});
export const NODE_MARKER_ALPHA=.45;
const markerImages=new Set([NODE_ART.botanical,NODE_ART.mushroom,NODE_ART.mining,NODE_ART.fishing]);
const OPACITY_REVISION="nodeMarkerOpacityRevision";
export function markerTileDefaults(src,tile=null){
 return markerImages.has(src)&&(!tile||!markerImages.has(tile.texture?.src))?{alpha:NODE_MARKER_ALPHA}:{};
}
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
 const effective=target??src,patch={_id:tile.id};
 if(target&&src!==target)patch["texture.src"]=target;
 // Apply the new default once, preserving deliberate non-default opacity.
 if((plant||mine||fish)&&markerImages.has(effective)&&!tile.getFlag(ID,OPACITY_REVISION)){
  if(Number(tile.alpha??1)>=.999)patch.alpha=NODE_MARKER_ALPHA;
  patch["flags."+ID+"."+OPACITY_REVISION]=1;
 }
 return Object.keys(patch).length>1?patch:null;
}
export async function migrateDefaultNodeArt(materials){
 const gm=game.users.activeGM??game.users.find(u=>u.active&&u.isGM);
 if(gm?.id!==game.user.id)return;
 for(const scene of game.scenes){
  const changes=[...scene.tiles].map(tile=>defaultNodeArtPatch(tile,materials)).filter(Boolean);
  if(changes.length)try{await scene.updateEmbeddedDocuments("Tile",changes);}catch(e){console.warn(ID,"Resource marker art update failed for",scene.name,e);}
 }
}
