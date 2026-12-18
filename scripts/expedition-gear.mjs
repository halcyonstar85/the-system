// Physical external attachment slots. Each holds a single bounded stack;
// ordinary equipment, weapons, materials and containers are not eligible.
export const EXTERNAL_GEAR=Object.freeze([
 ["external-rope","External · Rope"],
 ["external-bedroll","External · Bedroll / blanket"],
 ["external-tool","External · Long tool"],
 ["external-utility","External · Utility tool"],
 ["external-torch","External · Torches"],
 ["external-supplies","External · Small supplies"]
]);
const f=i=>i?.flags?.["the-system"]??{};
const name=i=>String(i?.system?.identifier||i?.name||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const words=i=>[name(i),String(i?.name??"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim()];
const matches=(i,re)=>words(i).some(s=>re.test(s.trim()));
export const isTorch=i=>["equipment","loot","consumable"].includes(i?.type)&&matches(i,/^torch(?:es)?$/);
export function externalGearKey(i){
 if(!["equipment","loot","consumable","tool"].includes(i?.type)||f(i).material||f(i).craftedRecipe||f(i).systemCache||f(i).inventoryBag||i.system?.magical)return null;
 if(isTorch(i))return "external-torch";
 if(matches(i,/^(?:(?:hempen|silk) )?rope(?: (?:hempen|silk))?(?: +50 (?:feet|foot|ft))?$/))return "external-rope";
 if(matches(i,/^(bedroll|blanket)$/))return "external-bedroll";
 if(matches(i,/^(shovel|spade|miners? pick|pick miners?|pole(?: +10 (?:feet|foot|ft))?|ladder(?: +10 (?:feet|foot|ft))?)$/))return "external-tool";
 if(matches(i,/^(crowbar|hammer|sledgehammer|hammer sledge|grappling hook)$/))return "external-utility";
 if(matches(i,/^(?:ball bearings(?: +(?:bag of +)?1000)?|caltrops(?: +(?:bag of +)?20)?|pitons?|tinderbox|chalk(?: +1 piece)?|iron spikes(?: +10)?)$/))return "external-supplies";
 return null;
}
export function expeditionStackLimit(i){
 if(!["equipment","loot","consumable","tool"].includes(i?.type)||f(i).material||f(i).craftedRecipe||f(i).systemCache||f(i).inventoryBag)return null;
 if(isTorch(i)||matches(i,/^(?:pitons?|candles?|rations?(?: +1 day)?|chalk(?: +1 piece)?)$/))return 10;
 if(matches(i,/^(?:oil(?: +flask)?|flask of oil)$/))return 5;
 return externalGearKey(i)?1:null;
}
export function rangeSelection(ids,anchor,current,selected=[]){
 const a=ids.indexOf(anchor),b=ids.indexOf(current);
 if(b<0)return [...selected];
 if(a<0)return [current];
 const set=new Set(selected);for(const key of ids.slice(Math.min(a,b),Math.max(a,b)+1))set.add(key);
 return ids.filter(id=>set.has(id));
}
