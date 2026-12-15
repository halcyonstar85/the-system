// Ignore only known geometry-only updates for UIs whose data is independent of position.
const POSITION_KEYS=new Set(["x","y","rotation","_id"]);
export function tokenPositionOnly(changes){
 if(!changes||typeof changes!=="object"||Array.isArray(changes))return false;
 const keys=Object.keys(changes);
 return keys.some(k=>k!=="_id")&&keys.every(k=>POSITION_KEYS.has(k));
}
// Quest records, advancement, ownership and roster depend on flags and identity,
// not ordinary system-stat changes. Unknown keys are conservatively refreshed.
export function questActorChange(changes){
 if(!changes||typeof changes!=="object"||Array.isArray(changes))return true;
 const keys=Object.keys(changes);
 return !keys.length||keys.some(k=>k!=="_id"&&k!=="system"&&!k.startsWith("system."));
}
