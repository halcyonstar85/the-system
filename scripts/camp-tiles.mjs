import {dungeonCamp} from "./dungeon-tracker-state.mjs";
import {roomRegion} from "./manual-expedition-model.mjs";
const ID="the-system",assets="modules/the-system/assets/illustrated/";
export function campTiles(scene,p,room,journal,elevation){
 const zone=p.layout.rooms.find(r=>r.id===room.id),region=roomRegion(scene,room);
 const g=p.grid??{x:0,y:0,size:scene.grid.size},unit=Number(g.size)||scene.grid.size;
 const bounds=region?.bounds??(!p.manualMap&&zone?{x:(g.x??0)+zone.x*unit,y:(g.y??0)+zone.y*unit,width:zone.w*unit,height:zone.h*unit}:null);
 if(!bounds)return [];
 const {x,y,width,height}=bounds;
 const level=[...region?.levels??[]][0];
 const lower=Number(scene.levels?.get(level)?.elevation?.bottom);
 const z=room.elevation??zone?.elevation??(Number.isFinite(lower)?lower:elevation);
 const scale=Math.min(unit,width/4.5,height/4.5);
 if(!(scale>0&&Number.isFinite(scale)))return [];
 const count=Math.min(8,[...scene.tokens].filter(t=>!t.hidden&&t.actor?.type==="character").length||4);
 const group=journal+":"+room.id,tiles=[];
 function place(cx,cy,w,h,kind){
  const left=cx-w/2,top=cy-h/2;
  if(left<x||top<y||left+w>x+width||top+h>y+height)return false;
  if(region)for(const u of [0,.5,1])for(const v of [0,.5,1])
   if(!region.testPoint({x:left+w*u,y:top+h*v,elevation:z}))return false;
  if(tiles.some(t=>left<t.x+t.width&&left+w>t.x&&top<t.y+t.height&&top+h>t.y))return false;
  const fire=kind==="fire";
  tiles.push({x:left,y:top,width:w,height:h,elevation:z,...(level?{levels:[level]}:{}),locked:true,hidden:false,
   texture:{src:assets+(fire?"camp-fire":"camp-bedroll")+".png"},
   flags:{[ID]:{dungeonCamp:group,...(fire?{craftingStation:{type:"campfire",name:"Campfire",range:Number(scene.grid.distance)||5}}:{})}}});
  return true;
 }
 const spots=[];
 for(let i=0;i<13;i++)for(let j=0;j<13;j++)spots.push([x+width*(i+.5)/13,y+height*(j+.5)/13]);
 const distance=([a,b])=>Math.hypot(a-x-width/2,b-y-height/2);
 const center=spots.sort((a,b)=>distance(a)-distance(b)).find(([cx,cy])=>place(cx,cy,scale,scale,"fire"));
 if(!center)return [];
 const [cx,cy]=center;
 for(const [u,v] of [[-1.35,-.85],[1.35,.85],[1.35,-.85],[-1.35,.85],[0,1.54],[0,-1.54],[-2.45,0],[2.45,0]]){
  if(tiles.length>count)break;
  place(cx+u*scale,cy+v*scale,.91*scale,1.42*scale,"bed");
 }
 for(const [a,b] of spots){
  if(tiles.length>count)break;
  place(a,b,.91*scale,1.42*scale,"bed");
 }
 return tiles;
}
export async function syncCamps(scene,p,journal,elevation){
 const existing=[...scene.tiles].filter(t=>String(t.getFlag(ID,"dungeonCamp")??"").startsWith(journal+":"));
 const fresh=[],remove=new Set(existing.map(t=>t.id));
 for(const room of p.rooms){
  if(!dungeonCamp(p,room.id)?.secured)continue;
  const group=journal+":"+room.id,old=existing.filter(t=>t.getFlag(ID,"dungeonCamp")===group);
  const tiles=campTiles(scene,p,room,journal,elevation);
  if(!tiles.length){old.forEach(t=>remove.delete(t.id));ui.notifications.warn("No space for camp in "+room.name);continue;}
  if(old.length===tiles.length&&tiles.every(d=>old.some(t=>t.texture.src===d.texture.src&&Math.abs(t.x-d.x)<1&&Math.abs(t.y-d.y)<1&&Math.abs(t.width-d.width)<1&&t.elevation===d.elevation))){
   old.forEach(t=>remove.delete(t.id));
  }else fresh.push(...tiles);
 }
 if(fresh.length)await scene.createEmbeddedDocuments("Tile",fresh);
 if(remove.size)await scene.deleteEmbeddedDocuments("Tile",[...remove]);
}
