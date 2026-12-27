import {defenseKind,installDefenses,shieldPoint} from "./defensive-spells.mjs";
installDefenses();
import {seconds,anchor,step,displayTime,lightPatch} from "./effect-clock.mjs";
import {dungeonMembers,dungeonPlanForJournal,saveDungeonClock} from "./dungeon-tracker-state.mjs";

const ID="the-system", KEY="effectClock", PATH="flags."+ID+"."+KEY;
const flag=d=>d?.getFlag(ID,KEY);
const gm=()=>game.user.isActiveGM;
function tokenAt(uuid) {
  const [,scene,,id]=/^Scene\.([A-Za-z0-9]+)\.(Token)\.([A-Za-z0-9]+)$/.exec(uuid??"")??[];
  return scene?game.scenes.get(scene)?.tokens.get(id):null;
}
const isItem=d=>d.documentName==="Item";
export const litTorch=d=>isTorch(d)&&d.getFlag(ID,"gearSlot")==="off"&&(!("equipped" in d.system)||d.system.equipped);
const active=d=>isItem(d)?litTorch(d):!d.disabled&&!d.isSuppressed&&!d.duration?.expired;
const point=c=>c?.started?{id:c.id,round:c.round,turn:c.turn??0,order:c.turns.map(t=>t.id)}:null;
function current(actor,token) {
  return point(game.combats.find(c=>c.started && (token?c.scene?.id===token.parent.id:c.combatants.some(t=>t.actor?.uuid===actor.uuid))));
}
let chain=Promise.resolve();
function queue(fn) {
  const job=chain.then(fn);
  chain=job.catch(err=>{console.error(ID,"Effect clock",err);ui.notifications.warn("Effect clock: "+err.message);});
  return job;
}
export function isTorch(item) {
  return ["equipment","consumable","loot","weapon","tool"].includes(item?.type) &&
    (item.system.identifier==="torch" || /^torch(?:es)?$/i.test(item.name.trim()));
}
function ownToken(actor) {
  const matches=canvas.scene?.tokens.filter(t=>t.actor?.uuid===actor.uuid)??[];
  const selected=matches.filter(t=>t.object?.controlled);
  return selected.length===1?selected[0]:matches.length===1?matches[0]:null;
}
export function torchPatch(item) {
  const token=ownToken(item.actor);
  if(!token)throw Error("Select one token for "+item.actor.name+" on this scene.");
  if(!game.users.activeGM)throw Error("A GM must be online to manage token light.");
  if(!(item.system.quantity>0))throw Error("No torches left.");
  const left=flag(item)?.left||3600;
  return {[PATH]:{...anchor(left,current(item.actor,token)),kind:"torch",token:token.uuid}};
}

async function syncLight(doc,remove=false) {
  const timer=flag(doc);
  if(!timer?.token||!["torch","light"].includes(timer.kind))return;
  const token=tokenAt(timer.token);
  if(!token)return;
  const old=token.getFlag(ID,"lightSources"),ids=new Set(old?.ids??[]);
  const on=!remove&&active(doc)&&timer.left>0&&(!isItem(doc)||token.actor?.uuid===doc.actor?.uuid);
  if(on===ids.has(doc.uuid))return;
  if(on)ids.add(doc.uuid);else ids.delete(doc.uuid);
  await token.update(lightPatch(token.light,old,[...ids]));
}

function scenesFor(scene) {
  const journal=game.journal.get(scene.getFlag(ID,"expeditionJournal"));
  return [...new Set([scene,...dungeonMembers(journal).map(j=>game.scenes.get(j.getFlag(ID,"expedition").sceneId)).filter(Boolean)])];
}
export function manualClock(scene,left) {
  return anchor(Math.max(0,left),point(game.combats.find(c=>c.started&&c.scene?.id===scene.id)));
}
const torchIndex=new WeakMap();
function torches(actor) {
  if(!torchIndex.has(actor))torchIndex.set(actor,actor.items.filter(i=>flag(i)?.kind==="torch"));
  return torchIndex.get(actor);
}
function rows(scenes) {
  const actors=new Map(),out=[];
  for(const s of scenes)for(const t of s.tokens)if(t.actor)actors.set(t.actor.uuid,t.actor);
  for(const actor of actors.values()) {
    for(const item of torches(actor)) {
      const timer=flag(item);
      if(timer?.kind==="torch"&&active(item)&&scenes.some(s=>s.id===tokenAt(timer.token)?.parent.id))out.push({actor,doc:item,timer});
    }
    for(const doc of actor.effects) {
      if(!active(doc))continue;
      let timer=flag(doc);
      if(!timer) {
        const total=seconds(doc.duration);
        if(!total)continue;
        const left=doc.duration?.secondsRemaining??total;
        if(!(left>0&&Number.isFinite(left)))continue;
        timer=anchor(left,null);
      }
      if(timer.left>0)out.push({actor,doc,timer});
    }
  }
  return out;
}
export function effectRows(scenes) {
  return rows(scenes).map(({actor,doc,timer})=>{
    const target=timer.kind==="light"?tokenAt(timer.token):null;
    return {name:doc.name,owner:target?.name??actor.name,time:displayTime(timer.left),uuid:doc.uuid};
  });
}
async function expire(doc) {
  await syncLight(doc,true);
  if(isItem(doc)) {
    if(doc.system.quantity<=1)return doc.delete();
    return doc.update({"system.quantity":doc.system.quantity-1,...("equipped" in doc.system?{"system.equipped":false}:{}),
      "flags.the-system.-=gearSlot":null,"flags.the-system.-=effectClock":null},{tsInventorySwap:true});
  }
  if(doc.parent?.effects?.has(doc.id))await doc.delete();
}
export function endTracked(uuid,scenes) {
  return queue(async()=>{
    const row=rows(scenes).find(r=>r.doc.uuid===uuid);
    if(!game.user.isGM||!row)return;
    if(isItem(row.doc))return row.doc.update("equipped" in row.doc.system?{"system.equipped":false}:{"flags.the-system.-=gearSlot":null});
    return expire(row.doc);
  });
}
async function advance(scenes,p) {
  for(const {doc,timer} of rows(scenes)) {
    try {
      const next=p?step(timer,p):{...timer,...anchor(timer.left-600,null)};
      if(next===timer)continue;
      if(next.left<=0)await expire(doc);
      else await doc.setFlag(ID,KEY,next);
    } catch(err){console.error(ID,doc.uuid,err);ui.notifications.warn("Could not advance "+doc.name+": "+err.message);}
  }
}
export function dungeonTick(scene) {
  return queue(()=>advance(scenesFor(scene),null));
}

