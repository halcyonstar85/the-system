// Position the non-modal search panel in client pixels, above its actual corpse.
const clamp=(value,min,max)=>Math.max(min,Math.min(Math.max(min,max),value));
export function partySearchPosition(token,panel,viewport,gap=12,padding=8){
 const {left,top,right,bottom}=viewport;
 if(![left,top,right,bottom,token.left,token.top,token.right,token.bottom,panel.width,panel.height].every(Number.isFinite)||right<=left||bottom<=top||panel.width<=0||panel.height<=0)return null;
 if(token.right<left||token.left>right||token.bottom<top||token.top>bottom)return null;
 const x=(token.left+token.right)/2-panel.width/2;
 const above=token.top-gap-panel.height,below=token.bottom+gap;
 const y=above>=top+padding?above:below+panel.height<=bottom-padding?below:token.top-top>=bottom-token.bottom?above:below;
 return {left:clamp(x,left+padding,right-padding-panel.width),top:clamp(y,top+padding,bottom-padding-panel.height)};
}
function project(canvas,view,point){
 try{if(typeof canvas.clientCoordinatesFromCanvas==="function"){const p=canvas.clientCoordinatesFromCanvas(point);if(Number.isFinite(p?.x)&&Number.isFinite(p?.y))return p;}}catch{}
 if(!view||!canvas.stage?.worldTransform)return null;
 const p=canvas.stage.worldTransform.apply(point),rect=view.getBoundingClientRect(),screen=canvas.app?.renderer?.screen;
 if(!rect.width||!rect.height)return null;
 return {x:rect.left+p.x*rect.width/(screen?.width||rect.width),y:rect.top+p.y*rect.height/(screen?.height||rect.height)};
}
export function corpseScreenRect(canvas,token,view){
 const doc=token.document??token,grid=Number(canvas.scene?.grid?.size)||100,x=Number(token.x??doc.x),y=Number(token.y??doc.y),w=Number(token.w??Number(doc.width)*grid),h=Number(token.h??Number(doc.height)*grid);
 const a=project(canvas,view,{x,y}),b=project(canvas,view,{x:x+w,y:y+h});
 if(!a||!b||![a.x,a.y,b.x,b.y].every(Number.isFinite))return null;
 return {left:Math.min(a.x,b.x),top:Math.min(a.y,b.y),right:Math.max(a.x,b.x),bottom:Math.max(a.y,b.y)};
}
export function anchorPartySearch(el,corpse){return anchorScenePanel(el,corpse);}
export function anchorScenePanel(el,doc){
 const sceneId=doc.parent?.id,objectId=doc.id,isTile=doc.documentName==="Tile";
 let frame=0,stopped=false;
 const set=(key,value)=>{if(el.style[key]!==value)el.style[key]=value;};
 function place(){
  frame=0;
  if(stopped||!el.isConnected||!el.open)return;
  const token=canvas?.ready&&canvas.scene?.id===sceneId?(isTile?canvas.tiles:canvas.tokens)?.get(objectId):null;
  const view=document.getElementById("board")??canvas.app?.canvas??canvas.app?.view;
  let position=null;
  if(token&&token.visible!==false&&(game.user.isGM||!token.document?.hidden)){
   const rect=view?.getBoundingClientRect()??{left:0,top:0,right:innerWidth,bottom:innerHeight};
   const viewport={left:Math.max(0,rect.left),top:Math.max(0,rect.top),right:Math.min(innerWidth,rect.right),bottom:Math.min(innerHeight,rect.bottom)};
   const bounds=corpseScreenRect(canvas,token,view);
   if(bounds)position=partySearchPosition(bounds,{width:el.offsetWidth,height:el.offsetHeight},viewport);
  }
  if(position){
   set("left",position.left+"px");set("top",position.top+"px");set("visibility","visible");
  }else set("visibility","hidden");
  // Follow animated token movement and camera changes only while the panel is open.
  frame=requestAnimationFrame(place);
 }
 set("visibility","hidden");place();
 return ()=>{stopped=true;if(frame)cancelAnimationFrame(frame);frame=0;};
}
