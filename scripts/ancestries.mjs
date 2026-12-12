import {ancestrySizeChoices} from "./creator-size.mjs";
// Only publication qualifiers are stripped; mechanically distinct variants remain separate.
const ID="the-system";
const sourceTags=new Set(["ee","elementalevil","vgm","mordenkainenspresentsmonstersofthemultiverse","motm","phb","srd","basicrules","playershandbook","playershandbook2014","2014","legacy","xgte","xge","xanatharsguidetoeverything","tcoe","tce","tashascauldronofeverything","vgtm","volosguidetomonsters","mtof","mordenkainens tome of foes","mpmm","motm","monstersofthemultiverse","scag","swordcoastadventurersguide","erlw","eberronrisingfromthelastwar","egtw","explorersguidetowildemount","ggr","ggtr","guildmastersguidetoravnica","mtof","mtf","vg tm","vgtm","scag","ee pc","phb14","srd51","dndbeyond","moot","mythicodysseysoftheros","ftod","fizbanstreasuryofdragons","scc","strixhavencurriculumofchaos","vrgr","vanrichtensguidetoravenloft","sja","spelljammeradventuresinspace","sat","astraladventurersguide","aag","bgg","bigbypresentsgloryofthegiants","dsotdq","dragonlanceshadowofthedragonqueen","locathahrising","onegrungabove","ai","acquisitionsincorporated","eepc","elementalevilplayerscompanion","dmg","dungeonmastersguide","oota","outoftheabyss"].map(s=>s.replace(/[^a-z0-9]/g,"")));
const norm=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]/g,"");
export function publicationTag(value){
 const s=String(value??"").trim();
 return sourceTags.has(norm(s))||/^[A-Z][A-Za-z0-9]{1,13}$/.test(s)&&((s.match(/[A-Z]/g)??[]).length>=2);
}
export function portraitImage(path){
 const p=String(path??"").toLowerCase();
 return !!p&&!/^(?:icons\/|systems\/[^/]+\/icons\/|modules\/[^/]+\/icons\/)/.test(p)&&!/(?:mystery-man|mystery-man-black|\.svg(?:$|\?)|crystal|gemstone|default[-_]|placeholder|token-unknown)/.test(p);
}
const bestArt=rows=>rows.filter(r=>portraitImage(r.img)).sort((a,b)=>(b.score??0)-(a.score??0))[0]?.img;
const shifterVariants=new Set(["beasthide","longtooth","swiftstride","wildhunt"]);
const FISHING_MODULE="io-wsd-fishing",FISHING_PACK=FISHING_MODULE+"."+FISHING_MODULE+"-character-options";
// The purchased compendium contains complete kin-specific race documents, not
// separate base race and subrace items. Keep all of them as selectable variants.
const fishingFamilies={
 brackilottle:"Lottle",hapigolottle:"Lottle",
 groakargroakii:"Groakii",groakmagroakii:"Groakii",
 lotoriteraccling:"Raccling",tanookinsraccling:"Raccling",embertailraccling:"Raccling",
 starborncavis:"Cavis",capyacavis:"Cavis",tundrafootcavis:"Cavis"
};

