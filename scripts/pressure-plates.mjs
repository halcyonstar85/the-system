import {distance} from "./tripwire-rules.mjs";
import {autoRearms,save,damage,secondaryEffect,plateKinds} from "./trap-effects.mjs";

export function cell(p,size,origin){
 return {x:origin.x+Math.floor((p.x-origin.x)/size)*size,y:origin.y+Math.floor((p.y-origin.y)/size)*size};
}
export function bounds(a,b,size){
 return {a:{x:Math.min(a.x,b.x),y:Math.min(a.y,b.y)},b:{x:Math.max(a.x,b.x)+size,y:Math.max(a.y,b.y)+size}};
}
export const contains=(w,p)=>p.x>=w.a.x&&p.x<w.b.x&&p.y>=w.a.y&&p.y<w.b.y;
export function togglePlate(w,p){
 if(!contains(w,p))return;
 const x=p.x-w.a.x,y=p.y-w.a.y,i=w.plates.findIndex(q=>q.x===x&&q.y===y);
 if(i<0)w.plates.push({x,y});
 else w.plates.splice(i,1);
}
export const centers=w=>w.plates.map(p=>({x:w.a.x+p.x+w.size/2,y:w.a.y+p.y+w.size/2}));
export const boxPoint=w=>w.controlBox&&({x:w.a.x+w.controlBox.x,y:w.a.y+w.controlBox.y});
export function canReachControl(w,p,radius){
 const box=boxPoint(w);
 return box?Math.hypot(p.x-box.x,p.y-box.y)<=radius+1e-6:nearPlate(w,[p],radius);
}
export function nearPlate(w,path,radius){
 const points=centers(w);
 if(w.controlBox)points.push(boxPoint(w));
 return points.some(c=>path.some((p,i)=>distance(c,path[i-1]??p,p)<=radius+1e-6));
}
// Clip each leg to the square. A corner graze has zero length.
function enters(a,b,box){
 if(contains(box,a))return false;
 if(contains(box,b))return true;
 let start=0,end=1;
 for(const k of ["x","y"]){
  const d=b[k]-a[k];
  if(!d){if(a[k]<box.a[k]||a[k]>=box.b[k])return false;continue;}
  const t=(box.a[k]-a[k])/d,u=(box.b[k]-a[k])/d;
  start=Math.max(start,Math.min(t,u));end=Math.min(end,Math.max(t,u));
 }
 return end>start;
}
export function entries(w,path){
 let count=0;
 for(const p of w.plates){
  const a={x:w.a.x+p.x,y:w.a.y+p.y},box=bounds(a,a,w.size);
  for(let i=1;i<path.length;i++)if(enters(path[i-1],path[i],box)){
   if(!autoRearms(w))return 1;
   count++;
  }
 }
 return count;
}
export async function volley(w,targets,choose,report){
 const label=plateKinds[w.payload],results=[];
 for(const t of targets){
  try{
   if(await save(t,w.save,w.saveDC,label,choose)){results.push(t.name+" avoided");continue;}
   await damage(t,w.damage,w.damageType,label);
   await secondaryEffect(w,t,label,choose);
   results.push(t.name+" hit");
  }catch(error){report(error);results.push(t.name+" needs manual resolution");}
 }
 return results.join(", ");
}

