const ID="the-system";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const locks=new Set();
const seconds=n=>Math.max(1,Math.round(Number(n)*60));
export function mealPayload(stored,recipe,masterwork=false){
 if(stored&&typeof stored==="object")return {...stored};
 if(!recipe?.meal)return null;
 const meal={...recipe.meal};
 if(masterwork&&Number(meal.hp)>0)meal.hp=Number(meal.hp)+2;
 return meal;
}
export function mealTempHP(current,meal){return Math.max(0,Number(current)||0,Number(meal?.hp)||0);}
export function mealEffects(meal,name,img,now){
 const rows=[];
 const add=(kind,label,minutes,changes=[],manual=false)=>{
  const duration=Number(minutes)>0?{seconds:seconds(minutes),startTime:now}:{};
  rows.push({name:name+" — "+label,img,transfer:false,disabled:false,duration,changes,description:"<p>"+esc(label)+(manual?" (apply to the relevant saving throw manually).":"")+"</p>",flags:{[ID]:{mealEffect:{kind,expiresAt:duration.seconds?now+duration.seconds:null,untilLongRest:!duration.seconds,manual}}}});
 };
 const buff=String(meal.buff??"");
 if(/resistance to cold damage/i.test(buff))add("cold","Cold Resistance",meal.minutes,[{key:"system.traits.dr.value",mode:2,value:"cold",priority:20}]);
 else if(/advantage on Constitution saving throws$/i.test(buff))add("con","Constitution Save Advantage",meal.minutes,[{key:"system.abilities.con.save.roll.mode",mode:2,value:"1",priority:20}]);
 else if(buff)add("conditional:"+buff,buff,meal.minutes,[],true);
 if(Number(meal.wisMinutes)>0)add("next-wis","Advantage on Next Wisdom Save",meal.wisMinutes,[{key:"system.abilities.wis.save.roll.mode",mode:2,value:"1",priority:20}]);
 return rows;
}
const mealFlag=e=>e.getFlag(ID,"mealEffect");
export function isMeal(item,recipes){return item?.type==="consumable"&&mealPayload(item.getFlag(ID,"meal"),recipes[item.getFlag(ID,"craftedRecipe")],item.getFlag(ID,"masterwork"));}
export async function eatMeal(item,meal){
 const actor=item?.actor;if(!actor?.isOwner||!item.isOwner||!meal)throw Error("Use this food from an owned character inventory.");
 if(locks.has(actor.uuid))throw Error("A meal is already being used.");
 locks.add(actor.uuid);
 try{
  const limit=Math.max(1,Math.floor(Number(meal.servings)||1));
  const targets=[...new Map([...game.user.targets].map(t=>t.actor).filter(a=>a?.type==="character"&&a.uuid!==actor.uuid).map(a=>[a.uuid,a])).values()];
  if(limit>1&&targets.length>limit-1)throw Error("This meal serves "+limit+" creatures including the eater. Select fewer targets.");
  if(limit>1&&targets.some(a=>!a.isOwner))throw Error("For shared meals, have the GM use the food while targeting the other recipients.");
  const recipients=[actor,...(limit>1?targets:[])];
  const yes=await foundry.applications.api.DialogV2.confirm({window:{title:"Eat "+item.name},content:"<p>Consume one serving item for "+recipients.map(a=>esc(a.name)).join(", ")+".</p><p>Grants "+esc(meal.hp??0)+" temporary HP (does not stack)."+(meal.buff?" "+esc(meal.buff)+".":"")+(meal.wisMinutes?" Advantage on the next Wisdom save within "+esc(meal.wisMinutes)+" minutes.":"")+"</p>"});
  if(!yes)return false;
  const source=actor.items.get(item.id),quantity=Number(source?.system.quantity??0);
  if(!source||quantity<1)throw Error("Food is no longer available.");
  const changes=[];
  try{
   for(const a of recipients){
    const previous=Number(a.system.attributes.hp.temp)||0,next=mealTempHP(previous,meal);
    const row={a,previous,next,created:[],old:[]};changes.push(row);
    if(next!==previous)await a.update({"system.attributes.hp.temp":next});
    const effects=mealEffects(meal,item.name,item.img,Number(game.time.worldTime)||0);
    for(const effect of effects){
     const kind=effect.flags[ID].mealEffect.kind;
     const matching=a.effects.filter(e=>mealFlag(e)?.kind===kind);
     const expiry=effect.flags[ID].mealEffect.expiresAt;
     if(matching.some(e=>!e.disabled&&(mealFlag(e).expiresAt===null||expiry!==null&&mealFlag(e).expiresAt>=expiry)))continue;
     row.old.push(...matching);
     const created=await a.createEmbeddedDocuments("ActiveEffect",[effect]);row.created.push(...created);
     if(!created.length)throw Error("Could not apply "+effect.name);
    }
   }
   if(quantity===1)await source.delete();else await source.update({"system.quantity":quantity-1});
  }catch(error){
   for(const {a,previous,next,created} of changes.reverse()){
    try{if(created.length)await a.deleteEmbeddedDocuments("ActiveEffect",created.map(e=>e.id));if(next!==previous&&Number(a.system.attributes.hp.temp)===next)await a.update({"system.attributes.hp.temp":previous});}catch(e){console.error(ID,"Meal rollback failed",e);}
   }
   throw error;
  }
  for(const {a,old} of changes)if(old.length)try{await a.deleteEmbeddedDocuments("ActiveEffect",old.map(e=>e.id));}catch(e){console.error(ID,"Could not remove superseded meal effect",e);}
  try{await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor}),content:"<h3>"+esc(item.name)+" consumed</h3>"+changes.map(({a,previous,next})=>"<p>"+esc(a.name)+": "+next+" temporary HP"+(next===previous?" (retained)":"")+"</p>").join("")+(meal.buff?"<p>"+esc(meal.buff)+".</p>":"")+(meal.wisMinutes?"<p>Advantage on next Wisdom save within "+esc(meal.wisMinutes)+" minutes.</p>":"")});}catch(e){console.warn(ID,"Meal chat message failed",e);}
  return true;
 }finally{locks.delete(actor.uuid);}
}
async function removeMealEffects(a,predicate){
 if(!a?.isOwner)return;
 const ids=a.effects.filter(e=>{const flag=mealFlag(e);return flag&&predicate(flag,e);}).map(e=>e.id);
 if(ids.length)await a.deleteEmbeddedDocuments("ActiveEffect",ids);
}
function cleanup(a,predicate){removeMealEffects(a,predicate).catch(e=>console.error(ID,"Food effect cleanup",e));}
export function registerMealHooks(getRecipes){
 Hooks.on("dnd5e.preUseActivity",activity=>{const item=activity?.item,meal=isMeal(item,getRecipes());if(!meal)return;eatMeal(item,meal).catch(e=>ui.notifications.error(e.message));return false;});
 Hooks.on("dnd5e.rollSavingThrow",(rolls,data)=>{if(rolls?.length&&data?.ability==="wis")cleanup(data.subject,(f,e)=>f.kind==="next-wis"&&!e.disabled);});
 Hooks.on("dnd5e.restCompleted",(a,result,config)=>{if((result?.type??config?.type)==="long")cleanup(a,f=>f.untilLongRest);});
 const expire=()=>{const gm=game.users.activeGM??game.users.find(u=>u.active&&u.isGM);if(gm&&gm.id!==game.user.id)return;const actors=new Map([...game.actors,...(canvas?.tokens?.placeables??[]).map(t=>t.actor).filter(Boolean)].map(a=>[a.uuid,a]));const now=Number(game.time.worldTime)||0;for(const a of actors.values())cleanup(a,f=>f.expiresAt!==null&&f.expiresAt<=now);};
 Hooks.once("ready",expire);Hooks.on("updateWorldTime",expire);Hooks.on("canvasReady",expire);
}
