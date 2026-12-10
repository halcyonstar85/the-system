// Phase-driven fly casts: rod acceleration, loop turnover, fly height and water contact.
export const FLY_CYCLE=3200,FLY_RADIUS=1.15,FLY_SWEEP=1.31;
const ROD=[[0,-1.13],[0.12,-1.31],[0.3,-0.21],[0.43,-0.14],[0.75,-0.14],[1,-1.13]];
const TRAVEL=[[0,-0.45],[0.16,-0.7],[0.38,0.15],[0.68,0.85],[0.76,0.82],[1,-0.45]];
const HEIGHT=[[0,0.24],[0.2,0.38],[0.4,0.29],[0.68,0.012],[0.76,0.012],[1,0.24]];
const LOOP=[[0,0],[0.15,0.05],[0.32,1],[0.48,0.75],[0.68,0],[1,0]];
export function flySmooth(v){const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);}
function sample(keys,t){for(let i=1;i<keys.length;i++){const [end,b]=keys[i];if(t<=end){const [start,a]=keys[i-1];return a+(b-a)*flySmooth((t-start)/(end-start));}}return keys[keys.length-1][1];}
export function flyRipple(height){return 1-flySmooth(height/.075);}
export function flyFlight(elapsed,grid,heading={x:1,y:0}){
 const cycles=Math.max(0,elapsed)/FLY_CYCLE,t=cycles%1;
 const length=Math.hypot(heading.x,heading.y),ux=length?heading.x/length:1,uy=length?heading.y/length:0;
 const sweep=sample(ROD,t),travel=sample(TRAVEL,t),height=sample(HEIGHT,t),loop=sample(LOOP,t);
 const lateral=.28*Math.sin(Math.PI*t)**2*Math.sin(cycles*1.7);
 return {phase:t,x:grid*(ux*travel-uy*lateral),y:grid*(uy*travel+ux*lateral),sweep,lift:height*grid,loop,ripple:flyRipple(height)};
}
export function flyLineGeometry(tip,fly,rodAngle,loop,size){
 const dx=fly.x-tip.x,dy=fly.y-tip.y,L=Math.hypot(dx,dy),rx=Math.cos(rodAngle),ry=Math.sin(rodAngle);
 const ux=L>1e-6?dx/L:rx,uy=L>1e-6?dy/L:ry;
 const nx=-uy,ny=ux,b=Math.max(0,Math.min(1,loop)),overshoot=Math.min(L*.45,size*.8),width=Math.min(L*.18,size*.3);
 const nose={x:tip.x+dx*(.5+.5*b)+b*(ux*overshoot+nx*width),y:tip.y+dy*(.5+.5*b)+b*(uy*overshoot+ny*width)};
 const tx=ux*L/6*(1-b)-nx*width*b,ty=uy*L/6*(1-b)-ny*width*b;
 return {nose,cp1:{x:tip.x+rx*L*(.17+.33*b),y:tip.y+ry*L*(.17+.33*b)},cp2:{x:nose.x-tx,y:nose.y-ty},cp3:{x:nose.x+tx,y:nose.y+ty},cp4:{x:fly.x+ux*L*(-.16+.34*b),y:fly.y+uy*L*(-.16+.34*b)}};
}
export function flyLinePath(tip,fly,rodAngle,loop,size){
 const {nose,cp1,cp2,cp3,cp4}=flyLineGeometry(tip,fly,rodAngle,loop,size);
 const xy=p=>p.x.toFixed(2)+" "+p.y.toFixed(2);
 return "M "+xy(tip)+" C "+xy(cp1)+" "+xy(cp2)+" "+xy(nose)+" C "+xy(cp3)+" "+xy(cp4)+" "+xy(fly);
}
export function flyLanding(center,elapsed,grid,bounds=null,heading={x:1,y:0},flight=null){
 const f=flight??flyFlight(elapsed,grid,heading),p={x:center.x+f.x,y:center.y+f.y};
 if(bounds&&bounds.right>bounds.left&&bounds.bottom>bounds.top){
  p.x=Math.max(bounds.left,Math.min(bounds.right,p.x));
  p.y=Math.max(bounds.top,Math.min(bounds.bottom,p.y));
 }
 return p;
}
export function flySearching(entry){return entry.ability==="dex"&&!entry.hookPoint&&(entry.mode==="cast"||entry.mode==="line");}
export function validFlyLanding(center,point,grid){return Number.isFinite(point?.x)&&Number.isFinite(point?.y)&&Math.hypot(point.x-center.x,point.y-center.y)<=FLY_RADIUS*grid+1e-6;}
