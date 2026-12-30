// Makes the scene for an adventure file that carries its own map plan. The plan and the creatures travel in the
// file, never in this module: the repository is public. The art they use is in assets/dungeon-maker.
import {paint} from "./map-maker-painter.mjs";
import {SIZE,sceneData} from "./map-maker-builder.mjs";
import {furnish} from "./map-maker-furnish.mjs";
const ART="modules/the-system/assets/dungeon-maker/pieces";
const say=(key,data={})=>game.i18n.format("THE_SYSTEM.MapMaker."+key,data);
const fail=reason=>{throw Error("Map plan: "+reason);};

export function checkMapPlan(plan,layout){
 if(!plan||typeof plan!=="object"||Array.isArray(plan))fail("must be an object.");
 const {width,height,size=SIZE,rows,rooms,doors}=plan;
 if(width!==layout?.width||height!==layout?.height)fail("is "+width+" × "+height+", but the adventure needs "+layout?.width+" × "+layout?.height+" squares.");
 if(!Number.isInteger(size)||size<50||size>140)fail("squares must be 50–140 pixels.");
 if(width*size>16000||height*size>16000||width*height*size*size>60e6)fail("the picture would be too big.");
 if(!Array.isArray(rows)||rows.length!==height||rows.some(r=>typeof r!=="string"||r.length!==width))fail("its rows do not match its size.");
 if(!Array.isArray(rooms)||!rooms.length||!Array.isArray(doors))fail("rooms or doors are missing.");
 return plan;
}
// The Forge keeps uploads in its own library; everywhere else they go in the world's folder.
export function mapStorage(){
 return globalThis.ForgeVTT?.usingTheForge?{source:"forgevtt",folder:"the-system-maps"}:{source:"data",folder:"worlds/"+game.world.id+"/the-system-maps"};
}
async function savePicture(page){
 const picker=foundry.applications.apps.FilePicker.implementation,{source,folder}=mapStorage();
 const blob=await new Promise(done=>page.toBlob(done,"image/webp",.88));if(!blob)throw Error(say("NoPicture"));
 page.width=page.height=0;// give the memory back
 const there=await picker.browse(source,folder).then(()=>true,()=>false);if(!there)await picker.createDirectory(source,folder);
 const saved=await picker.upload(source,folder,new File([blob],"map-"+Date.now()+".webp",{type:"image/webp"}),{},{notify:false});
 if(!saved?.path)throw Error(say("NotSaved"));
 return saved.path;
}
export async function makeMap(plan,name){
 if(!game.user.isGM)throw Error("Only a GM can make a map.");
 const answer=await fetch(foundry.utils.getRoute(ART+"/library.json"),{cache:"no-cache"});if(!answer.ok)throw Error("library.json ("+answer.status+")");
 const library=await answer.json();
 for(const p of plan.set??[])if(!library.pieces[p.piece])fail("unknown piece "+p.piece+".");
 ui.notifications.info(say("Painting"));await new Promise(done=>setTimeout(done,100));
 const path=await savePicture(await paint(plan,plan.size??SIZE,foundry.utils.getRoute(ART)));
 ui.notifications.info(say("Placing"));
 const data=sceneData(plan,furnish(plan,library,Math.floor(Math.random()*1e9)),library,path,ART,name);
 return getDocumentClass("Scene").create(data);
}
// Creatures an adventure file brings along: rows like those from the compendiums, with the actor data attached.
export function bundledCreatures(list){
 if(list===undefined)return [];
 if(!Array.isArray(list)||list.length>40)throw Error("Adventure creatures must be a list of at most 40.");
 return list.map((data,i)=>{
  const cr=Number(data?.system?.details?.cr);
  if(data?.type!=="npc"||typeof data.name!=="string"||!data.name.trim()||!Number.isFinite(cr))throw Error("Adventure creature "+(i+1)+" needs a name, type npc and a CR.");
  return {name:data.name,uuid:"Adventure."+i+"."+data.name,cr,type:data.system.details.type?.value??"",pack:"Adventure file",data};
 });
}
