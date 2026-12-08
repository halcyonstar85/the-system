// Native Foundry v14 / D&D5e 6 active-effect document shape.
import {RUNES} from "./runes.mjs";
const ID="the-system",REVISION=2;
const escape=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function shatterEffectDescription(id,seconds){
 const rune=RUNES[id];if(rune?.category!=="consumable")return "";
 const actual=Number(seconds)>0?Number(seconds):rune.seconds,minutes=actual/60;
 const duration=Number.isInteger(minutes)?minutes+" minute"+(minutes===1?"":"s"):actual+" seconds";
 const benefit=rune.description.split(" for ")[0];
 return "<p>"+escape(benefit)+" for "+duration+".</p><p>Applies to the character who shattered the rune.</p>";
}
export function shatterEffectChanges(id){
 const rune=RUNES[id];if(rune?.category!=="consumable")throw Error("Invalid shatter rune.");
 return rune.changes.map(c=>({key:c.key,type:"add",value:String(c.value),phase:"initial",priority:c.priority??20}));
}
export function shatterEffectData(id,{img,worldTime,multiplier=1}={}){
 const rune=RUNES[id];if(rune?.category!=="consumable")throw Error("Invalid shatter rune.");
 const seconds=Math.round(rune.seconds*(Number(multiplier)>0?Number(multiplier):1));
 if(!Number.isFinite(worldTime))throw Error("Invalid world time.");
 return {name:rune.name,img,description:shatterEffectDescription(id,seconds),type:"base",transfer:false,disabled:false,showIcon:1,duration:{value:seconds,units:"seconds",expiry:null,expired:false},start:{time:worldTime},system:{magical:true,changes:shatterEffectChanges(id)},flags:{[ID]:{shatterRune:id,shatterRevision:REVISION,shatterSeconds:seconds,shatterStarted:worldTime}}};
}
function timing(effect){
 const source=effect.toObject?.()??effect,flags=source.flags?.[ID]??{},duration=source.duration??{};
 const seconds=flags.shatterSeconds??(duration.value!=null?Number(duration.value)*({seconds:1,minutes:60,hours:3600}[duration.units]??NaN):duration.seconds);
 const time=flags.shatterStarted??source.start?.time??duration.startTime;
 return {seconds:seconds==null?NaN:Number(seconds),time:time==null?NaN:Number(time)};
}
export function activeShatterEffect(effect,id,worldTime){
 if(effect.getFlag(ID,"shatterRune")!==id||effect.disabled||effect.duration?.expired===true)return false;
 const {seconds,time}=timing(effect);return !Number.isFinite(seconds)||!Number.isFinite(time)||worldTime<time+seconds;
}
// Only repair known rune effects whose original timer can be preserved; never restart a buff.
export function shatterRepair(effect,worldTime){
 const id=effect.getFlag(ID,"shatterRune"),r=RUNES[id];
 if(r?.category!=="consumable"||effect.getFlag(ID,"shatterRevision")===REVISION)return null;
 const {seconds,time}=timing(effect);
 if(!Number.isFinite(seconds)||seconds<=0||!Number.isFinite(time))return null;
 const data=shatterEffectData(id,{img:effect.img,worldTime:time,multiplier:seconds/r.seconds});
 return {_id:effect.id,description:data.description,type:"base",duration:{...data.duration,expired:effect.duration?.expired===true||worldTime>=time+seconds},start:{...(effect.toObject?.().start??{}),time},system:{changes:data.system.changes,magical:true},flags:{[ID]:{...data.flags[ID]}}};
}
export async function repairExistingShatterEffects(){
 const gm=game.users.activeGM??game.users.find(u=>u.active&&u.isGM);if(gm?.id!==game.user.id)return;
 const actors=new Map([...game.actors].map(a=>[a.uuid,a]));
 for(const scene of game.scenes)for(const token of scene.tokens)if(!token.actorLink&&token.actor)actors.set(token.actor.uuid,token.actor);
 for(const actor of actors.values()){
  if(actor.type!=="character")continue;
  const patches=[...actor.effects].map(e=>shatterRepair(e,Number(game.time.worldTime))).filter(Boolean);
  if(patches.length)try{await actor.updateEmbeddedDocuments("ActiveEffect",patches);}catch(e){console.warn(ID,"Could not repair Shatter Rune effects on",actor.name,e);}
 }
}
