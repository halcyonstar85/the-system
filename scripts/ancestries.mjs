// Only publication qualifiers are stripped; mechanically distinct variants remain separate.
const ID="the-system";
const sourceTags=new Set(["phb","srd","basicrules","playershandbook","playershandbook2014","2014","legacy","xgte","xge","xanatharsguidetoeverything","tcoe","tce","tashascauldronofeverything","vgtm","volosguidetomonsters","mtof","mordenkainens tome of foes","mpmm","motm","monstersofthemultiverse","scag","swordcoastadventurersguide","erlw","eberronrisingfromthelastwar","egtw","explorersguidetowildemount","ggr","guildmastersguidetoravnica","moot","mythicodysseysoftheros","ftod","fizbanstreasuryofdragons","scc","strixhavencurriculumofchaos","vrgr","vanrichtensguidetoravenloft","sja","spelljammeradventuresinspace","sat","astraladventurersguide","aag","bgg","bigbypresentsgloryofthegiants","dsotdq","dragonlanceshadowofthedragonqueen","locathahrising","onegrungabove","ai","acquisitionsincorporated","eepc","elementalevilplayerscompanion","dmg","dungeonmastersguide","oota","outoftheabyss"].map(s=>s.replace(/[^a-z0-9]/g,"")));
const norm=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]/g,"");
export function ancestryName(raw){
 let n=String(raw??"").trim().replace(/[–—]/g,"-").replace(/\s+/g," ");
 for(let i=0;i<4;i++){const m=n.match(/\s*\(([^()]*)\)\s*$/);if(!m||!sourceTags.has(norm(m[1])))break;n=n.slice(0,m.index).trim();}
 const suffix=n.match(/^(.+?)\s*[-–—]\s*(.+)$/);if(suffix&&sourceTags.has(norm(suffix[2])))n=suffix[1].trim();
 if(/^human\s*\((?:variant|variant human)\)$/i.test(n)||/^human\s*[- ]\s*variant$/i.test(n))n="Variant Human";
 if(/^human\s*\(standard\)$/i.test(n))n="Human";
 const m=n.match(/^(Dwarf|Gnome|Halfling|Elf|Genasi|Dragonborn|Tiefling|Aasimar)\s*\(([^()]+)\)$/i);
 if(m&&/^(hill|mountain|rock|forest|lightfoot|stout|high|wood|dark|aquatic|sea|air|earth|fire|water|chromatic|metallic|gem|protector|scourge|fallen)$/i.test(m[2]))n=m[2]+" "+m[1];
 return n;
}
export function ancestryGroup(name){
 const n=ancestryName(name),s=n.toLowerCase();
 if(/\bhalf[- ]?(elf|orc|human|dwarf|gnome|halfling)\b/.test(s)){
 if(/half[- ]?elf/.test(s))return "Half-Elf";
 if(/half[- ]?orc/.test(s))return "Half-Orc";
 return n;
 }
 if(/\bhuman\b/.test(s))return "Human";
 if(/\bdwarf\b|\bduergar\b/.test(s))return "Dwarf";
 if(/\bgnome\b|\bsvirfneblin\b/.test(s))return "Gnome";
 if(/\bhalfling\b/.test(s))return "Halfling";
 if(/\belf\b|\bdrow\b|\beladrin\b|\bshadar[- ]kai\b/.test(s))return "Elf";
 if(/\btiefling\b/.test(s))return "Tiefling";
 if(/\bdragonborn\b/.test(s))return "Dragonborn";
 if(/\baasimar\b/.test(s))return "Aasimar";
 if(/\bgenasi\b/.test(s))return "Genasi";
 if(/\bgith(?:yanki|zerai)?\b/.test(s))return "Gith";
 if(/\bshifter\b/.test(s))return "Shifter";
 return n;
}
export const NATIVE=["Human","Dwarf","Gnome","Halfling"];
export function raceOptions(records){
 const best=new Map();
 for(const row of records){
 const name=ancestryName(row.name),key=norm(name);if(!key)continue;
 const score=row.score??0;
 if(!best.has(key)||best.get(key).score<score)best.set(key,{...row,name,score});
 }
 const groups=new Map();
 for(const row of best.values()){
 const group=ancestryGroup(row.name);if(!groups.has(group))groups.set(group,[]);groups.get(group).push(row);
 }
 for(const [group,list] of groups){
 // 2014 dwarf, gnome and halfling must have a subrace. Prefer explicit complete subrace documents over a redundant parent.
 if(["Dwarf","Gnome","Halfling"].includes(group)&&list.some(r=>norm(r.name)!==norm(group)))groups.set(group,list.filter(r=>norm(r.name)!==norm(group)));
 groups.get(group).sort((a,b)=>Number(norm(b.name)===norm(group))-Number(norm(a.name)===norm(group))||a.name.localeCompare(b.name));
 }
 const native=NATIVE.map(name=>({name,variants:groups.get(name)??[],img:groups.get(name)?.[0]?.img}));
 const extra=[...groups].filter(([name])=>!NATIVE.includes(name)).map(([name,variants])=>({name,variants,img:variants[0]?.img})).sort((a,b)=>a.name.localeCompare(b.name));
 return {native,extra};
}
export async function loadAncestries(){
 const fallback="dnd5e.races",packs=[...new Set([...game.packs.filter(p=>p.documentName==="Item"&&p.collection.endsWith("ddb-species")),game.packs.get(fallback)].filter(Boolean))],records=[];
 const missing=[];
 for(const p of packs){
 try{
 for(const d of await p.getDocuments()){
 if(!["race","species"].includes(d.type))continue;
 const source=d.system?.source,rule=String(source?.rules??"");
 if(rule==="2024"||/\b2024\b/.test(d.name))continue;
 if(!(rule==="2014"||(!rule&&(p.collection===fallback||game.settings.get(ID,"untagged")))))continue;
 const phb=/\bPHB\b|player.s handbook/i.test(d.name+" "+JSON.stringify(source??{}));
 const score=(rule==="2014"?10:0)+(phb?5:0)+(p.collection!==fallback?2:0);
 records.push({name:d.name,uuid:d.uuid??"Compendium."+p.collection+".Item."+d.id,img:d.img,score});
 }
 }catch(e){missing.push(p.collection+": "+e.message);console.warn(ID,p.collection,e);}
 }
 if(!records.length)throw Error("No eligible 2014 ancestry documents found. "+missing.join("; "));
 return raceOptions(records);
}
