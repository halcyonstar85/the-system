import {materialInfoHTML,materialInfo} from "./material-knowledge.mjs";
import {itemRarity,RARITY_COLORS} from "./item-rarity-frame.mjs";
import {craftedItemView} from "./crafted-item-view.mjs";
import {fishItemView} from "./fish-item-view.mjs";
import {readableRulesText} from "./advancement.mjs";
const ID="the-system";
export function materialView(item,a){if(!item?.getFlag(ID,"material"))return null;return game.modules.get(ID)?.api?.materialTooltip?.(item,a)??materialInfo(item.getFlag(ID,"material"),item.getFlag(ID,"materialDefinition")??{name:item.name,rarity:item.system?.rarity},a?.getFlag(ID,"professions"),[],{revealAll:game.user.isGM});}
export function renderItemTooltip({item=null,a=null,visible=item&&(game.user.isGM||item.system?.identified!==false),title=item?(visible?item.name:item.system?.unidentified?.name||"Unidentified item"):"Item",activity=null,desc=item?(visible?(item.getFlag(ID,"lootSpell")?.description||item.system?.description?.value):item.system?.unidentified?.description):"",effect=null,condition=null,exhaustion=null}={}){
 const el=document.createElement("aside");el.className="ccs-item-tooltip";
 const fish=visible?fishItemView(item,game.user.isGM):null;
 const view=fish?{...fish,bonuses:[],runes:[],signature:""}:visible?craftedItemView(item,game.user.isGM):null;
 if(fish)el.classList.add("ccs-fish-tooltip");
 if(view?.rarity){el.classList.add("ccs-crafted-tooltip");el.dataset.tsRarity=view.rarity;el.style.setProperty("--ts-crafted-color",RARITY_COLORS[view.rarity]);}
 const appendText=(parent,tag,value,cls)=>{const node=document.createElement(tag);node.textContent=value;if(cls)node.className=cls;parent.append(node);return node;};
 const appendRows=(heading,rows)=>{if(!rows?.length)return;appendText(el,"b",heading,"ccs-crafted-heading");const list=document.createElement("dl");list.className="ccs-crafted-stats";for(const row of rows){appendText(list,"dt",row.label);appendText(list,"dd",row.value);}el.append(list);};
 const material=visible?materialView(item,a):null;if(material){el.classList.add("ts-material-tooltip");el.innerHTML=materialInfoHTML({...material,name:title});}else{
 const h=document.createElement("strong");h.textContent=title+(activity?.name&&activity.name!==title?" — "+activity.name:"");el.append(h);
 const meta=document.createElement("small");meta.textContent=[fish?"Fish":itemTypeLabel(item),visible?itemRarity(item,game.user.isGM):null,activity?.activation?.type,effect?(effect.disabled?"Disabled effect":"Active effect"):condition||exhaustion?"Condition · 2014":null].filter(Boolean).join(" · ");if(meta.textContent)el.append(meta);
 if(view?.runes.length){const strip=document.createElement("div");strip.className="ccs-crafted-tip-runes";strip.setAttribute("aria-label","Applied runes");for(const rune of view.runes){const img=document.createElement("img");img.src=rune.img;img.alt=rune.name;img.dataset.tsRarity=rune.tier;strip.append(img);}el.append(strip);}
 if(visible&&item.getFlag(ID,"fishingSalvage")&&Number(item.system.price?.value)>0)appendRows("Salvage",[{label:"Market value",value:item.system.price.value+" "+item.system.price.denomination}]);
 if(view){appendRows(fish?"Catch details":"Item stats",view.stats);appendRows("Bonuses",view.bonuses);
  if(view.runes.length){appendText(el,"b","Applied runes","ccs-crafted-heading");for(const rune of view.runes){const row=document.createElement("div");row.className="ccs-crafted-rune-detail";const img=document.createElement("img");img.src=rune.img;img.alt="";img.dataset.tsRarity=rune.tier;row.append(img);const content=document.createElement("div");appendText(content,"b",rune.name);appendText(content,"div",rune.description);row.append(content);el.append(row);}}
 }
 const d=document.createElement("div");d.className="ccs-tip-description";
 // Render the permitted description as text; strip embedded markup and secrets.
 if(fish){if(fish.special){appendText(el,"b","Special catch","ccs-crafted-heading");appendText(el,"div",readableRulesText(fish.special),"ccs-fish-special");}d.textContent=readableRulesText(fish.description);}else if(desc){const parsed=new DOMParser().parseFromString(String(desc),"text/html");parsed.querySelectorAll("section.secret, .secret, script, style, iframe, object, template").forEach(n=>n.remove());if(view){for(const p of parsed.querySelectorAll("p")){const heading=p.querySelector("strong")?.textContent?.trim();if(view.runes.some(r=>r.name===heading)||heading==="Inherent Properties:"){if(p.previousElementSibling?.tagName==="HR")p.previousElementSibling.remove();p.remove();}}}parsed.querySelectorAll("br").forEach(n=>n.replaceWith("\n"));parsed.querySelectorAll("p,li,tr,h1,h2,h3,h4").forEach(n=>n.append("\n"));d.textContent=readableRulesText(parsed.body.textContent).trim();}
 if(d.textContent)el.append(d);}
 if(view?.signature)appendText(el,"div","Crafted by "+view.signature,"ccs-crafted-signature");

 el.setAttribute("role","tooltip");return el;
}
export function placeItemTooltip(el,node){
 const r=node.getBoundingClientRect(),t=el.getBoundingClientRect(),{innerWidth,innerHeight}=node.ownerDocument.defaultView;el.style.left=Math.max(6,Math.min(innerWidth-t.width-6,r.right+8))+"px";el.style.top=Math.max(6,Math.min(innerHeight-t.height-6,r.top))+"px";
 if(r.right+t.width+8>innerWidth&&r.left>t.width+8)el.style.left=(r.left-t.width-8)+"px";
}

export function itemTypeLabel(item){const type=item?.type,sub=item?.system?.type?.value;if(type==="weapon")return ({simpleM:"Simple Weapon · Melee",simpleR:"Simple Weapon · Ranged",martialM:"Martial Weapon · Melee",martialR:"Martial Weapon · Ranged",natural:"Natural Weapon",improv:"Improvised Weapon",siege:"Siege Weapon"})[sub]??"Weapon";if(type==="equipment")return ({light:"Light Armor",medium:"Medium Armor",heavy:"Heavy Armor",shield:"Shield",clothing:"Clothing",trinket:"Trinket",natural:"Natural Armor"})[sub]??"Equipment";return type?type.charAt(0).toUpperCase()+type.slice(1):"";}
