// 2014 Explorer's Pack fallback. The pack itself serves as the backpack.
// Quantities are individual units; the 50-foot rope is one item.
export const EXPLORER_CONTENTS=[
 {names:["Bedroll"],q:1},
 {names:["Mess Kit"],q:1},
 {names:["Tinderbox"],q:1},
 {names:["Torch","Torches"],q:10},
 {names:["Rations (1 day)","Rations","Ration"],q:10},
 {names:["Waterskin"],q:1},
 {names:["Rope, Hempen (50 feet)","Hempen Rope (50 feet)","Rope (50 feet)","Hempen Rope","Rope, Hempen","Rope"],q:1}
];
const norm=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]/g,"");
export function isExplorerPack(name){return norm(name)==="explorerspack";}
export function explorerContents(items){
 const list=[...items].filter(i=>i.system?.source?.rules!=="2024"&&!/2024|2025/.test(String(i.pack??""))&&["equipment","loot","consumable","tool","container","backpack"].includes(i.type));
 return EXPLORER_CONTENTS.map(row=>{
  const source=row.names.map(name=>list.find(i=>norm(i.name)===norm(name))).find(Boolean);
  if(!source)throw Error("Explorer's Pack component unavailable: "+row.names[0]+". No money was charged.");
  return {source,q:row.q};
 });
}
export function positiveXPChanges(before,after){
 return Object.entries(after??{}).flatMap(([key,value])=>{
  const old=Number(before?.[key]),next=Number(value),delta=next-old;
  return Number.isFinite(old)&&Number.isFinite(next)&&delta>0?[{key,amount:delta}]:[];
 });
}
