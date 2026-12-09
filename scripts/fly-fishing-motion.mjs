// Map-space fly presentation: one cheap piecewise whip sequence, shared by rod and lure.
export const FLY_RADIUS=1.15,FLY_SWEEP=1.4;
const WHIPS=[[0,0,0,0],[0.94,0.15,210,85],[-0.86,0.27,275,100],[0.25,-0.36,145,55],[0.65,-0.62,125,105],[-1.05,-0.12,260,120],[-0.48,0.55,150,65],[0.15,0.78,130,90],[1.05,0.22,180,110],[0.42,-0.45,160,65],[-0.74,0.1,190,110],[-0.28,-0.78,135,60],[0.32,-0.18,125,50],[0.98,-0.28,150,95],[-0.88,-0.2,280,90],[0,0,210,120]];
const CYCLE=WHIPS.reduce((n,p)=>n+p[2]+p[3],0);
export function flyFlight(elapsed,grid,heading={x:1,y:0}){
 const mag=Math.hypot(heading.x,heading.y)||1,ux=mag===1&&heading.x===0&&heading.y===0?1:heading.x/mag,uy=heading.y/mag;
 let time=Math.max(0,elapsed)%CYCLE,index=1;
 while(index<WHIPS.length-1&&time>=WHIPS[index][2]+WHIPS[index][3]){time-=WHIPS[index][2]+WHIPS[index][3];index++;}
 const from=WHIPS[index-1],to=WHIPS[index],u=Math.min(1,time/to[2]),moving=u<1;
 // Rapid acceleration and an abrupt settling pause, never a free orbit.
 const eased=u*u*(3-2*u),lateral=from[0]+(to[0]-from[0])*eased,forward=from[1]+(to[1]-from[1])*eased;
 const flick=moving?4*u*(1-u):0;
 return {x:grid*(ux*forward-uy*lateral),y:grid*(uy*forward+ux*lateral),lift:grid*(.025+.16*flick),sweep:FLY_SWEEP*lateral/1.05,flick,forward,lateral,moving};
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
