// Native Foundry turn marker: replace artwork, not the animation or geometry.
const ID="the-system",KEY="sideTurnMarkerInstalled";
export const SIDE_TURN_MARKER="modules/the-system/assets/ui/side-turn-marker.svg";
export function markerConfiguration(current,fields={}){
 if(!current?.turnMarker)return null;
 const old=current.turnMarker;
 const pathKey=Object.hasOwn(old,"path")||Object.hasOwn(fields,"path")?"path":Object.hasOwn(old,"src")||Object.hasOwn(fields,"src")?"src":null;
 if(!pathKey)return null;
 const turnMarker={...old,[pathKey]:SIDE_TURN_MARKER};
 // Core releases expose the tint toggle as a boolean; accommodate a string enum
 // if the runtime schema provides an explicit untinted option.
 if(typeof old.disposition==="boolean")turnMarker.disposition=false;
 else if(typeof old.disposition==="string"){
  const choices=fields.disposition?.choices;
  const values=Array.isArray(choices)?choices:Object.keys(choices??{});
  const off=["none","off","false","disabled",""].find(v=>values.includes(v));
  if(off!==undefined)turnMarker.disposition=off;
 }
 return {...current,turnMarker};
}
export async function installSideTurnMarker(g=game,c=CONFIG){
 if(!g.user?.isGM||g.users?.activeGM&&g.users.activeGM.id!==g.user.id)return false;
 if(g.settings.get(ID,KEY))return false;
 const key=c.Combat?.settings?.constructor?.CONFIG_SETTING??"combatTrackerConfig";
 const current=g.settings.get("core",key);
 const fields=c.Combat?.settings?.constructor?.schema?.fields?.turnMarker?.fields??{};
 const next=markerConfiguration(current,fields);
 if(!next)throw Error("Native combat turn marker configuration unavailable.");
 if(JSON.stringify(current)!==JSON.stringify(next))await g.settings.set("core",key,next);
 await g.settings.set(ID,KEY,true);
 return true;
}
Hooks.once("init",()=>game.settings.register(ID,KEY,{scope:"world",config:false,type:Boolean,default:false}));
Hooks.once("ready",()=>{void installSideTurnMarker().catch(error=>console.warn(ID,"Could not install S.I.D.E. turn marker; select the bundled artwork in Combat Tracker Settings.",error));});
