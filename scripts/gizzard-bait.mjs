// A single shared bait type, irrespective of the source fish's rarity.
export const GIZZARD_BAIT_ID="fish-gizzard";
export const GIZZARD_BAIT_BONUS=1;
export const GIZZARD_BAIT_ICON="modules/the-system/assets/illustrated/material-organ.svg";
export const GIZZARD_BAIT_DESCRIPTION="Recovered when preparing fish. Grants +1 to fishing checks when used as bait. Consumed like ordinary fishing bait.";
export function gizzardBaitMaterial(){
 return {name:"Gizzard Bait",rarity:"common",tags:["bait","organic"],img:GIZZARD_BAIT_ICON,description:GIZZARD_BAIT_DESCRIPTION};
}
