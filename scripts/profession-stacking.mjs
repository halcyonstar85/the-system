import {caughtBeastStackKey} from "./caught-beast-bait.mjs";
import {isGeneratedConsumption} from "./crafted-consumables.mjs";
import {nativeItemRarity} from "./item-rarity-frame.mjs";
const ID="the-system";
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>[k,stable(v[k])])):v;
export function cookedStackKey(data,recipes){
 const f=data?.flags?.[ID]??{},s=data?.system??{},r=recipes[f.craftedRecipe];
 if(r?.profession!=="cooking"||data.type!=="consumable"||f.material)return null;
 if(Number(s.uses?.spent??0)>0||!isGeneratedConsumption(s.activities)||data.effects?.length)return null;
 const meal=f.meal??null,description=String(s.description?.value??"").trim();
 return JSON.stringify(stable({recipe:f.craftedRecipe,type:data.type,rarity:nativeItemRarity(s)||"common",name:data.name,meal,description,masterwork:!!f.masterwork,craftedBy:f.craftedBy??null,uses:{max:String(s.uses?.max??1),autoDestroy:s.uses?.autoDestroy!==false},subtype:s.type?.value||"other",container:s.container??null,identified:s.identified!==false}));
}
export function professionStackKey(data,recipes){
 const beast=caughtBeastStackKey(data);if(beast)return beast;
 const f=data?.flags?.[ID]??{},material=f.material;return material?"material:"+material+(f.craftedBy?":"+JSON.stringify(stable(f.craftedBy)):"")+(f.craftCustomName?":name:"+JSON.stringify(f.craftCustomName):""):cookedStackKey(data,recipes);
}
