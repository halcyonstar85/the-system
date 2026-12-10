import {tileBounds,mapObjectBounds} from "./map-geometry.mjs";
const ID="the-system",PACK="io-wsd-fishing.io-wsd-fishing-bestiary";
// Only an explicit Combat Catch link authorizes spawning. Other fish effects,
// including links to noncombat companions, must remain GM-adjudicated.
export function combatCatchUuid(text){
 return String(text??"").match(/@UUID\[(Compendium\.io-wsd-fishing\.io-wsd-fishing-bestiary\.Actor\.[A-Za-z0-9]+)\]\{\s*Combat Catch\s*\.?\s*\}/i)?.[1]??null;
}
const overlaps=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
export function combatCatchPosition(spot,scene,width=1,height=1,{allowPool=false}={}){
 const g=Number(scene.grid?.size)||100,d=scene.dimensions??{},left=Number(d.sceneX??0),top=Number(d.sceneY??0),right=left+Number(d.sceneWidth??scene.width??0),bottom=top+Number(d.sceneHeight??scene.height??0);
 const w=Math.max(.5,Number(width)||1)*g,h=Math.max(.5,Number(height)||1)*g;
 const tile=spot.tileId?scene.tiles?.get(spot.tileId):null;
 const node=tileBounds(tile)??{x:Number(spot.x)-g/2,y:Number(spot.y)-g/2,width:g,height:g};
 if(![node.x,node.y,right,bottom].every(Number.isFinite))throw Error("Fishing node position is unavailable.");
 const tokens=[...(scene.tokens??[])].map(t=>mapObjectBounds(t,g)).filter(Boolean),occupied=[node,...tokens];
 const gridless=Number(scene.grid?.type)===0;
 const snap=(v,origin)=>gridless?v:origin+Math.round((v-origin)/g)*g;
 const cx=node.x+node.width/2,cy=node.y+node.height/2;
 // Test the closest unobstructed token footprints first, including diagonals.
 for(let ring=0;ring<(allowPool?12:5);ring++){
  const gap=ring*g+g*.12;
  const xs=[node.x-w-gap,cx-w/2,node.x+node.width+gap],ys=[node.y-h-gap,cy-h/2,node.y+node.height+gap];
  const candidates=[];
  for(let j=0;j<3;j++)for(let i=0;i<3;i++)if(i!==1||j!==1)candidates.push({x:snap(xs[i],left),y:snap(ys[j],top),width:w,height:h});
  candidates.sort((a,b)=>Math.hypot(a.x+w/2-cx,a.y+h/2-cy)-Math.hypot(b.x+w/2-cx,b.y+h/2-cy));
  for(const c of candidates)if(c.x>=left&&c.y>=top&&c.x+w<=right&&c.y+h<=bottom&&!occupied.some(o=>overlaps(o,c)))return {x:c.x,y:c.y};
 }
 if(allowPool){const c={x:snap(cx-w/2,left),y:snap(cy-h/2,top),width:w,height:h};if(c.x>=left&&c.y>=top&&c.x+w<=right&&c.y+h<=bottom&&!tokens.some(o=>overlaps(o,c)))return {x:c.x,y:c.y};}
 throw Error("No open token space near this fishing node.");
}
const imports=new Map();
async function worldActor(source){
 const existing=game.actors.find(a=>a.getFlag(ID,"combatCatchSource")===source.uuid);
 if(existing)return existing;
 if(imports.has(source.uuid))return imports.get(source.uuid);
 const task=(async()=>{
  const pack=game.packs.get(PACK);
  if(!pack)throw Error("Fishing bestiary is unavailable.");
  const actor=await game.actors.importFromCompendium(pack,source.id,{ownership:{default:0},flags:{[ID]:{combatCatchSource:source.uuid}}},{renderSheet:false,keepId:false});
  if(!actor)throw Error("Could not import the combat catch actor.");
  return actor;
 })();
 imports.set(source.uuid,task);try{return await task;}finally{imports.delete(source.uuid);}
}
export async function spawnCombatCatch(scene,spot,encounter,requestId){
 if(!game.user.isGM||!encounter.combatActorUuid)throw Error("GM authority and a linked combat catch are required.");
 const existing=scene.tokens.find(t=>t.getFlag(ID,"combatCatchRequest")===requestId);
 if(existing)return existing;
 const source=await fromUuid(encounter.combatActorUuid);
 if(source?.documentName!=="Actor"||source.type!=="npc"||source.pack!==PACK)throw Error("Linked combat catch actor is unavailable.");
 const actor=await worldActor(source);
 const prototype=source.prototypeToken;
 const position=combatCatchPosition(spot,scene,prototype?.width,prototype?.height,{allowPool:!!encounter.boss});
 const token=await actor.getTokenDocument({...position,actorLink:false,hidden:false,disposition:-1,flags:{[ID]:{combatCatchRequest:requestId,combatCatchSource:source.uuid,...(encounter.boss?{leviathanBoss:true}: {})}}},{parent:scene});
 const data=token.toObject();delete data._id;
 const [created]=await scene.createEmbeddedDocuments("Token",[data]);
 if(!created)throw Error("Could not create the combat catch token.");
 try{if(!game.paused)await game.togglePause(true,{broadcast:true});}catch(e){console.warn(ID,"Combat catch spawned but pause failed",e);}
 return created;
}