export function ancestryName(raw){
 let n=String(raw??"").trim().replace(/[–—]/g,"-").replace(/\s+/g," ");
 for(let i=0;i<4;i++){const m=n.match(/\s*\(([^()]*)\)\s*$/);if(!m||!publicationTag(m[1]))break;n=n.slice(0,m.index).trim();}
 const suffix=n.match(/^(.+?)\s*[-–—]\s*(.+)$/);if(suffix&&publicationTag(suffix[2]))n=suffix[1].trim();
 if(/^human\s*\((?:variant|variant human)\)$/i.test(n)||/^human\s*[- ]\s*variant$/i.test(n))n="Variant Human";
 if(/^human\s*\(standard\)$/i.test(n))n="Human";
 if(/^variant\s+aasimar$/i.test(n)||/^aasimar\s*\(variant\)$/i.test(n)||/^aasimar\s*-\s*variant$/i.test(n))n="Aasimar";
 const m=n.match(/^(Dwarf|Gnome|Halfling|Elf|Genasi|Dragonborn|Tiefling|Aasimar)\s*\(([^()]+)\)$/i);
 if(m&&/^(hill|mountain|rock|forest|lightfoot|stout|high|wood|dark|aquatic|sea|air|earth|fire|water|chromatic|metallic|gem|protector|scourge|fallen)$/i.test(m[2]))n=m[2]+" "+m[1];
 // Duergar and Gray/Grey Dwarf are alternate names for the same ancestry.
 if(/^(?:duergar(?: dwarf)?|gr[ae]y dwarf|dwarf\s*\((?:duergar|gr[ae]y(?: dwarf)?)\)|duergar\s*\(gr[ae]y dwarf\)|(?:gr[ae]y dwarf)\s*\(duergar\))$/i.test(n))n="Duergar";
 return n;
}
const markFamilies={
 detection:"Half-Elf",finding:"Human",handling:"Human",healing:"Halfling",hospitality:"Halfling",
 making:"Human",passage:"Human",scribing:"Gnome",sentinel:"Human",shadow:"Elf",storm:"Half-Elf",warding:"Dwarf"
};
export function ancestryGroup(name){
 const n=ancestryName(name),s=n.toLowerCase();
 if(Object.hasOwn(fishingFamilies,norm(n)))return fishingFamilies[norm(n)];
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
 if(/\bshifter\b/.test(s)||shifterVariants.has(norm(n)))return "Shifter";
 const mark=s.match(/^(?:dragonmark\s*[: -]\s*)?mark of (\w+)$/);if(mark&&markFamilies[mark[1]])return markFamilies[mark[1]];
 return n;
}
export const NATIVE=["Human","Dwarf","Gnome","Halfling"];
export function isNativeAncestry(name){
 const n=ancestryName(name),group=ancestryGroup(n);
 return NATIVE.includes(group)&&!/\bmark of\b|\bdragonmark(?:ed)?\b/i.test(n)&&norm(n)!=="duergar";
}
const excludedAncestries=new Set(["simichybrid","reborn","kender","autognome","centaur","giff","dhampir","verdan"]);
export function raceOptions(records){
 const best=new Map(),art=new Map();
 for(const row of records){
 const name=ancestryName(row.name),key=norm(name);if(!key||key==="customlineage"||excludedAncestries.has(key)||excludedAncestries.has(norm(ancestryGroup(name))))continue;
 if(!art.has(key))art.set(key,[]);art.get(key).push(row);
 const score=row.score??0;
 if(!best.has(key)||best.get(key).score<score||best.get(key).score===score&&key==="duergar"&&/\bduergar\b/i.test(row.name)&&!/\bduergar\b/i.test(best.get(key).originalName??""))best.set(key,{...row,name,score,originalName:row.name});
 }
 const nativeGroups=new Map(),extraGroups=new Map();
 for(const row of best.values()){
 const group=ancestryGroup(row.name),groups=!row.extraplanar&&isNativeAncestry(row.name)?nativeGroups:extraGroups;
 if(!groups.has(group))groups.set(group,[]);
 groups.get(group).push({...row,img:bestArt(art.get(norm(row.name))??[])});
 }
 // Split BEFORE removing redundant parent races: an extraplanar variant
 // must never cause the native base race to disappear.
 for(const groups of [nativeGroups,extraGroups])for(const [group,list] of groups){
 if(["Dwarf","Gnome","Halfling"].includes(group)&&list.some(r=>norm(r.name)!==norm(group)))groups.set(group,list.filter(r=>norm(r.name)!==norm(group)));
 groups.get(group).sort((a,b)=>Number(norm(b.name)===norm(group))-Number(norm(a.name)===norm(group))||a.name.localeCompare(b.name));
 }
 const native=NATIVE.map(name=>({name,variants:nativeGroups.get(name)??[],img:bestArt(nativeGroups.get(name)??[])}));
 const extra=[...extraGroups].map(([name,variants])=>({name,variants,img:bestArt(variants)})).sort((a,b)=>a.name.localeCompare(b.name));
 return {native,extra};
}
export async function loadPurchasedAncestries(){
 if(!game.modules.get(FISHING_MODULE)?.active)return [];
 const pack=game.packs.get(FISHING_PACK);
 if(!pack){console.warn(ID,"Purchased fishing character options compendium is missing.");return [];}
 // Use the ordinary index, then read only the ancestry documents. In 6.x some
 // third-party packs cannot supply deep source fields through getIndex.
 const index=await pack.getIndex();
 const candidates=[...index].filter(d=>["race","species"].includes(d.type));
 const results=await Promise.allSettled(candidates.map(row=>pack.getDocument(row._id??row.id)));
 const records=[];
 for(const result of results){
  if(result.status==="rejected"){console.warn(ID,"Purchased fishing ancestry",result.reason);continue;}
  const doc=result.value;if(!doc)continue;
  const data=doc.toObject(),rule=String(data.system?.source?.rules??"");
  // This particular purchased source supplies 2014 races. Explicit 2024
  // documents still never enter the creator, even if added in a future update.
  if(rule==="2024"||/\b2024\b/.test(data.name))continue;
  records.push({name:doc.name,uuid:doc.uuid??"Compendium."+pack.collection+".Item."+doc.id,img:doc.img,score:30,extraplanar:true,sizeChoices:ancestrySizeChoices(data)});
 }
 if(!records.length)console.warn(ID,"No eligible purchased fishing ancestries found.");
 return records;
}
let ancestryCache=null;
export async function loadAncestries(){
 if(ancestryCache)return ancestryCache;
 const fallback="dnd5e.races",packs=[...new Set([...game.packs.filter(p=>p.documentName==="Item"&&p.collection.endsWith("ddb-species")),game.packs.get(fallback)].filter(Boolean))];
 const results=await Promise.allSettled(packs.map(async p=>{
 const index=await p.getIndex({fields:["type","system.source","system.advancement"]});
 return index.filter(d=>["race","species"].includes(d.type)).flatMap(d=>{
 const source=d.system?.source,rule=String(source?.rules??"");
 if(rule==="2024"||/\b2024\b/.test(d.name))return [];
 if(!(rule==="2014"||(!rule&&(p.collection===fallback||game.settings.get(ID,"untagged")))))return [];
 const provenance=d.name+" "+JSON.stringify(source??{});
 // Prefer the later official pre-2024 revision when the same ancestry is reprinted,
 // then imported PHB content, then the SRD. Keep genuinely different subraces.
 const revised=/\b(?:MPMM|MOTM)\b|monsters of the multiverse|fizban/i.test(provenance);
 const phb=/\bPHB\b|player.s handbook/i.test(provenance);
 const score=(rule==="2014"?10:0)+(revised?8:phb?5:0)+(p.collection!==fallback?2:0);
 return [{name:d.name,uuid:d.uuid??"Compendium."+p.collection+".Item."+d._id,img:d.img,score,...(d.system?.advancement!=null?{sizeChoices:ancestrySizeChoices(d)}:{})}];
 });
 }));
 const records=results.flatMap(x=>x.status==="fulfilled"?x.value:[]);
 try{records.push(...await loadPurchasedAncestries());}catch(error){console.warn(ID,"Fishing ancestry catalogue",error);ui.notifications?.warn("The System: purchased fishing ancestries could not be loaded.");}
 for(const result of results)if(result.status==="rejected")console.warn(ID,"Ancestry index",result.reason);
 if(!records.length)throw Error("No eligible 2014 ancestry records found.");
 const catalog=raceOptions(records);
 // Art and rules are selected independently. A newer rules record may have a generic item icon.
 const all=[...catalog.native,...catalog.extra];
 // Resolve only winning records when a compendium index omits advancement fields.
 const unresolved=all.flatMap(g=>g.variants).filter(v=>v.sizeChoices===undefined);
 for(let i=0;i<unresolved.length;i+=12)await Promise.all(unresolved.slice(i,i+12).map(async v=>{const doc=await fromUuid(v.uuid);if(!doc)throw Error("Missing ancestry rules: "+v.name);v.sizeChoices=ancestrySizeChoices(doc.toObject());}));
 const missing=all.filter(g=>!g.img||g.variants.some(v=>!v.img));
 if(missing.length){
 const wanted=new Set(missing.flatMap(g=>[norm(g.name),...g.variants.filter(v=>!v.img).map(v=>norm(v.name))]));
 const actorPacks=[...game.packs].filter(p=>p.documentName==="Actor"&&/monster|npc|bestiary|creature/i.test(p.collection));
 const results=await Promise.allSettled(actorPacks.map(p=>p.getIndex()));
 const art=new Map();
 for(const result of results)if(result.status==="fulfilled")for(const row of result.value){
 const k=norm(ancestryName(row.name));if(wanted.has(k)&&portraitImage(row.img)&&!art.has(k))art.set(k,row.img);
 }
 // Match exact species names before using a representative portrait from the same family.
 for(const g of missing){
 for(const v of g.variants)if(!v.img)v.img=art.get(norm(v.name))??art.get(norm(g.name));
 g.img??=art.get(norm(g.name))??bestArt(g.variants);
 for(const v of g.variants)v.img??=g.img;
 }
 }
 // Use bundled S.I.D.E. portraits without an additional network probe.
 applySidePortraits(catalog);
 ancestryCache=catalog;return ancestryCache;
}

