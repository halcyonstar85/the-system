const ID="the-system";
const parentId=f=>f?.folder?.id??f?.folder??null;
export async function adventureFolder(name,created){
 async function ensure(label,parent=null){
  const old=[...game.folders].find(f=>f.type==="Actor"&&parentId(f)===parent&&f.name===label);
  if(old)return old;
  const f=await Folder.create({type:"Actor",name:label,folder:parent});
  if(!f)throw Error("Could not create adventure folder.");
  created.push(f);
  return f;
 }
 return ensure(name,(await ensure("Adventures")).id);
}
export function inFolder(token,id){
 if(!id||token.actor?.type!=="npc")return false;
 let folder=parentId(game.actors.get(token.actorId)??token.actor);
 const seen=new Set();
 while(folder&&!seen.has(folder)){
  if(folder===id)return true;
  seen.add(folder);folder=parentId(game.folders.get(folder));
 }
 return false;
}
export function folderPath(f){
 const names=[];
 while(f&&!names.includes(f)){names.push(f);f=game.folders.get(parentId(f));}
 return names.reverse().map(x=>x.name).join(" / ");
}
const sources=new WeakMap();
export function storedPlan(p){
 return {...p,enemies:sources.get(p.enemies)??p.enemies.filter(e=>!e.liveRoster)};
}
export function withRoster(plan,rows){
 const original=storedPlan(plan).enemies;
 const assigned=new Map(rows.map(r=>[r.token.id,r]));
 const enemies=original.flatMap(e=>{
  const row=assigned.get(e.tokenId);
  if(!row)return e.role==="npc"||!Array.isArray(plan.apexRoster)?[e]:[];
  return [{...e,role:row.role==="apex"?"boss":e.role==="minion"?"minion":"normal",faction:row.faction}];
 });
 sources.set(enemies,original);
 const ids=new Set(enemies.map(e=>e.tokenId));
 for(const {token,role,roomId,faction} of rows){
  if(ids.has(token.id))continue;
  enemies.push({liveRoster:true,id:"placed-"+token.id,tokenId:token.id,room:roomId,
   role:role==="apex"?"boss":"normal",name:token.name,label:token.name,faction});
 }
 return {...plan,enemies};
}
export function updateZone(plan,id,data,zone){
 const old=plan.layout.rooms.find(r=>r.id===id);
 const {x,y,w,h,elevation}=zone;
 if(![x,y,w,h].every(Number.isInteger)||elevation!=null&&!Number.isFinite(elevation)||x<0||y<0||w<1||h<1||x+w>plan.layout.width||y+h>plan.layout.height)throw Error("Enter valid room dimensions within the map.");
 const moved=!old||["x","y","w","h","elevation"].some(k=>(old[k]??null)!==(zone[k]??null));
 const next={...old,...zone,id};
 const rooms=old?plan.layout.rooms.map(r=>r.id===id?next:r):[...plan.layout.rooms,next];
 const center=r=>[Math.floor(r.x+r.w/2),Math.floor(r.y+r.h/2)];
 const paths=plan.layout.paths.filter(p=>p.a!==id&&p.b!==id);
 for(const other of data.connections){
  const dest=rooms.find(r=>r.id===other);
  if(!dest||other===id)continue;
  const edge=plan.layout.paths.find(p=>p.a===id&&p.b===other||p.b===id&&p.a===other);
  const path=edge?{...edge}:{a:id,b:other};
  if(moved||!path.points)path.points=[path.a,path.b].map(k=>center(rooms.find(r=>r.id===k)));
  paths.push(path);
 }
 return {...plan.layout,rooms,paths};
}
