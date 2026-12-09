import {itemRarity} from "./item-rarity-frame.mjs";
const ID="the-system";
const clean=s=>String(s??"").replace(/\s+/g," ").trim();
const cap=s=>clean(s).replace(/^./,c=>c.toUpperCase());
const number=v=>v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v));
const textOf=(root,selector)=>clean(root.querySelector(selector)?.textContent);
function paragraphs(root,selector){
 return [...root.querySelectorAll(selector)].map(cell=>{
  const blocks=[...cell.querySelectorAll("p,li")];return (blocks.length?blocks.map(p=>clean(p.textContent)).filter(Boolean).join("\n\n"):clean(cell.textContent));
 }).filter(Boolean).join("\n\n");
}
export function fishStatRows(system,catchData,source){
 const stats=[],add=(label,value)=>{if(value!==undefined&&value!==null&&String(value).trim())stats.push({label,value:String(value)});};
 add("Creature",cap(source.creature));
 add("Fish level",source.level);
 if(catchData&&number(catchData.weight))add("Caught weight",catchData.weight+" lb");
 else if(source.weight)add("Weight range (roll)",source.weight);
 else if(number(system.weight?.value)&&system.weight.value>0)add("Weight",system.weight.value+" "+(system.weight.units??"lb"));
 if(number(catchData?.dc))add("Catch DC",catchData.dc);
 else add("Base catch DC",source.dc);
 if(catchData?.lunker){add("Catch","Lunker");if(number(catchData.successes)&&number(catchData.attempts))add("Checks required",catchData.successes+" of "+catchData.attempts);}
 if(number(system.price?.value)&&system.price.denomination)add("Market value",system.price.value+" "+system.price.denomination);
 else add("Market value",source.market);
 return stats;
}
export function fishItemView(item,isGM=false){
 if(!item||item.type!=="loot"||(!isGM&&item.system?.identified===false))return null;
 const system=item.system??{},html=String(system.description?.value??""),catchData=item.flags?.[ID]?.fishingCatch;
 if(!catchData&&!/fishy-fish-table|fish-description/i.test(html))return null;
 if(typeof DOMParser==="undefined")return null;
 const doc=new DOMParser().parseFromString(html,"text/html");
 doc.querySelectorAll(".secret,script,style,iframe,object,template").forEach(n=>n.remove());
 const table=doc.querySelector("table.fishy-fish-table")??doc.querySelector(".fish-description")?.closest("table");
 if(!table)return null;
 const weight=textOf(table,".weight"),level=textOf(table,".level"),market=textOf(table,".market");
 const source={creature:textOf(table,"caption p"),level:level.match(/\bLevel\s+(\d+(?:\/\d+)?)/i)?.[1]??"",dc:textOf(table,".dc").match(/\d+/)?.[0]??"",weight:weight.match(/\[\[\/r\s+([^\]]+)\]\]/i)?.[1]?.trim()??(weight==="-"?"":weight),market:market.replace(/\[\[\/award\s+([^\]]+)\]\]/gi,"$1")};
 return {rarity:itemRarity(item,isGM),stats:fishStatRows(system,catchData,source),description:paragraphs(table,".fish-description"),special:paragraphs(table,".fish-effect")};
}
