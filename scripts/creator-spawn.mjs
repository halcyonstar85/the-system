// Spawn newly finalized characters on the active scene, even when the creating
// player cannot create scene tokens. Use Foundry's document update hook, not a
// client-supplied socket request, so the initiating user ID is authoritative.
import {initializeCreatorToken,creatorArtwork} from "./creator-art.mjs";
const ID="the-system";
const inFlight=new Set();
const primaryGM=()=>game.users.activeGM??[...game.users].find(u=>u.isGM&&u.active);
const overlap=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
export function centerSpawnPosition(bounds,size,occupied=[],step=100){
 const {x,y,width,height}=bounds,w=size.width,h=size.height;
 if(![x,y,width,height,w,h,step].every(Number.isFinite)||width<=0||height<=0||w<=0||h<=0||step<=0)throw Error("Invalid scene dimensions.");
 if(w>width||h>height)throw Error("The character token is larger than the scene.");
 const cx=Math.round(x+(width-w)/2),cy=Math.round(y+(height-h)/2);
 const candidate=(dx,dy)=>({x:Math.max(x,Math.min(x+width-w,cx+dx*step)),y:Math.max(y,Math.min(y+height-h,cy+dy*step)),width:w,height:h});
 const free=p=>!occupied.some(b=>overlap(p,b));
 const center=candidate(0,0);if(free(center))return {x:center.x,y:center.y};
 // Search nearby grid-sized offsets before falling back to the exact center.
 for(let r=1;r<=8;r++){
  const offsets=[];
  for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++)if(Math.max(Math.abs(dx),Math.abs(dy))===r)offsets.push([dx,dy]);
  offsets.sort((a,b)=>a[0]**2+a[1]**2-b[0]**2-b[1]**2);
  for(const [dx,dy] of offsets){const p=candidate(dx,dy);if(free(p))return {x:p.x,y:p.y};}
 }
 return {x:center.x,y:center.y};
}
export async function spawnCreatedActor(actor,scene){
 const existing=[...scene.tokens].find(t=>t.actorId===actor.id&&t.actorLink);
 if(existing)return existing;
 const token=await actor.getTokenDocument({actorLink:true,hidden:false},{parent:scene});
 const grid=Number(scene.grid?.size)||100;
 const d=scene.dimensions??scene.getDimensions?.();
 const bounds={x:Number(d?.sceneX),y:Number(d?.sceneY),width:Number(d?.sceneWidth),height:Number(d?.sceneHeight)};
 const size={width:Number(token.width)*grid,height:Number(token.height)*grid};
 const occupied=[...scene.tokens].map(t=>({x:Number(t.x),y:Number(t.y),width:Number(t.width)*grid,height:Number(t.height)*grid}));
 const pos=centerSpawnPosition(bounds,size,occupied,grid);
 const data=token.toObject();delete data._id;
 const [created]=await scene.createEmbeddedDocuments("Token",[{...data,...pos,actorId:actor.id,actorLink:true,hidden:false}]);
 if(!created)throw Error("Token creation was canceled.");
 return created;
}
// Serialize placement on this client so simultaneous character creations cannot
// choose the same empty position before either token has been created.
let queue=Promise.resolve();
export function isCreatorSpawnRequest(actor,change,userId,user){
 const changed=change["flags.the-system.creatorSpawn"]??change.flags?.[ID]?.creatorSpawn;
 const request=actor.getFlag(ID,"creatorSpawn");
 return actor.type==="character"&&!!user&&changed?.status==="pending"&&request?.status==="pending"&&request.userId===userId&&actor.getFlag(ID,"draft")===false&&actor.getFlag(ID,"nativeAdvancementComplete")===true&&actor.testUserPermission(user,"OWNER");
}
Hooks.on("updateActor",(actor,change,_options,userId)=>{
 const user=game.users.get(userId);
 const request=actor.getFlag(ID,"creatorSpawn");
 const changed=change["flags.the-system.creatorSpawn"]??change.flags?.[ID]?.creatorSpawn;
 if(changed?.status==="failed"&&request?.userId===game.user.id)ui.notifications.warn("Character created, but token placement failed: "+(request.error??"Unknown error"));
 if(!isCreatorSpawnRequest(actor,change,userId,user))return;
 const gm=primaryGM();
 // The active GM performs all spawns, including those requested by other GMs.
 // With no GM online, the creator may attempt placement using normal permissions.
 if(gm?game.user.id!==gm.id:game.user.id!==userId)return;
 if(inFlight.has(actor.id))return;inFlight.add(actor.id);
 queue=queue.then(async()=>{
  try{
   const current=actor.getFlag(ID,"creatorSpawn");if(current?.status!=="pending")return;
   const scene=game.scenes.active;
   if(!scene)throw Error("No active scene.");
   if(current.sceneId&&current.sceneId!==scene.id)throw Error("The active scene changed during creation.");
   if(!game.user.isGM&&!game.user.can("TOKEN_CREATE"))throw Error("No active GM is available and you do not have token creation permission.");
   // If the player's upload or approval permissions prevented Tokenizer, the
   // active GM generates the token from the original selected racial artwork.
   const art=creatorArtwork(actor.getFlag(ID,"equipmentArt")?.path);
   if(game.user.isGM&&art.token&&actor.prototypeToken?.texture?.src===art.token)await initializeCreatorToken(actor,art.token);
   const token=await spawnCreatedActor(actor,scene);
   await actor.setFlag(ID,"creatorSpawn",{...current,status:"complete",sceneId:scene.id,tokenId:token.id});
  }catch(error){
   console.warn(ID,"New character token placement failed",error);
   try{await actor.setFlag(ID,"creatorSpawn",{...request,status:"failed",error:String(error?.message??error)});}
   catch(flagError){console.warn(ID,"Unable to record spawn failure",flagError);ui.notifications.warn("Character created, but token placement failed. Ask a GM to place the token.");}
  }finally{inFlight.delete(actor.id);}
 }).catch(error=>console.error(ID,"Creator spawn queue",error));
});
