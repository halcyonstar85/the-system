import {artisanOffers} from "./artisan-services.mjs";
import {recipeSource,knowsRecipe} from "./recipe-knowledge.mjs";
import {FISHING_TRAINING,trainingOffer,fishingTrainingDescription} from "./fishing-progression.mjs";
import {rankOf} from "./profession-data.mjs";
import {withinLootRange} from "./corpse-loot-tables.mjs";
import {mapObjectBounds} from "./map-geometry.mjs";
const ID="the-system",FLAG="professionTrainer";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const tiers=["","Novice","Adept","Expert"];
export function trainerCatalogue(c){
 const list=[];
 for(const [key,d] of Object.entries(c.professions)){
  list.push({id:"profession:"+key,kind:"profession",profession:key,name:"Learn "+d.name,rank:1,cost:25,img:null,detail:"Unlock the profession and its starter recipes."});
  for(const [id,r] of Object.entries(c.recipes))if(r.profession===key&&recipeSource(r)==="trainer")
   list.push({id:"recipe:"+id,kind:"recipe",key:id,profession:key,name:r.name,rank:r.rank,cost:Math.round(10*Math.max(1,r.rank/5)**2),img:r.output?.img,detail:"Learn crafting recipe."});
  if(key==="fishing")for(const e of FISHING_TRAINING.filter(e=>e.id!=="still"))list.push({id:"fishing:"+e.id,kind:"fishing",key:e.id,profession:key,name:e.name,rank:e.rank,cost:e.cost,detail:[e.kind==="style"?"Fishing style":"Fishing technique",e.environment,e.requirement,e.manual?"GM-resolved":null].filter(Boolean).join(" · "),description:fishingTrainingDescription(e),entry:e});
 }
 return list.sort((a,b)=>a.profession.localeCompare(b.profession)||a.rank-b.rank||a.name.localeCompare(b.name));
}
export function trainerOffers(config,c,state,items=[],gold=0){
 if(!config?.enabled)return [];
 const allowed=new Set(config.lessons??[]),professions=new Set(config.professions??[]),cap=Number(config.maxRank)||1,mult=Number(config.pricePercent??100)/100;
 return trainerCatalogue(c).filter(x=>professions.has(x.profession)&&allowed.has(x.id)&&x.rank<=cap).map(row=>{
  const p=state.learned?.[row.profession];let known=false,reason="",rank=row.rank,cost=row.cost,next=1,name=row.name;
  if(row.kind==="profession"){
   known=!!p;
   if(!known&&c.professions[row.profession].category==="craft"&&Object.keys(state.learned??{}).filter(k=>c.professions[k]?.category==="craft").length>=c.craftLimit)reason="Crafting profession limit reached";
  }else if(row.kind==="recipe"){
   const r=c.recipes[row.key];known=knowsRecipe(state,row.key,r);
   if(!known)reason=!p?"Learn the profession first":rankOf(p.xp,row.profession)<rank?"Requires rank "+rank:r.talent&&!p.talents?.[r.talent]?"Required talent not unlocked":"";
  }else{
   const offer=trainingOffer(state,row.entry,items);
   known=offer.known>=row.entry.max;rank=known?row.rank:offer.rank;cost=known?row.cost:offer.cost;next=offer.next;
   if(row.entry.kind==="technique"&&!known)name+=" · "+tiers[next];
   if(known&&row.entry.kind==="technique")name+=" · "+tiers[offer.known];
   reason=known?"":offer.reason;
   if(!known&&row.entry.manual&&config.allowManual!==true)reason="GM-resolved lesson requires GM approval";
  }
  cost=Math.max(1,Math.ceil(cost*mult));
  if(known)reason="Learned";else if(rank>cap)reason="Beyond this trainer's expertise";else if(!reason&&gold<cost)reason="Not enough gold";
  return {...row,name,rank,cost,next,known,reason};
 });
}
export function trainerActor(token){const actor=token?.actor;if(actor?.type!=="npc")return null;return game.actors.get(token.actorId??actor.id)??actor.baseActor??actor;}
export function trainerConfig(token){return trainerActor(token)?.getFlag(ID,FLAG);}
export function trainerInRange(a,token,user=game.user){
 if(!token||token.documentName!=="Token"||token.hidden||!token.parent?.tokens||token.actor?.type!=="npc"||Number(token.actor.system.attributes?.hp?.value??1)<=0)return false;
 return [...token.parent.tokens].some(t=>t.actor?.uuid===a?.uuid&&!t.hidden&&(user.isGM||t.disposition===1)&&withinLootRange(t,token,Number(token.parent.grid?.size)||100));
}
export function hitProfessionTrainer(a,point){
 for(const t of canvas.tokens?.placeables??[]){
  const doc=t.document;if(t.visible===false||!trainerConfig(doc)?.enabled)continue;
  const b=mapObjectBounds(t,Number(canvas.scene.grid?.size)||100);
  if(!b||point.x<b.x||point.x>b.x+b.width||point.y<b.y||point.y>b.y+b.height)continue;
  if(!game.user.isGM&&canvas.visibility?.tokenVision&&!canvas.visibility.testVisibility(point,{tolerance:2}))continue;
  if(!trainerInRange(a,doc))continue;
  return {id:"trainer:"+doc.id,tokenUuid:doc.uuid,profession:"trainer"};
 }
 return null;
}
const field=(label,body)=>'<div class="form-group"><label>'+esc(label)+'</label><div class="form-fields">'+body+'</div></div>';
const option=(id,label,selected)=>'<option value="'+esc(id)+'" '+(id===selected?"selected":"")+'>'+esc(label)+'</option>';
export async function configureProfessionTrainer(c){
 if(!game.user.isGM)throw Error("GM only.");
 const npcs=[...game.actors].filter(a=>a.type==="npc").sort((a,b)=>a.name.localeCompare(b.name));
 if(!npcs.length)throw Error("Create or import an NPC first.");
 const selected=canvas.tokens?.controlled?.find(t=>t.actor?.type==="npc")?.document?.actorId;
 const choice=await foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog"],window:{title:"Profession Trainer"},position:{width:440},content:field("NPC",'<select name="actor">'+npcs.map(a=>option(a.id,a.name+(a.getFlag(ID,FLAG)?.enabled?" · Trainer":""),selected)).join("")+'</select>'),buttons:[{action:"edit",label:"Configure",callback:(_e,b)=>b.form.elements.actor.value},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
 if(!choice)return;
 const npc=game.actors.get(choice);if(!npc||npc.type!=="npc")throw Error("NPC unavailable.");
 const old=npc.getFlag(ID,FLAG)??{},all=Object.entries(c.professions);
 const config=await foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog"],window:{title:"Configure · "+npc.name},position:{width:480},content:'<section class="ts-trainer-config">'+field("Trainer title",'<input name="title" maxlength="80" value="'+esc(old.title??"Profession Trainer")+'">')+field("Maximum teaching rank",'<input type="number" name="rank" min="1" max="50" value="'+esc(old.maxRank??25)+'">')+field("Price multiplier (%)",'<input type="number" name="price" min="1" max="1000" value="'+esc(old.pricePercent??100)+'">')+'<p>Select the professions taught by this NPC.</p><div class="ts-trainer-options">'+all.map(([key,d])=>'<label><input type="checkbox" name="prof" value="'+esc(key)+'" '+(old.professions?.includes(key)?"checked":"")+'>'+esc(d.name)+'</label>').join("")+'</div><label><input type="checkbox" name="manual" '+(old.allowManual?"checked":"")+'> Permit GM-resolved fishing lessons (GM adjudicates their requirements and effects)</label><label><input type="checkbox" name="commissions" '+(old.allowCommissions?"checked":"")+'> Offer artisan commissions</label><label><input type="checkbox" name="mentorship" '+(old.allowMentorship?"checked":"")+'> Offer supervised crafting (mentorship)</label><p>Services use the selected teaching catalogue plus starter recipes, subject to the artisan’s maximum rank.</p></section>',buttons:[{action:"next",label:"Choose Lessons",callback:(_e,b)=>({title:b.form.elements.title.value.trim(),maxRank:Number(b.form.elements.rank.value),pricePercent:Number(b.form.elements.price.value),professions:[...b.form.querySelectorAll('input[name="prof"]:checked')].map(x=>x.value),allowManual:b.form.elements.manual.checked,allowCommissions:b.form.elements.commissions.checked,allowMentorship:b.form.elements.mentorship.checked})},{action:"remove",label:"Remove Trainer",callback:()=>({remove:true})},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
 if(!config)return;
 if(config.remove){if(await foundry.applications.api.DialogV2.confirm({window:{title:"Remove Trainer"},content:"<p>Remove this NPC's trainer designation?</p>"}))await npc.unsetFlag(ID,FLAG);return;}
 if(!config.professions.length||!Number.isInteger(config.maxRank)||config.maxRank<1||config.maxRank>50||!Number.isInteger(config.pricePercent)||config.pricePercent<1||config.pricePercent>1000)throw Error("Choose professions and enter valid rank and price settings.");
 const choices=trainerCatalogue(c).filter(row=>config.professions.includes(row.profession)&&row.rank<=config.maxRank);
 const allowed=new Set(old.lessons??[]),prior=new Set(old.professions??[]);
 const groups=config.professions.map(k=>'<details open><summary>'+esc(c.professions[k].name)+'</summary>'+choices.filter(x=>x.profession===k).map(x=>{
  const checked=allowed.has(x.id)||(!prior.has(k)&&x.key!=="fortune"&&!x.entry?.manual);
  return '<label class="ts-trainer-config-lesson"><input type="checkbox" name="lesson" value="'+esc(x.id)+'" '+(checked?"checked":"")+'><span><b>'+esc(x.name)+'</b><small>Rank '+x.rank+' · '+Math.max(1,Math.ceil(x.cost*config.pricePercent/100))+' gp'+(x.kind==="fishing"&&x.entry.max>1?" starting":"")+' · '+esc(x.detail)+'</small></span></label>';
 }).join("")+'</details>').join("");
 const picked=await foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog"],window:{title:"Teaching Catalogue · "+npc.name},position:{width:560},content:'<p>Choose exactly which lessons this trainer offers. Drop-only recipes are excluded. Altered Fortune must be explicitly enabled for an appropriate trainer.</p><section class="ts-trainer-config-list">'+groups+'</section>',buttons:[{action:"save",label:"Save Trainer",callback:(_e,b)=>[...b.form.querySelectorAll('input[name="lesson"]:checked')].map(x=>x.value)},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
 if(picked===null)return;
 if(!picked.length)throw Error("Choose at least one lesson.");
 const valid=new Set(choices.map(x=>x.id));if(picked.some(x=>!valid.has(x)))throw Error("Invalid lesson.");
 await npc.setFlag(ID,FLAG,{...config,enabled:true,lessons:picked,title:config.title||"Profession Trainer"});
 ui.notifications.info(npc.name+" is now a profession trainer.");
}
export async function trainerWindow(a,token,{catalog,state,purchase,service}){
 let mode="training";
 while(canvas.scene?.id===token.parent?.id&&trainerConfig(token)?.enabled){
  if(!trainerInRange(a,token))throw Error("Move your character within two grid squares of the trainer.");
  const config=trainerConfig(token),c=catalog(),s=state(a),gold=Number(a.system.currency?.gp??0),offers=mode==="training"?trainerOffers(config,c,s,a.items,gold):artisanOffers(config,c,s,gold,mode);
  const groups=config.professions.map(k=>{
   const rows=offers.filter(r=>r.profession===k);if(!rows.length)return "";
   const p=s.learned[k];
   return '<section class="ts-trainer-group"><h3>'+esc(c.professions[k]?.name??k)+'<small>'+(p?"Rank "+rankOf(p.xp,k):"Not learned")+'</small></h3>'+rows.map(r=>'<label class="ts-trainer-lesson'+(r.reason?" locked":"")+'"><input type="radio" name="lesson" value="'+esc(r.id)+'" '+(r.reason?"disabled":"")+'><span class="ts-trainer-art">'+(r.img?'<img src="'+esc(r.img)+'" alt="">':'<i class="fas fa-'+esc(c.professions[k]?.icon??"book")+'"></i>')+'</span><span class="ts-trainer-text"><b>'+esc(r.name)+'</b><small>Rank '+r.rank+' · '+esc(r.detail)+'</small>'+(r.description?'<small class="ts-trainer-description">'+esc(r.description)+'</small>':"")+(r.reason?'<small class="ts-trainer-status">'+esc(r.reason)+'</small>':"")+'</span><strong class="ts-trainer-cost">'+(r.known?'<i class="fas fa-check"></i>':esc(r.cost)+" gp")+'</strong></label>').join("")+'</section>';
  }).join("");
  const selected=await foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog","ts-trainer-dialog"],window:{title:({training:"Training",commission:"Commissions",mentor:"Mentorship"})[mode]+" · "+token.name},position:{width:560},content:'<section class="ts-trainer-panel"><header><img src="'+esc(token.actor.img??token.texture?.src??"icons/svg/mystery-man.svg")+'" alt=""><div><small>'+esc(config.title)+'</small><strong>'+esc(token.name)+'</strong><span>'+esc(a.name)+' · Available gold <b>'+esc(gold)+' gp</b></span></div></header><div class="ts-trainer-list">'+(groups||"<p>No services available in this category.</p>")+'</div></section>',buttons:[...(mode!=="training"?[{action:"training",label:"Training",callback:()=>"@training"}]:[]),...(config.allowCommissions&&mode!=="commission"?[{action:"commission",label:"Commissions",callback:()=>"@commission"}]:[]),...(config.allowMentorship&&mode!=="mentor"?[{action:"mentor",label:"Mentorship",callback:()=>"@mentor"}]:[]),{action:"train",label:mode==="training"?"Train Selected":mode==="commission"?"Commission Selected":"Craft with Mentor",callback:(_e,b)=>b.form.querySelector('input[name="lesson"]:checked')?.value??""},{action:"close",label:"Close",callback:()=>null}],close:()=>null});
  if(selected===null)return;
  if(["@training","@commission","@mentor"].includes(selected)){mode=selected.slice(1);continue;}
  const row=offers.find(r=>r.id===selected&&!r.reason);if(!row){ui.notifications.warn("Select an available offer.");continue;}
  if(mode!=="training"){try{if(await service(a,token,row))return;}catch(e){ui.notifications.warn(e.message);}continue;}
  if(!await foundry.applications.api.DialogV2.confirm({classes:["ts-holographic-dialog"],window:{title:"Confirm Training"},content:"<p>Learn <strong>"+esc(row.name)+"</strong> for "+row.cost+" gp?</p>"+(row.description?"<p>"+esc(row.description)+"</p>":"")}))continue;
  try{await purchase(a,token,row);ui.notifications.info("Learned "+row.name+".");}
  catch(e){ui.notifications.warn(e.message);}
 }
}
