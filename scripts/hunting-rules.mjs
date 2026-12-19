import {npcDefeated} from "./npc-token-state.mjs";
const ID="the-system";
const norm=s=>String(s??"").trim().toLowerCase().replace(/\s+/g," ");
const safe=s=>encodeURIComponent(s).replaceAll(".","%2E");
function parseCR(raw){const x=raw?.value??raw??0;if(typeof x==="string"&&x.includes("/")){const [n,d]=x.split("/").map(Number);return d?n/d:0;}return Math.max(0,Number(x)||0);}
export function creatureCR(a){return parseCR(a?.system?.details?.cr);}
export function crLabel(cr){return ({0.125:"1/8",0.25:"1/4",0.5:"1/2"})[cr]??String(cr);}
const creatureType=a=>a?.system?.details?.type?.value??a?.system?.details?.type??"";
const compendiumActor=/^Compendium\.([^.]+\.[^.]+)\.(?:Actor\.)?([^.]+)$/;
function actorSource(value){
 if(typeof value!=="string")return null;
 const match=compendiumActor.exec(value);
 return match?"Compendium."+match[1]+".Actor."+match[2]:/^Actor\.[^.]+$/.test(value)?value:null;
}
const baseActor=(actor,token)=>token?.baseActor??actor?.baseActor??actor;
function creatureSource(actor,token){
 if(!actor)return null;
 const base=baseActor(actor,token),baseId=token?.actorId??base.id;
 let current=base,origin=actorSource(base.uuid)??(baseId?"Actor."+baseId:null);
 const visited=new Set();
 while(current&&!visited.has(current)){
  visited.add(current);
  const source=actorSource(current.getFlag?.(ID,"expeditionSource")??current.flags?.[ID]?.expeditionSource)
   ??actorSource(current._stats?.compendiumSource)??actorSource(current.flags?.core?.sourceId)
   ??actorSource(current._stats?.duplicateSource);
  if(!source)break;
  if(source.startsWith("Compendium."))return source;
  const original=globalThis.game?.actors?.get(source.slice(6));
  if(visited.has(original))break;
  origin=source;
  current=original;
 }
 return origin;
}
const sourceKey=source=>source?safe("source:"+source):null;
export function creatureKey(actor,token=actor?.token){return sourceKey(creatureSource(actor,token));}
const legacyKey=(name,type,cr)=>safe([norm(name),norm(type),cr].join("|"));
function sourceName(source,fallback){
 const match=compendiumActor.exec(source??"");
 return (match?globalThis.game?.packs?.get(match[1])?.index?.get(match[2])?.name:source&&globalThis.game?.actors?.get(source.slice(6))?.name)??fallback;
}
function traitValues(t){const raw=t?.value;return [...new Set([...(raw instanceof Set||Array.isArray(raw)?raw:typeof raw==="string"&&raw?[raw]:[]),...(t?.custom?String(t.custom).split(/[;\n]+/).map(s=>s.trim()).filter(Boolean):[])].map(String))];}
export function creatureProfile(a,boss=false,token=a?.token){
 const s=a.system??{},t=s.traits??{},source=creatureSource(a,token);
 return {key:sourceKey(source),name:sourceName(source,baseActor(a,token)?.name??a.name),img:a.img??"icons/svg/mystery-man.svg",cr:creatureCR(a),type:String(creatureType(a)),size:String(t.size??""),ac:Number(s.attributes?.ac?.value??0),resistances:traitValues(t.dr),weaknesses:traitValues(t.dv),immunities:traitValues(t.di),boss:!!boss};
}
export const knowledgeLevel=count=>Number(count)>=10?3:Number(count)>=5?2:Number(count)>=1?1:0;
export function defeatedCreatures(combatants,isBoss=()=>false,observed={}){
 const seen=new Set(),out=[];
 for(const c of combatants??[]){
  const a=c.actor??c.token?.actor,id=c.token?.uuid??c.tokenId??c.id;
  if(!id||seen.has(id)||!npcDefeated(c.token,c,a))continue;
  seen.add(id);
  const profile=creatureProfile(a,isBoss(c.token??c),c.token);
  if(profile.key)out.push({...profile,attacks:mergeObservedAttacks([],Object.values(observed[safe(id)]??{}))});
 }
 return out;
}
function combineEntry(prior,profile,defeats,legacyKeys=[]){
 const keys=[...new Set([...(prior?.legacyKeys??[]),...(profile.legacyKeys??[]),...legacyKeys])];
 return {...profile,...(keys.length?{legacyKeys:keys}:{}),attacks:mergeObservedAttacks(prior?.attacks,profile.attacks),
  boss:profile.boss||!!prior?.boss,count:(Number(prior?.count)||0)+defeats};
}
export function mergeHuntLog(log,profiles,encounterId){
 const entries={...(log?.entries??{})},credited={...(log?.credited??{})},key=safe(String(encounterId));
 if(credited[key])return null;
 for(const p of profiles)if(p.key){
  const prior=entries[p.key];
  entries[p.key]=combineEntry(prior,{...p,name:prior?.name??p.name},1);
 }
 credited[key]=true;
 return {...log,entries,credited};
}

