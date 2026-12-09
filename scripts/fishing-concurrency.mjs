// Choose an area-uniform point inside a one-grid-square radius. Prefer
// separation from active floats while retaining the node center as a fallback.
export function bobberLanding(center,grid,others=[],bounds=null,rng=Math.random){
 const radius=Math.max(1,Number(grid)||100);
 const inside=p=>!bounds||!(bounds.right>bounds.left&&bounds.bottom>bounds.top)||(p.x>=bounds.left&&p.x<=bounds.right&&p.y>=bounds.top&&p.y<=bounds.bottom);
 let best=null,score=-1;
 for(let i=0;i<24;i++){
  const angle=rng()*Math.PI*2,distance=Math.sqrt(rng())*radius;
  const p={x:center.x+Math.cos(angle)*distance,y:center.y+Math.sin(angle)*distance};
  if(!inside(p))continue;
  const separation=others.length?Math.min(...others.map(o=>Math.hypot(p.x-o.x,p.y-o.y))):Infinity;
  if(separation>=radius*.22)return p;
  if(separation>score){best=p;score=separation;}
 }
 return best??{x:center.x,y:center.y};
}
