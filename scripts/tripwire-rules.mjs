export function distance(p,a,b){
 const dx=b.x-a.x,dy=b.y-a.y;
 const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
 return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
}
export function crosses(p,q,{a,b}){
 const dx=q.x-p.x,dy=q.y-p.y,ex=b.x-a.x,ey=b.y-a.y;
 const det=dx*ey-dy*ex;
 if(!det)return false;
 const t=((a.x-p.x)*ey-(a.y-p.y)*ex)/det;
 const u=((a.x-p.x)*dy-(a.y-p.y)*dx)/det;
 // Approaching the anchor is safe. A step ending on the wire trips it.
 return t>0&&t<=1&&u>0&&u<1;
}
export function inspectPath(wire,path,units,passive){
 let near=Infinity;
 for(let i=0;i<path.length;i++){
  const q=path[i],p=path[i-1]??q;
  if(crosses(p,q,wire))return "triggered";
  near=Math.min(near,distance(q,wire.a,wire.b),distance(wire.a,p,q),distance(wire.b,p,q));
 }
 return near*units<=wire.passiveRange&&passive>=wire.passiveDC?"found":null;
}
export function detects(wire,point,units,skill,total){
 return ["prc","inv"].includes(skill)&&Number.isFinite(total)&&total>=wire.activeDC&&
  distance(point,wire.a,wire.b)*units<=wire.activeRange;
}
export function outcome(wire,method,total){
 if(!Number.isFinite(total)||!(wire.magic?["arcana","dispel"]:["tools"]).includes(method))return null;
 if(total>=(method==="dispel"?wire.dispelDC:wire.disarmDC))return "disarmed";
 return wire.onFail?"triggered":"failed";
}
