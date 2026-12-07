export const STATION_TYPES={blacksmithing:"Forge & Anvil",alchemy:"Alchemy Table",enchanting:"Enchanting Table",leatherworking:"Leatherworking Bench",tailoring:"Tailoring Table",jewelcrafting:"Jewelcrafting Bench",engineering:"Engineering Workbench",inscription:"Inscription Desk",cooking:"Kitchen",archaeology:"Restoration Table",campfire:"Campfire"};
export const KIT_TYPES=Object.keys(STATION_TYPES).filter(k=>k!=="campfire");
export const fieldRecipe=(id,r)=>["healing","antidote","bandage"].includes(id)&&["alchemy","tailoring"].includes(r.profession)&&r.rank<=2;
export function distanceBetween(a,b,scale){return Math.hypot(Math.max(0,a.x-b.x-b.width,b.x-a.x-a.width),Math.max(0,a.y-b.y-b.height,b.y-a.y-a.height))*scale;}
export function matchingStation(r,stations,allowCamp=false){return stations.find(s=>s.type===r.profession||allowCamp&&r.profession==="cooking"&&s.type==="campfire")??null;}
export function sameStation(a,b){return !!a&&!!b&&a.id===b.id&&a.scene===b.scene&&a.type===b.type;}
export function restMode(id,r,{safe,kit,stations,combat}){if(!safe||combat)return null;if(kit===r.profession)return "kit";if(r.profession==="cooking"&&stations.some(s=>s.type==="campfire"))return "campfire";if(fieldRecipe(id,r))return "remedy";return null;}
export function fitsRest(minutes,quantity,duration){return Number.isFinite(minutes)&&minutes>=0&&Number.isSafeInteger(quantity)&&quantity>0&&Number.isFinite(duration)&&duration>0&&minutes*quantity<=duration;}
