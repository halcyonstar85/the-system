import {normalizeHarvestClaimKeys} from "./harvest-claims.mjs";
// Foundry expands dotted update paths before merging. recursive:false on a partial
// flags update replaces parent objects, destroying sibling XP/talent/recipe flags.
// Use recursive merge with explicit deletion markers, including during migrations.
const plain=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const canonical=v=>Array.isArray(v)?v.map(canonical):plain(v)?Object.fromEntries(Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>[k,canonical(v[k])])):v;
export const sameProfessionState=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
export function sameSavedProfessionState(a,b){const normalize=v=>v&&Object.hasOwn(v,"claims")?{...v,claims:normalizeHarvestClaimKeys(v.claims)}:v;return sameProfessionState(normalize(a),normalize(b));}
export function professionFlagDelta(old,next){
 const patch={};
 for(const key of Object.keys(old??{}))if(!Object.prototype.hasOwnProperty.call(next,key))patch["-="+key]=null;
 for(const [key,value] of Object.entries(next)){
  if(sameProfessionState(old?.[key],value))continue;
  patch[key]=plain(value)&&plain(old?.[key])?professionFlagDelta(old[key],value):value;
 }
 return patch;
}
export async function persistProfessionFlags(actor,scope,key,before,next){
 if(!sameProfessionState(actor.getFlag(scope,key)??{},before))throw Error("Profession data changed. Retry.");
 const delta=professionFlagDelta(before,next);
 if(Object.keys(delta).length)await actor.update({flags:{[scope]:{[key]:delta}}},{recursive:true});
 const actual=actor.getFlag(scope,key)??{};
 if(!sameSavedProfessionState(actual,next))throw Error("Profession data did not save as expected. No additional changes were made; inspect the actor before retrying.");
 return actual;
}
