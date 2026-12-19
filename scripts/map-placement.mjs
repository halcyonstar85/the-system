import {canvasView,clientToMap,mapToClient} from "./map-geometry.mjs";
// A local-only ghost. Nothing is persisted until the GM clicks a valid point.
let active=null;
export function placementPoint(point,{width,height,grid=100,gridType=1,left=0,top=0,right,bottom,free=false}){
 if(![point?.x,point?.y,width,height,grid,left,top,right,bottom].every(Number.isFinite)||width<=0||height<=0||grid<=0)return null;
 let x=point.x-width/2,y=point.y-height/2;
 if(gridType!==0&&!free){x=left+Math.round((x-left)/grid)*grid;y=top+Math.round((y-top)/grid)*grid;}
 x=Math.round(x);y=Math.round(y);
 return x>=left&&y>=top&&x+width<=right&&y+height<=bottom?{x,y}:null;
}
export function scenePlacementBounds(scene){
 const d=scene.dimensions??{},left=Number(d.sceneX??0),top=Number(d.sceneY??0);
 return {left,top,right:left+Number(d.sceneWidth??scene.width),bottom:top+Number(d.sceneHeight??scene.height),grid:Number(scene.grid?.size)||100,gridType:Number(scene.grid?.type??1)};
}
export function rectangleFromCorners(first,second){
 const x=Math.min(first.x,second.x),y=Math.min(first.y,second.y);
 const width=Math.abs(first.x-second.x),height=Math.abs(first.y-second.y);
 return width>0&&height>0?{x,y,width,height}:null;
}
export async function chooseMapPlacement(scene,{width=0,height=width,src="",name="Object",rotation=0,alpha=1,hidden=false,rectangle=false}={}){
 if(!game.user.isGM||!canvas.ready||canvas.scene?.id!==scene.id)throw Error("Open the intended scene as GM first.");
 if(active)throw Error("Finish or cancel the current map placement.");
 const board=canvasView(canvas);if(!board)throw Error("Map canvas unavailable.");
 const bounds=scenePlacementBounds(scene),angle=Number(rotation)||0,rad=angle*Math.PI/180;
 const footprintWidth=Math.abs(width*Math.cos(rad))+Math.abs(height*Math.sin(rad)),footprintHeight=Math.abs(width*Math.sin(rad))+Math.abs(height*Math.cos(rad));
 if(footprintWidth>bounds.right-bounds.left||footprintHeight>bounds.bottom-bounds.top)throw Error("Object is too large for this scene.");
 return new Promise(resolve=>{
  const panels=[...document.querySelectorAll(rectangle?".ts-gm-panel,.ts-expedition-tracker":".ts-gm-panel")].map(el=>({el,visibility:el.style.visibility}));
  for(const {el} of panels)el.style.visibility="hidden";
  const ghost=document.createElement("div"),label=document.createElement("div"),image=document.createElement("img");
  ghost.style.cssText="position:fixed;pointer-events:none;z-index:9999;transform-origin:center;box-sizing:border-box;border:1px solid #a4e9ff;background:#42bcdf18;box-shadow:0 0 10px #58d4ff77;display:none;";
  image.style.cssText="width:100%;height:100%;object-fit:fill;display:block;pointer-events:none;opacity:"+Math.max(.55,Math.min(1,Number(alpha)||1))+";";
  if(src){image.src=src;image.onerror=()=>{image.style.display="none";};ghost.append(image);}
  label.style.cssText="position:fixed;z-index:10000;pointer-events:none;left:50%;top:18px;transform:translateX(-50%);background:#102638f2;color:#d3efff;border:1px solid #75bdda;border-radius:5px;padding:9px 16px;text-align:center;max-width:80vw;font:13px system-ui;box-shadow:0 3px 18px #0008;";
  label.textContent="Place "+name+(hidden?" (hidden)":"")+" · Left click to place · Right click or Esc to cancel · Shift for free placement";
  document.body.append(ghost,label);
  const oldCursor=board.style.cursor;board.style.cursor="crosshair";
  let pointer=null,shift=false,frame=0,closed=false,down=false,hook,first=null;
  if(rectangle)label.textContent="Draw "+name+" · Click the first corner · Right click or Esc to cancel";
  function cleanup(value){
   if(closed)return;closed=true;active=null;cancelAnimationFrame(frame);
   window.removeEventListener("pointermove",move,true);window.removeEventListener("pointerdown",press,true);window.removeEventListener("pointerup",release,true);window.removeEventListener("click",click,true);window.removeEventListener("contextmenu",context,true);window.removeEventListener("keydown",key,true);window.removeEventListener("keyup",keyUp,true);window.removeEventListener("blur",blur);
   if(hook!==undefined)Hooks.off("canvasTearDown",hook);
   ghost.remove();label.remove();board.style.cursor=oldCursor;
   for(const {el,visibility} of panels)el.style.visibility=visibility;
   resolve(value);
  }
  active=()=>cleanup(null);
  function point(e){return {x:e.clientX,y:e.clientY};}
  function onBoard(e){return e.target===board||board.contains(e.target);}
  function locate(){
   if(!pointer||canvas.scene?.id!==scene.id)return null;
   const map=clientToMap(canvas,pointer,board);if(!map)return null;
   if(rectangle){
    const snap=!shift&&bounds.gridType===1;
    const coordinate=(value,origin)=>Math.round(snap?origin+Math.round((value-origin)/bounds.grid)*bounds.grid:value);
    const x=coordinate(map.x,bounds.left),y=coordinate(map.y,bounds.top);
    return x>=bounds.left&&x<=bounds.right&&y>=bounds.top&&y<=bounds.bottom?{x,y}:null;
   }
   // Hex grids use Foundry's native center snapping when available.
   let target=map,free=shift;
   if(!free&&bounds.gridType>1&&typeof canvas.grid?.getCenterPoint==="function"){
    try{target=canvas.grid.getCenterPoint(map);free=true;}catch{}
   }
   const p=placementPoint(target,{...bounds,width:footprintWidth,height:footprintHeight,free});
   return p?{x:p.x+(footprintWidth-width)/2,y:p.y+(footprintHeight-height)/2}:null;
  }
  function draw(){
   if(closed)return;
   if(canvas.scene?.id!==scene.id||!canvas.ready){cleanup(null);return;}
   const p=locate();
   if(!p){ghost.style.display="none";}
   else{
    const area=rectangle?(first&&rectangleFromCorners(first,p))??{...p,width:0,height:0}:{...p,width,height};
    const a=mapToClient(canvas,area,board),b=mapToClient(canvas,{x:area.x+area.width,y:area.y+area.height},board);
    if(a&&b){Object.assign(ghost.style,{display:"block",left:a.x+"px",top:a.y+"px",width:Math.max(2,Math.abs(b.x-a.x))+"px",height:Math.max(2,Math.abs(b.y-a.y))+"px",transform:"rotate("+angle+"deg)"});}
   }
   frame=requestAnimationFrame(draw);
  }
  const consume=e=>{e.preventDefault();e.stopImmediatePropagation();};
  function move(e){pointer=onBoard(e)?point(e):null;shift=e.shiftKey;}
  function press(e){if(!onBoard(e))return;if(e.button===2){consume(e);return;}if(e.button!==0)return;pointer=point(e);shift=e.shiftKey;down=true;consume(e);}
  function release(e){if(e.button===0&&down)consume(e);}
  function click(e){
   if(!down)return;down=false;consume(e);if(!onBoard(e))return;
   pointer=point(e);shift=e.shiftKey;const p=locate();
   if(!p){ui.notifications.warn("Choose a location inside the scene.");return;}
   if(!rectangle){cleanup(p);return;}
   if(!first){first=p;label.textContent="Click the opposite corner · Hold Shift for free placement · Esc to cancel";return;}
   const area=rectangleFromCorners(first,p);
   if(area)cleanup(area);else ui.notifications.warn("Choose a corner that gives the room a width and height.");
  }
  function context(e){if(onBoard(e)){consume(e);cleanup(null);}}
  function key(e){if(e.key==="Escape"){consume(e);cleanup(null);}else if(e.key==="Shift")shift=true;}
  function keyUp(e){if(e.key==="Shift")shift=false;}
  function blur(){down=false;pointer=null;}
  window.addEventListener("pointermove",move,true);window.addEventListener("pointerdown",press,true);window.addEventListener("pointerup",release,true);window.addEventListener("click",click,true);window.addEventListener("contextmenu",context,true);window.addEventListener("keydown",key,true);window.addEventListener("keyup",keyUp,true);window.addEventListener("blur",blur);
  hook=Hooks.on("canvasTearDown",()=>cleanup(null));draw();
 });
}
export async function moveMapTile(scene,tile){
 if(!tile||tile.parent?.id!==scene.id)throw Error("Select an existing tile.");
 const w=Number(tile.width),h=Number(tile.height),rotation=Number(tile.rotation)||0;
 const position=await chooseMapPlacement(scene,{width:w,height:h,rotation,src:tile.texture?.src,name:"resource",alpha:tile.alpha,hidden:tile.hidden});
 if(!position)return null;
 if(canvas.scene?.id!==scene.id||!scene.tiles.get(tile.id))throw Error("Scene or tile changed.");
 const a=rotation*Math.PI/180,dx=(Number(tile.anchorX??0)-.5)*w,dy=(Number(tile.anchorY??0)-.5)*h;
 return tile.update({x:position.x+w/2+dx*Math.cos(a)-dy*Math.sin(a),y:position.y+h/2+dx*Math.sin(a)+dy*Math.cos(a)});
}
export async function placeNewTile(scene,data,name){
 const p=await chooseMapPlacement(scene,{width:Number(data.width),height:Number(data.height),src:data.texture?.src,name,alpha:data.alpha,hidden:data.hidden});
 if(!p)return null;
 if(canvas.scene?.id!==scene.id)throw Error("Scene changed.");
 const [tile]=await scene.createEmbeddedDocuments("Tile",[{...data,...p,anchorX:0,anchorY:0}]);return tile;
}
