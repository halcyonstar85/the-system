// Optional pack: the catalog stays empty until the approved WebP files are uploaded.
import catalog from "../assets/illustrated/profession-icons/catalog.mjs";
const files=new Set(catalog);
const root="modules/the-system/assets/illustrated/profession-icons/";
const grades=["common","uncommon","rare","epic","legendary","mythic"];
export const packRarity=v=>({veryRare:"epic",artifact:"mythic"}[v]??(grades.includes(v)?v:"common"));
export const packIcon=key=>files.has(key)?root+key+".webp":null;
export const packGraded=(key,rarity)=>packIcon(key+"-"+packRarity(rarity))??packIcon(key)??packIcon(key+"-common");
export function packBagIcon(profession,rank=0){
 if(profession)return packIcon("bag-"+profession);
 const i=Math.max(0,Math.min(5,Number(rank)||0));
 return packIcon("backpack-"+grades[i])??packIcon("backpack-"+(i===3?"rare":i===4?"mythic":"common"));
}
export function packBeltIcon(rank=0){
 return packIcon([null,"potion-belt-uncommon","potion-belt-rare","potion-belt-epic","potion-belt-legendary","potion-belt-large"][rank]);
}
const normalize=s=>String(s??"").toLowerCase().trim();
export function packMaterialIcon(id,m,theme){
 const raw=String(m.baseId??id??"").split("~").at(-1).replace(/-masterwork$/,""),tags=new Set(m.tags??[]);
 const grade=m.rarity??grades.find(t=>raw.endsWith("-"+t))??"common";
 if(raw.startsWith("runestone-")||m.rune){const rune=m.rune??raw.slice(10);return packIcon(rune)??packIcon("rune-"+["weapon","armor","accessory","consumable"].find(k=>tags.has("rune-"+k)))??packIcon("rune-common");}
 if(raw==="gem"||raw.startsWith("rawjewel-")||tags.has("uncut-jewel"))return packGraded("gem-raw",raw==="gem"&&!m.rarity?"uncommon":grade);
 if(raw.startsWith("jewel-")||tags.has("rune-jewel"))return packGraded("gem-cut",grade);
 if(raw.startsWith("leather-")||tags.has("cured-leather"))return packGraded("leather",grade);
 if(raw.startsWith("ingot-")||tags.has("forge-metal"))return packGraded("ingot",grade);
 if(["armor-rivets","armor-straps","armor-underpadding","thread","cloth","core","gear","scrap","vial","crystal"].includes(raw))return packGraded(raw,grade);
 const family=theme==="relic"?"relic":theme;
 return packGraded(family,grade);
}
const exact={
 "bone mace":"bone-mace","fang dagger":"fang-dagger","bone spear":"bone-spear","dragonbone longsword":"dragonbone-longsword","dragonfang dagger":"dragonfang-dagger","dragonbone spear":"dragonbone-spear","monster harpoon":"monster-harpoon","carapace armor":"carapace-armor","monster scale mail":"monster-scale-mail","dragon scale mail":"dragon-scale-mail","chitinweave armor":"chitinweave-armor","dragonhide armor":"dragonhide-armor","carved bone charm":"bone-charm","monster silk mantle":"monster-silk-mantle","spiderthread cloak":"spiderthread-cloak","umbral pendant":"umbral-pendant",
 "potion of healing":"healing","potion of greater healing":"healing-greater","potion of superior healing":"healing-superior","potion of supreme healing":"healing-supreme","antitoxin":"antitoxin","basic poison":"basic-poison","widow's venom":"widows-venom","binding resin":"binding-resin","spore smoke flask":"spore-smoke-flask","emberblood tonic":"emberblood-tonic","soothing salve":"salve","elemental resistance elixir":"resistance-elixir","hearth bread":"hearth-bread","arcanist's repose tea":"tea","trail rations":"rations-uncommon","hunter's rations":"rations-rare","expedition rations":"rations-epic","sovereign rations":"rations-legendary","planar rations":"rations-mythic"
};
const gear=[
 ["heavy-crossbow",/heavy\s*crossbow|heavycrossbow/],["light-crossbow",/light\s*crossbow|lightcrossbow/],["greatsword",/greatsword/],["shortsword",/shortsword/],["longsword",/longsword/],["greataxe",/greataxe/],["battleaxe",/battleaxe/],["handaxe",/handaxe/],["light-hammer",/light\s*hammer|lighthammer/],["warhammer",/warhammer/],["quarterstaff",/quarterstaff/],["shortbow",/shortbow/],["longbow",/longbow/],["rapier",/rapier/],["dagger",/dagger/],["mace",/mace/],["spear",/spear/],["maul",/maul/],["glaive",/glaive/],
 ["studded-leather",/studded\s*leather|studdedleather/],["leather-armor",/leather armor|leatherarmor|\bleather\b/],["hide-armor",/hide armor|hidearmor|\bhide\b/],["padded-armor",/padded/],["chain-shirt",/chain\s*shirt/],["scale-mail-metal",/scale\s*mail/],["breastplate",/breastplate/],["half-plate",/half\s*plate/],["ring-mail",/ring\s*mail/],["chain-mail",/chain\s*mail/],["splint-armor",/splint/],["plate-armor",/\bplate\b|platearmor/],["shield",/shield/],["helmet",/helmet|\bhelm\b/],["gloves",/gloves|gauntlet/],["boots",/boots/],["cloak",/cloak|mantle/],["hood",/hood/],["robe",/robe/],["belt",/belt/],["ring",/\bring\b/],["amulet",/amulet|pendant|charm/]
];
export function packCraftedIcon(recipe={},data={}){
 const o=recipe.output??{},n=normalize(o.name??recipe.name??o.lookup??data.name).replace(/’/g,"'"),grade=data.system?.rarity??o.system?.rarity??recipe.standardGrade??"common";
 if(recipe.fishingGear)return null;
 if(recipe.inventoryBag||recipe.potionBelt){
  const f=data.flags?.["the-system"]??o.flags?.["the-system"]??{},i=grades.indexOf(packRarity(grade));
  if(recipe.potionBelt)return packBeltIcon(i);
  const profession=Object.keys({harvesting:1,mining:1,fishing:1,cooking:1,alchemy:1,blacksmithing:1,enchanting:1,tailoring:1,leatherworking:1,archaeology:1}).find(k=>n.includes(({harvesting:"harvesting",mining:"ore sack",fishing:"tackle bag",cooking:"chef",alchemy:"alchemist",blacksmithing:"smith",enchanting:"enchanter",tailoring:"tailor",leatherworking:"leatherworker",archaeology:"relic case"})[k]));
  return packBagIcon(profession??null,i);
 }
 if(recipe.runeCategory)return packIcon("rune-"+recipe.runeCategory);
 if(exact[n])return packIcon(exact[n]);
 if(recipe.profession==="cooking"){
  const key=/tea/.test(n)?"tea":/bread|loaf/.test(n)?"hearth-bread":/banquet|feast/.test(n)&&!/fish|seafood|dragon/.test(n)?"banquet":/seafood|hotpot/.test(n)?"seafood-meal":/fish/.test(n)?"fish-meal":/broth|ramen|soup/.test(n)?"mushroom-soup":/skewer|dragonfire|roast|camp meal/.test(n)?"roast-meal":"meat-stew";
  return packIcon(key);
 }
 if(recipe.profession==="archaeology")return /record/.test(n)?packIcon("paper"):packGraded("relic",grade);
 if(/field dressing|bandage/.test(n))return packGraded("cloth",grade);
 if(["weapon","equipment"].includes(o.type??data.type)){
  const name=n+" "+normalize(o.lookup)+" "+normalize(o.system?.type?.baseItem??data.system?.type?.baseItem).replace(/-/g," ");
  const key=gear.find(([,re])=>re.test(name))?.[0];return key?packGraded(key,grade):null;
 }
 return null;
}
