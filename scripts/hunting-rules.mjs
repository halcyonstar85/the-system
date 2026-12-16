const ID="the-system";
const norm=s=>String(s??"").trim().toLowerCase().replace(/\s+/g," ");
const safe=s=>encodeURIComponent(s).replaceAll(".","%2E");
export function creatureCR(a){const raw=a?.system?.details?.cr;const x=raw?.value??raw??0;if(typeof x==="string"&&x.includes("/")){const [n,d]=x.split("/").map(Number);return d?n/d:0;}return Math.max(0,Number(x)||0);}
export function crLabel(cr){return ({0.125:"1/8",0.25:"1/4",0.5:"1/2"})[cr]??String(cr);}
export function creatureKey(a){const type=a?.system?.details?.type;return safe([norm(a?.name),norm(type?.value??type),creatureCR(a)].join("|"));}
function traitValues(t){const raw=t?.value;return [...new Set([...(raw instanceof Set||Array.isArray(raw)?raw:typeof raw==="string"&&raw?[raw]:[]),...(t?.custom?String(t.custom).split(/[;\n]+/).map(s=>s.trim()).filter(Boolean):[])].map(String))];}
export function creatureProfile(a,boss=false){const s=a.system??{},t=s.traits??{},type=s.details?.type;return {key:creatureKey(a),name:a.name,img:a.img??"icons/svg/mystery-man.svg",cr:creatureCR(a),type:String(type?.value??type??""),size:String(t.size??""),ac:Number(s.attributes?.ac?.value??0),resistances:traitValues(t.dr),weaknesses:traitValues(t.dv),immunities:traitValues(t.di),boss:!!boss};}
export const knowledgeLevel=count=>Number(count)>=10?3:Number(count)>=5?2:Number(count)>=1?1:0;
export function defeatedCreatures(combatants,isBoss=()=>false,observed={}){const seen=new Set(),out=[];for(const c of combatants??[]){const a=c.actor??c.token?.actor,id=c.token?.uuid??c.tokenId??c.id;if(!id||seen.has(id)||a?.type!=="npc"||!(c.isDefeated||c.defeated||Number(a.system?.attributes?.hp?.value??1)<=0))continue;seen.add(id);out.push({...creatureProfile(a,isBoss(c.token??c)),attacks:mergeObservedAttacks([],Object.values(observed[safe(id)]??{}))});}return out;}
export function mergeHuntLog(log,profiles,encounterId){const entries={...(log?.entries??{})},credited={...(log?.credited??{})},key=safe(String(encounterId));if(credited[key])return null;for(const p of profiles){const prior=entries[p.key];entries[p.key]={...p,attacks:mergeObservedAttacks(prior?.attacks,p.attacks),boss:p.boss||!!prior?.boss,count:(Number(prior?.count)||0)+1};}credited[key]=true;return {entries,credited};}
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
export function harvestedFrom(claims,creature){
 const totals=new Map(),seen=new Set();
 for(const claim of Object.values(claims??{})){
  const record=claim?.huntingHarvest;if(record?.creature!==creature||!Array.isArray(record.materials))continue;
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