// Presentation only: the compendium UUID and rules record are unchanged.
const SIDE_PORTRAITS=new Set(["aarakocra","aasimar","air-genasi","astral-elf","black-dragonborn","blue-dragonborn","bronze-dragonborn","bugbear","cavis","changeling","chromatic-dragonborn","deep-gnome","dragonborn","drow","drow-half-elf","duergar","dwarf","earth-genasi","eladrin","eladrin-half-elf","elf","emerald-dragonborn","fairy","firbolg","fire-genasi","forest-gnome","gem-dragonborn","genasi","ghostwise-halfling","gith","gnome","goblin","goliath","green-dragonborn","groakii","hadozee","half-elf","half-orc","halfling","harengon","hexblood","high-elf","high-half-elf","hill-dwarf","hobgoblin","human","kalashtar","kenku","kobold","leonin","lightfoot-halfling","lizardfolk","lottle","loxodon","mark-of-healing-halfling","mark-of-hospitality-halfling","mark-of-scribing-gnome","mark-of-warding-dwarf","metallic-dragonborn","minotaur","moon-elf","mountain-dwarf","orc","owlin","plasmoid","raccling","rock-gnome","satyr","scourge-aasimar","sea-elf","shadar-kai","shadar-kai-half-elf","shifter","silver-dragonborn","stout-halfling","sun-elf","tabaxi","thri-kreen","tiefling","tortle","triton","variant-human","vedalken","warforged","water-genasi","white-dragonborn","winter-elf","wood-elf","wood-half-elf","yuan-ti-pureblood"]);
const sidePortraitRoot="modules/the-system/assets/race-portraits/";
// Match imported naming conventions without changing ancestry eligibility or rules.
const SIDE_PORTRAIT_ALIASES={
 "halfling-ghostwise": "ghostwise-halfling",
 "halfling-ghostwise-halfling": "ghostwise-halfling",
 "ghostwise": "ghostwise-halfling",
 "mark-of-healing": "mark-of-healing-halfling",
 "halfling-mark-of-healing": "mark-of-healing-halfling",
 "halfling-mark-of-healing-halfling": "mark-of-healing-halfling",
 "dragonmark-mark-of-healing": "mark-of-healing-halfling",
 "mark-of-healing-halfling-halfling": "mark-of-healing-halfling",
 "mark-of-hospitality": "mark-of-hospitality-halfling",
 "halfling-mark-of-hospitality": "mark-of-hospitality-halfling",
 "halfling-mark-of-hospitality-halfling": "mark-of-hospitality-halfling",
 "dragonmark-mark-of-hospitality": "mark-of-hospitality-halfling",
 "mark-of-hospitality-halfling-halfling": "mark-of-hospitality-halfling",
 "dwarf-hill": "hill-dwarf",
 "dwarf-hill-dwarf": "hill-dwarf",
 "dwarf-mountain": "mountain-dwarf",
 "dwarf-mountain-dwarf": "mountain-dwarf",
 "gnome-forest": "forest-gnome",
 "gnome-forest-gnome": "forest-gnome",
 "gnome-rock": "rock-gnome",
 "gnome-rock-gnome": "rock-gnome",
 "gnome-deep": "deep-gnome",
 "gnome-deep-gnome": "deep-gnome",
 "halfling-lightfoot": "lightfoot-halfling",
 "halfling-lightfoot-halfling": "lightfoot-halfling",
 "halfling-stout": "stout-halfling",
 "halfling-stout-halfling": "stout-halfling",
 "mark-of-warding": "mark-of-warding-dwarf",
 "dwarf-mark-of-warding": "mark-of-warding-dwarf",
 "dwarf-mark-of-warding-dwarf": "mark-of-warding-dwarf",
 "dragonmark-mark-of-warding": "mark-of-warding-dwarf",
 "mark-of-warding-dwarf-dwarf": "mark-of-warding-dwarf",
 "mark-of-scribing": "mark-of-scribing-gnome",
 "gnome-mark-of-scribing": "mark-of-scribing-gnome",
 "gnome-mark-of-scribing-gnome": "mark-of-scribing-gnome",
 "dragonmark-mark-of-scribing": "mark-of-scribing-gnome",
 "svirfneblin": "deep-gnome",
 "deep-gnome-svirfneblin": "deep-gnome",
 "svirfneblin-deep-gnome": "deep-gnome",
 "gnome-svirfneblin": "deep-gnome",
 "yuan-ti": "yuan-ti-pureblood",
 "leonine": "leonin",
 "veldalken": "vedalken",
 "thrikreen": "thri-kreen",
 "dark-elf": "drow",
 "dark-elf-drow": "drow",
 "elf-drow": "drow",
 "drow-elf": "drow",
 "elf-dark-elf": "drow",
 "elf-dark-elf-drow": "drow",
 "aquatic-elf": "sea-elf",
 "elf-aquatic": "sea-elf",
 "elf-aquatic-elf": "sea-elf",
 "shadarkai": "shadar-kai",
 "shadar-kai-elf": "shadar-kai",
 "elf-shadarkai": "shadar-kai",
 "elf-shadar-kai": "shadar-kai",
 "eladrin-elf": "eladrin",
 "elf-eladrin": "eladrin",
 "winter-eladrin": "winter-elf",
 "eladrin-winter": "winter-elf",
 "red-dragonborn": "chromatic-dragonborn",
 "amethyst-dragonborn": "gem-dragonborn",
 "gold-dragonborn": "metallic-dragonborn",
 "dragonborn-chromatic": "chromatic-dragonborn",
 "dragonborn-chromatic-dragonborn": "chromatic-dragonborn",
 "dragonborn-red": "chromatic-dragonborn",
 "dragonborn-red-dragonborn": "chromatic-dragonborn",
 "dragonborn-blue": "blue-dragonborn",
 "dragonborn-blue-dragonborn": "blue-dragonborn",
 "dragonborn-black": "black-dragonborn",
 "dragonborn-black-dragonborn": "black-dragonborn",
 "dragonborn-white": "white-dragonborn",
 "dragonborn-white-dragonborn": "white-dragonborn",
 "dragonborn-green": "green-dragonborn",
 "dragonborn-green-dragonborn": "green-dragonborn",
 "dragonborn-gem": "gem-dragonborn",
 "dragonborn-gem-dragonborn": "gem-dragonborn",
 "dragonborn-amethyst": "gem-dragonborn",
 "dragonborn-amethyst-dragonborn": "gem-dragonborn",
 "dragonborn-emerald": "emerald-dragonborn",
 "dragonborn-emerald-dragonborn": "emerald-dragonborn",
 "dragonborn-metallic": "metallic-dragonborn",
 "dragonborn-metallic-dragonborn": "metallic-dragonborn",
 "dragonborn-gold": "metallic-dragonborn",
 "dragonborn-gold-dragonborn": "metallic-dragonborn",
 "dragonborn-silver": "silver-dragonborn",
 "dragonborn-silver-dragonborn": "silver-dragonborn",
 "dragonborn-bronze": "bronze-dragonborn",
 "dragonborn-bronze-dragonborn": "bronze-dragonborn",
 "elf-high": "high-elf",
 "elf-high-elf": "high-elf",
 "elf-wood": "wood-elf",
 "elf-wood-elf": "wood-elf",
 "elf-dark": "drow",
 "elf-astral": "astral-elf",
 "elf-astral-elf": "astral-elf",
 "elf-sea": "sea-elf",
 "elf-sea-elf": "sea-elf",
 "elf-winter": "winter-elf",
 "elf-winter-elf": "winter-elf",
 "elf-sun": "sun-elf",
 "elf-sun-elf": "sun-elf",
 "elf-moon": "moon-elf",
 "elf-moon-elf": "moon-elf",
 "genasi-air": "air-genasi",
 "genasi-air-genasi": "air-genasi",
 "genasi-earth": "earth-genasi",
 "genasi-earth-genasi": "earth-genasi",
 "genasi-fire": "fire-genasi",
 "genasi-fire-genasi": "fire-genasi",
 "genasi-water": "water-genasi",
 "genasi-water-genasi": "water-genasi",
 "half-elf-high": "high-half-elf",
 "high-half-elf": "high-half-elf",
 "half-elf-high-elf": "high-half-elf",
 "high-elf-half-elf": "high-half-elf",
 "half-elf-high-descent": "high-half-elf",
 "high-descent-half-elf": "high-half-elf",
 "half-elf-high-elf-descent": "high-half-elf",
 "high-elf-descent-half-elf": "high-half-elf",
 "half-elf-high-heritage": "high-half-elf",
 "high-heritage-half-elf": "high-half-elf",
 "half-elf-high-elf-heritage": "high-half-elf",
 "high-elf-heritage-half-elf": "high-half-elf",
 "half-elf-high-variant": "high-half-elf",
 "high-variant-half-elf": "high-half-elf",
 "half-elf-wood": "wood-half-elf",
 "wood-half-elf": "wood-half-elf",
 "half-elf-wood-elf": "wood-half-elf",
 "wood-elf-half-elf": "wood-half-elf",
 "half-elf-wood-descent": "wood-half-elf",
 "wood-descent-half-elf": "wood-half-elf",
 "half-elf-wood-elf-descent": "wood-half-elf",
 "wood-elf-descent-half-elf": "wood-half-elf",
 "half-elf-wood-heritage": "wood-half-elf",
 "wood-heritage-half-elf": "wood-half-elf",
 "half-elf-wood-elf-heritage": "wood-half-elf",
 "wood-elf-heritage-half-elf": "wood-half-elf",
 "half-elf-wood-variant": "wood-half-elf",
 "wood-variant-half-elf": "wood-half-elf",
 "half-elf-drow": "drow-half-elf",
 "drow-half-elf": "drow-half-elf",
 "half-elf-drow-elf": "drow-half-elf",
 "drow-elf-half-elf": "drow-half-elf",
 "half-elf-drow-descent": "drow-half-elf",
 "drow-descent-half-elf": "drow-half-elf",
 "half-elf-drow-elf-descent": "drow-half-elf",
 "drow-elf-descent-half-elf": "drow-half-elf",
 "half-elf-drow-heritage": "drow-half-elf",
 "drow-heritage-half-elf": "drow-half-elf",
 "half-elf-drow-elf-heritage": "drow-half-elf",
 "drow-elf-heritage-half-elf": "drow-half-elf",
 "half-elf-drow-variant": "drow-half-elf",
 "drow-variant-half-elf": "drow-half-elf",
 "half-elf-dark": "drow-half-elf",
 "dark-half-elf": "drow-half-elf",
 "half-elf-dark-elf": "drow-half-elf",
 "dark-elf-half-elf": "drow-half-elf",
 "half-elf-dark-descent": "drow-half-elf",
 "dark-descent-half-elf": "drow-half-elf",
 "half-elf-dark-elf-descent": "drow-half-elf",
 "dark-elf-descent-half-elf": "drow-half-elf",
 "half-elf-dark-heritage": "drow-half-elf",
 "dark-heritage-half-elf": "drow-half-elf",
 "half-elf-dark-elf-heritage": "drow-half-elf",
 "dark-elf-heritage-half-elf": "drow-half-elf",
 "half-elf-dark-variant": "drow-half-elf",
 "dark-variant-half-elf": "drow-half-elf",
 "half-elf-sun": "high-half-elf",
 "sun-half-elf": "high-half-elf",
 "half-elf-sun-elf": "high-half-elf",
 "sun-elf-half-elf": "high-half-elf",
 "half-elf-sun-descent": "high-half-elf",
 "sun-descent-half-elf": "high-half-elf",
 "half-elf-sun-elf-descent": "high-half-elf",
 "sun-elf-descent-half-elf": "high-half-elf",
 "half-elf-sun-heritage": "high-half-elf",
 "sun-heritage-half-elf": "high-half-elf",
 "half-elf-sun-elf-heritage": "high-half-elf",
 "sun-elf-heritage-half-elf": "high-half-elf",
 "half-elf-sun-variant": "high-half-elf",
 "sun-variant-half-elf": "high-half-elf",
 "half-elf-moon": "high-half-elf",
 "moon-half-elf": "high-half-elf",
 "half-elf-moon-elf": "high-half-elf",
 "moon-elf-half-elf": "high-half-elf",
 "half-elf-moon-descent": "high-half-elf",
 "moon-descent-half-elf": "high-half-elf",
 "half-elf-moon-elf-descent": "high-half-elf",
 "moon-elf-descent-half-elf": "high-half-elf",
 "half-elf-moon-heritage": "high-half-elf",
 "moon-heritage-half-elf": "high-half-elf",
 "half-elf-moon-elf-heritage": "high-half-elf",
 "moon-elf-heritage-half-elf": "high-half-elf",
 "half-elf-moon-variant": "high-half-elf",
 "moon-variant-half-elf": "high-half-elf",
 "half-elf-eladrin": "eladrin-half-elf",
 "eladrin-half-elf": "eladrin-half-elf",
 "half-elf-eladrin-elf": "eladrin-half-elf",
 "eladrin-elf-half-elf": "eladrin-half-elf",
 "half-elf-eladrin-descent": "eladrin-half-elf",
 "eladrin-descent-half-elf": "eladrin-half-elf",
 "half-elf-eladrin-elf-descent": "eladrin-half-elf",
 "eladrin-elf-descent-half-elf": "eladrin-half-elf",
 "half-elf-eladrin-heritage": "eladrin-half-elf",
 "eladrin-heritage-half-elf": "eladrin-half-elf",
 "half-elf-eladrin-elf-heritage": "eladrin-half-elf",
 "eladrin-elf-heritage-half-elf": "eladrin-half-elf",
 "half-elf-eladrin-variant": "eladrin-half-elf",
 "eladrin-variant-half-elf": "eladrin-half-elf",
 "half-elf-shadar-kai": "shadar-kai-half-elf",
 "shadar-kai-half-elf": "shadar-kai-half-elf",
 "half-elf-shadar-kai-elf": "shadar-kai-half-elf",
 "shadar-kai-elf-half-elf": "shadar-kai-half-elf",
 "half-elf-shadar-kai-descent": "shadar-kai-half-elf",
 "shadar-kai-descent-half-elf": "shadar-kai-half-elf",
 "half-elf-shadar-kai-elf-descent": "shadar-kai-half-elf",
 "shadar-kai-elf-descent-half-elf": "shadar-kai-half-elf",
 "half-elf-shadar-kai-heritage": "shadar-kai-half-elf",
 "shadar-kai-heritage-half-elf": "shadar-kai-half-elf",
 "half-elf-shadar-kai-elf-heritage": "shadar-kai-half-elf",
 "shadar-kai-elf-heritage-half-elf": "shadar-kai-half-elf",
 "half-elf-shadar-kai-variant": "shadar-kai-half-elf",
 "shadar-kai-variant-half-elf": "shadar-kai-half-elf"
};
export function sidePortrait(name){
 const slug=ancestryName(name).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
 const key=Object.hasOwn(SIDE_PORTRAIT_ALIASES,slug)?SIDE_PORTRAIT_ALIASES[slug]:slug;
 return SIDE_PORTRAITS.has(key)?sidePortraitRoot+key+".webp":null;
}
export function applySidePortraits(catalog){
 for(const group of [...catalog.native,...catalog.extra]){
  const family=sidePortrait(group.name);
  const exact=group.variants.length===1?sidePortrait(group.variants[0].name):null;
  group.img=exact??family??group.img;
  for(const variant of group.variants)variant.img=sidePortrait(variant.name)??family??variant.img;
 }
 return catalog;
}
