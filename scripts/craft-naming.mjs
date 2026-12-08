const ID="the-system";
export function normalizeCraftName(value){
 return typeof value==="string"?Array.from(value.replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim()).slice(0,80).join(""):"";
}
// Name the finished item, not the recipe or its ingredients. Preserve its generated identity.
export function nameCraftedOutput(data,value){
 const name=normalizeCraftName(value);
 if(!name||!data||name===data.name)return data;
 data.flags??={};data.flags[ID]??={};const f=data.flags[ID];
 f.craftBaseName??=data.name;f.craftCustomName=name;data.name=name;return data;
}
export function nameCraftProject(project,value){
 const name=normalizeCraftName(value);if(!name)return project;
 for(const data of new Set([project.output,...(project.outputs??[]).map(row=>row.output)]))nameCraftedOutput(data,name);
 if(project.output)project.name=project.output.name;
 return project;
}
