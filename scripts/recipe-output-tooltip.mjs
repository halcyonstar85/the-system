import {normalizeRarity,RARITY_COLORS} from "./item-rarity-frame.mjs";
const cap=s=>String(s??"").replace(/^./,c=>c.toUpperCase());
export function installRecipeOutputTips(root,resolveOutput){
 let hover=null,timer=0,serial=0,tip=null;
 const cache=new Map();
 function hide(){clearTimeout(timer);serial++;hover=null;tip?.remove();tip=null;}
 function place(node,el){
  const r=node.getBoundingClientRect(),t=el.getBoundingClientRect(),pad=6,{innerWidth,innerHeight}=node.ownerDocument.defaultView;
  const left=r.right+t.width+8<=innerWidth?r.right+8:r.left>=t.width+8?r.left-t.width-8:Math.max(pad,Math.min(innerWidth-t.width-pad,r.left));
  const top=r.right+t.width+8>innerWidth&&r.left<t.width+8&&r.bottom+t.height+8<=innerHeight?r.bottom+8:r.top;
  el.style.left=Math.max(pad,Math.min(innerWidth-t.width-pad,left))+"px";el.style.top=Math.max(pad,Math.min(innerHeight-t.height-pad,top))+"px";
 }
 function text(parent,tag,value,cls=""){const n=document.createElement(tag);if(cls)n.className=cls;n.textContent=value??"";parent.append(n);return n;}
 function show(node,output){
  tip?.remove();const el=document.createElement("aside");el.className="ccs-item-tooltip ts-recipe-output-tooltip";el.setAttribute("role","tooltip");
  const head=document.createElement("div");head.className="ts-recipe-tip-head";el.append(head);
  const rarity=normalizeRarity(output.rarity)||"common",img=document.createElement("img");img.src=output.img||"icons/svg/item-bag.svg";img.alt="";img.dataset.tsRarity=rarity;head.append(img);
  const h=document.createElement("div");head.append(h);text(h,"strong",output.name+(output.quantity>1?" ×"+output.quantity:"")).style.color=RARITY_COLORS[rarity];text(h,"small",[cap(output.type),output.material?null:cap(rarity)].filter(Boolean).join(" · "));
  if(output.material){const body=document.createElement("div");body.innerHTML=output.material;el.append(body);}
  else{
   if(output.stats?.length)text(el,"div",output.stats.join(" · "),"ts-recipe-tip-stats");
   const parsed=new DOMParser().parseFromString(String(output.description??""),"text/html");parsed.querySelectorAll(".secret,script,style,iframe,object,template").forEach(n=>n.remove());parsed.querySelectorAll("br").forEach(n=>n.replaceWith("\n"));parsed.querySelectorAll("p,li,tr,h1,h2,h3,h4").forEach(n=>n.append("\n"));
   const description=parsed.body.textContent.trim();if(description)text(el,"div",description,"ccs-tip-description");else if(!output.stats?.length)text(el,"div","No item description available.");
   if(output.variable)text(el,"small","Base result · bonuses vary with ingredients and crafting quality.","ts-recipe-tip-note");
  }
  root.append(el);tip=el;place(node,el);
 }
 async function load(node,token){
  if(token!==serial||!node.isConnected)return;
  const id=node.dataset.recipeOutput;
  try{
   // Cache only for the lifetime of this render. The next render clears the cache.
   let promise=cache.get(id);if(!promise){promise=Promise.resolve(resolveOutput(id));cache.set(id,promise);}
   const result=await promise;if(token!==serial||!node.isConnected||hover!==node)return;if(result)show(node,result);
  }catch(err){cache.delete(id);if(token!==serial||!node.isConnected||hover!==node)return;show(node,{name:node.querySelector("h4")?.textContent??"Recipe output",img:node.querySelector("img")?.src,rarity:node.querySelector("img")?.dataset.tsRarity,type:"Output",description:"Item preview unavailable."});}
 }
 function begin(node,delay=300){if(!node||hover===node)return;hide();hover=node;const token=serial;timer=setTimeout(()=>load(node,token),delay);}
 root.addEventListener("pointerover",e=>begin(e.target.closest("[data-recipe-output]")));
 root.addEventListener("pointerout",e=>{if(hover&&!hover.contains(e.relatedTarget))hide();});
 root.addEventListener("focusin",e=>begin(e.target.closest("[data-recipe-output]"),0));
 root.addEventListener("focusout",e=>{if(hover&&!hover.contains(e.relatedTarget))hide();});
 root.addEventListener("pointerdown",hide);root.addEventListener("scroll",hide,true);root.addEventListener("dragstart",hide);
 const observer=new MutationObserver(()=>{if(hover&&!root.contains(hover)){hide();cache.clear();}else if(!hover)cache.clear();});
 observer.observe(root,{childList:true});
}
