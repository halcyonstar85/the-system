const clamp=v=>Math.max(0,Math.min(1,v));
export const TINKER_REEL=1000;
export function tinkerVisual(ability,key){return ability==="int"&&["blast","drone"].includes(key)?key:"";}
export function tinkerMotion(key,mode,elapsed,cast=480){
 const t=mode==="cast"?clamp((elapsed-80)/(cast-80)):mode==="retrieve"?clamp(elapsed/TINKER_REEL):0;
 const smooth=t*t*(3-2*t),drone=key==="drone";
 if(mode==="ready")return {travel:0,lift:0,progress:0};
 if(mode==="cast")return {travel:smooth,lift:Math.sin(Math.PI*t)*(drone?.3:.65)+(drone?.18*smooth:0),progress:t};
 if(mode==="retrieve")return {travel:drone?1-smooth:1,lift:drone?.18*(1-t)+Math.sin(Math.PI*t)*.23:0,progress:t};
 return {travel:1,lift:drone?.18+.045*Math.sin(elapsed/150):.015*Math.sin(elapsed/180),progress:0};
}