export function paintPlates(layer,w,map,click,pulse){
 const a=map(w.a),b=map(w.b),size=Math.abs(map({x:w.a.x+w.size,y:w.a.y}).x-a.x);
 const color=w.state==="triggered"?"#ff7059":w.state==="disarmed"?"#64ddb2":"#ffcb52";
 const group=document.createElementNS(layer.namespaceURI,"g");
 group.innerHTML='<rect x="'+a.x+'" y="'+a.y+'" width="'+(b.x-a.x)+'" height="'+(b.y-a.y)+'" fill="'+color+'" fill-opacity=".06" stroke="'+color+'" stroke-width="2" stroke-dasharray="7 5"/>';
 for(const c of centers(w)){
  const p=map(c),g=document.createElementNS(layer.namespaceURI,"g");
  g.setAttribute("transform","translate("+p.x+" "+p.y+")");
  const r=size*.44;
  g.innerHTML='<rect x="'+(-r)+'" y="'+(-r)+'" width="'+2*r+'" height="'+2*r+'" rx="4" fill="#18202e" fill-opacity=".45" stroke="'+color+'" stroke-width="2"/>'+
   '<g><path d="M0 -15L14 11H-14Z" fill="'+color+'" stroke="#111" stroke-width="2"/><path d="M0 -7V3M0 5V8" stroke="#111" stroke-width="3"/></g>';
  const icon=g.lastElementChild;
  if(click&&!w.controlBox){
   icon.style.cssText="pointer-events:all;cursor:pointer";
   icon.addEventListener("click",e=>{e.stopPropagation();click();});
  }
  pulse?.(icon);
  group.append(g);
 }
 if(w.controlBox){
  const p=map(boxPoint(w)),box=document.createElementNS(layer.namespaceURI,"g");
  box.setAttribute("transform","translate("+p.x+" "+p.y+")");
  box.innerHTML='<title>Pressure plate control box</title><rect x="-17" y="-17" width="34" height="34" rx="5" fill="#102333" stroke="'+color+'" stroke-width="2"/>'+
   '<g fill="'+color+'">'+Array.from({length:8},(_,i)=>'<rect x="-2" y="-13" width="4" height="7" transform="rotate('+i*45+')"/>').join("")+
   '<circle r="10"/></g><circle r="5" fill="#102333"/>';
  if(click){
   box.style.cssText="pointer-events:all;cursor:pointer";
   box.addEventListener("click",e=>{e.stopPropagation();click();});
  }
  group.append(box);
 }
 layer.append(group);
}

export function animatePlates(w,map){
 const a=map(w.a),b=map(w.b);
 if(!a||!b)return;
 const width=b.x-a.x,height=b.y-a.y,vertical=width>height;
 const box=document.createElement("div");
 box.style.cssText="position:fixed;pointer-events:none;overflow:hidden;z-index:51;left:"+a.x+"px;top:"+a.y+"px;width:"+width+"px;height:"+height+"px";
 document.body.append(box);
 const blade=w.payload==="blades",rock=w.payload==="debris";
 const count=blade?1:Math.min(60,Math.ceil(width*height/2500)+4);
 for(let i=0;i<count;i++){
  const piece=document.createElement("div");
  const across=i%2?1:-1;
  piece.style.cssText="position:absolute;filter:drop-shadow(2px 3px 2px #0009);";
  if(blade){
   piece.style.cssText+="inset:0";
   piece.innerHTML='<svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="'+(vertical?"M0 40 Q50 75 100 40 Q50 57 0 40":"M40 0 Q75 50 40 100 Q57 50 40 0")+'" stroke="#f5fcff" fill="#72869a"/></svg>';
  }else{
   piece.style.cssText+="left:"+Math.random()*100+"%;top:"+Math.random()*100+"%;";
   piece.style.cssText+=rock?"width:26px;height:23px;background:linear-gradient(140deg,#b39976,#40382c);clip-path:polygon(20% 0,90% 10%,100% 75%,40% 100%,0 60%)":"width:36px;height:5px;background:linear-gradient(90deg,#80ed48,#573425,#efffff);clip-path:polygon(0 0,100% 50%,0 100%)";
  }
  box.append(piece);
  const shift=n=>"translate"+(vertical?"Y":"X")+"("+(n*(vertical?height:width))+"px)";
  const rot=" rotate("+((vertical?90:0)+(across<0?180:0))+"deg)";
  piece.animate(rock?[{transform:"translateY(-180px) rotate(0deg)"},{transform:"translateY(0) rotate(210deg)",offset:.8},{opacity:0}]:
   (blade?[-.65,.65]:[-across,across]).map(n=>({transform:shift(n)+(blade?"":rot)})),
   {duration:blade?950:rock?780:510,delay:blade?0:Math.random()*300,easing:rock?"ease-in":"ease-in-out",fill:"both"});
 }
 setTimeout(()=>box.remove(),1150);
}
