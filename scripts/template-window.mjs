// Native placement minimizes ApplicationV2 windows, but Compact sheets are DOM windows.
// Use a dedicated temporary class so manual collapse and lock states are preserved.
const leases=new WeakMap(),MINIMIZED="ts-placement-minimized";
export function wrapTemplatePlacement(proto,windows){
 if(!proto||typeof proto.place!=="function"||proto.place.compactSheetWrapped)return false;
 const original=proto.place;
 async function place(...args){
  const roots=[...new Set(windows())].filter(root=>root?.isConnected);
  const acquired=[];
  try{
   for(const root of roots){
    let state=leases.get(root);
    if(state)state.count++;
    else{
     if(root.classList.contains("collapsed"))continue;
     state={count:1,hadClass:root.classList.contains(MINIMIZED)};
     leases.set(root,state);
     root.classList.add(MINIMIZED);
    }
    acquired.push(root);
   }
   return await original.apply(this,args);
  }finally{
   for(const root of acquired){
    const state=leases.get(root);
    if(!state||--state.count>0)continue;
    leases.delete(root);
    if(!state.hadClass)root.classList.remove(MINIMIZED);
   }
  }
 }
 place.compactSheetWrapped=true;proto.place=place;return true;
}
