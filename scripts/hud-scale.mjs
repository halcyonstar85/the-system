// Resize the entire native toolbar uniformly without changing its slot layout.
export function installScaleGrip(root,grip,onSave){
 grip.addEventListener("pointerdown",e=>{
 if(e.button!==0)return;e.preventDefault();e.stopPropagation();
 const bounds=root.getBoundingClientRect(),start=Number(root.style.zoom)||1,x=e.clientX,y=e.clientY;
 const w=Math.max(1,bounds.width),h=Math.max(1,bounds.height),den=w*w+h*h;
 grip.setPointerCapture(e.pointerId);root.classList.add("ccs-hud-scaling");
 const move=e=>{const factor=1+((e.clientX-x)*w+(e.clientY-y)*h)/den;const max=Math.min(2.2,innerWidth/w*start,innerHeight/h*start);root.style.zoom=String(Math.max(.55,Math.min(max,start*factor)));root.style.left=bounds.left/Number(root.style.zoom)+"px";root.style.top=bounds.top/Number(root.style.zoom)+"px";};
 const end=()=>{grip.removeEventListener("pointermove",move);root.classList.remove("ccs-hud-scaling");onSave();};
 grip.addEventListener("pointermove",move);grip.addEventListener("lostpointercapture",end,{once:true});
 });
}
