const esc=v=>String(v??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
export function roomTargets(rooms,selected,party,secured){
 return [...rooms].sort((a,b)=>b.w*b.h-a.w*a.h).map(r=>{
  const title=esc(r.name),size=Math.min(r.w,r.h)*.28;
  return '<g class="dt-zone" role="button" tabindex="0" data-zone="'+esc(r.id)+'" aria-label="'+title+'" aria-pressed="'+(selected===r.id)+'"><title>'+title+'</title>'+
   '<rect x="'+r.x+'" y="'+r.y+'" width="'+r.w+'" height="'+r.h+'" vector-effect="non-scaling-stroke"/>'+
   '<text x="'+(r.x+r.w/2)+'" y="'+(r.y+Math.min(size,r.h*.3))+'" text-anchor="middle" font-size="'+Math.min(size,r.unit*1.18)+'">'+esc(r.id)+'</text>'+
   (secured(r.id)?'<path fill="#97f3cd" transform="translate('+(r.x+r.w*.8)+' '+(r.y+r.h*.18)+') scale('+Math.min(r.unit*.6,size*.45)+')" d="M-1 .8 0 -1 1 .8 .36 .8 0 0 -.36 .8Z"/>':"")+
   (r.id===party?'<circle fill="#76f4f0" cx="'+(r.x+r.unit*.4)+'" cy="'+(r.y+r.unit*.4)+'" r="'+Math.min(size*.25,r.unit*.21)+'"/>':"")+'</g>';
 }).join("");
}
export function fitMap(w,scene){
 const svg=w.root.querySelector(".dt-chart svg");
 if(!svg)return;
 const v=svg.viewBox.baseVal;
 if(!v.width||!v.height)return;
 const bounds=[...svg.querySelectorAll("[data-zone] rect,circle:not(.dt-zone circle)")].map(n=>n.getBBox());
 const x=Math.min(...bounds.map(b=>b.x)),y=Math.min(...bounds.map(b=>b.y)),right=Math.max(...bounds.map(b=>b.x+b.width)),bottom=Math.max(...bounds.map(b=>b.y+b.height));
 const pad=Math.max(right-x,bottom-y)*.035;
 const box=pad>0?[x-pad,y-pad,right-x+2*pad,bottom-y+2*pad]:[v.x,v.y,v.width,v.height];
 const key=scene+":"+[...svg.querySelectorAll("[data-zone]")].map(g=>g.dataset.zone).join(",");
 if(w.chartKey!==key||!w.zoomed){w.chartKey=key;w.zoomed=false;w.view=box;}
 w.fit=box;
 svg.setAttribute("viewBox",w.view.join(" "));
}
export function bindChart(w,paint){
 const root=w.root;
 function select(node){
  if(w.working)return;
  w.room=Number(node.dataset.zone);w.tab="room";w.resetPanel=true;paint();
 }
 function zoom(factor){
  const svg=root.querySelector(".dt-chart svg");if(!svg||!w.view)return;
  const [x,y,a,b]=w.view;
  const f=Math.min(w.fit[2]/a,Math.max(w.fit[2]/a/8,factor));
  w.zoomed=!!factor&&a*f<w.fit[2]-.001;
  w.view=w.zoomed?[x+(1-f)*a/2,y+(1-f)*b/2,a*f,b*f]:w.fit;
  svg.setAttribute("viewBox",w.view.join(" "));
 }
 root.addEventListener("click",e=>{
  if(w.working)return;
  const t=e.target.closest("[data-panel],[data-zone],[data-zoom],[data-follow]");
  if(!t)return;
  if(t.hasAttribute("data-zoom"))return zoom(Number(t.dataset.zoom));
  if(t.hasAttribute("data-zone"))return select(t);
  if(t.hasAttribute("data-follow")){w.lastLocation=undefined;w.tab="room";w.zoomed=false;}
  else w.tab=t.dataset.panel;
  w.resetPanel=true;paint();
 });
 root.addEventListener("keydown",e=>{
  if(e.target.matches("[data-zone]")&&["Enter"," "].includes(e.key)){e.preventDefault();select(e.target);}
 });
 root.addEventListener("wheel",e=>{
  if(!e.target.closest(".dt-chart"))return;
  e.preventDefault();e.stopPropagation();zoom(e.deltaY<0 ? .8 : 1.25);
 },{passive:false});
 root.addEventListener("pointerdown",e=>{
  const svg=e.target.closest(".dt-chart svg");
  if(!svg||!w.zoomed||e.button!==0)return;
  const [x,y,a,b]=w.view,scale=svg.getScreenCTM().a;
  const drag=ev=>{
   const dx=(ev.clientX-e.clientX)/scale,dy=(ev.clientY-e.clientY)/scale;
   if(!svg.hasPointerCapture(e.pointerId)){
    if(Math.hypot(dx,dy)*scale<4)return;
    svg.setPointerCapture(e.pointerId);
   }
   w.view=[Math.max(w.fit[0],Math.min(w.fit[0]+w.fit[2]-a,x-dx)),Math.max(w.fit[1],Math.min(w.fit[1]+w.fit[3]-b,y-dy)),a,b];
   svg.setAttribute("viewBox",w.view.join(" "));
  };
  const stop=()=>{svg.removeEventListener("pointermove",drag);root.removeEventListener("pointerup",stop);root.removeEventListener("pointercancel",stop);};
  svg.addEventListener("pointermove",drag);root.addEventListener("pointerup",stop);root.addEventListener("pointercancel",stop);
 });
}
