// Extend native placement minimization to the System's DOM windows.
export function wrapTemplatePlacement(proto,windows){
 if(!proto||typeof proto.place!=="function"||proto.place.theSystemWrapped)return false;
 const original=proto.place;
 async function place(...args){
  if(this.config?.minimizeWindows===false)return original.apply(this,args);
  const roots=[...new Set(windows())].filter(root=>root?.isConnected&&!root.classList.contains("collapsed"));
  for(const root of roots)root.classList.add("collapsed");
  try{return await original.apply(this,args);}
  finally{for(const root of roots)if(root.isConnected)root.classList.remove("collapsed");}
 }
 place.theSystemWrapped=true;proto.place=place;return true;
}
