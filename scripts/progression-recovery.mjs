export function currentProgressionActor(actor,actors){
 if(!actor)return actor;
 if(actor.isToken){const token=actor.token;return token?.actorLink?(token.baseActor??actors?.get(token.actorId)??token.actor??actor):(token?.actor??actor);}
 return actors?.get(actor.id)??actor;
}
export function progressionValid(value){
 return !!value&&typeof value==="object"&&Number.isInteger(value.level)&&value.level>=1&&value.level<=20&&value.lines&&typeof value.lines==="object"&&!Array.isArray(value.lines)&&Array.isArray(value.books)&&Object.values(value.lines).every(x=>x&&typeof x==="object");
}
export function progressionMatchesActor(value,actor,normalize,classes){
 if(!progressionValid(value)||!Object.keys(value.lines).length||!Object.keys(value.lines).every(k=>Object.prototype.hasOwnProperty.call(classes,k)))return false;
 if(value.recoveryIncomplete&&(!value.initial||!value.lines[value.initial]||value.lines[value.initial].acquiredVia!=="initial"))return false;
 if(value.books.some(b=>!b||typeof b.key!=="string"))return false;
 const invested=actor.items.filter(i=>i.type==="class").map(i=>[normalize(i.system.identifier??i.name),Number(i.system.levels??0)]);
 return invested.every(([k,n])=>Number.isInteger(n)&&n>=0&&Object.prototype.hasOwnProperty.call(value.lines,k))&&invested.reduce((n,[,r])=>n+r,0)<=value.level;
}
export function recoveryCandidates(actor,scenes,normalize,classes){
 const candidates=[];
 const add=(label,record)=>{if(progressionMatchesActor(record,actor,normalize,classes)&&!candidates.some(c=>JSON.stringify(c.record)===JSON.stringify(record)))candidates.push({label,record});};
 add("Saved progression backup",actor.getFlag("the-system","progressionBackup"));
 if(actor.isToken){const base=actor.token?.baseActor;add("World character",base?.getFlag("the-system","progression"));add("World character backup",base?.getFlag("the-system","progressionBackup"));}
 const id=actor.isToken?actor.token?.actorId:actor.id;
 for(const scene of scenes??[])for(const token of scene.tokens??[]){
  if(!id||token.actorId!==id||token.actorLink||token===actor.token)continue;
  const data=token.delta?.toObject?.()?.flags?.["the-system"];
  add("Token record — "+scene.name+" / "+token.name,data?.progression);
  add("Token backup — "+scene.name+" / "+token.name,data?.progressionBackup);
 }
 return candidates;
}
export function extractProgression(input){return input?.flags?.["the-system"]?.progression??input?.progression??input;}

export function reconstructionDraft(actor,normalize,classes){
 const classItems=actor.items.filter(i=>i.type==="class");
 if(!classItems.length)return null;
 const lines={},ids=new Map();let invested=0;
 for(const item of classItems){
  const key=normalize(item.system.identifier??item.name),n=Number(item.system.levels??0);
  if(!Object.prototype.hasOwnProperty.call(classes,key)||!Number.isInteger(n)||n<1||lines[key])return null;
  invested+=n;ids.set(item.id,key);
  const sub=actor.items.find(i=>i.type==="subclass"&&normalize(i.system.classIdentifier)===key);
  lines[key]={ascension:sub?.name??null,acquiredVia:"unknown"};
 }
 if(invested>20)return null;
 const initial=ids.get(actor.system?.details?.originalClass)??(classItems.length===1?[...ids.values()][0]:null);
 if(initial)lines[initial].acquiredVia="initial";
 const books=[];for(const item of actor.items){const key=item.getFlag("the-system","bookKey");if(key&&!books.some(b=>b.key===key))books.push({key,name:item.name,tier:item.getFlag("the-system","bookTier")??null});}
 return {level:invested,approved:false,initial,lines,books,baseline:null,recoveryIncomplete:true,respecAuthorization:null};
}
