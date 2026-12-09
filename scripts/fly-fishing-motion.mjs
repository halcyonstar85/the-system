// Smooth continuous false casts in caster-relative map coordinates.
export const FLY_RADIUS=1.15,FLY_SWEEP=1.4;
export function flyFlight(elapsed,grid,heading={x:1,y:0}){
 const phase=Math.max(0,elapsed)/540;
 const length=Math.hypot(heading.x,heading.y);
 const ux=length?heading.x/length:1,uy=length?heading.y/length:0;
 // Continuous false casts: a broad lateral sweep with gentle varying depth.
 // The sweep and lateral lure displacement share exactly the same phase.
 const stroke=Math.sin(phase+.16*Math.sin(phase*.67));
 const lateral=1.05*stroke,forward=.44*Math.sin(phase*2+.45)+.12*Math.sin(phase*.63);
 const lift=.085+.16*Math.pow(Math.cos(phase),2);
 return {x:grid*(ux*forward-uy*lateral),y:grid*(uy*forward+ux*lateral),lift:grid*lift,sweep:FLY_SWEEP*stroke,phase,stroke};
}
export function flyLanding(center,elapsed,grid,bounds=null,heading={x:1,y:0},flight=null){
 const f=flight??flyFlight(elapsed,grid,heading),p={x:center.x+f.x,y:center.y+f.y};
 if(bounds&&bounds.right>bounds.left&&bounds.bottom>bounds.top){
  p.x=Math.max(bounds.left,Math.min(bounds.right,p.x));
  p.y=Math.max(bounds.top,Math.min(bounds.bottom,p.y));
 }
 return p;
}
export function flySearching(entry){return entry.ability==="dex"&&!entry.hookPoint&&(entry.mode==="cast"||entry.mode==="line");}
export function validFlyLanding(center,point,grid){return Number.isFinite(point?.x)&&Number.isFinite(point?.y)&&Math.hypot(point.x-center.x,point.y-center.y)<=FLY_RADIUS*grid+1e-6;}
