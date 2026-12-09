// All lure travel is measured in map grid units, independent of zoom.
export const FLY_RADIUS=1.15,FLY_SWEEP=1.4;
export function flyFlight(elapsed,grid){
 const phase=Math.max(0,elapsed)/420;
 const radius=FLY_RADIUS*grid*(.96+.04*Math.cos(phase*3));
 return {x:radius*Math.sin(phase),y:radius*Math.cos(phase),lift:grid*(.08+.27*Math.pow(Math.sin(phase*1.5),2)),sweep:FLY_SWEEP*Math.sin(phase*1.5),phase};
}
export function flyLanding(center,elapsed,grid,bounds=null){
 const flight=flyFlight(elapsed,grid),p={x:center.x+flight.x,y:center.y+flight.y};
 if(bounds&&bounds.right>bounds.left&&bounds.bottom>bounds.top){
  p.x=Math.max(bounds.left,Math.min(bounds.right,p.x));
  p.y=Math.max(bounds.top,Math.min(bounds.bottom,p.y));
 }
 return p;
}
export function flySearching(entry){return entry.ability==="dex"&&!entry.hookPoint&&(entry.mode==="cast"||entry.mode==="line");}
export function validFlyLanding(center,point,grid){return Number.isFinite(point?.x)&&Number.isFinite(point?.y)&&Math.hypot(point.x-center.x,point.y-center.y)<=FLY_RADIUS*grid+1e-6;}
