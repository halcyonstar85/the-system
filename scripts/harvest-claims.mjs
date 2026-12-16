export function creatureSize(value){
 const v=String(value?.value??value??"").trim().toLowerCase();return ({small:"sm",medium:"med",large:"lg",gargantuan:"grg",garg:"grg"})[v]??(["tiny","sm","med","lg","huge","grg"].includes(v)?v:"med");
}
export function harvestLimit(size){const s=creatureSize(size);return s==="huge"||s==="grg"?Infinity:s==="lg"?2:1;}
export function readHarvestClaims(flag){
 if(!flag)return {version:2,claims:[]};
 if(flag.version===2&&Array.isArray(flag.claims))return {...flag,claims:flag.claims.map(c=>({...c}))};
 return {version:2,legacyClosed:true,claims:[]};
}
export function harvestAccess(flag,size,actor){
 const state=readHarvestClaims(flag),limit=harvestLimit(size);
 if(state.legacyClosed)return {allowed:false,reason:"This corpse was fully harvested under the previous rules.",state,limit};
 if(state.claims.some(c=>c.status==="pending"))return {allowed:false,reason:"A harvest claim is pending GM review.",state,limit};
 if(actor&&state.claims.some(c=>c.actor===actor))return {allowed:false,reason:"This character has already harvested this corpse.",state,limit};
 if(state.pool&&Object.values(state.pool).every(n=>Number(n)<=0))return {allowed:false,reason:"No recoverable materials remain on this corpse.",state,limit};
 if(state.claims.length>=limit)return {allowed:false,reason:"All harvest attempts for this corpse have been used.",state,limit};
 return {allowed:true,state,limit};
}
export function startHarvestClaim(state,actor,requestId,actorUuid=actor){return {...state,claims:[...state.claims,{status:"pending",actor,actorUuid,requestId}]};}
// Each corpse has a fixed physical maximum, not a new anatomy per character.
// Larger creatures retain multiple attempts; talents improve recovery of what remains.
export function initializeHarvestPool(state,rows){
 if(state.pool)return state;
 const spent={};for(const claim of state.claims??[])for(const [id,n] of Object.entries(claim.counts??{}))spent[id]=(spent[id]??0)+Math.max(0,Number(n)||0);
 const unique=new Set((state.claims??[]).flatMap(c=>c.unique??[]));
 return {...state,pool:Object.fromEntries(rows.map(row=>[row.id,unique.has(row.id)?0:Math.max(0,Math.floor(Number(row.rule?.quantity)||1)-(spent[row.id]??0))]))};
}
export function remainingHarvestRows(state,rows){
 return rows.filter(row=>Number(state.pool?.[row.id])>0).map(row=>{const n=state.pool[row.id];return {...row,rule:{...row.rule,quantity:Math.min(n,row.rule.quantity??1),minimum:Math.min(n,row.rule.minimum??1)}};});
}
export function finishHarvestClaim(state,requestId,unique=[],counts={}){
 const pending=state.claims.find(c=>c.requestId===requestId&&c.status==="pending");if(!pending)return state;
 const pool=state.pool?{...state.pool}:null;
 if(pool){for(const [id,n] of Object.entries(counts))if(Object.hasOwn(pool,id))pool[id]=Math.max(0,pool[id]-Math.max(0,Math.floor(Number(n)||0)));for(const id of unique)if(Object.hasOwn(pool,id))pool[id]=0;}
 return {...state,...(pool?{pool}:{}),claims:state.claims.map(c=>c.requestId===requestId?{...c,status:"complete",unique,counts}:c)};
}

 // Foundry interprets dots in object keys as property paths. Token IDs are alphanumeric.
export const harvestClaimKey=uuid=>"harvest:"+String(uuid).replaceAll(".",":");
export function harvestReceipt(claims,uuid){
 if(!claims||!uuid)return undefined;
 const safe=claims[harvestClaimKey(uuid)];if(safe)return safe;
 const literal=claims[uuid];if(literal)return literal;
 return String(uuid).split(".").reduce((v,k)=>v?.[k],claims);
}
export function normalizeHarvestClaimKeys(claims){
 if(!claims||typeof claims!=="object"||Array.isArray(claims))return claims;
 const out={...claims};
 for(const [key,v] of Object.entries(claims))if(/^Scene\.[^.]+\.Token\.[^.]+$/.test(key)){delete out[key];out[harvestClaimKey(key)]=out[harvestClaimKey(key)]??v;}
 // Normalize the old Foundry-expanded Scene.<id>.Token.<id> branch for comparison.
 if(out.Scene&&typeof out.Scene==="object"){
  const scenes={...out.Scene};
  for(const [sid,scene] of Object.entries(scenes)){
   if(!scene?.Token||typeof scene.Token!=="object")continue;
   const rest={...scene};delete rest.Token;
   for(const [tid,v] of Object.entries(scene.Token))if(v===true||v?.requestId){const key=harvestClaimKey("Scene."+sid+".Token."+tid);out[key]=out[key]??v;}else{rest.Token??={};rest.Token[tid]=v;}
   if(Object.keys(rest).length)scenes[sid]=rest;else delete scenes[sid];
  }
  if(Object.keys(scenes).length)out.Scene=scenes;else delete out.Scene;
 }
 return out;
}
export function recoverHarvestClaim(state,requestId,action,unique=[],counts={}){
 if(!state.claims.some(c=>c.requestId===requestId&&c.status==="pending"))throw Error("No matching pending harvest claim.");
 if(action==="complete")return finishHarvestClaim(state,requestId,unique,counts);
 if(action==="retry")return {...state,claims:state.claims.filter(c=>c.requestId!==requestId)};
 throw Error("Unknown recovery action.");
}
