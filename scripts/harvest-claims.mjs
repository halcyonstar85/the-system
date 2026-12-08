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
export function startHarvestClaim(state,actor,requestId){return {...state,claims:[...state.claims,{status:"pending",actor,requestId}]};}
export function finishHarvestClaim(state,requestId,unique=[]){return {...state,claims:state.claims.map(c=>c.requestId===requestId?{...c,status:"complete",unique}:c)};}
