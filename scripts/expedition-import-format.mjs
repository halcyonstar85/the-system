// Portable adventure format. No executable code, remote assets, or document updates are accepted.
export const SCHEMA="tower-saga-expedition-v1";
export const WIDTH=58,HEIGHT=34;
const fail=(s)=>{throw Error(s);};
const obj=(v,k)=>v&&typeof v==="object"&&!Array.isArray(v)?v:fail(k+" must be an object.");
const arr=(v,k,min,max)=>Array.isArray(v)&&v.length>=min&&v.length<=max?v:fail(k+" requires "+min+"–"+max+" entries.");
const str=(v,k,max=12000)=>typeof v==="string"&&v.trim()&&v.length<=max?v.trim():fail(k+" must be nonempty text of at most "+max+" characters.");
const int=(v,k,min,max)=>Number.isInteger(v)&&v>=min&&v<=max?v:fail(k+" must be an integer from "+min+" to "+max+".");
const opt=(v,k,max=12000)=>v==null?"":str(v,k,max);
const choice=(v,k,values)=>values.includes(v)?v:fail(k+" must be one of "+values.join(", ")+".");
const pt=(v,k,w=WIDTH,h=HEIGHT)=>{arr(v,k,2,2);return [int(v[0],k+" x",0,w-1),int(v[1],k+" y",0,h-1)];};
const key=(x,y)=>x+","+y;
export function customLayout(raw,existing=false){
 const o=obj(raw,"layout"),width=int(o.width??WIDTH,"map width",12,200),height=int(o.height??HEIGHT,"map height",12,200),rooms=arr(o.rooms,"rooms",1,30).map((r,i)=>{obj(r,"room");return {id:int(r.id,"room id",1,30),x:int(r.x,"room x",1,width-3),y:int(r.y,"room y",1,height-3),w:int(r.w,"room width",4,width-2),h:int(r.h,"room height",4,height-2)};});
 const roomIds=new Set(rooms.map(r=>r.id));if(roomIds.size!==rooms.length||!roomIds.has(1))fail("Room IDs must be unique and include entrance 1.");
 const cells=new Set(),owners=new Map(),inside=(r,p)=>p[0]>=r.x&&p[0]<r.x+r.w&&p[1]>=r.y&&p[1]<r.y+r.h;
 for(const r of rooms){if(r.x+r.w>=width||r.y+r.h>=height)fail("Room "+r.id+" exceeds scene boundary.");for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++){const k=key(x,y);if(cells.has(k))fail("Rooms overlap at "+k);cells.add(k);owners.set(k,r.id);}}
 const pairs=new Set(),paths=arr(o.paths,"paths",rooms.length-1,100).map((p,i)=>{obj(p,"path");const a=int(p.a,"path start",1,30),b=int(p.b,"path end",1,30),points=arr(p.points,"path points",2,16).map((v,j)=>pt(v,"path "+i+" point "+j,width,height)),pair=[a,b].sort().join("-");
 if(!roomIds.has(a)||!roomIds.has(b))fail("Unknown path room "+pair);if(a===b||pairs.has(pair))fail("Duplicate or self-connecting path "+pair);pairs.add(pair);
 if(!inside(rooms.find(r=>r.id===a),points[0])||!inside(rooms.find(r=>r.id===b),points.at(-1)))fail("Path "+pair+" must begin and end inside its declared rooms.");
 for(let j=1;j<points.length;j++){let [x,y]=points[j-1], [tx,ty]=points[j];if(existing)continue;if(x!==tx&&y!==ty)fail("Path "+pair+" must use orthogonal segments.");for(;;){for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){const xx=x+dx,yy=y+dy,k=key(xx,yy);if(xx<1||yy<1||xx>=width-1||yy>=height-1)fail("Path too close to map edge.");const owner=owners.get(k);if(owner&&owner!==a&&owner!==b)fail("Path "+pair+" crosses unrelated room "+owner);cells.add(k);}if(x===tx&&y===ty)break;x+=Math.sign(tx-x);y+=Math.sign(ty-y);}}
 return {a,b,points};});
 const reached=new Set([1]);for(let i=0;i<rooms.length;i++)for(const p of paths){if(reached.has(p.a))reached.add(p.b);if(reached.has(p.b))reached.add(p.a);}if(reached.size!==rooms.length)fail("All rooms must connect to entrance room 1.");
 const walls=[];for(const k of cells){const [x,y]=k.split(",").map(Number);for(const [dx,dy,c] of [[0,-1,[x,y,x+1,y]],[0,1,[x,y+1,x+1,y+1]],[-1,0,[x,y,x,y+1]],[1,0,[x+1,y,x+1,y+1]]])if(!cells.has(key(x+dx,y+dy)))walls.push(c);}
 return {width,height,rooms,paths,cells:[...cells],walls,center:rooms.map(r=>({id:r.id,point:[r.x+Math.floor(r.w/2),r.y+Math.floor(r.h/2)]}))};
}
export function validateAdventure(raw,defaultLayout){
 const a=obj(raw,"Adventure");if(a.schema!==SCHEMA)fail("Unsupported adventure schema. Expected "+SCHEMA+".");
 const sourceSceneId=opt(a.sourceSceneId,"source scene ID",100),layout=a.layout?customLayout(a.layout,!!sourceSceneId):defaultLayout;if(sourceSceneId&&!a.layout)fail("Existing maps need an explicit layout matching the exported grid.");
 const locate=(v,k)=>{const room=int(v.room,k+" room",1,30),r=layout.rooms.find(r=>r.id===room);if(!r)fail(k+" references an unknown room.");const point=pt(v.point,k+" point",layout.width??WIDTH,layout.height??HEIGHT);if(point[0]<r.x+1||point[0]>=r.x+r.w-1||point[1]<r.y+1||point[1]>=r.y+r.h-1)fail(k+" point must be inside room "+room+" with one square of wall clearance.");return {room,point};};
 const rooms=arr(a.rooms,"room narratives",layout.rooms.length,layout.rooms.length).map(r=>{obj(r,"room narrative");return {id:int(r.id,"room id",1,30),stage:r.stage==null?null:int(r.stage,"narrative stage",1,5),name:str(r.name,"room name",120),text:str(r.text,"read-aloud"),gm:str(r.gm,"GM notes")};}).sort((a,b)=>a.id-b.id);
 if(new Set(rooms.map(r=>r.id)).size!==layout.rooms.length||rooms.some(r=>!layout.rooms.some(l=>l.id===r.id)))fail("Room narratives must cover all layout IDs.");// Five-room structure is guidance, not a validation requirement. Stages are optional, repeatable, and unordered.
 const enemies=arr(a.enemies,"creatures",1,60).map((e,i)=>{obj(e,"creature");return {...locate(e,"creature "+(i+1)),name:str(e.name,"source monster name",160),uuid:opt(e.uuid,"source UUID",300),label:opt(e.label,"token name",160),role:choice(e.role??"normal","role",["boss","normal","minion","npc"]),cr:e.cr==null?null:(typeof e.cr==="number"&&Number.isFinite(e.cr)&&e.cr>=0&&e.cr<=30?e.cr:fail("CR must be a number 0–30."))};});
 if(enemies.filter(e=>e.role==="boss").length!==1)fail("Exactly one creature must be designated boss.");
 const nodes=arr(a.nodes??[],"resource nodes",0,80).map((n,i)=>{obj(n,"node");const kind=choice(n.kind,"node kind",["mining","botanical","fishing"]),minimum=int(n.minimum??1,"minimum yield",1,100),maximum=int(n.maximum??3,"maximum yield",minimum,100);
 return {...locate(n,"node "+(i+1)),kind,name:str(n.name,"node name",100),material:kind==="mining"?str(n.material,"ore catalog ID",160):"",type:kind==="botanical"?str(n.type,"plant type",80):"",materialLevel:kind==="botanical"?(typeof n.materialLevel==="number"&&Number.isFinite(n.materialLevel)&&n.materialLevel>=0&&n.materialLevel<=30?n.materialLevel:fail("Botanical materialLevel must be 0–30.")):0,environment:kind==="fishing"?str(n.environment,"fishing environment",100):"",ioTable:opt(n.ioTable,"fishing table",300),rank:n.rank==null?null:int(n.rank,"node rank",1,50),minimum,maximum,uses:int(n.uses??2,"node uses",1,100),dc:int(n.dc??10,"fishing DC",1,40)};});
 const points=new Set();for(const n of nodes){const k=n.point.join(",");if(points.has(k))fail("Resource nodes overlap at "+k);points.add(k);}
 const objectives=arr(a.objectives,"objectives",1,12).map(o=>{obj(o,"objective");const id=str(o.id,"objective id",40);if(!/^[a-z][a-z0-9_-]*$/.test(id))fail("Objective ID must be a safe lower-case key.");return {id,text:str(o.text,"objective",500)};});
 if(!objectives.some(o=>o.id==="resolve")||new Set(objectives.map(o=>o.id)).size!==objectives.length||objectives.some(o=>["constructor","prototype"].includes(o.id)))fail("Objectives need unique IDs including resolve.");
 const boss=enemies.find(e=>e.role==="boss"),profile=obj(a.boss??{},"boss profile"),territory=arr(profile.territory??layout.rooms.map(r=>r.id),"boss territory",1,layout.rooms.length).map(x=>int(x,"territory room",1,30));if(territory.some(id=>!layout.rooms.some(r=>r.id===id))||!territory.includes(boss.room)||new Set(territory).size!==territory.length)fail("Boss territory must include its starting room and have unique rooms.");
 const puzzle=a.puzzle===false?null:a.puzzle?{...locate(obj(a.puzzle,"puzzle"),"puzzle"),name:str(a.puzzle.name,"puzzle name",100),type:choice(a.puzzle.type??"signal","puzzle type",["signal","circuit","cipher","whack","crate"]),dc:int(a.puzzle.dc??12,"puzzle DC",1,35)}:null;
 if(puzzle&&points.has(puzzle.point.join(",")))fail("Puzzle overlaps a resource node.");
 const markers=arr(a.markers??[],"GM markers",0,30).map((m,i)=>{obj(m,"marker");return {...locate(m,"marker "+(i+1)),kind:choice(m.kind,"marker kind",["trap","objective","npc","loot","portal","secret","safe"]),name:str(m.name,"marker name",120),notes:str(m.notes,"marker notes")};});
 const tables=obj(a.activityTables??{},"activity tables"),activityTables=Object.fromEntries(["environment","omen","opportunity"].map(kind=>[kind,arr(tables[kind]??[],kind+" events",0,40).map(t=>str(t,kind+" event",1200))]));
 return {activityTables,sourceSceneId,name:str(a.name,"adventure name",160),biome:str(a.biome,"biome",80),mission:str(a.mission,"mission",80),difficulty:choice(a.difficulty??"hazardous","difficulty",["standard","hazardous","severe"]),brief:str(a.brief,"player briefing"),overview:opt(a.overview,"GM overview"),rewards:opt(a.rewards,"reward notes"),event:str(a.event,"environmental event"),omen:str(a.omen,"omen"),dc:int(a.dc??12,"default DC",1,35),layout,rooms,enemies,nodes,objectives,puzzle,markers,bossProfile:{lair:boss.room,territory,behavior:opt(profile.behavior,"boss behavior"),special:opt(profile.special,"boss special behavior")}};
}
