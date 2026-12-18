export function renderItemTooltip({item,visible,title,activity,desc,doc=document}){
 const tooltip=doc.createElement("aside");
 tooltip.className="ccs-item-tooltip";
 tooltip.setAttribute("role","tooltip");
 const heading=doc.createElement("strong");
 heading.textContent=title+(activity?.name&&activity.name!==title?" — "+activity.name:"");
 tooltip.append(heading);
 const meta=[item?.type,visible?item?.system?.rarity:null,activity?.activation?.type].filter(Boolean);
 if(meta.length){
  const text=doc.createElement("small");
  text.textContent=meta.join(" · ");
  tooltip.append(text);
 }
 if(desc){
  const parsed=new DOMParser().parseFromString(String(desc),"text/html");
  parsed.querySelectorAll(".secret,script,style").forEach(node=>node.remove());
  const text=doc.createElement("div");
  text.className="ccs-tip-description";
  text.textContent=parsed.body.textContent.trim();
  if(text.textContent)tooltip.append(text);
 }
 return tooltip;
}
export function placeItemTooltip(tooltip,anchor){
 const target=anchor.getBoundingClientRect(), box=tooltip.getBoundingClientRect();
 const {innerWidth,innerHeight}=anchor.ownerDocument.defaultView;
 const left=target.right+box.width+8>innerWidth&&target.left>box.width+8?target.left-box.width-8:target.right+8;
 tooltip.style.left=Math.max(6,Math.min(innerWidth-box.width-6,left))+"px";
 tooltip.style.top=Math.max(6,Math.min(innerHeight-box.height-6,target.top))+"px";
}
