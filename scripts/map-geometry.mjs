// Tiles use pixel dimensions and a configurable anchor in Foundry v14.
// Tokens use grid dimensions. Never multiply a Tile's width by grid size.
const finite=v=>Number.isFinite(v?.x)&&Number.isFinite(v?.y);
const validRect=b=>b&&[b.x,b.y,b.width,b.height].every(Number.isFinite)&&b.width>0&&b.height>0;
const boundsCopy=b=>({x:b.x,y:b.y,width:b.width,height:b.height});
export function tileCorners(tile){
 const d=tile?.document??tile,w=Number(d?.width),h=Number(d?.height),x=Number(d?.x),y=Number(d?.y),ax=Number(d?.anchorX??0),ay=Number(d?.anchorY??0),a=Number(d?.rotation??0)*Math.PI/180;
 if(![w,h,x,y,ax,ay,a].every(Number.isFinite)||w<=0||h<=0)return [];
 const cos=Math.cos(a),sin=Math.sin(a);
 return [[0,0],[w,0],[w,h],[0,h]].map(([u,v])=>{u-=w*ax;v-=h*ay;return {x:x+u*cos-v*sin,y:y+u*sin+v*cos};});
}
function enclosing(points){
 if(!points.length||!points.every(finite))return null;
 const x=Math.min(...points.map(p=>p.x)),y=Math.min(...points.map(p=>p.y));
 return {x,y,width:Math.max(...points.map(p=>p.x))-x,height:Math.max(...points.map(p=>p.y))-y};
}
export function tileBounds(tile){
 const d=tile?.document??tile;
 // v14's native rectangle shape is authoritative, including custom anchors and rotation.
 try{const b=d?.shape?.bounds;if(validRect(b))return boundsCopy(b);}catch{}
 return enclosing(tileCorners(d));
}
export function tileCenter(tile){
 const d=tile?.document??tile;
 try{const p=d?.shape?.center;if(finite(p))return {x:p.x,y:p.y};}catch{}
 const b=tileBounds(d);return b?{x:b.x+b.width/2,y:b.y+b.height/2}:null;
}
export function tileContains(tile,point){
 const d=tile?.document??tile;if(!finite(point)||!d)return false;
 try{if(typeof d.shape?.testPoint==="function")return !!d.shape.testPoint(point);}catch{}
 const w=Number(d.width),h=Number(d.height),x=Number(d.x),y=Number(d.y),ax=Number(d.anchorX??0),ay=Number(d.anchorY??0),a=Number(d.rotation??0)*Math.PI/180;
 if(![w,h,x,y,ax,ay,a].every(Number.isFinite)||w<=0||h<=0)return false;
 const dx=point.x-x,dy=point.y-y,u=dx*Math.cos(a)+dy*Math.sin(a)+ax*w,v=-dx*Math.sin(a)+dy*Math.cos(a)+ay*h;
 return u>=-1e-6&&u<=w+1e-6&&v>=-1e-6&&v<=h+1e-6;
}
export function mapObjectBounds(object,grid=100){
 const d=object?.document??object;if(!d)return null;
 if(d.documentName==="Tile")return tileBounds(d);
 const x=Number(object.x??d.x),y=Number(object.y??d.y),width=Number(object.w??Number(d.width)*grid),height=Number(object.h??Number(d.height)*grid),b={x,y,width,height};
 return validRect(b)?b:null;
}
export function canvasView(canvas){return canvas?.app?.canvas??canvas?.app?.view??document.getElementById("board");}
function projection(canvas,view){
 const matrix=canvas?.stage?.worldTransform,rect=view?.getBoundingClientRect(),screen=canvas?.app?.renderer?.screen;
 const width=Number(screen?.width??rect?.width),height=Number(screen?.height??rect?.height);
 if(!matrix||!rect||!(rect.width>0&&rect.height>0&&width>0&&height>0))return null;
 return {matrix,rect,width,height};
}
export function mapToClient(canvas,point,view=canvasView(canvas)){
 return projectPoint(canvas,point,projection(canvas,view));
}
// Reuse the same canvas bounds for all coordinates in a single overlay frame.
export function frameProjector(canvas){
 const t=projection(canvas,canvasView(canvas));
 return point=>projectPoint(canvas,point,t);
}
function projectPoint(canvas,point,t){
 try{if(t&&typeof t.matrix.apply==="function"){const p=t.matrix.apply(point);if(finite(p))return {x:t.rect.left+p.x*t.rect.width/t.width,y:t.rect.top+p.y*t.rect.height/t.height};}}catch{}
 try{const p=canvas.clientCoordinatesFromCanvas(point);if(finite(p))return p;}catch{}
 return null;
}
export function clientToMap(canvas,point,view=canvasView(canvas)){
 const t=projection(canvas,view);
 try{if(t&&typeof t.matrix.applyInverse==="function"){const p=t.matrix.applyInverse({x:(point.x-t.rect.left)*t.width/t.rect.width,y:(point.y-t.rect.top)*t.height/t.rect.height});if(finite(p))return p;}}catch{}
 try{const p=canvas.canvasCoordinatesFromClient(point);if(finite(p))return p;}catch{}
 return null;
}
