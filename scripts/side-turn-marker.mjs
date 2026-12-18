// Optional artwork for the native Foundry turn marker.
const ID="compact-character-sheet";
export const SIDE_TURN_MARKER="modules/compact-character-sheet/assets/ui/side-turn-marker.svg";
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

Hooks.once("ready", () => {
 const module = game.modules.get(ID);
 (module.api ??= {}).turnMarkerArtwork = SIDE_TURN_MARKER;
});
