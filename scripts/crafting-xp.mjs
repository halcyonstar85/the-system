import {backgroundXP} from "./background-training.mjs";
// XP is per paid recipe run. Bonus output units never multiply XP.
export function craftingXP(rank,recipeRank,base){
 const gap=Math.max(0,Number(rank)-Number(recipeRank)),n=Math.max(1,Math.floor(Number(base)||10));
 return Math.max(1,Math.round(n/(1+.12*gap)));
}
export function craftDiscovery(state,project,record,recipe,rank){
 state.discoveries??={};
 const key=project.profession+":recipe:"+project.recipe,old=state.discoveries[key],previous=Number(record.crafted?.[project.recipe]??0),first=!old&&!previous;
 const rows=project.outputs??[{output:project.output,quantity:project.outputQty}];
 const master=rows.some(x=>!!x.output?.flags?.["the-system"]?.masterwork)||!!project.challenge?.upgraded;
 const firstMaster=master&&!old?.masterwork;
 const name=recipe?.name??String(project.name??project.recipe).replace(/^Masterwork /,"");
 const runs=Math.max(1,Math.floor(Number(project.quantity)||1)),masterRuns=master?Math.min(runs,Math.max(1,Number(project.masterworkRuns??(project.challenge?.bulk?1:runs)))):0;
 const base=Math.max(1,Math.floor(Number(project.xp)||10)),repeat=craftingXP(rank,project.rank,base);
 const normalXP=backgroundXP(state,project.profession,repeat*runs),masterworkXP=backgroundXP(state,project.profession,Math.ceil(repeat/2)*masterRuns),discoveryXP=backgroundXP(state,project.profession,first?Math.ceil(base*1.5):0,true),masterworkDiscoveryXP=backgroundXP(state,project.profession,firstMaster?base:0,true);
 state.discoveries[key]={kind:"recipe",recipe:project.recipe,name,masterwork:!!old?.masterwork||master,crafted:previous+runs,img:project.output?.img??old?.img};
 return {normalXP,masterworkXP,discoveryXP,masterworkDiscoveryXP,total:normalXP+masterworkXP+discoveryXP+masterworkDiscoveryXP,first,firstMaster};
}
export function backfillRecipeDiscoveries(state,recipes){
 state.discoveries??={};
 for(const [profession,record] of Object.entries(state.learned??{}))for(const [id,count] of Object.entries(record.crafted??{})){
  const r=recipes[id],key=profession+":recipe:"+id;
  if(Number(count)>0&&r&&!state.discoveries[key])state.discoveries[key]={kind:"recipe",recipe:id,name:r.name,masterwork:false,crafted:Number(count),img:r.output?.img};
 }
 return state;
}
