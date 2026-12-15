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
