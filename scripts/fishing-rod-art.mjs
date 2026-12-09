// Sprites are horizontal, grip at x=30, tip at x=220, shaft y=8.
// Only controlled asset keys are accepted from network packets.
const families={"Fishing Tackle":"standard","Ice Fishing Tackle":"ice","Gravity Fishing Tackle":"gravity","Obsidian Fishing Tackle":"obsidian","Desert Fishing Tackle":"desert","Frost Rod":"frost"};
export const ROD_KEYS=Object.freeze([...["standard","ice","gravity","obsidian"].flatMap(f=>[0,1,2,3].map(n=>f+"-"+n)),"desert-0","frost-0"]);
export function fishingRodKey(gear,ability){
 if(ability==="str")return "none";
 const family=Object.hasOwn(families,gear?.family)?families[gear.family]:"standard";
 const tier=["frost","desert"].includes(family)?0:Math.max(0,Math.min(3,Math.trunc(Number(gear?.bonus)||0)));
 return family+"-"+tier;
}
export function validRodKey(key){return key==="none"||ROD_KEYS.includes(key)?key:"standard-0";}
export function rodSpritePath(key){key=validRodKey(key);return key==="none"?null:"modules/the-system/assets/professions/fishing-rods/"+key+".svg";}
export function rodPose(hand,tip){
 const dx=tip.x-hand.x,dy=tip.y-hand.y,length=Math.hypot(dx,dy),angle=Math.atan2(dy,dx)*180/Math.PI;
 return "translate("+hand.x+" "+hand.y+") rotate("+angle+") scale("+(length/190)+" "+(length/190*1.65)+") translate(-30 -8)";
}
