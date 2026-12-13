export const STATION_TYPES={blacksmithing:"Forge & Anvil",mining:"Smelting Furnace",alchemy:"Alchemy Table",enchanting:"Enchanting Table",leatherworking:"Leatherworking Bench",tailoring:"Tailoring Table",cooking:"Kitchen",archaeology:"Restoration Table",campfire:"Campfire"};
export const KIT_TYPES=Object.keys(STATION_TYPES).filter(k=>k!=="campfire");
export const UNIVERSAL_KIT="gm-universal";
export function kitMatches(r,ctx){return !!ctx.kitId&&(ctx.kit===r.profession||ctx.kit===UNIVERSAL_KIT&&ctx.gm===true);}
export function distanceBetween(a,b,scale){return Math.hypot(Math.max(0,a.x-b.x-b.width,b.x-a.x-a.width),Math.max(0,a.y-b.y-b.height,b.y-a.y-a.height))*scale;}
export function stationProfessions(type,allowCamp=true){
 if(type==="jewelcrafting")type="enchanting";
 if(type==="blacksmithing")return ["blacksmithing","mining"];
 if(type==="campfire")return allowCamp?["cooking"]:[];
 return Object.hasOwn(STATION_TYPES,type)?[type]:[];
}
const stationMatches=(r,s,allowCamp=false)=>stationProfessions(s.type,allowCamp).includes(r.profession);
export function matchingStation(r,stations,allowCamp=false){return stations.find(s=>stationMatches(r,s,allowCamp))??null;}
export function sameStation(a,b){return !!a&&!!b&&a.id===b.id&&a.scene===b.scene&&a.type===b.type;}

/** Shared authorization for every new crafting batch. */
export function craftingAccess(r,ctx){
 const {safe,combat,sceneId,stations=[],kit,kitId}=ctx;
 if(combat)return {allowed:false,reason:"Crafting unavailable during combat."};
 if(!safe||!sceneId)return {allowed:false,reason:"Crafting requires a GM-designated safe area."};
 const station=matchingStation(r,stations,true);
 if(station)return {allowed:true,mode:"station",sceneId,station,reason:"Ready to craft · "+station.name};
 if(kitMatches(r,ctx))return {allowed:true,mode:"kit",sceneId,kitId,reason:"Ready to craft · Artisan’s Kit"};
 return {allowed:false,reason:"Requires nearby "+(STATION_TYPES[r.profession]??"crafting station")+(r.profession==="cooking"?" or Campfire":"")+" or an equipped matching Artisan’s Kit."};
}
/** The same scene, safe zone and original equipment must still be valid at completion. */
export function sameCraftingAccess(access,r,ctx){
 if(!access?.allowed||!ctx.safe||ctx.combat||ctx.sceneId!==access.sceneId)return false;
 if(access.mode==="kit")return kitMatches(r,ctx)&&ctx.kitId===access.kitId;
 if(access.mode==="station")return (ctx.stations??[]).some(s=>sameStation(s,access.station)&&stationMatches(r,s,true));
 return false;
}
