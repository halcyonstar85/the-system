import {materialInfo,materialInfoHTML,materialPropertySummary} from "./material-knowledge.mjs";
import {enrichMaterial} from "./material-families.mjs";
import {normalizeRarity,RARITY_COLORS} from "./item-rarity-frame.mjs";
import {craftedItemView} from "./crafted-item-view.mjs";
import {fishItemView} from "./fish-item-view.mjs";
const cap=s=>String(s??"").replace(/^./,c=>c.toUpperCase());
export function lootTooltipData(row,state=null,{revealAll=false}={}){
 if(row.kind==="currency")return {type:"Currency",description:"Coinage is added directly to your character's currency."};
 const item=row.item??{},s=item.system??{},spell=item.flags?.["the-system"]?.lootSpell,stats=[];
 if(s.identified===false)return {type:cap(item.type),description:s.unidentified?.description??""};
 const fish=fishItemView(item,revealAll);
 const equipment=fish?{...fish,bonuses:[],runes:[],signature:""}:["weapon","equipment"].includes(item.type)?craftedItemView(item):null;
 const base=s.damage?.base;
 if(item.type==="weapon"&&base){const formula=base.custom?.enabled?base.custom.formula:base.number&&(base.denom??base.denomination)?base.number+"d"+(base.denom??base.denomination)+(base.bonus?" + "+base.bonus:""):"";if(formula)stats.push(formula+" "+Array.from(base.types??[]).join(", ")+" damage");if(Number(s.magicalBonus))stats.push("+"+s.magicalBonus+" attack and damage");}
 if(item.type==="equipment"&&Number(s.armor?.value)>0)stats.push("AC "+s.armor.value);
 if(s.attunement==="required")stats.push("Requires attunement");
 if(Number(s.uses?.max)>0)stats.push("Uses: "+Math.max(0,Number(s.uses.max)-Number(s.uses.spent??0))+"/"+s.uses.max);
 if(spell)stats.push(spell.level===0?"Cantrip":"Level "+spell.level+" spell");
 const material=item.flags?.["the-system"]?.materialDefinition,id=item.flags?.["the-system"]?.material;
 const info=material&&id?materialInfo(id,enrichMaterial(material),state,[],{revealAll}):null;
 const description=fish?"":info?materialInfoHTML(info,{heading:false}):s.description?.value??"";
 return {type:fish?"Fish":cap(item.type),stats:equipment?[]:stats,equipment,fish,description,...(info?{materialProperties:materialPropertySummary(info)}:{}),spell:spell?{name:spell.name,description:spell.description}:null};
}
export function cleanTooltipText(html){
 const doc=new DOMParser().parseFromString(String(html??""),"text/html");
 doc.querySelectorAll(".secret,script,style,iframe,object,template").forEach(n=>n.remove());
 doc.querySelectorAll("br").forEach(n=>n.replaceWith("\n"));doc.querySelectorAll("p,li,tr,h1,h2,h3,h4,.ts-material-property-line,.ts-material-tip-row,.ts-material-tip-meta,.ts-material-tip-properties>span").forEach(n=>n.append("\n"));
 return doc.body.textContent.replace(/@Embed\[[^\]]+\](?:\{[^}]*\})?/g,"").replace(/&Reference\[([^\]]+)\]/g,"$1").trim();
}
export function installLootTips(root,getRow){
 let hover=null,tip=null,timer=0;
 const hide=()=>{clearTimeout(timer);hover=null;tip?.remove();tip=null;};
 const add=(parent,tag,value,cls)=>{const el=document.createElement(tag);el.textContent=value??"";if(cls)el.className=cls;parent.append(el);return el;};
 function place(node){
  const r=node.getBoundingClientRect(),b=tip.getBoundingClientRect(),pad=8;
  const left=r.right+b.width+pad<=innerWidth?r.right+pad:r.left-b.width-pad>=pad?r.left-b.width-pad:Math.max(pad,Math.min(innerWidth-b.width-pad,r.left));
  const top=left>=r.left&&left<r.right?(r.bottom+b.height+pad<=innerHeight?r.bottom+pad:r.top-b.height-pad):r.top;
  tip.style.left=Math.max(pad,Math.min(innerWidth-b.width-pad,left))+"px";tip.style.top=Math.max(pad,Math.min(innerHeight-b.height-pad,top))+"px";
 }
 function show(node){
  if(hover!==node||!node.isConnected)return;const row=getRow(node.dataset.lootTip);if(!row)return;
  tip=document.createElement("aside");tip.className="ts-loot-tooltip";tip.setAttribute("role","tooltip");tip.style.setProperty("--loot-rarity",RARITY_COLORS[normalizeRarity(row.rarity)||"common"]);
  const h=document.createElement("div");h.className="ts-loot-tip-head";tip.append(h);const img=document.createElement("img");img.src=row.img||"icons/svg/item-bag.svg";img.alt="";img.dataset.tsRarity=row.rarity;h.append(img);const title=document.createElement("div");h.append(title);add(title,"strong",row.name);add(title,"small",[row.tooltip?.type,cap(row.rarity),"×"+row.quantity].filter(Boolean).join(" · "));
  if(row.tooltip?.stats?.length)add(tip,"div",row.tooltip.stats.join(" · "),"ts-loot-tip-stats");
  const equipment=row.tooltip?.equipment;if(equipment){for(const [label,rows] of [[row.tooltip.fish?"Catch details":"Item stats",equipment.stats],["Bonuses",equipment.bonuses]]){if(!rows?.length)continue;add(tip,"b",label,"ts-loot-detail-heading");const list=document.createElement("dl");list.className="ccs-crafted-stats";for(const entry of rows){add(list,"dt",entry.label);add(list,"dd",entry.value);}tip.append(list);}if(equipment.runes?.length){add(tip,"b","Applied runes","ts-loot-detail-heading");for(const rune of equipment.runes){const line=document.createElement("div");line.className="ccs-crafted-rune-detail";const icon=document.createElement("img");icon.src=rune.img;icon.alt="";icon.dataset.tsRarity=rune.tier;line.append(icon);const body=document.createElement("div");add(body,"b",rune.name);add(body,"div",rune.description);line.append(body);tip.append(line);}}}
  const fish=row.tooltip?.fish;if(fish?.special){add(tip,"b","Special catch","ts-loot-detail-heading");add(tip,"div",fish.special,"ts-loot-tip-description");}
  const description=fish?fish.description:cleanTooltipText(row.tooltip?.description);
  if(description)add(tip,"div",description,"ts-loot-tip-description").style.whiteSpace="pre-line";
  if(row.tooltip?.spell){add(tip,"strong",row.tooltip.spell.name);add(tip,"div",cleanTooltipText(row.tooltip.spell.description),"ts-loot-tip-description");}
  if(equipment?.signature)add(tip,"div","Crafted by "+equipment.signature,"ts-loot-maker");
  if(!description&&!row.tooltip?.spell&&!row.tooltip?.stats?.length&&!equipment)add(tip,"div","No description available.");
  root.append(tip);place(node);
 }
 function begin(node,delay=260){if(!node||node===hover)return;hide();hover=node;timer=setTimeout(()=>show(node),delay);}
 root.addEventListener("pointerover",e=>begin(e.target.closest("[data-loot-tip]")));
 root.addEventListener("pointerout",e=>{if(hover&&!hover.contains(e.relatedTarget))hide();});
 root.addEventListener("focusin",e=>begin(e.target.closest("[data-loot-tip]"),0));
 root.addEventListener("focusout",e=>{if(hover&&!hover.contains(e.relatedTarget))hide();});
 root.addEventListener("pointerdown",hide);root.addEventListener("scroll",hide,true);root.addEventListener("close",hide,{once:true});window.addEventListener("resize",hide);
 root.addEventListener("close",()=>window.removeEventListener("resize",hide),{once:true});
 return hide;
}