// Old entries only recorded name, type and CR. Resolve them through surviving
// actor/token links or an authored expedition's label and actual source UUID.
export function huntIdentityIndex({actors=[],tokens=[],expeditions=[]}={}){
 const index=new Map();
 function add(alias,type,cr,source,name){
  if(!alias||!source)return;
  const legacy=legacyKey(alias,type,cr),matches=index.get(legacy)??new Map(),key=sourceKey(source);
  matches.set(key,{key,name});index.set(legacy,matches);
 }
 function addActor(actor,token){
  if(actor?.type!=="npc")return;
  const source=creatureSource(actor,token),base=baseActor(actor,token);
  const name=sourceName(source,base.name),type=creatureType(actor),cr=creatureCR(actor);
  for(const alias of new Set([actor.name,base.name,token?.name]))add(alias,type,cr,source,name);
 }
 for(const actor of actors)addActor(actor);
 for(const token of tokens)addActor(token.actor,token);
 for(const expedition of expeditions)for(const enemy of expedition?.enemies??[]){
  const source=actorSource(enemy.uuid),name=sourceName(source,enemy.name);
  for(const alias of new Set([enemy.name,enemy.label]))add(alias,enemy.type,parseCR(enemy.cr),source,name);
 }
 return new Map([...index].filter(([,matches])=>matches.size===1).map(([key,matches])=>[key,matches.values().next().value]));
}
export function reconcileHuntLog(log,identities,claims){
 const entries={...(log?.entries??{})};
 let changed=false;
 for(const [legacy,record] of Object.entries(entries)){
  const identity=identities.get(legacy);
  if(!identity)continue;
  const prior=entries[identity.key],profile={...record,...prior,...identity,attacks:record.attacks,boss:record.boss||prior?.boss};
  entries[identity.key]=combineEntry(prior,profile,Number(record.count)||0,[legacy]);
  delete entries[legacy];changed=true;
 }
 for(const claim of Object.values(claims??{})){
  const legacy=claim?.huntingHarvest?.creature,identity=identities.get(legacy);
  if(!identity)continue;
  const entry=entries[identity.key];
  if(!entry||entry.legacyKeys?.includes(legacy))continue;
  entries[identity.key]={...entry,legacyKeys:[...(entry.legacyKeys??[]),legacy]};changed=true;
 }
 return changed?{...log,entries}:null;
}
export const BOSS_VISION_KEY="book:bossvision";
export function bossVisionBook(){
 const description="<p>Use an action to target a visible boss in your current encounter. The System overrides its concealed vital-sign display, revealing its health bar to you until the encounter ends. Does not unlock unknown resistances, AC or other Hunting Log information.</p>";
 const id="tsBossVision0001",img="icons/magic/perception/eye-ringed-glow-angry-small-teal.webp";
 const feature={name:"Boss Vision",type:"feat",img,system:{type:{value:"feat"},source:{rules:"2014"},description:{value:description},activities:{[id]:{_id:id,type:"utility",name:"Boss Vision",activation:{type:"action",value:1},consumption:{targets:[]},target:{affects:{type:"creature",count:"1"},template:{type:""}},range:{units:"any"}}}}};
 return {name:"Skill Book: Boss Vision",type:"consumable",img:"icons/svg/book.svg",system:{type:{value:"other"},quantity:1,rarity:"rare",description:{value:"<p>Rare General Skill Book. Requires an available Skill Book slot.</p>"+description},uses:{max:"1",spent:0,autoDestroy:false}},flags:{[ID]:{rewardTier:"rare",consumable:{kind:"book",key:BOSS_VISION_KEY,name:"Boss Vision",cls:"",requires:[],replace:"",feature,sourceLevel:7,tier:"rare"}}}};
}
export function visibleKnowledge(count,boss,revealed){const level=knowledgeLevel(count);return {hp:boss?!!revealed:level>=1,cr:level>=1,ac:level>=2,traits:level>=3};}

