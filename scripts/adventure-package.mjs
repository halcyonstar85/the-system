// Self-contained adventure-preparation ZIP. Store original asset bytes; no
// canvas screenshot, re-encoding, external ZIP library or scene mutation.
const MAX_BYTES=512*1024*1024,MAX_FILES=6000;
const TABLE=Uint32Array.from({length:256},(_,i)=>{let n=i;for(let j=0;j<8;j++)n=(n&1)?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
export function crc32(bytes){let n=0xffffffff;for(const b of bytes)n=TABLE[(n^b)&255]^(n>>>8);return (n^0xffffffff)>>>0;}
const le=(n)=>new DataView(new ArrayBuffer(n));
const bytes=v=>new Uint8Array(v.buffer);
const safe=s=>String(s??"").normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g,"-").replace(/^[.-]+|[.-]+$/g,"").slice(0,100)||"asset";
const idOf=l=>String(l?._id??l?.id??"");
export function createStoredZip(entries){
 if(entries.length>MAX_FILES)throw Error("Too many archive files. Export fewer levels.");
 const encoder=new TextEncoder(),parts=[],central=[],names=new Set();let offset=0,centralSize=0;
 for(const entry of entries){
  if(names.has(entry.name)||entry.name.startsWith("/")||entry.name.split("/").some(p=>p===".."||!p))throw Error("Invalid or duplicate archive path: "+entry.name);
  names.add(entry.name);
  const name=encoder.encode(entry.name),data=entry.data;if(!(data instanceof Uint8Array)||name.length>65535)throw Error("Invalid archive entry.");
  const length=data.byteLength,crc=crc32(data);
  if(offset+length+name.length+30>MAX_BYTES)throw Error("Artwork package exceeds 512 MiB. Export fewer levels at a time.");
  const h=le(30);h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(12,0x21,true);h.setUint32(14,crc,true);h.setUint32(18,length,true);h.setUint32(22,length,true);h.setUint16(26,name.length,true);
  const c=le(46);c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);c.setUint16(14,0x21,true);c.setUint32(16,crc,true);c.setUint32(20,length,true);c.setUint32(24,length,true);c.setUint16(28,name.length,true);c.setUint32(42,offset,true);
  parts.push(bytes(h),name,data);central.push(bytes(c),name);offset+=30+name.length+length;centralSize+=46+name.length;
 }
 const end=le(22);end.setUint32(0,0x06054b50,true);end.setUint16(8,entries.length,true);end.setUint16(10,entries.length,true);end.setUint32(12,centralSize,true);end.setUint32(16,offset,true);
 return new Blob([...parts,...central,bytes(end)],{type:"application/zip"});
}
export function orderedLevels(sceneData){
 return (sceneData.levels??[]).map(l=>({id:idOf(l),name:l.name??idOf(l),bottom:Number(l.elevation?.bottom??0),top:l.elevation?.top==null?null:Number(l.elevation.top),topInclusive:!!l.elevation?.topInclusive})).filter(l=>l.id).sort((a,b)=>a.bottom-b.bottom);
}
export function chooseExportLevels(levels,defaultId,above=true,below=false){
 if(!levels.length)return [];
 const i=levels.findIndex(l=>l.id===defaultId);if(i<0)throw Error("Select a valid default level.");
 return levels.filter((_,j)=>j===i||above&&j>i||below&&j<i).map(l=>l.id);
}
const tileOnLevel=(tile,selected,levels)=>{
 if(!levels.length)return true;
 const explicit=Array.isArray(tile.levels)?tile.levels:[];
 if(explicit.length)return explicit.some(id=>selected.has(id));
 const z=Number(tile.elevation??0);
 return levels.some(l=>selected.has(l.id)&&z>=l.bottom&&(l.top==null||z<l.top||l.topInclusive&&z===l.top));
};
const clone=v=>JSON.parse(JSON.stringify(v));
// Retain all geometry for authoring, but no existing actors, private notes,
// fog exploration or module flags. Record omitted art rather than implying
// the package is a restorable backup.
export function prepareSceneAssets(raw,defaultId,selectedIds,includeTiles=true,referenceIds=[]){
 const levels=orderedLevels(raw),selected=new Set(selectedIds),reference=new Set(referenceIds.filter(id=>!selected.has(id))),requests=[],omitted=[];
 if(levels.length&&(!selected.has(defaultId)||!levels.some(l=>l.id===defaultId)))throw Error("Default level must be included.");
 const keep=["name","width","height","padding","shiftX","shiftY","grid","environment","tokenVision","initial","initialLevel","background","foreground","backgroundColor","levels","walls","lights","regions","drawings","tiles","sounds"];
 const scene=clone(Object.fromEntries(keep.filter(k=>raw[k]!==undefined).map(k=>[k,raw[k]])));
 scene._id=raw._id??raw.id;
 if(levels.length)scene.initialLevel=defaultId;
 const art=(obj,key,include,label,owner,role)=>{
  if(!obj||typeof obj[key]!=="string"||!obj[key])return;
  const src=obj[key];
  if(!include){omitted.push({owner,role});obj[key]=null;return;}
  requests.push({src,label,owner,role,obj,key});
 };
 // New scenes use level backgrounds, older scenes may use a scene background.
 art(scene.background,"src",!levels.length||reference.size>0,"scene-background","scene","background");
 art(scene.foreground,"src",!levels.length||reference.size>0,"scene-foreground","scene","foreground");
 for(const l of scene.levels??[]){
  const id=idOf(l),use=selected.has(id)||reference.has(id),label=safe(l.name)+"-"+safe(id);
  art(l.background,"src",use,label+"-background",id,"background");
  art(l.foreground,"src",use,label+"-foreground",id,"foreground");
  if(l.fog)l.fog={src:null};
 }
 for(const [i,t] of (scene.tiles??[]).entries()){
  const id=idOf(t)||String(i+1);
  art(t.texture,"src",includeTiles&&tileOnLevel(t,new Set([...selected,...reference]),levels),"tile-"+safe(id),id,"tile");
 }
 for(const [i,d] of (scene.drawings??[]).entries())if(typeof d.texture==="string")art(d,"texture",includeTiles&&tileOnLevel(d,new Set([...selected,...reference]),levels),"drawing-"+safe(idOf(d)||String(i+1)),idOf(d)||String(i+1),"drawing");
 // Do not expose executable embedded region scripts, module flags or sound
 // media. The geometry, conditions and names are enough for planning.
 for(const collection of ["levels","walls","lights","regions","drawings","tiles","sounds"]){
  for(const doc of scene[collection]??[]){delete doc.flags;delete doc._stats;if(collection==="regions")doc.behaviors=(doc.behaviors??[]).filter(b=>b.type==="changeLevel").map(b=>({name:b.name,type:b.type,disabled:!!b.disabled,system:{movementActions:b.system?.movementActions??[]}}));if(collection==="sounds"){delete doc.path;delete doc.src;}}
 }
 return {scene,levels,selectedIds:[...selected],referenceIds:[...reference],requests,omitted};
}
const jsonEntry=(name,value)=>({name,data:new TextEncoder().encode(JSON.stringify(value,null,2))});
function extension(src,mime){
 const type=(mime??"").split(";")[0].toLowerCase(),types={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif","image/svg+xml":"svg","image/avif":"avif","video/webm":"webm","video/mp4":"mp4"};
 return types[type]??(/\.([a-z0-9]{2,6})(?:[?#]|$)/i.exec(src)?.[1]?.toLowerCase()||"bin");
}
export async function fetchArtwork(src){
 const url=new URL(src,document.baseURI);
 if(!["http:","https:","data:","blob:"].includes(url.protocol))throw Error("Unsupported artwork URL protocol.");
 const res=await fetch(url,{credentials:"same-origin",cache:"default"});
 if(!res.ok)throw Error("HTTP "+res.status);
 const type=res.headers.get("content-type")??"";
 if(/text\/html|application\/json/i.test(type))throw Error("Server returned a page instead of artwork.");
 const length=Number(res.headers.get("content-length"));
 if(Number.isFinite(length)&&length>MAX_BYTES)throw Error("Artwork exceeds the package size limit.");
 const data=new Uint8Array(await res.arrayBuffer());if(!data.length)throw Error("Artwork file is empty.");
 return {data,type};
}
export async function assembleAdventurePackage(raw,options,context,{load=fetchArtwork,onProgress=()=>{}}={}){
 const p=prepareSceneAssets(raw,options.defaultId,options.selectedIds,options.includeTiles,options.referenceIds??[]),entries=[],assets=[],missing=[],cached=new Map();let total=0;
 for(const [i,r] of p.requests.entries()){
  onProgress(i+1,p.requests.length,r.label);
  const original=/^(data|blob):/i.test(r.src)?"embedded/browser asset":r.src;
  let file=cached.get(r.src);
  if(!file){
   try{
    const {data,type}=await load(r.src);if(!(data instanceof Uint8Array)||!data.length)throw Error("Artwork is empty.");
    if(total+data.byteLength>MAX_BYTES)throw Error("512 MiB limit reached; export fewer levels.");
    const path="artwork/"+String(i+1).padStart(3,"0")+"-"+safe(r.label)+"."+extension(r.src,type);
    file={path,size:data.byteLength,type};entries.push({name:path,data});total+=data.byteLength;
   }catch(e){file={error:String(e.message??e)};}
   cached.set(r.src,file);
  }
  if(file.error){missing.push({owner:r.owner,role:r.role,source:original,error:file.error});r.obj[r.key]=null;}
  else{assets.push({owner:r.owner,role:r.role,source:original,...file});r.obj[r.key]=file.path;}
 }
 const manifest={schema:"tower-saga-adventure-package-v1",sceneId:p.scene._id,sceneName:p.scene.name,defaultLevelId:options.defaultId||null,levels:p.levels.map(l=>({...l,included:p.selectedIds.includes(l.id),referenceOnly:p.referenceIds.includes(l.id)})),assets,missing,omitted:p.omitted,geometry:"scene.json",context:"adventure-context.json",note:"Original geometry retained across all elevations. Asset paths in scene.json refer to the archive, not the Foundry server. This is an authoring package, not a Foundry restore file."};
 entries.unshift(jsonEntry("manifest.json",manifest),jsonEntry("scene.json",p.scene),jsonEntry("adventure-context.json",context),{name:"README.txt",data:new TextEncoder().encode("TOWER SAGA — ADVENTURE PREPARATION\nUpload this ZIP to your adventure author. Start with manifest.json, then scene.json and adventure-context.json. Artwork is copied byte-for-byte from Foundry. Check missing and omitted entries in the manifest. The default playable level is explicitly recorded; reference-only levels are marked separately and never designate additional playable floors. This package is not a Foundry scene importer or full asset backup. Original scene remains unchanged.\n")});
 return {blob:createStoredZip(entries),manifest};
}
export function downloadAdventurePackage(name,blob){
 const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=safe(name)+"-adventure-package.zip";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
