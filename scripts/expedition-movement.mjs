// Find an orthogonal, walkable route for a hidden token using its actual footprint.
export function findExpeditionRoute(layout,grid,token,destination,others=[]){
 const size=grid.size,x0=grid.x,y0=grid.y,w=Number(token.width),h=Number(token.height);
 if(!Number.isFinite(size)||size<=0||!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return null;
 const floor=new Set(layout.cells),key=(x,y)=>x+","+y;
 const x=Math.round((token.x-x0)/size),y=Math.round((token.y-y0)/size),start=key(x,y);
 const fits=(x,y)=>{for(let i=0;i<Math.ceil(w);i++)for(let j=0;j<Math.ceil(h);j++)if(!floor.has(key(x+i,y+j)))return false;return true;};
 if(!fits(x,y))return null;
 const free=(x,y)=>!others.some(o=>x0+x*size<o.x+o.width*size&&x0+(x+w)*size>o.x&&y0+y*size<o.y+o.height*size&&y0+(y+h)*size>o.y);
 const goal=(x,y)=>x>=destination.x&&y>=destination.y&&x+w<=destination.x+destination.w&&y+h<=destination.y+destination.h&&free(x,y);
 const queue=[[x,y]],prev=new Map([[start,null]]),center=[destination.x+(destination.w-w)/2,destination.y+(destination.h-h)/2];let end=null;
 for(let i=0;i<queue.length;i++){const [a,b]=queue[i];if(goal(a,b)){end=key(a,b);break;}const options=[[a+1,b],[a-1,b],[a,b+1],[a,b-1]].sort((p,q)=>Math.abs(p[0]-center[0])+Math.abs(p[1]-center[1])-Math.abs(q[0]-center[0])-Math.abs(q[1]-center[1]));for(const [u,v] of options){const k=key(u,v);if(!prev.has(k)&&fits(u,v)){prev.set(k,key(a,b));queue.push([u,v]);}}}
 if(!end||end===start)return null;
 const path=[];for(let k=end;k!==null;k=prev.get(k))path.push(k.split(",").map(Number));path.reverse();
 // Retain corners, remove intermediate collinear cells.
 const route=path.filter((p,i)=>i===0||i===path.length-1||(p[0]-path[i-1][0])!==(path[i+1][0]-p[0])||(p[1]-path[i-1][1])!==(path[i+1][1]-p[1]));
 return route.slice(1).map(([a,b])=>({x:x0+a*size,y:y0+b*size}));
}

const number=v=>Number(v);
function sameFloor(a,b){
 if(a.level&&b.level&&a.level!==b.level)return false;
 return Number(a.elevation??0)===Number(b.elevation??0);
}
export function expeditionDestinationFree(grid,token,point,destination,others=[]){
 const {size,x:x0,y:y0}=grid,w=number(token.width),h=number(token.height),x=number(point.x),y=number(point.y);
 if(destination?.accepts&&!destination.accepts(point))return false;
 if(![size,x0,y0,w,h,x,y].every(Number.isFinite)||size<=0||w<=0||h<=0||!destination)return false;
 if(destination.elevation!=null&&Number(destination.elevation)!==Number(token.elevation??0))return false;
 if(x<x0+destination.x*size||y<y0+destination.y*size||x+w*size>x0+(destination.x+destination.w)*size||y+h*size>y0+(destination.y+destination.h)*size)return false;
 return !others.some(o=>sameFloor(token,o)&&x<Number(o.x)+Number(o.width)*size&&x+w*size>Number(o.x)&&y<Number(o.y)+Number(o.height)*size&&y+h*size>Number(o.y));
}
function guidePosition(point,grid,token){
 return {x:grid.x+Math.round(Number(point[0])+.5-Number(token.width)/2)*grid.size,y:grid.y+Math.round(Number(point[1])+.5-Number(token.height)/2)*grid.size};
}
const samePosition=(a,b)=>a&&b&&Number(a.x)===Number(b.x)&&Number(a.y)===Number(b.y);
function fixedWaypoint(point,token){
 return {x:point.x,y:point.y,elevation:Number(token.elevation??0),...(token.level?{level:token.level}:{})};
}
// Imported zones are not a collision mesh. Use authored trail waypoints and the
// actual canvas pathfinder, rejecting partial paths rather than teleporting.
export async function findImportedExpeditionRoute(layout,grid,token,from,destination,others,findPath){
 const {size,x:x0,y:y0}=grid,w=number(token.width),h=number(token.height);
 if(!destination||typeof findPath!=="function"||![size,x0,y0,w,h,number(token.x),number(token.y)].every(Number.isFinite)||size<=0||w<=0||h<=0)return null;
 if(destination.elevation!=null&&Number(destination.elevation)!==Number(token.elevation??0))return null;
 const edge=layout.paths?.find(p=>p.patrol!==false&&(p.a===from&&p.b===destination.id||p.b===from&&p.a===destination.id));
 if(!edge||!Array.isArray(edge.points)||edge.points.length<2)return null;
 const points=edge.a===from?edge.points:[...edge.points].reverse();
 if(points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))return null;
 const preferred=guidePosition(points.at(-1),grid,token);
 const origin=fixedWaypoint({x:Number(token.x),y:Number(token.y)},token);
 // Keep the final footprint inside the room and off other tokens.
 const goals=[];
 for(let y=destination.y;y+h<=destination.y+destination.h;y++)for(let x=destination.x;x+w<=destination.x+destination.w;x++){
  const pos={x:x0+x*size,y:y0+y*size};
  if(expeditionDestinationFree(grid,token,pos,destination,others)&&!samePosition(origin,pos))goals.push(pos);
 }
 goals.sort((a,b)=>Math.hypot(a.x-preferred.x,a.y-preferred.y)-Math.hypot(b.x-preferred.x,b.y-preferred.y));
 const guides=edge.direct?[]:points.slice(0,-1).map(p=>guidePosition(p,grid,token));
 // Avoid forcing an oversized token beyond the scene when a guide is at an edge.
 if(guides.some(p=>p.x<x0||p.y<y0||p.x+w*size>x0+layout.width*size||p.y+h*size>y0+layout.height*size))return null;
 // Bound the number of native pathfinding jobs even for very large room zones.
 for(const goal of goals.slice(0,6)){
  const waypoints=[origin,...guides.map(p=>fixedWaypoint(p,token)),fixedWaypoint(goal,token)].filter((p,i,a)=>i===0||!samePosition(p,a[i-1]));
  const result=await findPath(waypoints);
  if(!Array.isArray(result)||result.length<2||!samePosition(result[0],origin)||!samePosition(result.at(-1),goal))continue;
  // Native paths may compress straight segments. Accept a guide lying on a
  // segment but require all guides to be visited in their original order.
  let next=1;
  for(let i=1;i<result.length&&next<waypoints.length;i++){
   const a=result[i-1],b=result[i],dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
   let previous=0;
   while(next<waypoints.length){
    const p=waypoints[next],t=len?((p.x-a.x)*dx+(p.y-a.y)*dy)/len:0;
    if(t<previous-1e-9||t>1+1e-9||Math.hypot(a.x+t*dx-p.x,a.y+t*dy-p.y)>0.01)break;
    previous=t;next++;
   }
  }
  if(next!==waypoints.length)continue;
  if(result.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.elevation!=null&&Number(p.elevation)!==Number(token.elevation??0)||p.level&&token.level&&p.level!==token.level||p.width!=null&&Number(p.width)!==w||p.height!=null&&Number(p.height)!==h))continue;
  return result.slice(1).map(p=>({...fixedWaypoint(p,token),...(p.action?{action:p.action}:{})}));
 }
 return null;
}
