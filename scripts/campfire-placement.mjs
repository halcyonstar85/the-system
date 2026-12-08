export const CAMPFIRE_WOOD=2;
export const woodYield=(success,talents={})=>(success?2:1)+(talents.woodcraft?1:0);
export function isTinderbox(item){return /^tinderbox(?:\s*\([^)]*\))?$/i.test(String(item?.name??"").trim())&&Number(item?.system?.quantity??1)>0;}
const inside=(x,y,r)=>x>=r.x&&y>=r.y&&x<=r.x+r.width&&y<=r.y+r.height;
const overlaps=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
export function campfirePosition(token,scene,safeRects,wholeSafe,occupied=[]){
 const g=Number(scene.grid?.size)||100,s=Math.round(g*.8),x=Number(token.x),y=Number(token.y),w=Number(token.width)*g,h=Number(token.height)*g;
 if(![x,y,w,h].every(Number.isFinite))return null;
 const safe=(px,py)=>wholeSafe||safeRects.some(r=>inside(px,py,r));
 if(!safe(x+w/2,y+h/2))return null;
 const bounds=scene.dimensions??{},left=Number(bounds.sceneX??0),top=Number(bounds.sceneY??0),right=left+Number(bounds.sceneWidth??scene.width??g*100),bottom=top+Number(bounds.sceneHeight??scene.height??g*100);
 const options=[[x+w+g*.1,y+(h-s)/2],[x-s-g*.1,y+(h-s)/2],[x+(w-s)/2,y+h+g*.1],[x+(w-s)/2,y-s-g*.1]];
 return options.map(([x,y])=>({x,y,width:s,height:s})).find(r=>r.x>=left&&r.y>=top&&r.x+s<=right&&r.y+s<=bottom&&safe(r.x,r.y)&&safe(r.x+s,r.y)&&safe(r.x,r.y+s)&&safe(r.x+s,r.y+s)&&!occupied.some(o=>overlaps(r,o)))??null;
}
