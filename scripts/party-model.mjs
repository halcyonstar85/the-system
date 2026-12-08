// Pure party roster and resource helpers. Read live actor data, never write character state.
const folderId=f=>typeof f==="string"?f:f?.id??f?._id??null;
const finite=x=>x!==null&&x!==undefined&&x!==""&&Number.isFinite(Number(x));
const count=x=>finite(x)?Math.max(0,Number(x)):0;
const pool=(label,value,max,kind)=>{max=count(max);if(!max)return null;return {label:String(label),value:Math.min(max,count(value)),max,kind};};
export function partyMembers(actors,folders,rootId){
 if(!rootId)return [];
 const ids=new Set([rootId]);let changed=true;
 while(changed){changed=false;for(const f of folders??[]){const id=folderId(f);if(f.type==="Actor"&&id&&!ids.has(id)&&ids.has(folderId(f.folder??f.parent))){ids.add(id);changed=true;}}}
 return [...(actors??[])].filter(a=>a.type==="character"&&ids.has(folderId(a.folder))&&!a.getFlag?.("the-system","draft")).sort((a,b)=>(Number(a.sort)||0)-(Number(b.sort)||0)||String(a.name).localeCompare(String(b.name)));
}
export function partyPresence(actor,tokens,users,sceneId){
 const linked=(tokens??[]).filter(t=>!t.document?.hidden&&!t.hidden&&(t.actor?.id===actor.id||t.actor?.baseActor?.id===actor.id||t.document?.actorId===actor.id||t.actorId===actor.id));
 const assigned=[...(users??[])].filter(u=>!u.isGM&&(u.character?.id===actor.id||u.character===actor.id));
 const owners=assigned.length?assigned:[...(users??[])].filter(u=>!u.isGM&&actor.testUserPermission?.(u,"OWNER"));
 const online=owners.some(u=>u.active&&(!u.viewedScene||!sceneId||u.viewedScene===sceneId||u.viewedScene?.id===sceneId));
 // GM-operated companions are in range whenever their visible token is on the scene.
 const token=linked[0]??null;
 return {inRange:!!token&&(!owners.length||online),actor:token?.actor??actor};
}
const preferredResources=[/\bki(?: points?)?\b/i,/\bsorcery points?\b/i,/\blay on hands\b/i,/\b(?:rage|rages)\b/i,/\bbardic inspiration\b/i,/\bwild shape\b/i,/\bchannel divinity\b/i,/\bsuperiority dice\b/i,/\bpsionic energy\b/i,/\b(?:focus points?|arcane ward|arcane recovery|healing light)\b/i];
export function partyResource(actor){
 const sys=actor?.system??{};
 for(const k of ["primary","secondary","tertiary"]){const r=sys.resources?.[k],p=pool(r?.label||k.charAt(0).toUpperCase()+k.slice(1)+" resource",r?.value,r?.max,"resource");if(p)return p;}
 const items=[...(actor?.items??[])].filter(i=>i.type==="feat"||i.type==="class"||i.type==="subclass");
 for(const match of preferredResources){for(const i of items){if(!match.test(i.name??""))continue;const u=i.system?.uses;if(!u||!finite(u.max)||Number(u.max)<=0)continue;const max=Number(u.max),value=finite(u.value)?Number(u.value):max-count(u.spent);const p=pool(i.name,value,max,"resource");if(p)return p;}}
 const spells=sys.spells??{},slots=Object.entries(spells).filter(([k,v])=>/^spell[1-9]$/.test(k)&&count(v?.max)>0);
 if(slots.length){const max=slots.reduce((n,[,v])=>n+count(v.max),0),value=slots.reduce((n,[,v])=>n+Math.min(count(v.value),count(v.max)),0);return pool("Spell Slots",value,max,"mana");}
 if(count(spells.pact?.max))return pool("Pact Slots",spells.pact.value,spells.pact.max,"mana");
 return null;
}
export function partyHealth(actor){const h=actor?.system?.attributes?.hp??{};return {value:Math.min(count(h.value),count(h.max)),max:count(h.max),temp:count(h.temp)};}
export function percent(value,max){return max>0?Math.max(0,Math.min(100,100*value/max)):0;}
