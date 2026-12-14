import {parseCatch,TABLES} from "./io-fishing.mjs";
import {fishArtwork,defaultFishArtwork} from "./fish-artwork.mjs";
import {materialIcon} from "./item-icons.mjs";
const GENERIC="modules/the-system/assets/illustrated/material-fish.svg";
export function groupFishArtwork(rows){
 const byArt=new Map();
 for(const row of rows){const key=row.effectiveIcon||GENERIC;if(!byArt.has(key))byArt.set(key,new Set());byArt.get(key).add(row.name.trim().toLowerCase());}
 return rows.map(row=>{const art=row.effectiveIcon||GENERIC,shared=byArt.get(art).size;const generic=defaultFishArtwork(art)||/\/material-fish\.svg$/i.test(art)||!row.sourceIcon;return {...row,sharedSpeciesCount:shared,needsUniqueIcon:generic||shared>1};});
}
export async function collectFishCatalog({tables,resolve,legacy=[],parse=parseCatch,artwork=fishArtwork}){
 const found=new Map(),unresolved=[];
 for(const table of tables??[])for(const row of table.results??[]){
  const fish=parse(row);
  if(fish.dc===null||!fish.uuid)continue;
  let record=found.get(fish.uuid);
  if(!record){
   let item;try{item=await resolve(fish.uuid);}catch{}
   if(!item||item.documentName!=="Item"){unresolved.push({name:fish.name,uuid:fish.uuid,table:table.name});continue;}
   record={id:item.id,uuid:fish.uuid,name:item.name,type:item.type,sourceIcon:item.img??"",effectiveIcon:artwork(item)||item.img||GENERIC,tables:[]};
   found.set(fish.uuid,record);
  }
  if(!record.tables.includes(table.name))record.tables.push(table.name);
 }
 const rows=groupFishArtwork([...legacy,...found.values()]).sort((a,b)=>a.name.localeCompare(b.name)||String(a.uuid??a.id).localeCompare(String(b.uuid??b.id)));
 return {fish:rows,unresolved,summary:{totalEntries:rows.length,needsUniqueIcon:rows.filter(r=>r.needsUniqueIcon).length,unresolved:unresolved.length}};
}
export async function exportFishCatalog(catalog){
 if(!game.user.isGM)throw Error("GM only.");
 const pack=game.packs.get(TABLES);
 if(!pack)throw Error("Activate the installed World of Io fishing module first.");
 const locations=new Map();
 for(const [name,ids] of Object.entries(catalog.fishTables??{}))for(const id of ids){if(!locations.has(id))locations.set(id,new Set());locations.get(id).add(name);}
 const legacy=[...locations].flatMap(([id,tables])=>{const m=catalog.materials[id];if(!m)return [];const art=materialIcon(id,m);return [{id,uuid:null,name:m.name,type:"loot",sourceIcon:art,effectiveIcon:art,tables:[...tables]}];});
 const report=await collectFishCatalog({tables:await pack.getDocuments(),resolve:uuid=>fromUuid(uuid),legacy});
 const output={moduleVersion:game.modules.get("the-system")?.version,fishingModuleVersion:game.modules.get("io-wsd-fishing")?.version,...report};
 const blob=new Blob([JSON.stringify(output,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),link=document.createElement("a");
 link.href=url;link.download="the-system-fish-catalog.json";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 ui.notifications.info("Fish catalog exported: "+report.summary.totalEntries+" entries; "+report.summary.needsUniqueIcon+" need distinct art.");
 return output;
}
