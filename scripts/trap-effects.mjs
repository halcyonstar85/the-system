import {safeShopAudioPath} from "./shop-sounds.mjs";

const abilities={str:"Strength",dex:"Dexterity",con:"Constitution",int:"Intelligence",wis:"Wisdom",cha:"Charisma"};
export const plateKinds={darts:"Poison darts",blades:"Swinging blades",debris:"Falling debris"};
const kinds={alert:"Alert only",logs:"Swinging logs",spikes:"Spring spike frame",snare:"Rope snare"};
const damageTypes="bludgeoning piercing slashing acid cold fire force lightning necrotic poison psychic radiant thunder".split(" ");
const options=(items,value)=>Object.entries(items).map(([id,label])=>'<option value="'+id+'" '+(value===id?"selected":"")+'>'+label+'</option>').join("");
export const autoRearms=w=>w.autoRearm??(w.kind==="plate"&&w.payload==="blades");
export function rearmField(v,field){
 return field("Rearm after triggering",'<input type="checkbox" name="autoRearm" '+(autoRearms(v)?"checked":"")+'>');
}
export function resetAfterTrigger(old,next){
 if(!autoRearms(next)||next.kind==="plate")return false;
 if(next.kind==="pit"){
  if(next.state!=="open"||next.victims.length||!(old.state==="armed"||old.victims.length))return false;
  next.state="armed";
  return true;
 }
 if(!(old.state==="armed"&&next.state==="triggered")&&!(old.state==="hanging"&&next.state==="disarmed"))return false;
 Object.assign(next,{state:"armed",target:null,helpers:[],capture:null,base:null});
 return true;
}
export function settingsHTML(v,field,esc){
 const select=(label,name,choices,value)=>field(label,'<select name="'+name+'">'+options(choices,value)+'</select>');
 const num=(label,key,val)=>field(label,'<input type="number" name="'+key+'" min="1" value="'+Number(v[key]??val)+'">');
 const formula=(label,key)=>field(label,'<input type="text" name="'+key+'" value="'+esc(v[key]??"")+'" placeholder="None">');
 return select("Trigger", "payload",v.kind==="plate"?plateKinds:kinds,v.payload??"alert")+rearmField(v,field)+
 '<div data-impact>'+
 select("Avoidance save","save",abilities,v.save??"dex")+num("Save DC","saveDC",13)+
 '<div data-rope>'+num("Lift height (ft)","height",20)+
 select("Lowering check","lowerAbility",abilities,v.lowerAbility??"str")+
 num("Lowering DC","lowerDC",15)+num("Self-cut Dexterity DC","cutDC",15)+'</div>'+
 formula("Hit damage","damage")+select("Damage type","damageType",Object.fromEntries(damageTypes.map(k=>[k,k])),v.damageType)+
 select("On hit","condition",{none:"None",poisoned:"Poisoned",bleeding:"Bleeding",blinded:"Blinded",stunned:"Stunned",prone:"Prone"},v.condition??"none")+
 '<div data-secondary>'+select("Resist effect","resist",{none:"No save",...abilities},v.resist??"con")+num("Effect DC","effectDC",12)+
 formula("Extra damage on effect","extra")+'</div></div>';
}
export function bindSettings(root){
 const kind=root.querySelector('[name="payload"]');
 if(!kind?.addEventListener)return;
 const field=k=>root.querySelector('[name="'+k+'"]');
 function show(){
  root.querySelector("[data-impact]").hidden=kind.value==="alert";
  root.querySelector("[data-rope]").hidden=kind.value!=="snare";
  root.querySelector("[data-secondary]").hidden=field("condition").value==="none";
 }
 const rearm=field("autoRearm");
 let touched=false;
 rearm?.addEventListener("change",()=>{touched=true;});
 kind.addEventListener("change",()=>{
  if(rearm&&!touched&&kind.value in plateKinds)rearm.checked=kind.value==="blades";
  const spikes=kind.value==="spikes";
  field("damage").value=["alert","snare"].includes(kind.value)?"":"2d6";
  if(kind.value in plateKinds)field("condition").value=kind.value==="darts"?"poisoned":"none";
  field("damageType").value=kind.value==="blades"?"slashing":spikes||kind.value==="darts"?"piercing":"bludgeoning";
  show();
 });
 field("condition").addEventListener("change",show);
 show();
}
export function readSettings(f){
 const out={autoRearm:f.has("autoRearm"),lowerAbility:f.get("lowerAbility")||"str",lowerDC:Number(f.get("lowerDC"))||15,cutDC:Number(f.get("cutDC"))||15};
 for(const key of ["payload","save","condition","resist","damageType"])out[key]=f.get(key)??"";
 for(const key of ["saveDC","height","effectDC"])out[key]=Math.max(1,Math.floor(Number(f.get(key))||1));
 for(const key of ["damage","extra"]){
  const value=String(f.get(key)??"").trim();
  if(value&&!Roll.validate(value))throw Error("Invalid trap damage formula: "+value);
  out[key]=value;
 }
 out.triggerSound=safeShopAudioPath(f.get("triggerSound"));
 return out;
}
export const fallDice=feet=>Math.max(0,Math.min(20,Math.floor(feet/10)));
export async function save(t,ability,dc,label,choose){
 const flavor=label+" - "+abilities[ability]+" save DC "+dc;
 const mode=await choose(t,flavor,false);
 const rolls=await t.actor.rollSavingThrow({ability,...mode},{configure:false},{data:{speaker:ChatMessage.getSpeaker({token:t}),flavor}});
 const total=(Array.isArray(rolls)?rolls[0]:rolls)?.total;
 if(!Number.isFinite(total))throw Error("Trap save could not be resolved.");
 return total>=dc;
}
export async function damage(t,formula,type,label,half=false){
 if(!formula)return;
 const roll=await new Roll(formula,t.actor.getRollData()).evaluate();
 await roll.toMessage({speaker:ChatMessage.getSpeaker({token:t}),flavor:label+" ("+type+")"});
 const value=half?Math.floor(roll.total/2):roll.total;
 if(value>0)await t.actor.applyDamage([{value,type,properties:new Set()}]);
}
export async function strike(w,t,choose=()=>({})){
 w.state="triggered";w.target=t.id;
 if(!w.payload||w.payload==="alert")return "";
 const label=kinds[w.payload];
 if(await save(t,w.save,w.saveDC,label,choose))return " Avoided.";
 if(w.payload==="snare"){
  w.base=Number(t.elevation??0);
  if(!await t.update({elevation:w.base+w.height},{systemRope:true}))throw Error("Could not lift token.");
  w.state="hanging";w.helpers=[];w.capture=foundry.utils.randomID();
 }
 await damage(t,w.damage,w.damageType,label);
 await secondaryEffect(w,t,label,choose);
 return w.state==="hanging"?" Snared.":" Hit.";
}
export async function secondaryEffect(w,t,label,choose){
 if(w.condition&&w.condition!=="none"&&(w.resist==="none"||!await save(t,w.resist,w.effectDC,label+" / "+(w.condition==="poisoned"?"Poison":w.condition),choose))){
  if(w.condition==="bleeding"){
   if(!t.actor.effects.some(e=>e.flags?.["the-system"]?.trapBleed)){
    await t.actor.createEmbeddedDocuments("ActiveEffect",[{name:"Bleeding",img:"icons/svg/blood.svg",flags:{"the-system":{trapBleed:true}}}]);
   }
  }else await t.actor.toggleStatusEffect(w.condition,{active:true});
  await damage(t,w.extra,w.condition==="poisoned"?"poison":w.condition==="bleeding"?"slashing":w.damageType,label+" effect");
 }
}
export const lowering=new WeakSet();
export async function release(w,s,safe,half=false){
 const t=s.tokens.get(w.target);
 if(!t){w.state="disarmed";return;}
 const dice=fallDice(t.elevation-w.base);
 lowering.add(t);
 try{
  if(!await t.update({elevation:w.base},{systemRope:true,animate:safe}))throw Error("Could not lower token.");
 }finally{lowering.delete(t);}
 w.state="disarmed";w.helpers=[];
 if(!safe&&dice){
  await damage(t,dice+"d6","bludgeoning",half?"Fall (half damage)":"Fall",half);
  if(!half)await t.actor.toggleStatusEffect("prone",{active:true});
 }
}
export function ropeCheck(w,self){
 const ability=self?"dex":w.lowerAbility??"str";
 const dc=(self?w.cutDC:w.lowerDC)??15;
 return {ability,dc,label:abilities[ability]+" check DC "+dc};
}
export async function cutRope(w,s,t,assisted,choose=(_t,_label,advantage)=>({advantage})){
 const self=t.id===w.target;
 const {ability,dc,label}=ropeCheck(w,self);
 const advantage=!self&&assisted;
 const flavor=(self?"Cut free":"Lower captive")+" - "+label+(advantage?" (assisted)":"");
 const mode=await choose(t,flavor,advantage);
 const rolls=await t.actor.rollAbilityCheck({ability,...mode},{configure:false},{data:{speaker:ChatMessage.getSpeaker({token:t}),flavor}});
 const total=(Array.isArray(rolls)?rolls[0]:rolls)?.total;
 if(!Number.isFinite(total))throw Error("Rope check did not complete. The rope remains intact.");
 const success=total>=dc;
 await release(w,s,!self&&success,self&&success);
 return success?(self?" cut free and took half falling damage.":" lowered the captive safely."):" cut the rope. The captive fell for full damage.";
}
