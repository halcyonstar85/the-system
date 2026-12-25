import {mapToClient} from "./map-geometry.mjs";
const NS="http://www.w3.org/2000/svg";
export const snapDuration=1460;
export function wireWarning(a,b,color){
 return '<g transform="translate('+((a.x+b.x)/2)+' '+((a.y+b.y)/2)+')"><path d="M0 -14L14 10H-14Z" fill="'+color+'" stroke="#101923" stroke-width="2"/><path d="M0 -6V2M0 4V7" stroke="#101923" stroke-width="3"/></g>';
}
export function snappedLine(a,b,elapsed){
 if(elapsed>=snapDuration)return "";
 const opacity=Math.min(1,(snapDuration-elapsed)/600);
 const length=Math.hypot(b.x-a.x,b.y-a.y),angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
 const p=Math.min(1,Math.max(0,(elapsed-380)/480));
 const recoil=1-(1-p)**4;
 const tip=length*(.5-.19*recoil);
 const bend=Math.min(35,length*.22)*(recoil*.38+Math.sin(p*Math.PI*3)*(1-p));
 const half='<path d="M0 0 Q'+tip*.55+' '+(-bend*.4)+' '+tip+' '+bend+'" fill="none" stroke="#110f0e" stroke-width="5"/>'+
  '<path d="M0 0 Q'+tip*.55+' '+(-bend*.4)+' '+tip+' '+bend+'" fill="none" stroke="'+(p===1?"#765b4a":"#ffd37c")+'" stroke-width="2.5"/>';
 const sparks=p>0&&p<1?Array.from({length:10},(_,i)=>'<path transform="translate('+length/2+' 0) rotate('+i*36+')" d="M'+(4+p*32)+' 0h9" stroke="#ffc062" stroke-width="3" opacity="'+(1-p)+'"/>').join(""):"";
 return '<g opacity="'+opacity+'"><g transform="translate('+a.x+' '+a.y+') rotate('+angle+')">'+half+'<g transform="translate('+length+' 0) rotate(180)">'+half+'</g>'+sparks+'</g>'+
  '<circle cx="'+b.x+'" cy="'+b.y+'" r="4" fill="#8796a3" stroke="#111"/>'+
  (elapsed<380?wireWarning(a,b,"#ff6856"):"")+'</g>';
}
const active=new Set(),lifting=new Set();
export function isLifting(id){return lifting.has(id);}
export function clearTrapAnimations(){for(const finish of active)finish();active.clear();lifting.clear();}
export function warning(node){
 node.animate?.([{transform:"scale(4)",opacity:0},{transform:"scale(3.2)",opacity:1,offset:0.15},
  {transform:"scale(3)",filter:"drop-shadow(0 0 6px #ff8200)",offset:0.58},{transform:"scale(1)",opacity:1}],
  {duration:1450,easing:"ease-out"});
}
function wood(){
 return '<rect x="-21" y="-82" width="42" height="164" rx="9" fill="#643619" stroke="#251509" stroke-width="3"/>'+
 '<path d="M-15 -74v147 M-7 -73l3 55 -3 31v52 M8 -78l3 60 -5 56v34" fill="none" stroke="#ad713c" stroke-width="4"/>'+
 [-60,52].map(y=>'<rect x="-22" y="'+y+'" width="44" height="9" fill="#605747" stroke="#251509"/>').join("")+
 '<ellipse cy="77" rx="20" ry="7" fill="#ca945a" stroke="#321e10" stroke-width="3"/><ellipse cy="77" rx="11" ry="3" fill="none" stroke="#835028"/>';
}
const rope='<path d="M0 -250V-28" stroke="#352213" stroke-width="9"/><path d="M0 -250V-28" stroke="#e3af65" stroke-width="5" stroke-dasharray="6 2"/>';
export function knot(){
 return rope+'<g fill="none" stroke-width="5" transform="rotate(-15)"><ellipse rx="42" ry="14" stroke="#40220e"/><ellipse cy="-4" rx="42" ry="14" stroke="#d1a05c"/><ellipse cy="-10" rx="40" ry="13" stroke="#af793e"/></g><path d="M0 -31L-12 -15H10Z" fill="#cd9658" stroke="#472914" stroke-width="3"/>';
}
export function animateTrap(w,s,onDone){
 if(!["logs","spikes","snare"].includes(w.payload))return;
 const t=s.tokens.get(w.target);
 if(!t||(!game.user.isGM&&(t.hidden||t.object?.visible===false)))return;
 const svg=document.createElementNS(NS,"svg");
 svg.setAttribute("viewBox","-260 -260 520 520");
 svg.style.cssText="position:fixed;pointer-events:none;z-index:51;transform:translate(-50%,-50%);overflow:visible";
 const logs=w.payload==="logs",snare=w.payload==="snare";
 const spikes=Array.from({length:6},(_,i)=>'<path d="M'+(-64+i*23)+' 15l9 -90 9 90Z" fill="#c3d1d2" stroke="#303437" stroke-width="3"/>').join("");
 svg.innerHTML=logs?[-1,1].map(()=>'<g><path d="M0 -80V-270" stroke="#a87b40" stroke-width="6"/>'+wood()+'</g>').join(""):
 snare?'<g>'+knot()+'</g>':'<g>'+spikes+'<g transform="translate(0 30) rotate(90)">'+wood()+'</g></g>';
 const debris=document.createElementNS(NS,"g");
 if(!snare)debris.innerHTML=Array.from({length:16},(_,i)=>'<path fill="'+(i%2?"#f4c57d":"#874c27")+'" d="M-5 0L4 -3L8 3Z"/>').join("");
 svg.append(debris);document.body.append(svg);
 const caught=snare&&w.state==="hanging",mesh=t.object?.mesh;
 let lifted=false,initialY;
 if(caught)lifting.add(w.id);
 function restore(){
  if(lifted&&!mesh.destroyed)mesh.position.y=initialY;
  lifted=false;
 }
 function finish(){
  restore();svg.remove();active.delete(finish);
  if(caught){lifting.delete(w.id);onDone?.();}
 }
 active.add(finish);
 const start=performance.now();
 function tick(now){
  const u=(now-start)/1500,p=Math.min(1,u/0.55),after=Math.max(0,(u-0.55)/0.45);
  if(!active.has(finish))return;
  if(u>=1||canvas.scene!==s){finish();return;}
  const pos=t.object?.center??{x:t.x+s.grid.size*t.width/2,y:t.y+s.grid.size*t.height/2};
  const at=mapToClient(canvas,pos);
  if(!at){finish();return;}
  const size=s.grid.size*(canvas.stage?.scale?.x??1)*5.2;
  Object.assign(svg.style,{left:at.x+"px",top:at.y+"px",width:size+"px",height:size+"px",opacity:String(Math.min(1,(1-u)*5))});
  if(logs){
   const angle=0.83*Math.cos(p*Math.PI/2)+0.28*Math.sin(after*Math.PI*0.8);
   for(let i=0;i<2;i++)svg.children[i].setAttribute("transform","translate("+(i?1:-1)*(21+180*Math.sin(angle))+" "+(180*(Math.cos(angle)-1))+")");
  }else if(snare){
   const lift=caught?-Math.sin(Math.PI*after)*(46+12*Math.cos(4*Math.PI*after)):after*-190;
   if(caught&&after>0&&mesh?.position&&!mesh.destroyed&&!t.object?.animationContexts?.size){
    if(!lifted){initialY=mesh.position.y;lifted=true;}
    mesh.position.y=initialY+lift*s.grid.size/100;
   }else restore();
   svg.children[0].setAttribute("transform","translate(0 "+(70*(1-p)*(1-p)+lift)+") scale("+(1.7-0.7*p)+")");
  }else svg.children[0].setAttribute("transform","translate(0 "+(142*(1-p*p)+60*after*after)+") rotate("+(-15*(1-p))+")");
  debris.style.opacity=String(after?1-after:0);
  Array.from(debris.children).forEach((node,i)=>{
   const v=90+i*7;
   node.setAttribute("transform","translate("+(Math.cos(i*2.4)*v*after)+" "+(Math.sin(i*2.4)*v*after+95*after*after)+") rotate("+(i*80+after*420)+")");
  });
  requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
}