Hooks.on("updateCombat",(c,changes)=>{
  if(!gm()||!c.scene||!("round" in changes||"turn" in changes))return;
  const p=point(c);
  if(p)void queue(async()=>{
    await advance(scenesFor(c.scene),p);
    const j=game.journal.get(c.scene.getFlag(ID,"expeditionJournal"));
    const plan=dungeonPlanForJournal(j);
    if(!plan?.effects?.length)return;
    let changed=false;
    const effects=plan.effects.map(e=>{
      const left=(e.ends-plan.turn)*600;
      if(left<=0)return e;
      const clock=step(e.clock??anchor(left,null),p);
      if(clock===e.clock)return e;
      changed=true;
      return {...e,clock,ends:plan.turn+Math.ceil(clock.left/600)};
    });
    if(changed)await saveDungeonClock(j,{effects});
  });
});

Hooks.on("preCreateActiveEffect",doc=>{
  if(doc.parent?.documentName!=="Actor"||flag(doc)?.kind)return;
  const left=seconds(doc.duration);
  if(!left)return;
  let p=current(doc.parent);
  if(p&&doc.getFlag(ID,"defense")==="shield"){
   const turns=game.combats.get(p.id)?.turns??[];
   p=shieldPoint(p,turns.findIndex(t=>t.actor?.uuid===doc.parent.uuid));
  }
  doc.updateSource({[PATH]:anchor(left,p)});
});
Hooks.on("preUpdateActiveEffect",(doc,change)=>{
  if(doc.parent?.documentName!=="Actor"||flag(doc)?.kind)return;
  const d=change.duration;
  if(!d||!("value" in d||"units" in d||"seconds" in d||"rounds" in d))return;
  const left=seconds({...doc._source.duration,...d});
  foundry.utils.setProperty(change,PATH,left?anchor(left,current(doc.parent)):null);
});
for(const type of ["Item","ActiveEffect"])for(const op of ["create","update","delete"]) {
  Hooks.on(op+type,(doc,change)=>{
    if(type==="Item"&&doc.actor)torchIndex.delete(doc.actor);
    if(!gm()||!flag(doc)?.token)return;
    if(op==="update"&&isItem(doc)&&change.system?.equipped===undefined&&!change.flags?.[ID])return;
    void queue(()=>syncLight(doc,op==="delete"));
  });
}

Hooks.on("dnd5e.postUseActivity",async (activity,config,results)=>{
  const item=activity.item,actor=item?.actor;
  if(!actor?.isOwner||item.type!=="spell"||!results.message)return;
  const light=item.system.identifier==="light"||item.name.trim().toLowerCase()==="light";
  const left=light?3600:seconds(activity.duration)||seconds(item.system.duration);
  if(!left)return;
  const caster=ownToken(actor),targets=[...game.user.targets];
  const target=light?(targets.length===1?targets[0].document:caster):null;
  if(light&&(!target||targets.length>1))return ui.notifications.warn("Light requires one target or a single caster token.");
  const concentration=results.effects?.find(e=>e.parent===actor&&actor.effects.has(e.id)&&!e.disabled);
  if(!light&&concentration) {
    if(!flag(concentration)?.left)await concentration.setFlag(ID,KEY,anchor(left,current(actor,caster)));
    return;
  }
  if(defenseKind(item)||(!light&&activity.effects?.length))return; // Track the applied Active Effects on their recipients.
  const kind=light?"light":"spell";
  const timer={...anchor(left,current(actor,caster)),kind,token:target?.uuid??null};
  const old=actor.effects.filter(e=>flag(e)?.kind===kind&&(light||e.origin===item.uuid));
  if(old.length)await actor.deleteEmbeddedDocuments("ActiveEffect",old.map(e=>e.id));
  await actor.createEmbeddedDocuments("ActiveEffect",[{name:item.name,img:item.img,origin:item.uuid,transfer:false,
    flags:{[ID]:{[KEY]:timer}}}]);
});
