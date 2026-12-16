import {trainerConfig} from "./profession-trainers.mjs";

const ID="the-system",ROOT="modules/the-system/assets/illustrated/";
export const TRAINER_ICONS=Object.freeze({
 blacksmithing:"recipe-craft.svg",alchemy:"material-vial.svg",enchanting:"material-gem.svg",
 leatherworking:"material-hide.svg",tailoring:"material-cloth.svg",archaeology:"material-relic.svg",
 harvesting:"material-herb.svg",mining:"material-ore.svg",fishing:"material-fish.svg",cooking:"crafted-meal-stew.svg"
});
const entries=new Map(),textures=new Map();
export function trainerMarkerProfessions(config){
 if(config?.enabled!==true||!Array.isArray(config.professions))return [];
 return [...new Set(config.professions.filter(p=>Object.hasOwn(TRAINER_ICONS,p)))];
}
export function trainerMarkerEligible(token,config){
 return config?.enabled===true&&token?.actor?.type==="npc"&&!token.isPreview&&!token.destroyed&&
 !token.document?.hidden&&!token.combatant?.isDefeated&&!token.combatant?.defeated&&
 Number(token.actor.system?.attributes?.hp?.value??1)>0;
}
export function trainerMarkerVisible(token){
 return token.visible!==false&&token.isVisible!==false&&token.renderable!==false&&token.mesh?.visible!==false&&token.mesh?.renderable!==false;
}
export function trainerMarkerLayout(w,h,count,grid=100){
 const unit=Math.min(w,h,grid),scale=Math.max(.36,Math.min(1.45,unit/100));
 const columns=Math.min(5,Math.max(1,count)),rows=Math.ceil(count/columns);
 return {x:w/2,y:-Math.max(8,grid*.12),scale,columns,rows,icon:15,gap:4};
}
function dispose(token){
 const row=entries.get(token);if(!row)return;entries.delete(token);
 if(!row.group.destroyed){row.group.parent?.removeChild(row.group);row.group.destroy({children:true});}
}
function text(value,size,fill="#d9f8ff"){
 const style={fontFamily:"Arial, sans-serif",fontWeight:"bold",fontSize:size,letterSpacing:1.1,fill,
  ...(Number.parseInt(PIXI.VERSION)>=8?{stroke:{color:0x102b3b,width:3,join:"round"},dropShadow:{color:0x48d5ff,alpha:.75,blur:3,distance:0}}:{stroke:0x102b3b,strokeThickness:3,lineJoin:"round",dropShadow:true,dropShadowColor:0x48d5ff,dropShadowAlpha:.75,dropShadowBlur:3,dropShadowDistance:0})};
 const label=Number.parseInt(PIXI.VERSION)>=8?new PIXI.Text({text:value,style}):new PIXI.Text(value,style);
 label.anchor.set(.5,.5);return label;
}
function iconTexture(key){
 if(!textures.has(key)){
  const src=ROOT+TRAINER_ICONS[key];
  const promise=Promise.resolve().then(()=>PIXI.Assets.load(src)).catch(e=>{console.debug(ID,"Trainer icon unavailable",key,e);return null;});
  textures.set(key,promise);
 }
 return textures.get(key);
}
function build(token,professions,signature){
 dispose(token);
 const group=new PIXI.Container();group.name=ID+".trainer-marker";group.eventMode="none";group.interactiveChildren=false;
 const row={group,signature};entries.set(token,row);
 const {columns,rows,icon,gap}=trainerMarkerLayout(100,100,professions.length);
 const label=text("TRAINER",15);label.position.set(0,-rows*(icon+gap)-9);group.addChild(label);
 professions.forEach((key,i)=>{
  const column=i%columns,rowIndex=Math.floor(i/columns),n=Math.min(columns,professions.length-rowIndex*columns);
  const holder=new PIXI.Container();holder.position.set((column-(n-1)/2)*(icon+gap),-(rows-rowIndex-.5)*(icon+gap));group.addChild(holder);
  // Render a simple fallback until the existing profession art is available.
  const fallback=text(key.slice(0,2).toUpperCase(),9);holder.addChild(fallback);
  iconTexture(key).then(texture=>{
   if(!texture||entries.get(token)!==row||group.destroyed||holder.destroyed)return;
   const sprite=new PIXI.Sprite(texture);sprite.anchor.set(.5);sprite.width=icon;sprite.height=icon;
   holder.removeChild(fallback);fallback.destroy();holder.addChild(sprite);
  }).catch(e=>console.debug(ID,"Trainer icon",e));
 });
 token.addChild(group);return row;
}
function sync(token){
 if(!token||!globalThis.canvas?.scene)return;
 if(token.actor?.type!=="npc"){dispose(token);return;}
 const config=trainerConfig(token.document);
 if(!trainerMarkerEligible(token,config)){dispose(token);return;}
 const w=Number(token.w),h=Number(token.h);if(!(w>0&&h>0)||!token.mesh)return;
 const professions=trainerMarkerProfessions(config),signature=professions.join("|");
 let row=entries.get(token);
 if(!row||row.group.destroyed||row.signature!==signature)row=build(token,professions,signature);
 const g=row.group;if(g.parent!==token)token.addChild(g);
 const layout=trainerMarkerLayout(w,h,professions.length,Number(canvas.scene.grid?.size)||100);
 if(g.x!==layout.x||g.y!==layout.y)g.position.set(layout.x,layout.y);
 if(g.scale.x!==layout.scale||g.scale.y!==layout.scale)g.scale.set(layout.scale);
 const rotation=-(Number(token.rotation)||0);if(g.rotation!==rotation)g.rotation=rotation;
 const visible=trainerMarkerVisible(token);if(g.visible!==visible)g.visible=visible;
}
function refreshAll(){
 if(!globalThis.canvas?.ready)return;
 const live=new Set(canvas.tokens?.placeables??[]);
 for(const token of entries.keys())if(!live.has(token))dispose(token);
 for(const token of live)sync(token);
}
function refreshVisible(){
 // Vision updates never scan the scene or recreate labels.
 for(const [token,row] of entries){if(token.destroyed||row.group.destroyed){dispose(token);continue;}const visible=trainerMarkerVisible(token);if(row.group.visible!==visible)row.group.visible=visible;}
}
Hooks.on("drawToken",sync);Hooks.on("refreshToken",sync);
Hooks.on("destroyToken",dispose);
Hooks.on("deleteToken",doc=>{for(const token of entries.keys())if(token.document?.uuid===doc.uuid)dispose(token);});
Hooks.on("updateToken",doc=>{if(doc.object)sync(doc.object);});
Hooks.on("updateActor",actor=>{for(const token of globalThis.canvas?.tokens?.placeables??[])if(token.actor?.uuid===actor.uuid||token.document?.actorId===actor.id)sync(token);});
Hooks.on("canvasReady",refreshAll);Hooks.on("sightRefresh",refreshVisible);
for(const event of ["updateCombatant","deleteCombatant"] )Hooks.on(event,c=>{const token=c.token?.object;if(token)sync(token);});
Hooks.on("canvasTearDown",()=>{for(const token of entries.keys())dispose(token);});
