import {lootIdentity} from "./loot-identity.mjs";
import {searchQuality} from "./party-investigation.mjs";
import {normalizeRarity} from "./item-rarity-frame.mjs";
import {recipeSource} from "./recipe-knowledge.mjs";
export const LOOT_TIERS=["common","uncommon","rare","epic","legendary","mythic"];
export const lootTier=r=>LOOT_TIERS.indexOf(normalizeRarity(r)||"common");
export const recipeDropTier=r=>LOOT_TIERS[Math.max(0,[1,5,15,25,35,45].reduce((t,n,i)=>Number(r.rank)>=n?i:t,0))];
export const lootBand=cr=>{const n=Math.max(0,Number(cr)||0);return n>=18?5:n>=13?4:n>=9?3:n>=5?2:n>=2?1:0;};
const row=(name,type,tier="common")=>({name,type,tier});
const gear=[row("Dagger","weapon"),row("Shortsword","weapon"),row("Spear","weapon"),row("Shield","equipment"),row("Leather Armor","equipment")];
const supplies=[row("Rope, Hempen (50 feet)","loot"),row("Torch","consumable"),row("Rations (1 day)","consumable"),row("Healer's Kit","consumable"),row("Grappling Hook","loot"),row("Oil (flask)","consumable")];
const valuables=[row("Bloodstone","loot"),row("Jasper","loot"),row("Moonstone","loot"),row("Silver Ring","loot")];
const healing=[row("Potion of Healing","consumable"),row("Antitoxin","consumable"),row("Holy Water (flask)","consumable")];
const scroll=(level,tier)=>row("Spell Scroll ("+(level===0?"Cantrip":level===1?"1st Level":level===2?"2nd Level":level===3?"3rd Level":level+"th Level")+")","consumable",tier);
export const nativeMagic=[
 [row("Potion of Healing","consumable"),scroll(0,"common"),scroll(1,"common"),row("Potion of Climbing","consumable")],
 [scroll(2,"uncommon"),scroll(3,"uncommon"),row("Potion of Greater Healing","consumable","uncommon"),row("Bag of Holding","container","uncommon"),row("Cloak of Protection","equipment","uncommon"),row("Boots of Elvenkind","equipment","uncommon"),row("Wand of Magic Missiles","equipment","uncommon"),row("Weapon, +1","weapon","uncommon"),row("Shield, +1","equipment","uncommon")],
 [scroll(4,"rare"),scroll(5,"rare"),row("Potion of Superior Healing","consumable","rare"),row("Ring of Protection","equipment","rare"),row("Cloak of Displacement","equipment","rare"),row("Flame Tongue","weapon","rare"),row("Necklace of Fireballs","equipment","rare"),row("Weapon, +2","weapon","rare")],
 [scroll(6,"epic"),scroll(7,"epic"),scroll(8,"epic"),row("Potion of Supreme Healing","consumable","epic"),row("Ring of Regeneration","equipment","epic"),row("Staff of Power","weapon","epic"),row("Weapon, +3","weapon","epic"),row("Manual of Bodily Health","loot","epic"),row("Cloak of Invisibility","equipment","legendary")].filter(r=>r.tier==="epic"),
 [scroll(9,"legendary"),row("Vorpal Sword","weapon","legendary"),row("Holy Avenger","weapon","legendary"),row("Ring of Three Wishes","equipment","legendary"),row("Cloak of Invisibility","equipment","legendary"),row("Defender","weapon","legendary")]
];
const pool=(coins,mundane,crafted,runes,materials,magic,items,recipes,mats)=>({coins,mundane,crafted,runes,materials,magic,items,recipes,mats});
// These are treasure/carrying/scavenged-loot profiles, NOT anatomy or harvesting tables.
// Entries are percentage chances; pools are selected independently on the one search.
export const LOOT_PROFILES={
 humanoid:pool(90,65,20,12,10,12,[...gear,...supplies,...healing],["dagger","shield","armor","healing","antidote","bandage","ring","meal"],["cloth","thread","metal","herb"]),
 giant:pool(85,50,22,14,12,15,[...gear,...supplies,...valuables],["bone-mace","bone-spear","healing","armor","harpoon"],["metal","leather","alloy"]),
 dragon:pool(95,45,28,28,16,24,[...valuables,...gear,...healing],["dragonbone-longsword","dragonfang-dagger","dragonarmor","dragon-scale-mail","pendant","ring"],["gem","crystal","jewel-uncommon"]),
 beast:pool(8,12,5,5,8,5,[...supplies,...valuables],["bandage","healing","fang-dagger"],["herb","leather","thread"]),
 monstrosity:pool(28,30,18,15,10,12,[...gear,...supplies,...healing],["fang-dagger","chitinarmor","cloak","bone-charm","healing"],["leather","cloth","gem"]),
 construct:pool(8,20,16,30,55,14,[...valuables,...gear],["ring","dagger","shield","bone-charm"],["gear","core","construct-alloy-common","construct-alloy-uncommon","construct-alloy-rare","construct-alloy-epic","construct-alloy-legendary"]),
 elemental:pool(5,10,10,32,25,14,[...valuables],["resistance","ring"],["crystal","gem","elemental"]),
 undead:pool(50,42,20,20,10,16,[...gear,...valuables,...supplies],["bone-charm","bone-mace","pendant","healing"],["cloth","relic","gem"]),
 fiend:pool(55,35,20,26,12,18,[...gear,...valuables,...healing],["infernal-tonic","poison","pendant","ring"],["gem","crystal","ink"]),
 celestial:pool(40,30,22,28,12,20,[...valuables,...healing],["healing","ring","bandage","resistance"],["gem","crystal"]),
 fey:pool(40,35,25,22,16,16,[...valuables,...supplies,...healing],["meal","cloak","ring","gel-salve"],["gem","herb","thread"]),
 aberration:pool(20,25,12,23,12,15,[...valuables,...gear],["pendant","ring","resistance"],["crystal","ink","gem"]),
 ooze:pool(25,28,6,8,8,7,[...valuables,...gear],["gel-salve","ring"],["gem","metal"]),
 plant:pool(10,15,7,8,12,6,[...supplies,...valuables],["gel-salve","spore-smoke","healing"],["herb","fungus","sap"]),
 fallback:pool(35,35,15,12,10,10,[...gear,...supplies,...healing,...valuables],["healing","bandage","dagger","ring"],["cloth","metal","gem"])
};
const pick=(a,rng)=>a[Math.floor(rng()*a.length)];
const shuffle=(a,rng)=>{const out=[...a];for(let i=out.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;};
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
export function lootProfile(info){
 const key=Object.hasOwn(LOOT_PROFILES,info.type)?info.type:"fallback",p=LOOT_PROFILES[key],name=lootIdentity(info);
 let mats=[...p.mats],recipes=[...p.recipes],items=[...p.items];
 if(key==="construct"&&/flesh|clay|stone|wood|straw/.test(name))mats=["core","relic","crystal","gem"];
 if(/drider|spider/.test(name))recipes.push("widow","silk-mantle","cloak");
 if(/bandit|pirate|thief|assassin|cultist|goblin|orc|hobgoblin/.test(name))items.push(...gear);
 if(/wizard|mage|lich|sorcerer|warlock/.test(name))recipes.push("pendant","ring","resistance");
 return {...p,key,mats:[...new Set(mats)],recipes:[...new Set(recipes)],items};
}
const recipeThemes={
 cooking:["humanoid","giant","fey"],blacksmithing:["humanoid","giant","construct"],alchemy:["humanoid","plant","ooze","fiend","monstrosity"],enchanting:["celestial","fiend","aberration","elemental","construct","fey","dragon"],leatherworking:["humanoid","monstrosity","dragon","giant"],tailoring:["humanoid","fey","monstrosity"],archaeology:["undead","construct","humanoid"]
};
export function themedRecipeDrops(info,recipes){
 const band=lootBand(info.cr),type=lootProfile(info).key,name=lootIdentity(info);
 return Object.entries(recipes).filter(([id,r])=>{
  if(recipeSource(r)!=="drop"||lootTier(recipeDropTier(r))>band||lootTier(r.output?.system?.rarity)>band)return false;
  if(r.lootThemes)return r.lootThemes.includes(type)||r.lootThemes.some(t=>name.includes(t));
  if(/dragon/.test(id))return type==="dragon";
  if(/widow|silk|spore|chitin/.test(id))return /spider|drider|fung|myconid|insect/.test(name)||type==="plant"&&/spore/.test(id);
  if(/infernal|ember/.test(id))return type==="fiend"||type==="elemental";
  if(/planar|void/.test(id))return ["aberration","elemental","fey"].includes(type);
  return (recipeThemes[r.profession]??[]).includes(type);
 }).map(([id])=>id);
}
export function lootOdds(info,total){
 const p=lootProfile(info),cr=Math.max(0,Number(info.cr)||0),band=lootBand(cr),dc=10+Math.min(8,band*2),margin=(Number(total)||0)-dc;
 // A poor check reduces the search yield, but does not reroll or erase a corpse.
 const factor=searchQuality(Number(total)||0,dc).factor;
 const odds={};for(const k of ["coins","mundane","crafted","runes","materials"])odds[k]=clamp(Math.round((p[k]+(k==="coins"?0:Math.min(12,cr*.6)))*factor),0,95);
 odds.magic=clamp(Math.round((p.magic+Math.min(45,cr*2))*factor),0,85);
 odds.recipe=Math.min(9,Math.max(1,Math.round((2+band)*factor)));
 return {band,dc,margin,odds};
}
export function rollLootPlan(info,total,{materials={},recipes={},runes={}}={},rng=Math.random){
 const p=lootProfile(info),{band,dc,odds}=lootOdds(info,total),cr=Math.max(0,Number(info.cr)||0),rows=[];
 const chance=k=>rng()*100<odds[k],qty=(a,b)=>a+Math.floor(rng()*(b-a+1));
 if(chance("coins")){
  const [currency,amount]=band===0?["sp",qty(20,60)*(cr>=1?2:1)]:band===1?["gp",qty(2,10)*(1+Math.floor(cr/2))]:band===2?["gp",qty(15,45)*(1+Math.floor(cr/4))]:band===3?["gp",qty(40,100)*(1+Math.floor(cr/4))]:band===4?["gp",qty(100,250)*(1+Math.floor(cr/4))]:["gp",qty(150,350)*(1+Math.floor(cr/4))];
  rows.push({kind:"currency",currency,quantity:amount});
 }
 if(chance("mundane"))rows.push({kind:"native",candidates:shuffle(p.items,rng),cap:0,quantity:1});
 if(chance("crafted")){
  const maxRank=[2,4,6,8,10,10][band],all=Object.entries(recipes).filter(([id,r])=>!id.startsWith("create-rune-")&&!r.output?.material&&["weapon","equipment","consumable","loot"].includes(r.output?.type)&&r.rank<=(r.progressionVersion===1?[4,14,24,34,44,50][band]:maxRank)&&lootTier(r.output?.system?.rarity)<=band);
  const target=all.filter(([,r])=>lootTier(r.standardGrade??r.output?.system?.rarity)===band),preferred=all.filter(([id,r])=>p.recipes.includes(id)&&lootTier(r.standardGrade??r.output?.system?.rarity)>=Math.max(0,band-1));const ordered=[...shuffle(target,rng),...shuffle(preferred,rng),...shuffle(all,rng)];rows.push({kind:"crafted",candidates:[...new Set(ordered.map(([id])=>id))],cap:band,quantity:1});
 }
 if(chance("runes")){
  const eligible=Object.entries(runes).filter(([,r])=>lootTier(r.tier)<=band&&(!r.ancient||band>=4));
  if(eligible.length)rows.push({kind:"rune",id:pick(eligible,rng)[0],cap:band,quantity:1});
 }
 if(chance("materials")){
  let eligible=p.mats.filter(id=>materials[id]&&lootTier(materials[id].rarity)<=band);
  if(p.key==="construct"&&eligible.some(id=>id.startsWith("construct-alloy"))){const salvage=eligible.filter(id=>id.startsWith("construct-alloy"));eligible=rng()<.7?[salvage.sort((a,b)=>lootTier(materials[b].rarity)-lootTier(materials[a].rarity))[0]]:eligible;}
  if(eligible.length)rows.push({kind:"material",id:pick(eligible,rng),cap:band,quantity:qty(1,band>=2?3:2)});
 }
 const recipeCandidates=themedRecipeDrops(info,recipes);if(recipeCandidates.length&&chance("recipe"))rows.push({kind:"recipe",id:pick(recipeCandidates,rng),cap:band,quantity:1});
 if(chance("magic")){
  // Higher bands have access to higher tiers, but low-tier rewards remain more frequent.
  const available=Math.min(band,nativeMagic.length-1),weighted=[];for(let i=0;i<=available;i++)for(let j=0;j<1+2*i;j++)weighted.push(i);
  const selected=Math.min(nativeMagic.length-1,pick(weighted,rng));rows.push({kind:"native",magic:true,candidates:shuffle(nativeMagic[selected],rng).concat(...nativeMagic.slice(0,selected).reverse().map(t=>shuffle(t,rng))),cap:band,quantity:1});
 }
 return {band,dc,odds,rows};
}
export function withinLootRange(character,target,grid=100){
 const box=t=>({x:Number(t.x),y:Number(t.y),w:Number(t.width)*grid,h:Number(t.height)*grid});
 const a=box(character),b=target.tile?{x:Number(target.x),y:Number(target.y),w:Number(target.width),h:Number(target.height)}:box(target);
 if(![...Object.values(a),...Object.values(b)].every(Number.isFinite))return false;
 const dx=Math.max(a.x-b.x-b.w,b.x-a.x-a.w,0),dy=Math.max(a.y-b.y-b.h,b.y-a.y-a.h,0);
 return Math.hypot(dx,dy)<=grid*2;
}
export function chestPlacement(corpse,scene,occupied=[]){
 const g=Number(scene.grid?.size)||100,s=Math.max(32,g*.72),x=Number(corpse.x),y=Number(corpse.y),w=Number(corpse.width)*g,h=Number(corpse.height)*g;
 const bounds=scene.dimensions??{},left=Number(bounds.sceneX??0),top=Number(bounds.sceneY??0),right=left+Number(scene.width??bounds.sceneWidth??g*100),bottom=top+Number(scene.height??bounds.sceneHeight??g*100);
 const candidates=[[x+w+g*.08,y+(h-s)/2],[x-s-g*.08,y+(h-s)/2],[x+(w-s)/2,y+h+g*.08],[x+(w-s)/2,y-s-g*.08]];
 const overlap=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
 const rows=candidates.map(([x,y])=>({x:clamp(x,left,right-s),y:clamp(y,top,bottom-s),width:s,height:s}));
 return rows.find(r=>!occupied.some(o=>overlap(r,o)))??rows[0];
}
