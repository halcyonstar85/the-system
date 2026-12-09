export const SHOP_SOUND_CUES=Object.freeze({enter:{label:"Enter shop",effect:"shop-open"},leave:{label:"Leave shop",effect:"shop-close"},categoryOpen:{label:"Open category",effect:"shop-category-open"},categoryClose:{label:"Close category",effect:"shop-category-close"},trade:{label:"Successful transaction",effect:"shop-transaction"}});
export const SHOP_SOUND_PRESETS=Object.freeze({default:"Default",mute:"Muted",custom:"Custom audio file",bell:"Door bell",click:"Mechanical key down",release:"Mechanical key up",register:"Cash register"});
const effects={bell:"shop-open",click:"shop-category-open",release:"shop-category-close",register:"shop-transaction"};
export function safeShopAudioPath(value){
 const path=String(value??"").trim();
 return path.length<=2048&&!/^(?:javascript|data|vbscript|file):/i.test(path)&&!/[\u0000-\u001f]/.test(path)?path:"";
}
export function shopSounds(raw={}){
 return Object.fromEntries(Object.keys(SHOP_SOUND_CUES).map(key=>{
  const r=raw?.[key]??{},volume=Number(r.volume??100);
  return [key,{mode:Object.hasOwn(SHOP_SOUND_PRESETS,r.mode)?r.mode:"default",path:safeShopAudioPath(r.path),volume:Number.isFinite(volume)?Math.max(0,Math.min(100,Math.round(volume))):100}];
 }));
}
export function shopSoundEffect(raw,key){
 if(!Object.hasOwn(SHOP_SOUND_CUES,key))return null;
 const r=shopSounds(raw)[key];
 if(r.mode==="mute"||r.volume===0)return null;
 if(r.mode==="custom")return r.path?{path:r.path,volume:r.volume/100}:null;
 return {effect:effects[r.mode]??SHOP_SOUND_CUES[key].effect,volume:r.volume/100};
}
