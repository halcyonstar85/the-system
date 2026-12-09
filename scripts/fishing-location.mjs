// References to the installed module only. No purchased rules text or artwork is bundled.
const IO="io-wsd-fishing",JOURNAL=IO+"."+IO+"-journal";
export const FISHING_ENVIRONMENTS=[
 ["plains","Plains","1–4","sP1YYxstzCTY28O3"],
 ["forest","Forest","1–4","hE7iZ37sG8yTgJso"],
 ["urban","Urban","1–4","OJMw5PTr54S7NmuV"],
 ["coasts","Coasts","5–10","8tJUHiVCHCqIkyr7"], 
 ["mountains","Mountains","5–10","YHDbTDMhduYVQXfx"],
 ["wetlands","Wetlands","5–10","FtvdogY6TM3kQPlR"],
 ["arctic","Arctic","11–16","Lzp4N3Zeo52pjznD"],
 ["desert","Desert","11–16","cprYp4wSOdVR9Y4n"],
 ["underground","Underground","11–16","bZLIXzDLfj5lVthm"],
 ["ocean","Ocean","11–16","31PZG3ZNK1Z2HfUp"],
 ["deep-ocean","Deep Ocean","17–20","wMQqroInPmcNsziw"],
 ["hells","Hells","17–20","wZhStNTOv4CDL98E"]
];
export const locationEnvironment=folder=>FISHING_ENVIRONMENTS.find(r=>r[3]===folder)?.[0]??"other";
export const environmentLabel=id=>FISHING_ENVIRONMENTS.find(r=>r[0]===id)?.[1]??"Other";
export const environmentLevel=id=>FISHING_ENVIRONMENTS.find(r=>r[0]===id)?.[2]??"—";
export const TACKLE_NAMES=["Fishing Tackle","Ice Fishing Tackle","Surf Fishing Tackle","Gravity Fishing Tackle","Obsidian Fishing Tackle","Desert Fishing Tackle","Dredging Tackle","Vine Tackle"];
export function hasRequiredTackle(items,required){
 if(!required)return true;
 if(!TACKLE_NAMES.includes(required))return false;
 return [...items].some(i=>["equipment","container","tool"].includes(i.type)&&Number(i.system?.quantity??1)>0&&(i.name===required||i.name?.match(/ \+[123]$/)&&i.name.replace(/ \+[123]$/,"")===required||required==="Dredging Tackle"&&/^Dredging Tackle, Magical \((Uncommon|Rare|Very Rare)\)$/.test(i.name)));
}
export function weatherModifiers(simple,precise,mode){
 const modifier=(text,re)=>{const m=String(text).match(re);return m?Number(m[1]):0;};
 const advantage=(text,target)=>{const s=String(text),m=s.match(new RegExp("(Disadvantage|Advantage) on "+target,"i"));return m?(m[1].toLowerCase()==="disadvantage"?-1:1):0;};
 return mode==="simple"?{table:0,check:0,tableAdv:advantage(simple,"Fishing Table Rolls"),checkAdv:advantage(simple,"Fishing Checks")}:{table:modifier(precise,/([+-]\d+)\s+to Fishing Table Rolls/i),check:modifier(precise,/([+-]\d+)\s+to Fishing Checks/i),tableAdv:0,checkAdv:0};
}
export function fishingDice(sides,adv=0){return (adv===1?"2d"+sides+"kh1":adv===-1?"2d"+sides+"kl1":"1d"+sides)+" + @mod";}
export function nodeWeather(spot){
 const w=spot?.weather??{};
 if(w.mode!=="simple"&&w.mode!=="precise")return {table:0,check:0,tableAdv:0,checkAdv:0};
 return weatherModifiers(w.simple??"",w.precise??"",w.mode);
}
export async function weatherOptions(environment){
 const record=FISHING_ENVIRONMENTS.find(r=>r[0]===environment);if(!record)return [];
 const pack=game.packs.get(JOURNAL);if(!pack)throw Error("Fishing environment journal unavailable.");
 const index=await pack.getIndex();const entry=[...index].find(j=>String(j.name).toLowerCase()==="chapter 5 - environments: "+(environment==="arctic"?"artic":record[1].toLowerCase()));const journal=entry?await pack.getDocument(entry._id??entry.id):null;if(!journal)throw Error("Fishing environment journal unavailable.");
 const options=[];
 for(const page of journal.pages??[]){
  if(!/^(Seasonal Weather Tables|Underground Fishing Effect Table)$/i.test(page.name))continue;
  const doc=new DOMParser().parseFromString(page.text?.content??"","text/html");
  for(const [ti,t] of [...doc.querySelectorAll("table")].entries()){
   const caption=t.querySelector("caption")?.textContent??"",season=caption.match(/\b(spring|summer|autumn|winter)\b/i)?.[1]?.toLowerCase()??"local";
   for(const [ri,tr] of [...t.querySelectorAll("tr")].entries()){
    const cells=[...tr.querySelectorAll("td")].map(c=>c.textContent.replace(/\s+/g," ").trim());if(cells.length!==4||!cells[1]||!/^\d/.test(cells[0]))continue;
    options.push({id:page.id+":"+ti+":"+ri,season,name:cells[1],simple:cells[2],precise:cells[3]});
   }
  }
 }
 return options;
}
