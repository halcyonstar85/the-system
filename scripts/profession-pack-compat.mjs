import {nativeItemRarity,setNativeRarity} from "./item-rarity-frame.mjs";
// No deep compendium index requests: an unrelated legacy item can have a scalar source.
export function sourceRecord(value){
 const object=value!==null&&typeof value==="object"&&!Array.isArray(value);
 return {...(object?value:typeof value==="string"&&value.trim()?{custom:value}:{}),rules:object&&["2014","2024"].includes(value.rules)?value.rules:"2014"};
}
export function normalizeProfessionItem(data,clone){
 const d=clone(data);
 if(!d.system||typeof d.system!=="object"||Array.isArray(d.system))throw Error("Invalid item system for "+d.name);
 d.system.source=sourceRecord(d.system.source);
 if(!Object.hasOwn(d.system,"rarities")&&Object.hasOwn(d.system,"rarity")){const tier=nativeItemRarity(d.system);if(tier)setNativeRarity(d.system,tier);}
 delete d._id;delete d._stats;delete d.folder;delete d.sort;delete d.ownership;
 return d;
}
const plain=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const comparable=x=>Array.isArray(x)?x.map(comparable):plain(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,comparable(x[k])])):x;
const equal=(a,b)=>JSON.stringify(comparable(a))===JSON.stringify(comparable(b));
// Retain generated fields, using the installed schema’s normalized values.
export function projectProfessionItem(generated,canonical){
 if(!plain(generated)||!plain(canonical))return canonical;
 const out={};for(const key of Object.keys(generated)){if(generated[key]===undefined||!Object.prototype.hasOwnProperty.call(canonical,key)||canonical[key]===undefined)continue;out[key]=plain(generated[key])&&plain(canonical[key])?projectProfessionItem(generated[key],canonical[key]):canonical[key];}return out;
}
// Only update generated fields that actually changed. Keep the source object whole
// if it needs repair, rather than traversing into a numeric/legacy source.
export function professionItemPatch(old,desired){
 const patch={_id:old._id};
 function walk(a,b,path){
  if(b===undefined||equal(a,b))return;
  if(path==="system.source"){if(!plain(a)||Object.entries(b).some(([k,v])=>!equal(a[k],v)))patch[path]={...(plain(a)?a:{}),...b};return;}
  if(Array.isArray(b)||!plain(b)||!plain(a)||!Object.keys(b).length){patch[path]=b;return;}
  for(const [k,v] of Object.entries(b))walk(a[k],v,path+"."+k);
 }
 for(const [k,v] of Object.entries(desired)){if(["_id","_stats","folder","sort","ownership"].includes(k))continue;walk(old[k],v,k);}
 return Object.keys(patch).length===1?null:patch;
}
export async function findNativeItem(packs,name,type,norm){
 const canonical=value=>{const key=norm(String(value??"").replace(/\s*\((?:2014|PHB|SRD)\)$/i,""));return type==="equipment"&&/^(padded|leather|studdedleather|hide|halfplate|splint|plate)(armor)?$/.test(key)?key.replace(/armor$/,""):key;};
 const matches=i=>i?.type===type&&canonical(i.name)===canonical(name);
 const failures=[];
 for(const p of packs){
  try{
   // Default indices already contain name/type. Do not ask Foundry to traverse
   // system.source.rules in every document from every third-party compendium.
   let index=p.index;
   if(!index?.size)index=await p.getIndex();
   for(const row of index??[]){
    if(!matches(row))continue;
    const doc=await p.getDocument(row._id??row.id);
    if(!doc)continue;
    const source=doc.toObject().system?.source;
    if(sourceRecord(source).rules==="2024")continue;
    return {doc,failures};
   }
  }catch(error){failures.push({pack:p.collection,message:error.message,stack:error.stack});}
 }
 return {doc:null,failures};
}