// Successful harvest receipts are committed with the actual inventory award.
// The hunting log reads them rather than performing another independent write.
export function huntHarvestReceipt(actor,counts,materials,icon=()=>null){
 return {creature:creatureKey(actor),materials:Object.entries(counts??{}).filter(([id,n])=>Number(n)>0&&materials[id]).map(([id,n])=>({id,name:materials[id].name??id,rarity:materials[id].rarity??"common",img:icon(id,materials[id]),quantity:Number(n)}))};
}
export function harvestedFrom(claims,creature,legacyKeys=[]){
 const totals=new Map(),seen=new Set(),keys=new Set([creature,...legacyKeys]);
 for(const claim of Object.values(claims??{})){
  const record=claim?.huntingHarvest;if(!keys.has(record?.creature)||!Array.isArray(record?.materials))continue;
  if(claim.requestId){if(seen.has(claim.requestId))continue;seen.add(claim.requestId);}
  for(const row of record.materials){if(!row?.id||!Number.isFinite(Number(row.quantity))||Number(row.quantity)<=0)continue;const key=JSON.stringify([row.id,row.rarity]),prev=totals.get(key);totals.set(key,{...row,quantity:(prev?.quantity??0)+Number(row.quantity)});}
 }return [...totals.values()].sort((a,b)=>String(a.name).localeCompare(String(b.name))||String(a.rarity).localeCompare(String(b.rarity)));
}

export function mergeObservedAttacks(before=[],after=[]){
 const result=new Map();
 for(const attack of [...(before??[]),...(after??[])])if(attack?.key&&attack.name)result.set(attack.key,{...result.get(attack.key),...attack});
 return [...result.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
export function observedAttack(message,combatants,sceneId){
 const s=message?.system??{},activity=s.activity??{},item=s.item??{};
 if(message?.speaker?.scene&&message.speaker.scene!==sceneId)return null;
 const kind=message?.type==="attack"?"attack":message?.type==="usage"&&activity.type==="save"?"save":null;
 if(!kind||!Array.isArray(s.targets)||!s.targets.length)return null;
 const rows=Array.from(combatants??[]),actorOf=c=>c.actor??c.token?.actor,tokenOf=c=>c.token?.uuid;
 const actorId=message.speaker?.actor,tokenId=message.speaker?.token;
 const sources=rows.filter(c=>actorOf(c)?.type==="npc"&&(tokenId?(c.tokenId??c.token?.id)===tokenId:actorOf(c)?.id===actorId));
 if(sources.length!==1||!tokenOf(sources[0]))return null;
 const source=sources[0];
 const party=rows.filter(c=>actorOf(c)?.type==="character"||actorOf(c)?.type==="npc"&&c.token?.disposition===1);
 if(!party.some(c=>s.targets.some(t=>t.token? t.token===tokenOf(c):t.actor&&t.actor===actorOf(c)?.uuid)))return null;
 if(party.includes(source))return null;
 const itemName=String(item.name??"").trim(),activityName=String(activity.name??"").trim();
 const name=!activityName||/^(attack|save|saving throw)$/i.test(activityName)||norm(itemName)===norm(activityName)?itemName||activityName:!itemName||norm(activityName).includes(norm(itemName))?activityName:itemName+" — "+activityName;
 if(!name)return null;
 const key=safe([norm(itemName||name),norm(activityName||name),kind].join("|"));
 return {token:safe(tokenOf(source)),attack:{key,name,img:item.img??activity.img??"icons/svg/sword.svg",kind}};
}
export function addObservedAttack(records,observation){
 if(!observation)return records;
 const {token,attack}=observation;
 return {...records,[token]:{...records?.[token],[attack.key]:attack}};
}
