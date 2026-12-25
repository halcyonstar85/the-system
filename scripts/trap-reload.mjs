import {inventorySupplyAvailable} from "./inventory-storage.mjs";

export const canReload=w=>!!w.reloadable&&["triggered","disarmed"].includes(w.state);
const kits={none:"None",tinker:"Tinker's tools",thief:"Thieves' tools",custom:"Other kit"};
export const kitName=w=>w.reloadTool==="custom"?w.reloadKit:kits[w.reloadTool]??"None";
export function skillName(id){
 const key=globalThis.CONFIG?.DND5E?.skills?.[id]?.label;
 return key?game.i18n.localize(key):"Survival";
}
export function reloadFields(v,field,esc){
 const skills=Object.keys(globalThis.CONFIG?.DND5E?.skills??{sur:{}});
 const options=(values,selected)=>Object.entries(values).map(([id,label])=>'<option value="'+esc(id)+'" '+(id===selected?"selected":"")+'>'+esc(label)+'</option>').join("");
 return field("Reloadable",'<input type="checkbox" name="reloadable" '+(v.reloadable?"checked":"")+'>')+
  '<div data-reload '+(v.reloadable?"":"hidden")+'>'+
  field("Reload skill",'<select name="reloadSkill">'+options(Object.fromEntries(skills.map(k=>[k,skillName(k)])),v.reloadSkill??"sur")+'</select>')+
  field("Reload DC",'<input type="number" min="1" name="reloadDC" value="'+Number(v.reloadDC??15)+'">')+
  field("Required tools",'<select name="reloadTool">'+options(kits,v.reloadTool??"none")+'</select>')+
  '<div data-kit>'+field("Kit item name",'<input name="reloadKit" type="text" value="'+esc(v.reloadKit??"")+'">')+'</div>'+
  '<p>Success consumes 50 ft of rope. Tools are retained.</p></div>';
}
export function bindReload(root){
 const box=root.querySelector('[name="reloadable"]'),tool=root.querySelector('[name="reloadTool"]');
 if(!box?.addEventListener)return;
 function sync(){
  root.querySelector("[data-reload]").hidden=!box.checked;
  root.querySelector("[data-kit]").hidden=tool.value!=="custom";
  root.querySelector('[name="reloadKit"]').required=box.checked&&tool.value==="custom";
 }
 box.addEventListener("change",sync);tool.addEventListener("change",sync);sync();
}
export function reloadSettings(f){
 return {reloadable:f.has("reloadable"),reloadSkill:f.get("reloadSkill")||"sur",reloadDC:Math.max(1,Number(f.get("reloadDC"))||15),
  reloadTool:f.get("reloadTool")||"none",reloadKit:String(f.get("reloadKit")??"").trim()};
}
const normal=s=>String(s??"").toLowerCase().replace(/['\u2019]/g,"").replace(/[^a-z0-9]+/g," ").trim();
export function supplies(actor,w,available=inventorySupplyAvailable){
 const items=Array.from(actor.items).filter(i=>Number(i.system?.quantity??1)>0);
 const rope=items.find(i=>!["spell","feat"].includes(i.type)&&/^(?:(?:hempen|silk) )?rope(?: hempen| silk)?(?: 50 ?(?:ft|feet|foot)| 50)?$/.test(normal(i.name))&&available(i));
 if(!rope)return {error:"You need an accessible 50 ft coil of rope."};
 if(w.reloadTool&&w.reloadTool!=="none"){
  const tool=items.find(i=>{
   const name=normal(i.name);
   if(w.reloadTool==="custom")return i!==rope&&name===normal(w.reloadKit)&&available(i);
   const match=w.reloadTool==="thief"?/^thieves (tools|kit)$/:/^tinkers? (tools|kit)$/;
   return (i.system?.type?.baseItem===w.reloadTool||match.test(name))&&available(i);
  });
  if(!tool)return {error:"Required tools: "+kitName(w)};
 }
 return {rope};
}
export async function spendRope(rope){
 const quantity=Number(rope.system.quantity??1);
 if(quantity>1){
  if(!await rope.update({"system.quantity":quantity-1}))throw Error("Rope could not be consumed.");
  return ()=>rope.update({"system.quantity":quantity});
 }
 const actor=rope.parent,data=rope.toObject();
 if(!await rope.delete())throw Error("Rope could not be consumed.");
 return ()=>actor.createEmbeddedDocuments("Item",[data],{keepId:true});
}
