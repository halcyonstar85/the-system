import {ENCHANTED_STYLES,enchantedMotion} from "./enchanted-fishing-style.mjs";
const NS="http://www.w3.org/2000/svg",TAU=Math.PI*2;
function node(parent,tag,attrs={}){const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));parent.append(el);return el;}
const pt=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}),xy=p=>p.x.toFixed(2)+" "+p.y.toFixed(2);
const pos=(el,p)=>{el.setAttribute("cx",p.x);el.setAttribute("cy",p.y);};
const trans=(el,p,scale=1,angle=0)=>el.setAttribute("transform","translate("+xy(p)+") rotate("+angle+") scale("+scale+")");
const show=(el,on)=>el.style.display=on?"":"none";
export function createEnchantedFX(parent,key){
 const info=ENCHANTED_STYLES[key];if(!info)return null;
 const root=node(parent,"g"),cast=node(root,"g"),stream=node(cast,"g"),surface=node(cast,"g"),performer=node(cast,"g");
 const bands=Array.from({length:3},(_,i)=>({halo:node(stream,"path",{fill:"none",stroke:info.colors[i],"stroke-width":9,opacity:.18,"stroke-linecap":"round","stroke-linejoin":"round"}),core:node(stream,"path",{fill:"none",stroke:info.colors[i],"stroke-width":2.2,"stroke-linecap":"round","stroke-linejoin":"round"})}));
 const glyph=(parent,i)=>{const n=node(parent,"text",{fill:info.colors[i%3],"font-family":"serif","font-size":18,"text-anchor":"middle","dominant-baseline":"central",stroke:"#101e38","stroke-width":.25,"paint-order":"stroke"});n.textContent=info.glyphs[i%info.glyphs.length];return n;};
 const traveling=Array.from({length:13},(_,i)=>glyph(stream,i)),symbols=Array.from({length:9},(_,i)=>glyph(surface,i));
 const rings=Array.from({length:3},(_,i)=>node(surface,"ellipse",{fill:"none",stroke:info.colors[i],"stroke-width":1.5,"stroke-dasharray":key==="warlock"?"5 8":key==="sorcerer"?"2 6":"none"}));
 const glints=Array.from({length:12},(_,i)=>node(surface,"circle",{r:2,fill:info.colors[i%3]}));
 const instrument=node(performer,"g");if(key==="bard"){node(instrument,"ellipse",{cx:0,cy:5,rx:9,ry:13,fill:"#c79a50",stroke:"#fff0b3","stroke-width":1.4});node(instrument,"path",{d:"M -2 -5 L 8 -26 L 12 -25 L 4 0 M 1 -3 L 9 -25",stroke:"#ffe5a5","stroke-width":2.5,fill:"none"});node(instrument,"circle",{cx:0,cy:2,r:3,fill:"#744d30"});}
 const aura=node(performer,"circle",{fill:"none",stroke:info.colors[0],"stroke-width":1.5});
 const returnGroup=node(root,"g"),hand=key==="bard"?null:node(returnGroup,"image",{x:-32,y:-40,width:64,height:64,href:"modules/the-system/assets/professions/enchanted-fishing/"+key+"-hand.svg"});
 const music=key==="bard"?node(returnGroup,"g"):null;
 const musicBands=music?Array.from({length:3},(_,i)=>node(music,"path",{fill:"none",stroke:info.colors[i],"stroke-width":2,"stroke-linecap":"round"})):[];
 const carrierNotes=music?Array.from({length:9},(_,i)=>glyph(music,i)):[];
 const fish=node(returnGroup,"g");
 node(fish,"path",{d:"M -14 0 Q -4 -9 10 0 Q -4 9 -14 0 L -22 -7 L -22 7Z",fill:"#b9dbe8",stroke:"#eff9ff","stroke-width":1.1});node(fish,"circle",{cx:6,cy:-1,r:1.5,fill:"#24465d"});
 const drops=Array.from({length:12},()=>node(returnGroup,"path",{fill:"none",stroke:"#d3f5ff","stroke-width":2,"stroke-linecap":"round"}));
 const trails=Array.from({length:9},(_,i)=>glyph(returnGroup,i));show(root,false);
 return {key,info,root,cast,stream,surface,performer,instrument,aura,bands,traveling,symbols,rings,glints,returnGroup,hand,music,musicBands,carrierNotes,fish,drops,trails};
}
export function paintEnchantedFX(f,{mode,elapsed,action,now,hand:origin,target,size,bite=0,reel=0}){
 const m=enchantedMotion(mode,elapsed,action),{key}=f;
 const visible=mode!=="ready";show(f.root,visible);if(!visible)return;
 const dx=target.x-origin.x,dy=target.y-origin.y,d=Math.max(1,Math.hypot(dx,dy)),nx=-dy/d,ny=dx/d;
 const time=now/1000,warlock=key==="warlock",bard=key==="bard",pulse=1+.3*bite+.18*reel;
 const strength=size*(warlock?.23:bard?.14:.18)*pulse;
 function streamPoint(u,i){const p=pt(origin,target,u),envelope=Math.sin(Math.PI*u),phase=time*(warlock?3.7:2.5)+i*TAU/3+u*TAU*(warlock?2.5:bard?1.3:1.8),wave=warlock?Math.sin(phase)+.27*Math.sin(phase*2.8):Math.sin(phase);return {x:p.x+nx*wave*strength*envelope,y:p.y+ny*wave*strength*envelope-size*.07*envelope};}
 show(f.cast,!m.hand);f.cast.setAttribute("opacity",m.opacity);
 for(let i=0;i<3;i++){const points=Array.from({length:25},(_,n)=>streamPoint(n/24*m.reach,i)),path="M "+points.map(xy).join(" L ");for(const el of [f.bands[i].halo,f.bands[i].core])el.setAttribute("d",path);f.bands[i].halo.setAttribute("stroke-width",Math.max(3,size*.10));f.bands[i].core.setAttribute("stroke-width",Math.max(1.4,size*.024));}
 f.traveling.forEach((el,i)=>{const u=(time*(bard?.48:.64)+i/f.traveling.length)%1;show(el,u<=m.reach);trans(el,streamPoint(u,i%3),Math.max(.45,size/105)*(bard?1.2:.85),warlock?Math.sin(time*3+i)*35:0);el.setAttribute("opacity",.5+.5*Math.sin(Math.PI*u));});
 const reached=m.reach>.88;show(f.surface,reached);
 f.rings.forEach((el,i)=>{const u=(time*(bard?.85:.5)+i/3)%1;pos(el,target);el.setAttribute("rx",size*(.07+.43*u)*pulse);el.setAttribute("ry",size*(.045+.25*u)*pulse);el.setAttribute("opacity",(1-u)*.7);});
 f.symbols.forEach((el,i)=>{const a=i/9*TAU+time*(warlock?-.65:.7),r=size*(.22+.14*Math.sin(time*2+i));trans(el,{x:target.x+Math.cos(a)*r,y:target.y+Math.sin(a)*r*.62-size*.12*Math.sin(time*2+i)},Math.max(.45,size/100),warlock?i*40+time*15:0);el.setAttribute("opacity",.55+.4*Math.sin(time*2+i));});
 f.glints.forEach((el,i)=>{const a=i/12*TAU+time*.9,r=size*(.09+.34*((time*.35+i/12)%1));pos(el,{x:target.x+Math.cos(a)*r,y:target.y+Math.sin(a)*r*.7});el.setAttribute("r",Math.max(1,size*.018));el.setAttribute("opacity",.25+.65*Math.abs(Math.sin(time*3+i)));});
 trans(f.performer,origin,Math.max(.35,size/90),bard?Math.sin(time*5)*8:0);f.aura.setAttribute("r",11+4*Math.sin(time*3));f.aura.setAttribute("opacity",.6);
 show(f.returnGroup,m.hand);if(!m.hand)return;
 const t=m.progress,at=pt(origin,target,m.returnTravel);at.y-=size*(.10+.14*Math.sin(Math.PI*t));
 f.returnGroup.setAttribute("opacity",Math.min(1,t*12,(1-t)*10));
 if(f.hand)trans(f.hand,at,Math.max(.34,size/100),Math.sin(time*5)*5);
 if(f.music){
  // A rotating cradle of music supports the fish instead of a spectral hand.
  const center={x:at.x+size*.03,y:at.y+size*.16},phase=time*4.5;
  for(let i=0;i<f.musicBands.length;i++){
   const points=Array.from({length:25},(_,j)=>{const a=j/24*TAU+phase+i*TAU/3,r=size*(.24+i*.035);return {x:center.x+Math.cos(a)*r,y:center.y+Math.sin(a)*r*.48+Math.sin(a*2+phase)*size*.055};});
   f.musicBands[i].setAttribute("d","M "+points.map(xy).join(" L "));
   f.musicBands[i].setAttribute("opacity",.4+i*.13);
   f.musicBands[i].setAttribute("stroke-width",Math.max(1.2,size*.022));
  }
  f.carrierNotes.forEach((el,i)=>{const a=i/f.carrierNotes.length*TAU+phase,r=size*(.23+.04*Math.sin(phase+i));trans(el,{x:center.x+Math.cos(a)*r,y:center.y+Math.sin(a)*r*.58-size*.06},Math.max(.48,size/88),Math.sin(a)*16);el.setAttribute("opacity",.7+.3*Math.sin(a)**2);});
 }
 trans(f.fish,{x:at.x+size*.03,y:at.y+size*.16},Math.max(.4,size/95),Math.sin(time*26)*23);
 f.drops.forEach((el,i)=>{const u=(t*4+i/12)%1,a=i/12*TAU,r=size*(.06+.25*u),p={x:at.x+Math.cos(a)*r,y:at.y+size*.18+Math.sin(a)*r-Math.sin(Math.PI*u)*size*.15};el.setAttribute("d","M "+xy(p)+" l "+(Math.cos(a)*size*.06)+" "+(Math.sin(a)*size*.06));el.setAttribute("opacity",1-u);});
 f.trails.forEach((el,i)=>{const u=Math.min(1,m.returnTravel+i*.035),p=pt(origin,target,u);trans(el,{x:p.x+nx*Math.sin(time*4+i)*size*.1,y:p.y+ny*Math.sin(time*4+i)*size*.1-size*.1},Math.max(.25,size/150));el.setAttribute("opacity",(1-i/9)*.65);});
}
