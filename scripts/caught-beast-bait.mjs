import {itemRarity,tierRank} from "./item-rarity-frame.mjs";
const ID="the-system",coins={cp:.01,sp:.1,ep:.5,gp:1,pp:10};
const norm=v=>String(v??"").trim().toLowerCase();
const strip=v=>String(v??"").replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/\s+/g," ").trim();
export function isSmallFishingBeast(item){
 if(item?.type!=="loot"||item.system?.identified===false||item.flags?.[ID]?.material)return false;
 if(item.flags?.[ID]?.caughtBeastBait)return true;
 const html=String(item.system?.description?.value??""),caption=[...html.matchAll(/<caption\b[^>]*>([\s\S]*?)<\/caption>/gi)].map(m=>strip(m[1])).join(" ");
 const source=String(item.flags?.[ID]?.fishingCatch?.source??item._stats?.compendiumSource??item.flags?.core?.sourceId??"");
 const fishing=/fishy-fish-table|fish-description/i.test(html)||/Compendium\.io-wsd-fishing\./i.test(source);
 return fishing&&(/\b(?:tiny|small)\s+beast\b/i.test(caption)||/\b(?:tiny|small)\s+beast\b/i.test(strip(html).slice(0,180)));
}
export function caughtBeastBait(item){
 if(!isSmallFishingBeast(item)||Number(item.system?.quantity??1)<=0)return null;
 const price=item.system?.price,gp=Math.max(0,(Number(price?.value)||0)*(coins[price?.denomination]??1)),rarity=itemRarity(item)||"common",tier=tierRank(rarity);
 const quality=Math.min(4,Math.max(tier+1,gp>=25?4:gp>=5?3:gp>=1?2:1));
 return {id:item.id??item._id,name:item.name,rarity,table:0,check:quality,caughtBeast:true,rewardChance:quality*.005,gp};
}
export function caughtBeastStackKey(item){
 const b=caughtBeastBait(item);if(!b||item.effects?.length)return null;
 return JSON.stringify(["caught-beast",norm(item.name),b.rarity,b.gp,item.system?.container??null]);
}
export function markCaughtBeast(item,source){
 if(isSmallFishingBeast(item)||isSmallFishingBeast(source)){item.flags??={};item.flags[ID]??={};item.flags[ID].caughtBeastBait=true;}
 return item;
}
