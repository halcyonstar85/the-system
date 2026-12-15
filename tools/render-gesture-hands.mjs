// Offline gesture sprite renderer using a skinned Three.js legacy geometry.
// Source: Leap Motion leapjs-rigged-hand (Apache-2.0), see assets/gesture-hands/NOTICE.md.
// No rendering dependency is loaded by Foundry.
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mul(a,1/(Math.hypot(...a)||1));
const mat=(a,b)=>a.map(row=>b[0].map((_,i)=>dot(row,b.map(r=>r[i])))),mv=(a,v)=>a.map(row=>dot(row,v)),I=[[1,0,0],[0,1,0],[0,0,1]],rad=d=>d*Math.PI/180;
function rx(d){const c=Math.cos(rad(d)),s=Math.sin(rad(d));return [[1,0,0],[0,c,-s],[0,s,c]];}
function ry(d){const c=Math.cos(rad(d)),s=Math.sin(rad(d));return [[c,0,s],[0,1,0],[-s,0,c]];}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const poses={
 idle:{curl:[[15,25,14],[5,22,18],[22,43,27],[29,48,27],[36,48,28]],spread:[-10,-3,0,4,10],eye:[.48,.85,.20],roll:-34},
 point:{curl:[[25,30,15],[0,0,0],[62,91,48],[68,94,55],[72,95,55]],spread:[-12,0,0,0,0],eye:[.27,.95,.15],roll:0},
 middle:{curl:[[20,30,35],[70,90,50],[0,0,0],[68,94,55],[72,95,55]],spread:[-50,0,0,0,0],eye:[.12,.98,.10],roll:0},
 grab:{curl:[[9,24,15],[13,48,52],[9,50,58],[16,53,55],[22,55,49]],spread:[24,10,2,-9,-18],eye:[.16,.93,-.32],roll:0}
};
function decode(mesh){
 const vertices=Array.from({length:mesh.vertices.length/3},(_,i)=>mesh.vertices.slice(i*3,i*3+3)),normals=Array.from({length:mesh.normals.length/3},(_,i)=>mesh.normals.slice(i*3,i*3+3)),tri=[];
 const f=mesh.faces;
 for(let i=0;i<f.length;){
  const type=f[i++],n=type&1?4:3,ids=f.slice(i,i+n);i+=n;
  if(type&2)i++;if(type&4)i+=mesh.uvs.length;if(type&8)i+=n*mesh.uvs.length;
  let ns;if(type&16){const k=f[i++];ns=Array(n).fill(k);}if(type&32){ns=f.slice(i,i+n);i+=n;}
  if(type&64)i++;if(type&128)i+=n;
  tri.push({ids:ids.slice(0,3),ns:ns?.slice(0,3)});if(n===4)tri.push({ids:[ids[0],ids[2],ids[3]],ns:ns?[ns[0],ns[2],ns[3]]:null});
 }
 return {vertices,normals,tri};
}
function skin(mesh,pose){
 const {vertices,normals,tri}=decode(mesh),rest=[],rot=[],pos=[];
 for(let i=0;i<mesh.bones.length;i++){
  const b=mesh.bones[i],p=b.parent,m=b.name.match(/Finger_(\d)(\d)/);
  const f=m?Number(m[1]):-1,j=m?Number(m[2]):-1;
  let local=f>=0&&j<3?rx(pose.curl[f][j]):I;
  if(j===0)local=mat(ry(pose.spread[f]),local);
  rest[i]=p<0?b.pos:add(rest[p],b.pos);
  rot[i]=p<0?local:mat(rot[p],local);
  pos[i]=p<0?b.pos:add(pos[p],mv(rot[p],b.pos));
 }
 const k=mesh.influencesPerVertex||2,skinV=[],skinN=[];
 for(let i=0;i<vertices.length;i++){
  let v=[0,0,0],n=[0,0,0];
  for(let j=0;j<k;j++){
   const b=mesh.skinIndices[i*k+j],w=mesh.skinWeights[i*k+j];if(!w)continue;
   v=add(v,mul(add(pos[b],mv(rot[b],sub(vertices[i],rest[b]))),w));
   n=add(n,mul(mv(rot[b],normals[i]),w));
  }
  skinV.push(v);skinN.push(norm(n));
 }
 // Recalculate smooth normals from the deformed geometry: the legacy
 // source stores face-normal indices independently from vertex indices.
 const sums=skinV.map(()=>[0,0,0]);
 for(const t of tri){const [a,b,c]=t.ids.map(i=>skinV[i]),n=cross(sub(b,a),sub(c,a));for(const i of t.ids)sums[i]=add(sums[i],n);}
 return {skinV,skinN:sums.map(norm),tri,pos,rest,vertices};
}
function projectFrame(mesh,which,armored=false,size=192){
 const pose=poses[which],{skinV,skinN,tri,pos,rest,vertices}=skin(mesh,pose),eye=norm(pose.eye),right=norm(cross([0,0,1],eye)),up=norm(cross(eye,right));
 // Orthographic view from the dorsal side. Align the actual index end,
 // not an arbitrary image edge, to the shared 2D cursor origin.
 const tipBone=which==="middle"?12:8;
 const anchor=which==="grab"?mul(add(add(pos[8],pos[12]),pos[16]),1/3):pos[tipBone];
 const r=rad(pose.roll),cs=Math.cos(r),sn=Math.sin(r),scale=size/14.5,origin=[size*.36,size*.21];
 const screen=skinV.map(v=>{const a=sub(v,anchor),x=dot(a,right),y=-dot(a,up);return [origin[0]+scale*(x*cs-y*sn),origin[1]+scale*(x*sn+y*cs),dot(a,eye)];});
 // The skeletal tip lies slightly inside the mesh. Align the actual distal
 // surface of the index finger, not the hidden joint, to the cursor.
 if(which!=="grab"){
  const d=sub(pos[tipBone],pos[tipBone-1]),x=dot(d,right),y=-dot(d,up),dir=norm([x*cs-y*sn,x*sn+y*cs,0]);
  const k=mesh.influencesPerVertex||2;
  let best=-Infinity,tip=null;
  for(let i=0;i<screen.length;i++){
   let weight=0;for(let j=0;j<k;j++)if([tipBone-1,tipBone].includes(mesh.skinIndices[i*k+j]))weight+=mesh.skinWeights[i*k+j];
   if(weight<.5)continue;
   const q=dot([screen[i][0],screen[i][1],0],dir);
   if(q>best){best=q;tip=screen[i];}
  }
  if(tip){const dx=origin[0]-tip[0],dy=origin[1]-tip[1];for(const v of screen){v[0]+=dx;v[1]+=dy;}}
 }
 const depth=new Float64Array(size*size).fill(-Infinity),rgba=new Uint8Array(size*size*4),shade=new Float64Array(size*size),armor=new Uint8Array(size*size);
 const light=norm(add(eye,add(mul(up,.50),mul(right,-.40))));
 for(const t of tri){
  const [a,b,c]=t.ids.map(i=>screen[i]),area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);if(Math.abs(area)<1e-6)continue;
  const xmin=clamp(Math.floor(Math.min(a[0],b[0],c[0])),0,size-1),xmax=clamp(Math.ceil(Math.max(a[0],b[0],c[0])),0,size-1);
  const ymin=clamp(Math.floor(Math.min(a[1],b[1],c[1])),0,size-1),ymax=clamp(Math.ceil(Math.max(a[1],b[1],c[1])),0,size-1);
  for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){
   const u=((b[0]-(x+.5))*(c[1]-(y+.5))-(b[1]-(y+.5))*(c[0]-(x+.5)))/area;
   const v=((c[0]-(x+.5))*(a[1]-(y+.5))-(c[1]-(y+.5))*(a[0]-(x+.5)))/area,w=1-u-v;
   if(u<0||v<0||w<0)continue;
   const z=u*a[2]+v*b[2]+w*c[2],i=y*size+x;if(z<=depth[i])continue;depth[i]=z;
   const ns=t.ids.map(i=>skinN[i]),normal=norm(add(add(mul(ns[0],u),mul(ns[1],v)),mul(ns[2],w)));
   const rim=Math.pow(1-Math.abs(dot(normal,eye)),2.1),diff=clamp(dot(normal,light),0,1);
   const vertex=t.ids.map(i=>vertices[i]),restp=add(add(mul(vertex[0],u),mul(vertex[1],v)),mul(vertex[2],w));
   shade[i]=clamp(.17+.52*diff+.20*rim,.14,.95);
   // Gold cuff accent follows mesh's original wrist band; no extra geometry.
   // Project the gold cuff and a simple angular dorsal emblem onto the
   // mesh in bind coordinates, so accents remain attached as the rig flexes.
   const [bx,by,bz]=restp;
   const cuff=bz<.04&&bz>-.27;
   const panel=by>0&&bz>.35&&bz<1.85&&Math.abs(bx)<.78;
   const emblem=panel&&(Math.abs(bz-(1.62-Math.abs(bx)*1.2))<.085||Math.abs(bz-(.54+Math.abs(bx)*.38))<.075||Math.abs(bx)<.065&&bz<1.6);
   armor[i]=armored&&(cuff||emblem)?1:0;
  }
 }
 // Render a subtly translucent hologram. A narrow edge is made only at the
 // visible silhouette, avoiding the old double glow and noisy outlines.
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x;if(depth[i]===-Infinity)continue;
  const edge=x===0||y===0||x===size-1||y===size-1||[i-1,i+1,i-size,i+size].some(j=>depth[j]===-Infinity);
  const a=edge?Math.max(shade[i],.88):shade[i];rgba[i*4]=armor[i]?239:255;rgba[i*4+1]=armor[i]?193:255;rgba[i*4+2]=armor[i]?107:255;rgba[i*4+3]=Math.round(255*a);
 }
 return {rgba,size,origin,screen,anchor};
}
// Uncompressed PNG, deterministic and dependency-free (the sprites are tiny).
const bytes=(n)=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
function crc32(a){let c=0xffffffff;for(const b of a){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function png(frame){
 const {rgba,size}=frame,raw=new Uint8Array(size*(size*4+1));for(let y=0;y<size;y++)raw.set(rgba.subarray(y*size*4,(y+1)*size*4),y*(size*4+1)+1);
 let a=1,b=0;for(const v of raw){a=(a+v)%65521;b=(b+a)%65521;}
 const z=[0x78,0x01];for(let i=0;i<raw.length;i+=65535){const n=Math.min(65535,raw.length-i);z.push(i+n===raw.length?1:0,n&255,n>>>8,(~n)&255,((~n)>>>8)&255);for(let j=0;j<n;j++)z.push(raw[i+j]);}z.push(...bytes((b<<16)|a));
 const out=[137,80,78,71,13,10,26,10];function chunk(type,data){const k=[...type].map(x=>x.charCodeAt(0)),d=k.concat(Array.from(data));out.push(...bytes(data.length));for(const v of d)out.push(v);out.push(...bytes(crc32(d)));}
 chunk("IHDR",[...bytes(size),...bytes(size),8,6,0,0,0]);chunk("IDAT",z);chunk("IEND",[]);return new Uint8Array(out);
}
function base64(data){const chars="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";let s="";for(let i=0;i<data.length;i+=3){const n=(data[i]<<16)|((data[i+1]??0)<<8)|(data[i+2]??0);s+=chars[n>>>18]+chars[(n>>>12)&63]+(i+1<data.length?chars[(n>>>6)&63]:"=")+(i+2<data.length?chars[n&63]:"=");}return s;}
// Composite the mask onto a dark background for a faithful holographic preview.
function preview(frame,color=[90,210,242]){
 const rgba=new Uint8Array(frame.rgba);
 for(let i=0;i<rgba.length;i+=4){
  const alpha=rgba[i+3]/255,gold=rgba[i]===239&&rgba[i+1]===193,ink=gold?[239,193,107]:color;
  for(let k=0;k<3;k++)rgba[i+k]=Math.round(20*(1-alpha)+ink[k]*alpha);
  rgba[i+3]=255;
 }
 return {...frame,rgba};
}
// Indexed PNG: one byte per pixel; the palette encodes opacity. Rendering
 // is offline, and all clients reuse the same small, local image assets.
function maskPng(frame,goldOnly=false){
 const {rgba,size}=frame,raw=new Uint8Array(size*(size+1));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4;
  raw[y*(size+1)+x+1]=goldOnly&&!(rgba[i]===239&&rgba[i+1]===193)?0:rgba[i+3];
 }
 let a=1,b=0;for(const v of raw){a=(a+v)%65521;b=(b+a)%65521;}
 const z=[0x78,0x01];for(let i=0;i<raw.length;i+=65535){const n=Math.min(65535,raw.length-i);z.push(i+n===raw.length?1:0,n&255,n>>>8,(~n)&255,((~n)>>>8)&255);for(let j=0;j<n;j++)z.push(raw[i+j]);}z.push(...bytes((b<<16)|a));
 const out=[137,80,78,71,13,10,26,10];
 function chunk(type,data){const k=[...type].map(x=>x.charCodeAt(0)),d=k.concat(Array.from(data));out.push(...bytes(data.length));for(const v of d)out.push(v);out.push(...bytes(crc32(d)));}
 chunk("IHDR",[...bytes(size),...bytes(size),8,3,0,0,0]);chunk("PLTE",new Uint8Array(256*3).fill(255));chunk("tRNS",Uint8Array.from({length:256},(_,i)=>i));chunk("IDAT",z);chunk("IEND",[]);return new Uint8Array(out);
}
// Stylize a rig-rendered pose to match the approved translucent scanline
// UI cursors. Preserve the anatomical silhouette and hotspot exactly.
function scanlineMask(frame){
 const {size,rgba}=frame,out=new Uint8Array(rgba),inside=(x,y)=>x>=0&&y>=0&&x<size&&y<size&&rgba[(y*size+x)*4+3]>0;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4;if(!rgba[i+3])continue;
  let edge=3;
  for(let d=1;d<=2;d++)if(!inside(x-d,y)||!inside(x+d,y)||!inside(x,y-d)||!inside(x,y+d)){edge=d;break;}
  const stripe=(y%4===0?.10:y%4===1?.035:0),shading=rgba[i+3]/255;
  const alpha=edge===1?.86:edge===2?.56:clamp(.16+.22*shading+stripe,.16,.49);
  out[i]=out[i+1]=out[i+2]=255;out[i+3]=Math.round(alpha*255);
 }
 return {...frame,rgba:out};
}
export {projectFrame,png,base64,preview,maskPng,scanlineMask};
