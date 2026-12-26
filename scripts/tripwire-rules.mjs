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

export function tileData(w,level){
 const {a,b,id,...config}=w;
 if(w.kind==="plate"){
  return {name:w.name,x:(a.x+b.x)/2,y:(a.y+b.y)/2,width:b.x-a.x,height:b.y-a.y,
   rotation:0,anchorX:.5,anchorY:.5,hidden:true,locked:true,
   ...(level?.id?{levels:[level.id],elevation:level.elevation?.bottom??0}:{}),
   texture:{src:"modules/the-system/assets/pit-cover.svg"},flags:{"the-system":{tripwire:config}}};
 }
 if(w.kind==="pit"){
  const size=Math.round(Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y)));
  return {name:w.name,x:Math.round(Math.min(a.x,b.x))+size/2,y:Math.round(Math.min(a.y,b.y))+size/2,width:size,height:size,
   rotation:0,anchorX:0.5,anchorY:0.5,hidden:true,locked:true,
   ...(level?.id?{levels:[level.id],elevation:Number.isFinite(level.elevation?.bottom)?level.elevation.bottom:0}:{}),
   texture:{src:"modules/the-system/assets/pit-cover.svg",anchorX:0.5,anchorY:0.5},flags:{"the-system":{tripwire:{...config,pitOrigin:"center",victims:[],surface:Number.isFinite(level?.elevation?.bottom)?level.elevation.bottom:0}}}};
 }
 const angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
 return {name:w.name,x:Math.round((a.x+b.x)/2),y:Math.round((a.y+b.y)/2),
  anchorX:0.5,anchorY:0.5,width:Math.round(Math.hypot(b.x-a.x,b.y-a.y)),height:5,
  rotation:(angle+360)%360,locked:true,hidden:true,
  ...(level?.id?{levels:[level.id],elevation:Number.isFinite(level.elevation?.bottom)?level.elevation.bottom:0}:{}),
  texture:{src:"modules/the-system/assets/tripwire.svg"},
  flags:{"the-system":{tripwire:{...config,source:id}}}};
}
export function wireFromTile(tile){
 const cfg=tile.flags?.["the-system"]?.tripwire;
 if(!cfg)return null;
 if(cfg.kind==="pit"||cfg.kind==="plate"){
  // Legacy traps stored the outline's top-left at the artwork's center.
  const offset=cfg.kind==="plate"||cfg.pitOrigin==="center"?0.5:0;
  const x=tile.x-tile.width*offset,y=tile.y-tile.height*offset;
  return {...cfg,id:tile.id,a:{x,y},b:{x:x+tile.width,y:y+tile.height}};
 }
 const r=tile.rotation*Math.PI/180,dx=tile.width*Math.cos(r),dy=tile.width*Math.sin(r);
 const a={x:tile.x-dx/2,y:tile.y-dy/2};
 return {...cfg,id:tile.id,a,b:{x:a.x+dx,y:a.y+dy}};
}
