export const ENCHANTED_STYLES=Object.freeze({
 sorcerer:{name:"Sorcerer",icon:"fa-wand-sparkles",description:"Pearlescent violet and blue charm magic, dancing arcane sigils, and a graceful magical hand.",colors:["#d6b2ff","#69bdff","#f4f5ff"],glyphs:["✧","◇","✦","♡"]},
 bard:{name:"Bard",icon:"fa-music",description:"Musical notes and harmonic bands of gold and teal energy, with a swirling cradle of musical notes carrying the catch.",colors:["#ffe0a0","#65e0d4","#fff9d8"],glyphs:["♪","♫","♩","♬"]},
 warlock:{name:"Warlock",icon:"fa-fire",description:"Twisted crimson and smoky violet infernal magic, ember sigils, and a clawed spectral hand.",colors:["#ff765a","#9d55d4","#ffc38a"],glyphs:["✦","△","◈","✧"]}
});
export const ENCHANTED_CAST=850,ENCHANTED_REEL=1400;
export function enchantedStyle(value){return Object.hasOwn(ENCHANTED_STYLES,value)?value:"sorcerer";}
export function enchantedVisual(ability,value){return ability==="cha"?enchantedStyle(value):"";}
const clamp=n=>Math.max(0,Math.min(1,n));
export function enchantedMotion(mode,elapsed,action){
 const t=mode==="retrieve"?clamp(elapsed/ENCHANTED_REEL):mode==="cast"?clamp(elapsed/ENCHANTED_CAST):0;
 const success=mode==="retrieve"&&action==="splash";
 return {progress:t,reach:mode==="ready"?0:mode==="cast"?t*t*(3-2*t):1,opacity:mode==="ready"?0:mode==="retrieve"?1-t:1,hand:success&&t<1,returnTravel:success?1-t*t*(3-2*t):1};
}
