import {OBELISK_FLAG,nearbyObelisk} from "./inventory-storage.mjs";
import {sideAttunementOptions,synchronizationStatus,grantObeliskAttunement,completeObeliskSynchronization} from "./progression.mjs";
import {tileContains} from "./map-geometry.mjs";
import {placeNewTile} from "./map-placement.mjs";
const ID="the-system",ART="modules/the-system/assets/guild-obelisk.svg";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const dialog=()=>foundry.applications.api.DialogV2;
export async function placeGuildObelisk(){
 if(!game.user.isGM||!canvas.ready||!canvas.scene||!canvas.level)throw Error("Open the guild hall scene and floor as GM.");
 const scene=canvas.scene,level=canvas.level;
 const options=await dialog().wait({window:{title:"Place Obelisk"},content:'<p>Guild bank withdrawals and S.I.D.E. attunement access point.</p><div class="form-group"><label>Artwork path</label><input name="art" value="'+ART+'"></div><div class="form-group"><label>Interaction range (ft)</label><input name="range" type="number" min="5" max="100" value="15"></div>',buttons:[{action:"place",label:"Place Obelisk",callback:(_e,b)=>({art:b.form.elements.art.value.trim()||ART,range:Math.max(5,Math.min(100,Number(b.form.elements.range.value)||15))})},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
 if(!options)return;
 const size=Number(scene.grid?.size)||100;
 const tile=await placeNewTile(scene,{name:"Obelisk",width:size,height:size,elevation:level.elevation.bottom,levels:[level.id],hidden:false,texture:{src:options.art},flags:{[ID]:{[OBELISK_FLAG]:{range:options.range}}}},"Obelisk");
 if(tile)ui.notifications.info("Obelisk placed. Select a character and click it from within range.");
}
export function hitGuildObelisk(a,point){
 if(!canvas.ready||!a?.isOwner)return null;
 for(const tile of canvas.scene.tiles??[]){
  if(!tile.getFlag(ID,OBELISK_FLAG)||!tileContains(tile,point)||!nearbyObelisk(a,tile))continue;
  if(!game.user.isGM&&canvas.visibility?.tokenVision&&!canvas.visibility.testVisibility(point,{tolerance:2}))continue;
  return {id:"guild-obelisk:"+tile.id,profession:"guildObelisk",tileUuid:tile.uuid};
 }
 return null;
}
async function apply(a,tile){
 const options=sideAttunementOptions(a);
 if(!options.length){ui.notifications.info("No additional class attunements are available.");return;}
 const k=await dialog().wait({window:{title:"S.I.D.E. // Additional Attunement"},content:'<p>Authorize one additional base class skill line at rank 0. Complete its synchronization requirement before applying again.</p><label>Class</label><select name="classKey">'+options.map(o=>'<option value="'+esc(o.key)+'">'+esc(o.name)+'</option>').join("")+'</select><div data-attunement-requirement style="margin:10px 0">'+esc(options[0].requirement)+'</div>',render:(_e,d)=>{const input=d.element.querySelector('[name="classKey"]'),out=d.element.querySelector("[data-attunement-requirement]");if(input&&out)input.onchange=()=>{out.textContent=options.find(o=>o.key===input.value)?.requirement??"";};},buttons:[{action:"apply",label:"Apply for Attunement",callback:(_e,b)=>b.form.elements.classKey.value},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
 const selected=options.find(o=>o.key===k);if(!selected)return;
 if(!await dialog().confirm({window:{title:"Confirm "+selected.name+" Attunement"},content:"<p>"+esc(selected.requirement)+"</p><p>Grant the skill line and begin synchronization?</p>",rejectClose:false}))return;
 await grantObeliskAttunement(a,k,tile);ui.notifications.info("S.I.D.E. authorized "+selected.name+" attunement.");
}
export async function interactGuildObelisk(a,node){
 const tile=await fromUuid(node.tileUuid);if(!tile||!nearbyObelisk(a,tile))throw Error("Approach the Obelisk outside combat.");
 const sync=synchronizationStatus(a),options=sideAttunementOptions(a);
 const content='<p><b>OBELISK // S.I.D.E. ACCESS TERMINAL</b></p><p>Access the communal guild bank or request an additional class attunement.</p>'+(sync?'<p><b>Attunement Synchronization: '+esc(sync.name)+'</b></p><p>'+esc(sync.requirement)+'</p><p>Current rank: '+sync.rank+'</p>':!options.length?'<p>No additional attunements available.</p>':'');
 const buttons=[{action:"bank",label:"Guild Bank",callback:()=>"bank"}];
 if(sync?.ready)buttons.push({action:"sync",label:"Synchronize Attunement",callback:()=>"sync"});
 else if(!sync&&options.length)buttons.push({action:"apply",label:"Apply for Additional Attunement",callback:()=>"apply"});
 buttons.push({action:"close",label:"Close",callback:()=>null});
 const result=await dialog().wait({window:{title:"Obelisk"},content,buttons,close:()=>null});
 if(!result)return;if(!nearbyObelisk(a,tile))throw Error("The Obelisk is out of range.");
 if(result==="bank")return game.modules.get(ID).api.openBag(a,"all","bank");
 if(result==="apply")return apply(a,tile);
 if(result==="sync")return completeObeliskSynchronization(a,tile);
}
