import {rearmField,save,damage,secondaryEffect,fallDice,lowering} from "./trap-effects.mjs";
import {supplies} from "./trap-reload.mjs";
import {distance,crosses} from "./tripwire-rules.mjs";
import {inventorySupplyAvailable} from "./inventory-storage.mjs";

export function squareEnd(a,p){
 const size=Math.max(Math.abs(p.x-a.x),Math.abs(p.y-a.y));
 return {x:a.x+(p.x<a.x?-size:size),y:a.y+(p.y<a.y?-size:size)};
}
export function inside({a,b},p){
 return p.x>=a.x&&p.x<b.x&&p.y>=a.y&&p.y<b.y;
}
// Clip a walking segment against the open interior. Grazing a corner is safe.
export function crossesPit(w,p,q){
 let enter=0,leave=1;
 for(const axis of ["x","y"]){
  const d=q[axis]-p[axis];
  if(!d){
   if(p[axis]<=w.a[axis]||p[axis]>=w.b[axis])return false;
   continue;
  }
  const a=(w.a[axis]-p[axis])/d,b=(w.b[axis]-p[axis])/d;
  enter=Math.max(enter,Math.min(a,b));
  leave=Math.min(leave,Math.max(a,b));
 }
 return enter<leave;
}
export function rimDistance({a,b},p){
 return Math.hypot(Math.max(0,a.x-p.x,p.x-b.x),Math.max(0,a.y-p.y,p.y-b.y));
}
export function pathNearPit(w,path,range){
 const {a,b}=w,corners=[a,{x:b.x,y:a.y},b,{x:a.x,y:b.y}];
 return path.some((p,i)=>{
  if(rimDistance(w,p)<=range)return true;
  if(!i)return false;
  const prev=path[i-1];
  return corners.some((corner,j)=>distance(corner,prev,p)<=range||
   crosses(prev,p,{a:corner,b:corners[(j+1)%4]}));
 });
}
export function pitAppearance(w){
 const open=w.state==="open";
 return {hidden:!open,elevation:Math.max(0,w.surface??0),"texture.src":"modules/the-system/assets/pit-"+(open?w.bottom+".png":"cover.svg")};
}
export function canFly(t){
 const fly=t.actor?.system?.attributes?.movement?.fly;
 return Number(fly?.value??fly)>0;
}
export function coverMaterials(actor){
 const items=Array.from(actor.items).filter(i=>Number(i.system?.quantity??1)>0);
 const shovel=items.find(i=>(i.system?.identifier==="shovel"||/\bshovel\b/i.test(i.name))&&inventorySupplyAvailable(i));
 const wood=items.find(i=>{
  const f=i.flags?.["the-system"];
  return (f?.material==="wood"||f?.materialDefinition?.baseId==="wood"||/^wood$/i.test(i.name))&&inventorySupplyAvailable(i);
 });
 return {shovel,wood};
}
export function rimPosition(w,t,path=[]){
 const size=t.parent.grid.size,dx=t.width*size/2,dy=t.height*size/2;
 let p=path.at(-1)??{x:t.x+dx,y:t.y+dy};
 let edge;
 for(let i=path.length-2;i>=0;i--){
  const q=path[i];
  if(inside(w,q)){p=q;continue;}
  const candidates=[];
  if(q.x<w.a.x||q.x>=w.b.x)candidates.push([(q.x<w.a.x?w.a.x-p.x:w.b.x-p.x)/(q.x-p.x),q.x<w.a.x?"left":"right"]);
  if(q.y<w.a.y||q.y>=w.b.y)candidates.push([(q.y<w.a.y?w.a.y-p.y:w.b.y-p.y)/(q.y-p.y),q.y<w.a.y?"top":"bottom"]);
  const [f,side]=candidates.sort((a,b)=>a[0]-b[0])[0];
  p={x:p.x+(q.x-p.x)*f,y:p.y+(q.y-p.y)*f};edge=side;break;
 }
 edge??=Object.entries({left:p.x-w.a.x,right:w.b.x-p.x,top:p.y-w.a.y,bottom:w.b.y-p.y}).sort((a,b)=>a[1]-b[1])[0][0];
 const x=edge==="left"?w.a.x-2*dx:edge==="right"?w.b.x:p.x-dx;
 const y=edge==="top"?w.a.y-2*dy:edge==="bottom"?w.b.y:p.y-dy;
 return {x:Math.round(x),y:Math.round(y)};
}
export async function leavePit(w,t,path){
 lowering.add(t);
 try{
  if(!await t.update(rimPosition(w,t,path),{systemRope:true,animate:false}))throw Error("Could not move token to the rim.");
  w.victims=w.victims.filter(v=>v.id!==t.id);
 }finally{lowering.delete(t);}
}
export async function escapePit(w,t,action,choose){
 if(!w.victims.some(v=>v.id===t.id))return false;
 if(action==="fly"){
  if(!canFly(t))return false;
 }else{
  if(w.depth>10||!["str","dex"].includes(action))return false;
  const flavor="Climb out - "+(action==="str"?"Strength":"Dexterity")+" check DC 10";
  const mode=await choose(t,flavor,false);
  const rolls=await t.actor.rollAbilityCheck({ability:action,...mode},{configure:false},{data:{speaker:ChatMessage.getSpeaker({token:t}),flavor}});
  if(!((Array.isArray(rolls)?rolls[0]:rolls)?.total>=10))return false;
 }
 await leavePit(w,t);
 return true;
}
export async function restorePits(s,pits){
 for(const w of pits){
  if(w.kind!=="pit")continue;
  const tile=s.tiles.get(w.id),appearance=pitAppearance(w);
  const legacy=w.pitOrigin!=="center";
  if(legacy||tile.elevation!==appearance.elevation||tile.hidden!==appearance.hidden||tile.texture?.src!==appearance["texture.src"]){
   const patch={_id:w.id,...appearance};
   if(legacy)Object.assign(patch,{x:(w.a.x+w.b.x)/2,y:(w.a.y+w.b.y)/2,
    anchorX:0.5,anchorY:0.5,"texture.anchorX":0.5,"texture.anchorY":0.5,"flags.the-system.tripwire.pitOrigin":"center"});
   await s.updateEmbeddedDocuments("Tile",[patch]);
  }
  if(w.state!=="open")continue;
  for(const v of w.victims){
   const t=s.tokens.get(v.id);
   if(!t||t.elevation!==v.base-w.depth)continue;
   lowering.add(t);
   try{await t.update({elevation:Math.max(0,v.base)},{systemRope:true,animate:false});}finally{lowering.delete(t);}
  }
 }
}
export function canAssist(w,t,p){
 const s=t.parent;
 return w.state==="open"&&!inside(w,p)&&rimDistance(w,p)*s.grid.distance/s.grid.size<=5&&
  !!supplies(t.actor,{}).rope;
}
export async function climb(w,t,helper,p){
 const entry=w.victims.find(v=>v.id===t.id);
 if(!entry||!canAssist(w,helper,p)||helper.actor.id===t.actor.id)return false;
 const size=t.parent.grid.size,dx=t.width*size/2,dy=t.height*size/2;
 let x=p.x<w.a.x?w.a.x-dx:p.x>=w.b.x?w.b.x+dx:p.x;
 let y=p.y<w.a.y?w.a.y-dy:p.y>=w.b.y?w.b.y+dy:p.y;
 if(Math.abs(x-p.x)<dx+helper.width*size/2&&Math.abs(y-p.y)<dy+helper.height*size/2){
  if(x<w.a.x||x>=w.b.x)y+=((y<(w.a.y+w.b.y)/2)?1:-1)*(dy+helper.height*size/2);
  else x+=((x<(w.a.x+w.b.x)/2)?1:-1)*(dx+helper.width*size/2);
 }
 lowering.add(t);
 try{
  if(!await t.update({x:Math.round(x-dx),y:Math.round(y-dy)},{systemRope:true,animate:false}))return false;
  w.victims=w.victims.filter(v=>v.id!==t.id);
  return true;
 }finally{lowering.delete(t);}
}
export async function fallInto(w,t,choose,path){
 if(await save(t,"dex",w.saveDC,"Pitfall",choose)){
  await leavePit(w,t,path);return " avoided the fall.";
 }
 const base=Number(t.elevation??0);
 w.victims.push({id:t.id,base});
 const dice=fallDice(w.depth);
 if(dice){
  await damage(t,dice+"d6","bludgeoning","Pitfall");
  await t.actor.toggleStatusEffect("prone",{active:true});
 }
 if(w.bottom!=="empty"){
  const spikes=w.bottom==="spikes",label=spikes?"Pit spikes":"Snake bite";
  const formula=spikes?Math.max(1,dice)+"d"+w.spikeDie:w.bite;
  await damage(t,formula,"piercing",label);
  await secondaryEffect(w,t,label,choose);
 }
 return " fell "+w.depth+" ft.";
}
export function pitForm(v,field,esc){
 const num=(label,k,d)=>field(label,'<input type="number" name="'+k+'" min="1" required value="'+Number(v[k]??d)+'">');
 const select=(label,k,opts,d)=>field(label,'<select name="'+k+'">'+Object.entries(opts).map(([id,name])=>'<option value="'+id+'" '+(String(v[k]??d)===id?"selected":"")+'>'+name+'</option>').join("")+'</select>');
 const input=(label,k,d)=>field(label,'<input name="'+k+'" value="'+esc(v[k]??d)+'">');
 return '<div style="max-height:60vh;overflow:auto;padding-right:8px">'+input("Name","name","Pitfall")+
  num("Passive range (ft)","passiveRange",15)+num("Passive Perception DC","passiveDC",15)+
  num("Active range (ft)","activeRange",15)+num("Perception / Investigation DC","activeDC",15)+
  num("Dexterity save DC","saveDC",13)+num("Depth (ft)","depth",10)+num("Cover Survival DC","coverDC",15)+rearmField(v,field)+
  select("Bottom","bottom",{empty:"Empty",spikes:"Spikes",snakes:"Snakes"},"empty")+
  '<div data-hazard><div data-spikes>'+select("Piercing per 10 ft (min. 1 die)","spikeDie",{4:"1d4",6:"1d6",8:"1d8",10:"1d10",12:"1d12"},6)+'</div>'+
  '<div data-snakes>'+input("Bite damage","bite","1d4")+'</div>'+
  select("On impact","condition",{none:"None",poisoned:"Poisoned",bleeding:"Bleeding",blinded:"Blinded",stunned:"Stunned"},"none")+
  '<div data-effect>'+select("Effect save","resist",{none:"No save",str:"Strength",dex:"Dexterity",con:"Constitution",int:"Intelligence",wis:"Wisdom",cha:"Charisma"},"con")+
  num("Effect DC","effectDC",12)+input("Extra damage on effect","extra","")+'</div></div></div>';
}
export function bindPit(_e,app){
 const q=k=>app.element.querySelector(k),bottom=q('[name="bottom"]'),condition=q('[name="condition"]');
 function show(){
  q("[data-hazard]").hidden=bottom.value==="empty";
  q("[data-spikes]").hidden=bottom.value!=="spikes";
  q("[data-snakes]").hidden=bottom.value!=="snakes";
  q("[data-effect]").hidden=condition.value==="none";
 }
 bottom.onchange=()=>{condition.value=bottom.value==="snakes"?"poisoned":"none";show();};
 condition.onchange=show;show();
}
export function readPit(f){
 const out={kind:"pit",autoRearm:f.has("autoRearm"),damageType:"piercing"};
 for(const k of ["depth","passiveRange","passiveDC","activeRange","activeDC","saveDC","effectDC","spikeDie","coverDC"])out[k]=Math.max(1,Number(f.get(k))||1);
 for(const k of ["name","bottom","condition","resist","bite","extra"])out[k]=String(f.get(k)??"").trim();
 out.name||="Pitfall";
 for(const value of [out.bite,out.extra])if(value&&!Roll.validate(value))throw Error("Invalid damage formula.");
 return out;
}
