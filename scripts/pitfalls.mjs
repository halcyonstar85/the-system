import {save,damage,secondaryEffect,fallDice,lowering} from "./trap-effects.mjs";
import {supplies} from "./trap-reload.mjs";
import {distance,crosses} from "./tripwire-rules.mjs";

export function squareEnd(a,p){
 const size=Math.max(Math.abs(p.x-a.x),Math.abs(p.y-a.y));
 return {x:a.x+(p.x<a.x?-size:size),y:a.y+(p.y<a.y?-size:size)};
}
export function inside({a,b},p){
 return p.x>=a.x&&p.x<b.x&&p.y>=a.y&&p.y<b.y;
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
 return {hidden:!open,elevation:(w.surface??0)-(open?w.depth+1:0),"texture.src":"modules/the-system/assets/pit-"+(open?w.bottom+".png":"cover.svg")};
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
  if(!await t.update({x:Math.round(x-dx),y:Math.round(y-dy),elevation:entry.base},{systemRope:true,animate:false}))return false;
  w.victims=w.victims.filter(v=>v.id!==t.id);
  return true;
 }finally{lowering.delete(t);}
}
export async function fallInto(w,t,choose){
 if(await save(t,"dex",w.saveDC,"Pitfall",choose))return " avoided the fall.";
 const base=Number(t.elevation??0);
 if(!await t.update({elevation:base-w.depth}))throw Error("Could not set pit elevation.");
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
  num("Dexterity save DC","saveDC",13)+num("Depth (ft)","depth",10)+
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
 const out={kind:"pit",damageType:"piercing"};
 for(const k of ["depth","passiveRange","passiveDC","activeRange","activeDC","saveDC","effectDC","spikeDie"])out[k]=Math.max(1,Number(f.get(k))||1);
 for(const k of ["name","bottom","condition","resist","bite","extra"])out[k]=String(f.get(k)??"").trim();
 out.name||="Pitfall";
 for(const value of [out.bite,out.extra])if(value&&!Roll.validate(value))throw Error("Invalid damage formula.");
 return out;
}
