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


// 2014 equipment bundles: backpack is already part of System character storage.
// Resolve real catalog items by exact normalized aliases before charging.
const rope={names:["Rope, Hempen (50 feet)","Hempen Rope (50 feet)","Rope (50 feet)","Hempen Rope","Rope, Hempen","Rope"],q:1};
const item=(q,...names)=>({names,q});
const torch=item(10,"Torch","Torches"),tinder=item(1,"Tinderbox"),water=item(1,"Waterskin"),piton=item(10,"Piton","Pitons"),hammer=item(1,"Hammer"),crowbar=item(1,"Crowbar");
const rations=q=>item(q,"Rations (1 day)","Rations","Ration");
const oil=q=>item(q,"Oil (flask)","Oil","Flask of Oil"),candles=q=>item(q,"Candle","Candles");
const ink=item(1,"Ink (1 ounce bottle)","Ink","Bottle of Ink"),pen=item(1,"Ink Pen","Pen");
export const EQUIPMENT_PACK_CONTENTS={
 explorerspack:EXPLORER_CONTENTS,
 dungeoneerspack:[crowbar,hammer,piton,torch,tinder,rations(10),water,rope],
 burglarspack:[item(1,"Ball Bearings (bag of 1,000)","Ball Bearings (1000)","Ball Bearings"),item(1,"String (10 feet)","String"),item(1,"Bell"),candles(5),crowbar,hammer,piton,item(1,"Lantern, Hooded","Hooded Lantern"),oil(2),rations(5),tinder,water,rope],
 diplomatspack:[item(1,"Chest"),item(2,"Case, Map or Scroll","Map or Scroll Case","Map Case","Scroll Case"),item(1,"Clothes, Fine","Fine Clothes"),ink,pen,item(1,"Lamp"),oil(2),item(5,"Paper (one sheet)","Paper"),item(1,"Perfume (vial)","Perfume"),item(1,"Sealing Wax"),item(1,"Soap")],
 entertainerspack:[item(1,"Bedroll"),item(2,"Clothes, Costume","Costume Clothes","Costume"),candles(5),rations(5),water,item(1,"Disguise Kit")],
 priestspack:[item(1,"Blanket"),candles(10),tinder,item(1,"Alms Box"),item(2,"Incense","Block of Incense"),item(1,"Censer"),item(1,"Vestments"),rations(2),water],
 scholarspack:[item(1,"Book of Lore","Book"),ink,pen,item(10,"Parchment (one sheet)","Parchment"),item(1,"Bag of Sand","Sand"),item(1,"Small Knife","Knife")]
};
export function equipmentPackContents(name,items){
 const spec=EQUIPMENT_PACK_CONTENTS[norm(name)];if(!spec)throw Error("Unknown equipment pack: "+name);
 const list=[...items].filter(i=>i.system?.source?.rules!=="2024"&&!/2024|2025/.test(String(i.pack??""))&&["equipment","loot","consumable","tool","container","backpack"].includes(i.type));
 return spec.map(row=>{const source=row.names.map(n=>list.find(i=>norm(i.name)===norm(n))).find(Boolean);if(!source)throw Error(name+" component unavailable: "+row.names[0]+". No money was charged.");return {source,q:row.q};});
}
