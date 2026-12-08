export function creatureSize(value){
 const v=String(value?.value??value??"").trim().toLowerCase();return ({small:"sm",medium:"med",large:"lg",gargantuan:"grg",garg:"grg"})[v]??(["tiny","sm","med","lg","huge","grg"].includes(v)?v:"med");
}
export function harvestLimit(size){const s=creatureSize(size);return s==="huge"||s==="grg"?Infinity:s==="lg"?2:1;}
export function readHarvestClaims(flag){
 if(!flag)return {version:2,claims:[]};
 if(flag.version===2&&Array.isArray(flag.claims))return {version:2,claims:flag.claims.map(c=>({...c}))};
 return {version:2,legacyClosed:true,claims:[]};
}
export function harvestAccess(flag,size,actor){
 const state=readHarvestClaims(flag),limit=harvestLimit(size);
 if(state.legacyClosed)return {allowed:false,reason:"This corpse was fully harvested under the previous rules.",state,limit};
 if(state.claims.some(c=>c.status==="pending"))return {allowed:false,reason:"A harvest claim is pending GM review.",state,limit};
 if(actor&&state.claims.some(c=>c.actor===actor))return {allowed:false,reason:"This character has already harvested this corpse.",state,limit};
 if(state.claims.length>=limit)return {allowed:false,reason:"All harvest attempts for this corpse have been used.",state,limit};
 return {allowed:true,state,limit};
}
export function startHarvestClaim(state,actor,requestId,actorUuid=actor){return {...state,claims:[...state.claims,{status:"pending",actor,actorUuid,requestId}]};}
export function finishHarvestClaim(state,requestId,unique=[]){return {...state,claims:state.claims.map(c=>c.requestId===requestId?{...c,status:"complete",unique}:c)};}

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
export function recoverHarvestClaim(state,requestId,action,unique=[]){
 if(!state.claims.some(c=>c.requestId===requestId&&c.status==="pending"))throw Error("No matching pending harvest claim.");
 if(action==="complete")return finishHarvestClaim(state,requestId,unique);
 if(action==="retry")return {...state,claims:state.claims.filter(c=>c.requestId!==requestId)};
 throw Error("Unknown recovery action.");
}
