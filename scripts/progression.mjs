import {installRevival} from "./revive-crystal.mjs";
import {deadCharacter,reviveState,costOperation,revivalCleanup} from "./revive-rules.mjs";
import {nearbyObelisk} from "./inventory-storage.mjs";
import {conflictingHighSorcery,featureKeys} from "./progression-source-model.mjs";
import {raiseWindow,registerWindow} from "./window-manager.mjs";
import {professionFlagDelta,sameProfessionState} from "./profession-persistence.mjs";
import {currentProgressionActor,progressionValid,progressionMatchesActor,recoveryCandidates,extractProgression,reconstructionDraft} from "./progression-recovery.mjs";
import {bookTier,cleanBookFeature,stripUnlockText} from "./progression-rarity.mjs";
import {ID,CLASSES,ASC_RANK,EARLY,ascensionReady,title,norm,classDoc,subclassDoc,subclasses,standard,cloneData,classData,specialization} from "./skill-catalogue.mjs";
import {runSystemAdvancement,applySystemAdvancement,choose as workflowChoose,workflowConfirm,documentOption,readableRulesText,completeStartingMagic,prepareStartingMagic,missingStartingMagic,hasMissingFeatChoices,completeClassChoices,missingClassChoices,HIT_DICE,spellEntitlement,rankSpellMilestones,rankResourceMilestones,completeRankMagic,planRankMagic,skipPlannedSpellFlow,applyPlannedSpells} from "./advancement.mjs";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const locks=new Set(),windows=new Map();
const M=()=>game.dnd5e?.applications?.advancement?.AdvancementManager??dnd5e.applications.advancement.AdvancementManager;
const rank=(a,k)=>Number(Object.values(a.classes??{}).find(c=>norm(c.system.identifier??c.name)===k)?.system.levels??0);
const ranks=a=>Object.values(a.classes??{}).reduce((n,c)=>n+Number(c.system.levels),0);
export function state(a){const v=a?.getFlag(ID,"progression");return progressionValid(v)?foundry.utils.deepClone(v):null;}
export function activeSkillLineName(a,k,ascension){
 // A reserved specialization is known by its own name before activation.
 // Mechanical subclass grants remain gated by ascensionReady.
 return skillLineName(k,ascension);
}
export function skillLineDisplay(a,k,ascension,s=state(a)){
 const line=s?.lines?.[k],current=rank(a,k);
 return {name:activeSkillLineName(a,k,ascension),pending:!!ascension&&!ascensionReady(k,current),crystal:line?.acquiredVia==="crystal",initial:k===initialKey(s),required:ASC_RANK[k]};
}
function skillLineHeader(a,k,ascension,s){
 const display=skillLineDisplay(a,k,ascension,s);
 const name='<span class="ts-skill-line-name'+(display.pending?" ts-ascension-reserved":"")+'"'+(display.pending?' title="Subclass abilities unlock at rank '+display.required+'"':"")+'>'+esc(display.name)+'</span>';
 const crystal=display.crystal?' <span class="ts-crystal-source" title="Skill line acquired through an Ascension Crystal" aria-label="Skill line acquired through an Ascension Crystal"><svg viewBox="0 0 20 24" aria-hidden="true"><path d="M10 1 18 8 15 18 10 23 3 16 2 8Z"/><path d="m10 1 2 9 6-2M2 8l10 2-2 13M3 16l9-6 3 8"/></svg></span>':"";
 const locked=display.initial?' <i class="fas fa-lock ts-attunement-lock" title="Original Tower attunement"></i>':"";
 return '<strong>'+name+crystal+locked+'</strong>';
}
// Display titles only: the stored class key and compendium subclass name
// remain unchanged for advancements, crystals, and respecialization.
const standaloneSubclassNames={
 artificer:["Alchemist","Armorer","Artillerist","Battle Smith"],
 barbarian:["Berserker","Totem Warrior","Ancestral Guardian","Storm Herald","Zealot","Battlerager"],
 fighter:["Harpooner","Battle Master","Eldritch Knight","Banneret","Purple Dragon Knight","Arcane Archer","Cavalier","Samurai","Echo Knight","Psi Warrior","Rune Knight"],
 monk:["Drunken Master","Kensei","Sun Soul","Astral Self","Ascendant Dragon"],
 ranger:["Hunter","Beast Master","Gloom Stalker","Horizon Walker","Monster Slayer","Fey Wanderer","Swarmkeeper","Drakewarden"],
 rogue:["Thief","Assassin","Arcane Trickster","Inquisitive","Mastermind","Scout","Swashbuckler","Phantom","Soulknife"],
 sorcerer:["Divine Soul","Shadow Magic","Storm Sorcery","Aberrant Mind","Clockwork Soul","Lunar Sorcery"],
 warlock:["Hexblade","The Worldfish"],
 wizard:["War Magic","Chronurgy Magic","Graviturgy Magic","Order of Scribes"]
};
const subclassTitleAliases={wizard:{bladesinging:"Bladesinger",bladesinger:"Bladesinger"}};
export function skillLineName(k,ascension){
 const base=title(k),name=ascension?specialization(ascension):"";
 if(!name)return base;
 if(norm(name).endsWith(norm(base)))return name;
 const id=norm(name),alias=subclassTitleAliases[k]?.[id];
 if(k==="wizard"&&name==="Architect of the Fold")return name;
 if(alias)return alias;
 // Keep the class where the short label is ambiguous or reads more
 // naturally with it (Death Cleric, Spores Druid, Wild Magic Sorcerer).
 if((standaloneSubclassNames[k]??[]).some(v=>norm(v)===id))return name;
 return name+" "+base;
}
export function characterLevel(a){return state(a)?.level??ranks(a);}
function initialKey(s){
 return Object.keys(s?.lines??{}).find(k=>s.lines[k].acquiredVia==="initial")??
 (s?.initial&&s.lines?.[s.initial]&&!["side","crystal"].includes(s.lines[s.initial].acquiredVia)?s.initial:null);
}
function initialRankMissing(a,s=state(a)){const k=initialKey(s);return !!k&&rank(a,k)===0;}
export function availableAP(a){return Math.max(0,characterLevel(a)-ranks(a)-(initialRankMissing(a)?1:0));}
export function bookCapacity(a){return characterLevel(a)+rank(a,"artificer");}
export function levelReady(a){const s=state(a);return !!(a.isOwner&&s&&!a.getFlag(ID,"draft")&&s.level<20&&(s.approved||game.settings.get("dnd5e","levelingMode")!=="milestone"&&a.system.details.xp.value>=a.getLevelExp(s.level)));}
export function respecReady(a){const s=state(a);return !!(a?.isOwner&&s&&!a.getFlag(ID,"draft")&&!s.recoveryIncomplete&&typeof s.respecAuthorization==="string"&&s.respecAuthorization.length);}
export async function authorizeRespec(a,authorized=true){
 if(!game.user.isGM)throw Error("GM only");
 const s=state(a);if(!s||a.getFlag(ID,"draft"))throw Error("Character has no System progression.");
 if(s.recoveryIncomplete)throw Error("Restore a complete progression backup before SIDE respecialization.");
 if(authorized){
 const plan=respecPlan(s);
 if(!plan.initial||rank(a,plan.initial)<1)throw Error("Restore the original Tower attunement before authorizing respecialization.");
 const legacy=plan.legacy.length?"<p>Older secondary skill lines without recorded acquisition sources will be erased: "+plan.legacy.map(k=>esc(skillLineName(k,s.lines[k].ascension))).join(", ")+". Review these before authorizing.</p>":"";
 if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Authorize SIDE Respecialization"},content:"<p>Authorize "+esc(a.name)+" to undergo respecialization at SIDE headquarters?</p>"+legacy}))return;
 }
 s.respecAuthorization=authorized?foundry.utils.randomID():null;await saveProgression(a,s);
 refresh(a);
}
export async function maxSystemLevel(a){
 if(!game.user.isGM)throw Error("GM only.");if(!a?.isOwner||a.type!=="character"||a.getFlag(ID,"draft"))throw Error("Select a completed character.");
 return exclusive(a,async()=>{const s=state(a);if(!s||s.recoveryIncomplete)throw Error("Restore complete System progression first.");if(ranks(a)>20)throw Error("Class ranks exceed level 20. Restore progression first.");s.level=20;s.approved=false;await saveProgression(a,s);return {level:characterLevel(a),ap:availableAP(a)};});
}
export async function approveLevel(a){if(!game.user.isGM)throw Error("GM only");const s=state(a);if(!s||s.level>=20)throw Error("No level available");s.approved=true;await saveProgression(a,s);}
export async function levelUpFighter(a){if(!levelReady(a))throw Error("No level available");return exclusive(a,async()=>{const s=state(a);if(!levelReady(a))return;s.level++;s.approved=false;await saveProgression(a,s);openProgression(a);});}
function exclusive(a,fn){if(!a?.isOwner)throw Error("Character ownership required");if(locks.has(a.uuid)||document.getElementById("ts-creator"))throw Error("A progression operation is already running");locks.add(a.uuid);return Promise.resolve().then(fn).finally(()=>{locks.delete(a.uuid);document.getElementById("ts-creator")?.remove();refresh(a);});}
function stage(a){return a.clone({}, {keepId:true});}
function progressionPatch(a,s){
 const delta=k=>{const before=a.getFlag(ID,k);return before&&typeof before==="object"&&!Array.isArray(before)?professionFlagDelta(before,s):s;};
 return {flags:{[ID]:{progression:delta("progression"),progressionBackup:delta("progressionBackup")}}};
}
function writeState(clone,s){clone.updateSource(progressionPatch(clone,s),{recursive:true});}
async function saveProgression(a,s){
 if(!progressionValid(s))throw Error("Invalid progression record; no data was changed.");
 const other=foundry.utils.deepClone(a.getFlag(ID,"professions")??null);
 await a.update(progressionPatch(a,s),{recursive:true});
 if(!sameProfessionState(a.getFlag(ID,"progression"),s)||!sameProfessionState(a.getFlag(ID,"progressionBackup"),s)||!sameProfessionState(a.getFlag(ID,"professions")??null,other))throw Error("Progression save verification failed. Inspect the character before retrying.");
}
function acquisitionSource(s,k){
 const line=s.lines?.[k];
 if(!line)return null;
 if(["initial","side","crystal"].includes(line.acquiredVia))return line.acquiredVia;
 // Older saves did not distinguish SIDE grants from crystals. Preserve the
 // original line; treat unidentified secondary lines as crystal-acquired so
 // an older respec cannot turn a rare crystal into permanent free access.
 return k===s.initial?"initial":"crystal";
}
// Provenance belongs to the line itself, not the specialization crystal.
// A crystal applied to an existing permanent line must never make it temporary.
function ascendedLine(s,k,subclassName){
 const previous=s.lines[k],old=previous?.ascension;
 const baseOrigin=previous?.baseOrigin??(k===initialKey(s)&&ASC_RANK[k]===1&&old&&standard(k,old)?old:null);
 return {...(previous??{}),ascension:subclassName,acquiredVia:previous?acquisitionSource(s,k):"crystal",...(baseOrigin?{baseOrigin}:{})};
}
function respecPlan(s){
 const initial=initialKey(s),retained={},erased=[],legacy=[];
 for(const [k,line] of Object.entries(s.lines??{})){
 const source=acquisitionSource(s,k);
 if(source==="crystal"){erased.push(k);if(!line.acquiredVia)legacy.push(k);}
 else retained[k]={...line,acquiredVia:source,ascension:k===initial&&ASC_RANK[k]===1?line.ascension:null};
 }
 return {initial,retained,erased,legacy};
}
// Preserve item documents that a surviving advancement explicitly references.
// ItemGrant/ItemChoice store embedded IDs as keys of value.added[level].
// Independent race/background/manual grants remain valid even on full respec.
function sharedGrantRecords(actor,isRemoved,maxRank=()=>Infinity){
 const items=new Map(actor.items.map(i=>[i.id,i]));
 const saved=new Map(),visited=new Set();
 function visit(item,source,limit){
 const key=item.id+"|"+String(source)+"|"+limit;if(visited.has(key))return;visited.add(key);
 const raw=item.toObject().system?.advancement??{};
 for(const adv of Object.values(raw)){
 for(const [level,group] of Object.entries(adv.value?.added??{})){
 if(Number(level)>limit||!group||typeof group!=="object")continue;
 for(const id of Object.keys(group)){
 const child=items.get(id);if(!child)continue;
 if(isRemoved(child)&&!saved.has(id)){
 const data=child.toObject();data.flags??={};data.flags[ID]??={};
 if(source)data.flags[ID].progressionSource=source;else delete data.flags[ID].progressionSource;
 // A removed Skill Book must not survive as a learned book through a shared grant.
 if(!source?.startsWith("book:"))delete data.flags[ID].bookKey;
 saved.set(id,data);
 }
 visit(child,source,limit);
 }
 }
 }
 }
 for(const item of actor.items){
 if(isRemoved(item))continue;
 const source=item.type==="class"?"class:"+norm(item.system.identifier??item.name):item.type==="subclass"?"ascension:"+norm(item.system.classIdentifier):item.getFlag(ID,"progressionSource");
 visit(item,source,maxRank(item));
 }
 return saved;
}
function restoreSharedGrants(work,saved){
 for(const [id,data] of saved){
 const existing=work.items.get(id);
 if(existing)existing.updateSource({flags:{[ID]:professionFlagDelta(existing.flags?.[ID]??{},data.flags[ID])}},{recursive:true});
 else work.updateSource({items:[data]});
 work.reset();
 }
}
function classItem(a,k){return Object.values(a.classes??{}).find(i=>norm(i.system.identifier??i.name)===k);}
const featureMatches=(name,key)=>norm(name)===norm(key)||norm(name).startsWith(norm(key)+"");
function matching(a,expression){return a.items.filter(i=>i.type==="feat"&&String(expression).split("|").some(n=>featureKeys(i.name).includes(norm(n))||norm(i.name).startsWith(norm(n)+"feature")||norm(i.name).startsWith(norm(n)+"channeldivinity")));}
function hasFeature(a,expression){
 return String(expression).split("|").some(n=>{
 if(n==="Spellcasting")return Object.values(a.classes??{}).some(c=>c.system.spellcasting?.progression&&c.system.spellcasting.progression!=="none"&&c.system.spellcasting.progression!=="pact")||a.items.some(i=>i.type==="feat"&&norm(i.name)==="spellcasting");
 if(n==="Pact Magic")return rank(a,"warlock")>0;
 return matching(a,n).length>0||a.items.some(i=>i.type==="feat"&&norm(i.name).includes(norm(n))&&norm(n).length>3);
 });
}
function liveBooks(a,s=state(a)){const keys=new Set(a.items.map(i=>i.getFlag(ID,"bookKey")).filter(Boolean));return (s?.books??[]).filter(b=>keys.has(b.key));}
function bookReason(a,b){const s=state(a);if(!s)return "Initialize a System character first.";const books=liveBooks(a,s);if(books.length>=bookCapacity(a))return "Skill Book capacity reached.";if(books.some(x=>x.key===b.key))return "Already learned.";if(conflictingHighSorcery(b.name,books,a.items))return "Already learned a different Initiate of High Sorcery option.";if(b.cls&&!rank(a,b.cls))return "Requires "+title(b.cls)+" ranks.";for(const req of b.requires??[])if(!hasFeature(a,req))return "Requires "+req.replaceAll("|"," or ")+".";
 if(b.replace&&!matching(a,b.replace).length)return "Replacement feature is missing.";
 return null;}
function tagNew(clone,prior,source,earnedRank=null){for(const i of clone.items)if(!prior.has(i.id))i.updateSource({["flags."+ID+".progressionSource"]:source,...(earnedRank==null?{}:{["flags."+ID+".progressionRank"]:earnedRank})});}
function removeSuppressed(clone,s){for(const book of s.books){if(!clone.items.some(i=>i.getFlag(ID,"bookKey")===book.key))continue;if(!book.replace)continue;for(const i of matching(clone,book.replace))if(i.getFlag(ID,"bookKey")!==book.key)clone.items.delete(i.id);}clone.reset();}
function preserveBooks(clone,before,s){
 for(const b of s.books){if(clone.items.some(i=>i.getFlag(ID,"bookKey")===b.key))continue;const item=before.items.find(i=>i.getFlag(ID,"bookKey")===b.key);if(item)clone.updateSource({items:[item.toObject()]});}
 clone.reset();
}
function consume(clone,id){const i=clone.items.get(id);if(!i||Number(i.system.quantity??0)<1)throw Error("Consumable unavailable.");const q=Number(i.system.quantity);if(q===1)clone.items.delete(id);else i.updateSource({"system.quantity":q-1});clone.reset();}
async function commit(a,clone){const d=clone.toObject(),items=d.items;delete d.items;const create=[],item=[];for(const i of items)(a.items.has(i._id)?item:create).push(i);const keep=new Set(items.map(i=>i._id));await a.performBulkUpdate({actor:d,create,item,delete:a.items.filter(i=>!keep.has(i.id)).map(i=>i.id)},{isAdvancement:true,updateOptions:{diff:false,recursive:false}});}
const confirm=(title,content)=>document.getElementById("ts-creator")?workflowConfirm(title,content):foundry.applications.api.DialogV2.confirm({window:{title},content});
async function choose(title,options){if(!options.length)throw Error("No eligible choices in installed content.");if(document.getElementById("ts-creator"))return (await workflowChoose(title,options))[0]??null;return foundry.applications.api.DialogV2.wait({window:{title},content:"",buttons:options.map((o,i)=>({action:"choice"+i,label:o.label,callback:()=>o.value})),close:()=>null});}
async function reverseTree(clone,item,level,min=0){const manager=M();for(let l=level;l>=min;l--){for(const f of manager.flowsForLevel(item,l).reverse()){await f.advancement.reverse(l);clone.reset();}}}
function grantIdsAt(item,minimum,maximum){
 const ids=new Set();
 for(const adv of Object.values(item?.toObject().system?.advancement??{})){
 for(const [level,group] of Object.entries(adv.value?.added??{})){
 if(Number(level)<minimum||Number(level)>maximum||!group||typeof group!=="object")continue;
 for(const id of Object.keys(group))ids.add(id);
 }
 }
 return ids;
}
function initialFeatureIds(actor,k,{includeSubclass=true}={}){
 const low=new Set(),high=new Set(),items=new Map(actor.items.map(i=>[i.id,i]));
 const roots=actor.items.filter(i=>i.type==="class"&&norm(i.system.identifier??i.name)===k||includeSubclass&&i.type==="subclass"&&norm(i.system.classIdentifier)===k&&ASC_RANK[k]===1);
 function collect(item,min,max,into){
 for(const id of grantIdsAt(item,min,max)){
 if(into.has(id))continue;into.add(id);
 const child=items.get(id);if(child)collect(child,min,max,into);
 }
 }
 for(const root of roots){collect(root,0,1,low);collect(root,2,Infinity,high);}
 return {low,high};
}
function initialFeatureSnapshot(a,s=state(a)){
 const k=initialKey(s);if(!k||rank(a,k)!==1)return null;
 const {low}=initialFeatureIds(a,k);
 const sources=new Set(["class:"+k,...(ASC_RANK[k]===1?["ascension:"+k]:[])]);
 const records=a.items.filter(i=>!["class","subclass"].includes(i.type)&&(low.has(i.id)||sources.has(i.getFlag(ID,"progressionSource")))).map(i=>i.toObject());
 // Store only original rank-one feature/spell documents, never the actor or inventory.
 return records;
}
export async function rememberInitialFeatures(a){
 const s=state(a),records=initialFeatureSnapshot(a,s);if(!records)return;
 s.initialFeatures=records;await saveProgression(a,s);
}

export async function initialize(a,key,origin=null){const s={level:1,approved:false,initial:key,lines:{[key]:{ascension:origin,baseOrigin:origin,acquiredVia:"initial"}},books:[],baseline:null};await saveProgression(a,s);}
const sameOrigin=(a,b)=>!!a&&!!b&&norm(specialization(a))===norm(specialization(b));
const originTitle=k=>k==="cleric"?"Divine Calling":k==="warlock"?"Otherworldly Patron":"Sorcerous Origin";
async function standardOrigins(k){return (await subclasses(k)).filter(d=>standard(k,d.name));}
export async function initialOrigin(key){if(!EARLY.includes(key))return null;const opts=await standardOrigins(key);const v=await choose(originTitle(key),opts.map(d=>documentOption(d,d.name)));if(!v)throw Error("Character initialization canceled.");return v;}
function preferredBaseOrigin(k,line,options){
 // Use the current origin when it is a standard choice; otherwise return to
 // the last standard origin, not the crystal-granted specialization.
 for(const candidate of [line.ascension,line.baseOrigin]){
 if(candidate&&standard(k,candidate)){
 const match=options.find(d=>sameOrigin(d.name,candidate));if(match)return match.name;
 }
 }
 return null;
}
async function chooseRespecOrigin(k,line){
 const options=await standardOrigins(k);
 if(!options.length)throw Error("No character-creation subclasses available for "+title(k)+". Check installed 2014 content.");
 const preferred=preferredBaseOrigin(k,line,options);
 const [name]=await workflowChoose("SIDE — "+originTitle(k),options.map(d=>documentOption(d,d.name)),1,{initialValues:preferred?[preferred]:[]});
 const selected=options.find(d=>d.name===name);
 if(!selected||!standard(k,selected.name))throw Error("Invalid character-creation specialization.");
 return selected;
}
function subclassGrantIds(actor,sub){
 const ids=new Set(),items=new Map(actor.items.map(i=>[i.id,i]));
 function visit(item){
 for(const id of grantIdsAt(item,0,Infinity)){
 if(ids.has(id))continue;ids.add(id);const child=items.get(id);if(child)visit(child);
 }
 }
 if(sub)visit(sub);return ids;
}
export async function applyInitialOrigin(a,key,name){if(!name)return;if(!ascensionReady(key,rank(a,key)))throw Error("Subclass features require "+title(key)+" rank "+ASC_RANK[key]+".");const d=await subclassDoc(key,name);if(!d)throw Error("Missing specialization: "+name);const before=new Set(a.items.map(i=>i.id));await applySystemAdvancement(M(),a,cloneData(d));const added=a.items.filter(i=>!before.has(i.id));if(added.length)await a.updateEmbeddedDocuments("Item",added.map(i=>({_id:i.id,["flags."+ID+".progressionSource"]:"ascension:"+key})));}
// Field objectives are GM-adjudicated, not simulated skill checks.
export const ATTUNEMENT_TRIALS={
 artificer:"Create an infused item using Infuse Item and have it provide a meaningful benefit during an expedition.",
 barbarian:"While Raging, hit a hostile creature with a Strength-based melee weapon attack during combat.",
 bard:"Successfully cast Charm Person on a hostile or non-allied humanoid during an expedition; the target must fail its saving throw.",
 cleric:"Restore hit points to an injured ally with a Cleric healing spell during an expedition.",
 druid:"Use Wild Shape to meaningfully overcome an obstacle, scout a dangerous area, or fight a hostile creature during an expedition.",
 fighter:"Use Action Surge during combat and hit a hostile creature with a weapon attack made using the additional action.",
 monk:"Spend at least 1 ki on Flurry of Blows and hit a hostile creature with one of its unarmed strikes.",
 paladin:"Hit a hostile creature with a melee weapon attack and expend a spell slot to deal Divine Smite damage.",
 ranger:"Mark a hostile creature with Hunter's Mark and hit that creature with a weapon attack while the spell is active.",
 rogue:"Deal Sneak Attack damage to a hostile creature during combat.",
 sorcerer:"Spend sorcery points to modify a spell with Metamagic, then successfully affect a target with that spell during an expedition.",
 warlock:"Hit a hostile creature with Eldritch Blast using a cantrip learned from the Warlock skill line.",
 wizard:"Cast a leveled Wizard spell prepared from your spellbook that meaningfully helps overcome an encounter or obstacle during an expedition."
};
const SYNC_FLAG="sideAttunementSynchronization";
const synchronizationDeletes=new Set();
async function removeSynchronization(effect){synchronizationDeletes.add(effect.uuid??effect.id);try{await effect.delete();}finally{synchronizationDeletes.delete(effect.uuid??effect.id);}}
Hooks.on("preDeleteActiveEffect",(effect)=>{if(effect.getFlag(ID,SYNC_FLAG)&&!game.user.isGM&&!synchronizationDeletes.has(effect.uuid??effect.id)){ui.notifications.warn("Complete the field objective or consume a matching Ascension Crystal. Ask the GM to confirm field completion.");return false;}});
export function synchronizationEffect(a){return Array.from(a?.effects??[]).find(e=>e.getFlag(ID,SYNC_FLAG));}
export function attunementRequirement(k){return ATTUNEMENT_TRIALS[k]??"";}
function synchronizationDescription(k){return "<p>"+esc(attunementRequirement(k))+"</p>";}
export function sideAttunementOptions(a){const s=state(a);return !s||s.recoveryIncomplete||a.getFlag(ID,"draft")||synchronizationEffect(a)?[]:Object.keys(CLASSES).filter(k=>!s.lines[k]).map(k=>({key:k,name:title(k),requirement:attunementRequirement(k)}));}
export function synchronizationStatus(a){const effect=synchronizationEffect(a),data=effect?.getFlag(ID,SYNC_FLAG),k=data?.classKey;return effect&&{effect,key:k,name:title(k),requirement:attunementRequirement(k),rank:rank(a,k)};}
export async function grantObeliskAttunement(a,k,tile){
 return exclusive(a,async()=>{
  if(!nearbyObelisk(a,tile))throw Error("Approach the Obelisk to apply for attunement.");
  if(synchronizationEffect(a))throw Error("Complete the current Attunement Synchronization first.");
  const s=state(a);if(!s||s.recoveryIncomplete||a.getFlag(ID,"draft"))throw Error("A complete System progression record is required.");
  if(!Object.hasOwn(CLASSES,k)||!ATTUNEMENT_TRIALS[k]||s.lines[k])throw Error("That class is not available for additional attunement.");
  const [effect]=await a.createEmbeddedDocuments("ActiveEffect",[{name:"Attunement Synchronization",img:"icons/svg/aura.svg",type:"base",transfer:false,disabled:false,showIcon:1,description:synchronizationDescription(k),system:{magical:false,changes:[]},flags:{[ID]:{[SYNC_FLAG]:{classKey:k,objectiveVersion:3}}}}]);
  if(!effect)throw Error("Could not create the synchronization effect.");
  s.lines[k]={ascension:null,acquiredVia:"side"};s.initial??=k;
  try{await saveProgression(a,s);}catch(e){if(!state(a)?.lines?.[k])await removeSynchronization(effect);throw e;}
  return k;
 });
}
// A matching crystal is a paid alternative to the GM-adjudicated objective.
export function matchingSynchronizationEffects(a,k){
 return Array.from(a?.effects??[]).filter(e=>e.getFlag(ID,SYNC_FLAG)?.classKey===k);
}
export function crystalPaid(a,itemId,beforeQuantity,k,subclass){
 const after=Number(a.items.get(itemId)?.system.quantity??0);
 const saved=state(a)?.lines?.[k]?.ascension;
 return Number.isFinite(beforeQuantity)&&beforeQuantity>=1&&after===beforeQuantity-1&&!!saved&&norm(specialization(saved))===norm(specialization(subclass));
}
async function clearPaidSynchronization(a,itemId,beforeQuantity,k,subclass){
 const effects=matchingSynchronizationEffects(a,k);
 if(!effects.length||!crystalPaid(a,itemId,beforeQuantity,k,subclass))return false;
 for(const effect of effects)await removeSynchronization(effect);
 ui.notifications.info(title(k)+" attunement synchronized — Ascension Crystal consumed.");
 return true;
}
async function migrateSynchronizationObjectives(){
 if(!game.user.isGM||(game.users.activeGM&&game.users.activeGM.id!==game.user.id))return;
 const actors=new Map(Array.from(game.actors??[]).map(a=>[a.uuid,a]));
 for(const scene of game.scenes??[])for(const token of scene.tokens??[])if(!token.actorLink&&token.actor)actors.set(token.actor.uuid,token.actor);
 for(const a of actors.values())for(const e of a.effects??[]){
  const data=e.getFlag(ID,SYNC_FLAG),k=data?.classKey;if(!ATTUNEMENT_TRIALS[k]||data.objectiveVersion===3)continue;
  try{await e.update({description:synchronizationDescription(k),["flags."+ID+"."+SYNC_FLAG+".objectiveVersion"]:3,["flags."+ID+"."+SYNC_FLAG+".-=dc"]:null,["flags."+ID+"."+SYNC_FLAG+".-=skill"]:null});}catch(err){console.error(ID,"Synchronization objective migration",a.name,err);}
 }
}
Hooks.once("ready",migrateSynchronizationObjectives);
Hooks.on("userConnected",migrateSynchronizationObjectives);

async function unlock(a){if(!game.user.isGM)throw Error("GM only");return exclusive(a,async()=>{const s=state(a);const k=await choose("SIDE — Grant Attunement Skill Line",Object.keys(CLASSES).filter(k=>!s.lines[k]).map(k=>({label:title(k),value:k})));if(!k)return;if(!await confirm("Confirm SIDE Attunement","<p>Confirm that SIDE authorized this attunement and the group completed the adventure to obtain "+esc(title(k))+". Grant the skill line now?</p>"))return;s.lines[k]={ascension:null,acquiredVia:"side"};s.initial??=k;await saveProgression(a,s);});}

function prettyKey(key){return String(key).split(/[.:]/).at(-1).replace(/[-_]/g," ").replace(/([a-z])([A-Z])/g,"$1 $2").replace(/^./,s=>s.toUpperCase());}
function localName(v,fallback){const name=v?.label??v?.name??v;return typeof name==="string"?game.i18n.localize(name):prettyKey(fallback);}
function scaleDisplay(value){
 if(value==null)return null;if(typeof value!=="object")return value;
 return value.display??value.formula??(value.faces?String(value.number??value.n??"")+"d"+value.faces:value.die?String(value.number??value.n??"")+value.die:value.value??null);
}
function rewardSnapshot(a){
 const s=a.system,at=s.attributes,stats={},traits={};
 const add=(label,value)=>{if(value!==null&&value!==undefined&&value!==""&&(typeof value==="number"&&Number.isFinite(value)||typeof value==="string"))stats[label]=value;};
 add("Maximum HP",at.hp?.max);add("Proficiency bonus",at.prof);add("Armor Class",at.ac?.value);
 for(const [k,v] of Object.entries(s.abilities??{})){
 const label=localName(CONFIG.DND5E.abilities?.[k],k);add(label,v.value);add(label+" saving throw proficiency",Number(v.proficient??v.save?.prof?.multiplier??0));
 }
 for(const [k,v] of Object.entries(s.skills??{}))add(localName(CONFIG.DND5E.skills?.[k],k)+" proficiency",Number(v.value??0));
 for(const [k,v] of Object.entries(s.tools??{}))add(localName(v.label??CONFIG.DND5E.toolProficiencies?.[k],k)+" proficiency",Number(v.value??0));
 for(const [k,v] of Object.entries(s.spells??{}))if(k==="pact"||/^spell[1-9]$/.test(k)){add(k==="pact"?"Pact Magic slots":"Level "+k.slice(5)+" spell slots",Number(v.max??0));if(k==="pact")add("Pact Magic spell level",Number(v.level??0));}
 for(const [k,v] of Object.entries(at.movement?.speeds??at.movement??{}))if(["walk","fly","swim","climb","burrow"].includes(k))add(prettyKey(k)+" speed",v);
 for(const [k,v] of Object.entries(at.senses??{}))if(["darkvision","blindsight","truesight","tremorsense"].includes(k))add(prettyKey(k),v);
 for(const [key,group] of [["armorProf","Armor proficiency"],["weaponProf","Weapon proficiency"],["languages","Language"],["dr","Damage resistance"],["di","Damage immunity"],["dv","Damage vulnerability"],["ci","Condition immunity"]]){
 traits[group]=Array.from(s.traits?.[key]?.value??[]).map(v=>String(v));
 }
 for(const [cls,values] of Object.entries(s.scale??{}))if(values&&typeof values==="object")for(const [key,value] of Object.entries(values)){
 const n=scaleDisplay(value);add(prettyKey(cls)+" · "+prettyKey(key),n);
 }
 for(const item of a.items)if(["class","subclass"].includes(item.type)){
 const k=norm(item.type==="class"?item.system.identifier??item.name:item.system.classIdentifier),n=rank(a,k);
 if(item.type==="class"){const die=item.system.hd?.denomination??item.system.hitDice?.denomination??(HIT_DICE[k]?"d"+HIT_DICE[k]:null);if(die)add(item.name+" hit dice",String(n)+" × "+die);}
 const scales=new Map();for(let l=0;l<=n;l++)for(const adv of rawAdvancements(item,l)){const d=adv.toObject?.()??adv;if((d.type??adv.type)!=="ScaleValue")continue;const c=d.configuration??adv.configuration??{},key=c.identifier??adv.id??d._id??adv.name??d.title;const display=scaleDisplay(adv.valueForLevel?.(n)??Object.entries(c.scale??{}).filter(([level])=>Number(level)<=n).sort((x,y)=>Number(y[0])-Number(x[0]))[0]?.[1]);if(display!=null)scales.set(key,{label:game.i18n.localize(adv.name??d.title??prettyKey(key??"Resource")),display});}
 for(const {label,display} of scales.values())add(item.name+" · "+label,display);
 }
 for(const [k,r] of Object.entries(s.resources??{}))if(r&&Number(r.max)>0)add(r.label||prettyKey(k)+" resource",Number(r.max));
 const items=new Map(a.items.map(i=>[i.id,{name:i.name,type:i.type,img:i.img,level:Number(i.system?.level??0),maxUses:i.system?.uses?.max,prepared:i.system?.prepared,description:i.system?.description?.value??""}]));
 return {stats,traits,items};
}
function rewardChanges(before,after){
 const changes=[];
 for(const [key,value] of Object.entries(after.stats)){
 const old=before.stats[key];
 if(old===value||old===undefined&&value===0)continue;
 if(typeof value==="number"&&typeof old==="number"&&key.endsWith("proficiency")&&value>old){
 changes.push({name:key,detail:value>=2?"Expertise":value===1?"Proficient":"Increased",icon:"fas fa-check"});continue;
 }
 const delta=typeof value==="number"?value-Number(old??0):null;
 const slot=/spell slots|Pact Magic slots/i.test(key);
 changes.push({name:key,detail:(slot&&delta>0?"+"+delta+" slot"+(delta===1?"":"s")+" · ":"")+(old===undefined?String(value):String(old)+" → "+value),icon:slot?"fas fa-wand-sparkles":"fas fa-chart-line"});
 }
 for(const [group,values] of Object.entries(after.traits))for(const value of values)if(!(before.traits[group]??[]).includes(value)){
 changes.push({name:prettyKey(value),detail:group,icon:"fas fa-check"});
 }
 const added=[];
 for(const [id,item] of after.items){
 if(["class","subclass","race","species","background"].includes(item.type))continue;
 const previous=before.items.get(id);
 if(!previous){
 added.push({...item,detail:item.type==="spell"?(item.level===0?"Cantrip":"Level "+item.level+" spell"):item.type==="feat"?"Feature":prettyKey(item.type)});
 }else if(previous.maxUses!==item.maxUses&&Number.isFinite(Number(item.maxUses))&&item.maxUses!=null){
 changes.push({name:item.name,detail:"Maximum uses "+(previous.maxUses??0)+" → "+item.maxUses,img:item.img});
 }
 }
 return [...changes.filter(x=>/spell slots|Pact Magic|Maximum HP|hit dice/i.test(x.name)),...added,...changes.filter(x=>!/spell slots|Pact Magic|Maximum HP|hit dice/i.test(x.name))];
}
function plainDescription(html){
 if(!html)return "";
 const doc=new DOMParser().parseFromString(String(html),"text/html");
 doc.querySelectorAll("section.secret,.secret,script,style").forEach(n=>n.remove());return readableRulesText(doc.body.textContent).trim();
}
function showRankReward(a,k,old,before,{evolved=false,obtained=false,ascension=null}={}){
 const current=rank(a,k),display=skillLineDisplay(a,k,ascension),name=display.name,rewards=rewardChanges(before,rewardSnapshot(a));
 const special=evolved||obtained;
 const root=document.createElement("section");root.className="ts-reward-overlay"+(special?" ts-reward-ascension":"");root.setAttribute("role","dialog");root.setAttribute("aria-modal","true");root.setAttribute("aria-label","Advancement complete");
 const badge=special?'<div class="ts-reward-sigil"><span></span><i class="fas fa-star"></i><span></span></div>':'<div class="ts-reward-sigil"><i class="fas fa-angle-double-up"></i></div>';
 const heading=special?"SKILL LINE OBTAINED":"RANK ADVANCED";
 const pending=display.pending?"<p class='ts-reward-pending'>"+esc(skillLineName(k,ascension))+" activates at rank "+ASC_RANK[k]+".</p>":"";
 const rows=rewards.map(r=>'<article class="ts-reward-row">'+(r.img?'<img src="'+esc(r.img)+'" alt="">':'<i class="'+esc(r.icon??"fas fa-check")+'"></i>')+'<div><strong>'+esc(r.name)+'</strong><small>'+esc(r.detail)+'</small>'+(r.type==="feat"&&r.description?'<details><summary>Feature description</summary><p>'+esc(plainDescription(r.description))+'</p></details>':"")+'</div></article>').join("");
 root.innerHTML='<div class="ts-reward-panel">'+badge+'<div class="ts-reward-kicker">THE SYSTEM</div><h1>'+heading+'</h1><h2'+(display.pending?' class="ts-ascension-reserved"':"")+'>'+esc(name)+'</h2><p class="ts-reward-rank">'+(current!==old?"Rank "+old+" → "+current:"Rank "+current)+'</p>'+pending+'<div class="ts-reward-body"><h3>Congratulations!</h3>'+(rows?'<div class="ts-reward-list">'+rows+'</div>':'<p>'+(obtained&&current===0?"Skill line registered. Invest AP to begin learning its abilities.":"Advancement complete. No additional feature items or tracked stat changes were recorded.")+'</p>')+'</div><button type="button" class="ts-reward-continue">Continue</button></div>';
 document.body.append(root);
 return new Promise(resolve=>{
 const controller=new AbortController(),close=()=>{controller.abort();root.remove();resolve();};
 root.querySelector("button").addEventListener("click",close,{signal:controller.signal});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();close();}},{signal:controller.signal});
 root.querySelector("button").focus();
 });
}

function visibleRankLimit(current){return Number(current)>=10?20:10;}
function rankTargetCost(a,k,target,s=state(a)){
 if(!s?.lines?.[k])return Infinity;
 const old=rank(a,k),reserved=k===initialKey(s)&&initialRankMissing(a,s)?1:0;
 if(!Number.isInteger(target)||target<=old||target>visibleRankLimit(old)||reserved&&target!==1)return Infinity;
 return target-old-reserved;
}
async function advance(a,k,target=rank(a,k)+1){return exclusive(a,async()=>{
 const s=state(a),old=rank(a,k),cost=rankTargetCost(a,k,target,s);
 if(!Number.isFinite(cost)||cost>availableAP(a))throw Error("Not enough AP for this milestone.");
 const original=JSON.stringify(a.toObject()),beforeReward=rewardSnapshot(a),hadSubclass=a.items.some(i=>i.type==="subclass"&&norm(i.system.classIdentifier)===k);
 const doc=await classDoc(k);if(!doc)throw Error("Missing 2014 class compendium item: "+title(k));
 if(old===0&&EARLY.includes(k)&&!s.lines[k].ascension){s.lines[k].ascension=await initialOrigin(k);if(k===initialKey(s))s.lines[k].baseOrigin=s.lines[k].ascension;}
 let work=stage(a),lastManager=null;
 const spellPlan=await planRankMagic(work,k,old,target,s.lines[k].ascension??"");
 const apHealth=[];
 for(let n=old+1;n<=target;n++){
 const before=new Set(work.items.map(i=>i.id)),item=classItem(work,k);
 const manager=item?M().forLevelChange(work,item.id,1):M().forNewItem(work,classData(doc));
 lastManager=manager;
 const ok=await runSystemAdvancement(M(),manager,{},{
 stageOnly:true,apHealth,skip:(flow,context)=>skipPlannedSpellFlow(flow,k,spellPlan,context),
 prepare:async clone=>{
 tagNew(clone,before,"class:"+k,n);
 if(rank(clone,k)!==n)throw Error("Class rank did not advance by exactly one AP.");
 await applyPlannedSpells(clone,k,n,spellPlan);
 if(n===1)await completeStartingMagic(clone,k,{staged:true,sub:s.lines[k].ascension??""});
 if(s.lines[k].ascension&&ascensionReady(k,n)&&!clone.items.some(i=>i.type==="subclass"&&norm(i.system.classIdentifier)===k)){
 const sub=await subclassDoc(k,s.lines[k].ascension);if(!sub)throw Error("Missing subclass: "+s.lines[k].ascension);
 const nested=M().forNewItem(clone,cloneData(sub)),pre=new Set(clone.items.map(i=>i.id));
 await runSystemAdvancement(M(),nested,{}, {stageOnly:true,prepare:c=>tagNew(c,pre,"ascension:"+k,n)});
 clone.updateSource(nested.clone.toObject());clone.reset();
 }
 if(n===1)await prepareStartingMagic(clone,k,{staged:true});
 await completeClassChoices(clone,k,n,s.lines[k].ascension??"",{managerClass:M()});
 if(n>1)await completeRankMagic(clone,k,n,s.lines[k].ascension??"");
 removeSuppressed(clone,s);preserveBooks(clone,a,s);writeState(clone,s);
 }});
 if(!ok)return;
 work=manager.clone;
 }
 const slots=rewardChanges(beforeReward,rewardSnapshot(work)).filter(r=>/spell slots|Pact Magic/i.test(r.name)).map(r=>"<p>"+esc(r.name)+": "+esc(r.detail)+"</p>").join("");
 if(!await confirm("Confirm Advancement","<p>"+esc(title(k))+" · Rank "+old+" → "+target+"</p>"+apHealth.map(result=>"<p>"+esc(result)+"</p>").join("")+"<p>Maximum HP: "+a.system.attributes.hp.max+" → "+work.system.attributes.hp.max+"</p>"+slots+"<p>"+cost+" AP will be spent. Confirm to lock in all selections.</p>"))return;
 if(JSON.stringify(a.toObject())!==original||cost>availableAP(a))throw Error("Character changed during selection. Retry.");
 const d=work.toObject(),items=d.items;delete d.items;const create=[],item=[];for(const i of items)(a.items.has(i._id)?item:create).push(i);
 const keep=new Set(items.map(i=>i._id)),remove=a.items.filter(i=>!keep.has(i.id)).map(i=>i.id);
 lastManager.actor=a;
 if(Hooks.call("dnd5e.preAdvancementManagerComplete",lastManager,d,create,item,remove)===false)throw Error("Advancement prevented.");
 await a.performBulkUpdate({actor:d,create,item,delete:remove},{isAdvancement:true,updateOptions:{diff:false,recursive:false}});
 if(rank(a,k)!==target)throw Error("Rank advancement was not saved.");
 Hooks.callAll("dnd5e.advancementManagerComplete",lastManager);
 if(k===initialKey(state(a))&&old===0)await rememberInitialFeatures(a);
 const evolved=!hadSubclass&&a.items.some(i=>i.type==="subclass"&&norm(i.system.classIdentifier)===k)&&ascensionReady(k,rank(a,k));
 document.getElementById("ts-creator")?.remove();refresh(a);
 await showRankReward(a,k,old,beforeReward,{evolved,ascension:state(a)?.lines?.[k]?.ascension});
 });}
async function restoreClassChoices(a,k){return exclusive(a,async()=>{
 const s=state(a),n=rank(a,k);if(!s?.lines[k]||!missingClassChoices(a,k,n,s.lines[k].ascension??""))throw Error("No missing class choices to restore.");
 const before=rewardSnapshot(a),work=stage(a);
 try{await completeClassChoices(work,k,n,s.lines[k].ascension??"",{managerClass:M()});}catch(err){if(err.message==="Character initialization canceled.")return;throw err;}
 if(!await confirm("Restore Class Choices","<p>Save the missing "+esc(title(k))+" milestone selections. No AP will be spent.</p>"))return;
 await commit(a,work);
 if(missingClassChoices(a,k,n,s.lines[k].ascension??""))throw Error("Class choices were not saved.");
 document.getElementById("ts-creator")?.remove();refresh(a);await showRankReward(a,k,n,before,{ascension:s.lines[k].ascension});
 });}
async function restoreStartingSpells(a,k){return exclusive(a,async()=>{const s=state(a);if(!s?.lines[k]||rank(a,k)!==1||!missingStartingMagic(a,k))throw Error("No missing rank-one spells to restore.");const work=stage(a);await completeStartingMagic(work,k,{staged:true});if(!await confirm("Restore Starting Spells","<p>Restore the missing rank-one "+esc(title(k))+" spell selections. No AP will be spent.</p>"))return;await commit(a,work);if(missingStartingMagic(a,k))throw Error("Starting spells were not saved.");ui.notifications.info("Starting spells restored.");});}
function assertConsumableAvailable(a,item){
 const current=a.items.get(item.id);
 if(!current||Number(current.system.quantity??0)<1)throw Error("Consumable unavailable.");
}
async function confirmConsumable(a,item,details){
 assertConsumableAvailable(a,item);
 return !!await confirm("Use "+item.name+"?","<p>Consume one <strong>"+esc(item.name)+"</strong>?</p>"+details+"<p>This item will be permanently consumed upon successful completion.</p>");
}
async function ascend(a,item,p){return exclusive(a,async()=>{
 const s=state(a),k=p.cls;if(!s||!CLASSES[k])throw Error("Invalid ascension.");const wasLocked=!s.lines[k],old=s.lines[k]?.ascension,beforeReward=rewardSnapshot(a);
 if(old&&norm(specialization(old))===norm(specialization(p.name)))throw Error("Already ascended to "+p.name);
 const sub=await subclassDoc(k,p.name);if(!sub)throw Error("Missing 2014 subclass source: "+p.name);
 const n=rank(a,k),ready=ascensionReady(k,n),name=skillLineName(k,sub.name);
 const detail=ready?"<p>Ascend to <strong>"+esc(name)+"</strong> at rank "+n+".</p>"+(old?"<p>Your current specialization, "+esc(skillLineName(k,old))+", and its exclusive abilities will be replaced.</p>":""):
 "<p>"+esc(name)+(wasLocked?" will be unlocked at rank 0.":" will be reserved at rank "+n+".")+"</p><p>Subclass abilities unlock at rank "+ASC_RANK[k]+".</p>";
 if(!await confirmConsumable(a,item,detail+(matchingSynchronizationEffects(a,k).length?"<p>Consuming this crystal will also complete the pending "+esc(title(k))+" attunement synchronization.</p>":"")))return;
 assertConsumableAvailable(a,item);
 const beforeQuantity=Number(a.items.get(item.id).system.quantity??0);
 s.lines[k]=ascendedLine(s,k,sub.name);
 const work=stage(a);
 const oldSub=work.items.find(i=>i.type==="subclass"&&norm(i.system.classIdentifier)===k);
 if(oldSub){await reverseTree(work,oldSub,n);work.items.delete(oldSub.id);work.reset();}
 if(ascensionReady(k,n)){
 const before=new Set(work.items.map(i=>i.id)),manager=M().forNewItem(work,cloneData(sub));manager.actor=a;
 const ok=await runSystemAdvancement(M(),manager,{},{
 prepare:async clone=>{tagNew(clone,before,"ascension:"+k,ASC_RANK[k]);await completeClassChoices(clone,k,n,sub.name,{managerClass:M()});preserveBooks(clone,a,s);removeSuppressed(clone,s);writeState(clone,s);consume(clone,item.id);},
 confirm:clone=>confirm("Confirm Ascension","<p>"+esc(old??title(k))+" → "+esc(sub.name)+"</p><p>Rank "+n+" retained. Existing subclass features are replaced; independently learned books are retained.</p>")});
 if(ok){await clearPaidSynchronization(a,item.id,beforeQuantity,k,sub.name);if(k===initialKey(state(a))&&rank(a,k)===1)await rememberInitialFeatures(a);document.getElementById("ts-creator")?.remove();refresh(a);await showRankReward(a,k,n,beforeReward,{evolved:true,ascension:sub.name});}
 }else{
 // A crystal acquired through the adventure records the specialization only.
 // It must not embed a class/subclass document or grant features at rank zero.
 if(n===0&&classItem(work,k))throw Error("Unexpected class item at rank 0.");
 writeState(work,s);consume(work,item.id);await commit(a,work);
 if(rank(a,k)!==n||a.items.some(i=>i.type==="subclass"&&norm(i.system.classIdentifier)===k))throw Error("Pending ascension was not saved correctly.");
 await clearPaidSynchronization(a,item.id,beforeQuantity,k,sub.name);
 if(wasLocked){refresh(a);await showRankReward(a,k,n,beforeReward,{obtained:true,ascension:sub.name});}
 else ui.notifications.info(skillLineName(k,sub.name)+" reserved until rank "+ASC_RANK[k]+".");
 }
 });}
async function learn(a,item,b){return exclusive(a,async()=>{
 const reason=bookReason(a,b);if(reason)throw Error(reason);
 const s=state(a),old=b.replace?matching(a,b.replace):[];s.books=liveBooks(a,s);
 const summary=old.map(i=>"<h4>"+esc(i.name)+" — removed</h4>"+(i.system.description?.value??"")).join("");
 const meta=bookTier(b.name,b.feature,b.sourceLevel);const payload=cleanBookFeature(b.feature,meta.sourceLevel);if(!payload?.name||payload.type!=="feat")throw Error("Skill Book feature is unavailable.");
 if(!await confirmConsumable(a,item,summary+"<h4>"+esc(payload.name)+" — acquired</h4>"+(payload.system.description?.value??"")+"<p>Capacity "+s.books.length+" / "+bookCapacity(a)+" → "+(s.books.length+1)+" / "+bookCapacity(a)+". Deleting this skill or respecializing removes the learned book.</p>"))return;
 assertConsumableAvailable(a,item);
 const work=stage(a);
 if(!s.initialFeatures){const records=initialFeatureSnapshot(a,s);if(records)s.initialFeatures=records;}
 for(const i of old)work.items.delete(i.id);work.reset();
 const existing=matching(work,b.name)[0];
 // For isolated Channel Divinity options use the actor’s existing pool, not a new independent charge.
 for(const activity of Object.values(payload.system.activities??{}))for(const target of activity.consumption?.targets??[]){if(target.type==="itemUses"&&target.target==="channel-divinity-paladin"&&!work.items.some(i=>i.system?.identifier==="channel-divinity-paladin")&&work.items.some(i=>i.system?.identifier==="channel-divinity-cleric"))target.target="channel-divinity-cleric";}s.books.push({key:b.key,name:b.name,cls:b.cls,requires:b.requires,replace:b.replace,sourceLevel:meta.sourceLevel,tier:meta.tier});
 if(existing){existing.updateSource({["flags."+ID+".bookKey"]:b.key,["flags."+ID+".bookTier"]:meta.tier,"system.description.value":stripUnlockText(existing.system.description?.value??"",meta.sourceLevel)});writeState(work,s);consume(work,item.id);await commit(a,work);}
 else{
 const prior=new Set(work.items.map(i=>i.id));payload.flags??={};payload.flags[ID]={bookKey:b.key,bookTier:meta.tier,progressionSource:"book:"+b.key};
 const manager=M().forNewItem(work,payload);manager.actor=a;
 await runSystemAdvancement(M(),manager,{}, {prepare:clone=>{tagNew(clone,prior,"book:"+b.key);writeState(clone,s);consume(clone,item.id);removeSuppressed(clone,s);}});
 }
 });}
export async function useProgressionItem(item){const p=item?.getFlag(ID,"consumable");if(!p)return false;const a=item.actor;if(!a?.isOwner)throw Error("Use this item from an owned character inventory.");if(p.kind==="revive")return useReviveCrystal(item);if(p.kind==="ascension")return ascend(a,item,p);if(p.kind==="book")return learn(a,item,p);if(["profession","recipe"].includes(p.kind))return game.modules.get(ID).api.useProfessionBook(item);if(p.kind==="rune")return game.modules.get(ID).api.shatterRune(item);throw Error("Unknown progression item.");}

// SIDE may reconfigure choices, but never replace the original class,
// ancestry or background documents. Operate exclusively on the staged actor.
function creationChoiceFlow(flow){
 const a=flow.advancement,d=a.toObject(),c=d.configuration??{},type=d.type;
 if(type==="Trait")return (c.choices??[]).some(x=>Number(x.count)>0)||(c.grants??[]).some(x=>String(x).includes("*"));
 if(type==="ItemChoice")return Number(c.choices?.[flow.level]?.count??0)>0;
 if(type==="AbilityScoreImprovement")return Number(c.points??0)>0||d.value?.type==="feat";
 if(type==="Size")return Array.from(c.sizes??[]).length>1;
 if(type==="ItemGrant")return !!c.optional||(c.items??[]).some(x=>x.optional)||Array.from(c.spell?.ability??[]).length>1;
 return false;
}
function flowGrantIds(flow){
 const d=flow.advancement.toObject(),v=d.value??{};
 return [...Object.keys(v.added?.[flow.level]??{}),...(d.type==="AbilityScoreImprovement"?Object.keys(v.feat??{}):[])];
}
function allGrantIds(item){
 const ids=new Set();
 for(const d of Object.values(item.toObject().system?.advancement??{})){
 for(const group of Object.values(d.value?.added??{}))if(group&&typeof group==="object")for(const id of Object.keys(group))ids.add(id);
 for(const id of Object.keys(d.value?.feat??{}))ids.add(id);
 }
 return [...ids];
}
async function reselectCreationChoices(work,k,{keepSub=false,managerClass=M()}={}){
 const roots=[
 ...work.items.filter(i=>i.type==="class"&&norm(i.system.identifier??i.name)===k),
 ...work.items.filter(i=>["race","species"].includes(i.type)),
 ...work.items.filter(i=>i.type==="background"),
 ...work.items.filter(i=>keepSub&&i.type==="subclass"&&norm(i.system.classIdentifier)===k)
 ];
 const rootIds=new Set(roots.map(i=>i.id)),nodes=new Map(),records=[],edges=new Map();
 const flowsFor=id=>[0,1].flatMap(n=>managerClass.flowsForLevel(work.items.get(id),n));
 const visit=(id,source)=>{
 const item=work.items.get(id);if(!item||nodes.has(id))return;
 nodes.set(id,source);
 const list=flowsFor(id);
 // Visit every child grant, including feats selected through racial ASIs.
 // Keep the parent flows together in their native advancement order.
 for(const flow of list){
 const record={id,advId:flow.advancement.id,level:flow.level,choice:creationChoiceFlow(flow),source,children:flowGrantIds(flow),type:flow.advancement.toObject().type};
 records.push(record);
 }
 for(const flow of list)for(const child of flowGrantIds(flow))visit(child,source);
 };
 for(const item of roots)visit(item.id,item.type==="class"?"class:"+k:item.type==="subclass"?"ascension:"+k:null);
 // Starting spell / fighting style fallbacks have no native ItemChoice
 // reference. Reopen those too, without touching independently acquired
 // spells, equipment, or manually added features.
 const referenced=new Set([...work.items].flatMap(allGrantIds));
 const fallbacks=work.items.filter(i=>i.getFlag(ID,"progressionSource")==="class:"+k&&!referenced.has(i.id)&&(i.type==="spell"||i.type==="feat"&&!!i.getFlag(ID,"choiceGroup")));
 for(const item of fallbacks)visit(item.id,"class:"+k);
 const candidates=new Set();
 const mark=id=>{if(candidates.has(id)||rootIds.has(id))return;candidates.add(id);for(const child of allGrantIds(work.items.get(id)??{toObject:()=>({})}))mark(child);};
 for(const r of records)if(r.choice)for(const child of r.children)mark(child);
 for(const i of fallbacks)mark(i.id);
 // A grant shared with a retained, non-reset advancement survives.
 // Traverse only fixed edges, starting at documents outside the removal set.
 const resetRecords=new Set(records.filter(r=>r.choice).map(r=>r.id+":"+r.advId+":"+r.level));
 for(const item of work.items){
 const own=records.filter(r=>r.id===item.id);
 const resetIds=new Set(own.filter(r=>r.choice).flatMap(r=>r.children));
 const fixed=new Set(own.filter(r=>!r.choice).flatMap(r=>r.children));
 const remaining=allGrantIds(item).filter(id=>!resetIds.has(id)||fixed.has(id));
 edges.set(item.id,remaining);
 }
 const reachable=new Set();
 const retain=id=>{if(reachable.has(id))return;reachable.add(id);for(const child of edges.get(id)??[])retain(child);};
 for(const item of work.items)if(!candidates.has(item.id))retain(item.id);
 const dead=new Set([...candidates].filter(id=>!reachable.has(id)));
 const flowFor=r=>flowsFor(r.id).find(f=>f.level===r.level&&f.advancement.id===r.advId);
 const fixedTraits=[];
 for(const item of work.items){
 if(dead.has(item.id))continue;
 for(const flow of flowsFor(item.id)){
 const d=flow.advancement.toObject();
 if(d.type!=="Trait"||resetRecords.has(item.id+":"+flow.advancement.id+":"+flow.level))continue;
 const chosen=Array.from(d.value?.chosen??[]);
 if(chosen.length)fixedTraits.push({id:item.id,advId:flow.advancement.id,level:flow.level,chosen,mode:d.configuration?.mode});
 }
 }
 // Reverse descendant choices before removing their parent grant. Preserve
 // shared item documents that native reversal would otherwise delete.
 for(const r of [...records].reverse()){
 if(!r.choice&&!dead.has(r.id)||["HitPoints","ScaleValue","Subclass"].includes(r.type))continue;
 const flow=flowFor(r);if(!flow)continue;
 const keep=r.children.filter(id=>!dead.has(id)).map(id=>work.items.get(id)?.toObject()).filter(Boolean);
 await flow.advancement.reverse(r.level,r.type==="ItemChoice"?{skipEvaluation:true}:{});
 for(const data of keep)if(!work.items.has(data._id))work.updateSource({items:[data]});
 work.reset();
 }
 for(const id of dead)work.items.delete(id);
 work.reset();
 // Native trait reversal removes the actor-level value even when another
 // grant provides it. Reassert recorded fixed traits before new choices.
 const restoreTrait=async r=>{
 const flow=flowFor(r);if(flow){await flow.advancement.apply(r.level,{chosen:r.chosen});work.reset();}
 };
 for(const r of fixedTraits.filter(r=>!["expertise","upgrade"].includes(r.mode)))await restoreTrait(r);
 for(const r of records){
 if(!r.choice||dead.has(r.id))continue;
 const flow=flowFor(r);if(!flow)continue;
 const before=new Set(work.items.map(i=>i.id));
 await runSystemAdvancement(managerClass,{actor:work,clone:work,steps:[{type:"forward",flow,level:1}]},{},{stageOnly:true});
 if(r.source)tagNew(work,before,r.source,1);
 work.reset();
 }
 for(const r of fixedTraits.filter(r=>["expertise","upgrade"].includes(r.mode)))await restoreTrait(r);
 await completeStartingMagic(work,k,{staged:true});
 return work;
}

function respecWarning(a,s,plan,k,original,keepSub,existingSub,refund){
 const losses=[];
 const current=skillLineName(k,existingSub?.name??s.lines[k].ascension);
 const currentRank=rank(a,k);
 if(currentRank>1)losses.push("Ranks "+(currentRank===2?"2":"2–"+currentRank)+" of "+current+" and their acquired abilities.");
 if(s.lines[k].ascension&&!keepSub)losses.push(current+" specialization and its exclusive abilities.");
 for(const key of plan.erased)losses.push(skillLineName(key,s.lines[key].ascension)+" — skill line erased.");
 for(const key of Object.keys(plan.retained).filter(key=>key!==k))if(rank(a,key)>0||s.lines[key].ascension)losses.push(skillLineName(key,s.lines[key].ascension)+" — "+title(key)+" retained at rank 0"+(s.lines[key].ascension?"; specialization relinquished":"")+".");
 const books=(s.books??[]).map(b=>b.name??b.key).filter(Boolean);
 if(books.length)losses.push("Learned Skill Books: "+books.join(", ")+".");
 const recovered=Math.max(0,refund-availableAP(a));
 return '<div class="ts-respec-warning">'+
 '<p>Attunement reconfiguration requested.</p>'+
 (losses.length?'<p>The following acquired powers will be relinquished:</p><ul>'+losses.map(x=>"<li>"+esc(x)+"</li>").join("")+'</ul>':'<p>No acquired powers will be lost.</p>')+
 (plan.erased.length||books.length||Object.entries(s.lines).some(([key,line])=>line.ascension&&(key!==k||!keepSub))?'<p>Consumed Ascension Crystals and Skill Books will not be restored.</p>':"")+
 '<p>Permanent attunement: <strong>'+esc(original)+' — Rank 1</strong>.</p>'+
 '<p>Your original attunement, ancestry and background will remain. You may reconfigure their initial choices.</p>'+
 '<div class="ts-respec-ap"><span>AP recovered <b>'+recovered+'</b></span><span>Available AP <b>'+refund+'</b></span></div>'+
 '<p>Proceed with respecialization?</p></div>';
}
const useReviveCrystal=installRevival(reviveCharacter);
async function reviveCharacter(a,crystal,check){
 return exclusive(a,async()=>{
  const s=state(a),k=initialKey(s);
  if(!game.user.isActiveGM||!deadCharacter(a)||a.getFlag(ID,"draft")||!progressionMatchesActor(s,a,norm,CLASSES)||!k||rank(a,k)<1)
   throw Error("A dead, fully initialized System character with their original rank is required.");
  const next=reviveState(s,k),before=JSON.stringify(a.toObject()),qty=crystal.system.quantity;
  const sub=a.items.find(i=>i.type==="subclass"&&norm(i.system.classIdentifier)===k);
  const keepSub=ASC_RANK[k]===1&&!!sub;
  if(ASC_RANK[k]===1&&!keepSub&&s.lines[k].ascension)throw Error("Restore the missing starting subclass before revival.");
  const {work,cls}=await reverseToFirstRank(a,s,k,keepSub,false,sub,true);
  const preserved=a.items.filter(i=>i.getFlag(ID,"bookKey")||String(i.getFlag(ID,"progressionSource")??"").startsWith("book:")||["equipment","weapon","loot","consumable","container","backpack","tool"].includes(i.type));
  const missing=preserved.filter(i=>!work.items.has(i.id)).map(i=>i.toObject());
  if(missing.length)work.updateSource({items:[...work.items.map(i=>i.toObject()),...missing]});
  work.reset();
  removeSuppressed(work,next);
  const patch={"system.details.originalClass":cls.id,"system.details.xp.value":0,
   "system.attributes.hp.max":null,"system.attributes.hp.temp":0,"system.attributes.hp.tempmax":0,
   "system.attributes.death.success":0,"system.attributes.death.failure":0};
  if(Number(a.system.attributes.exhaustion)>=6)patch["system.attributes.exhaustion"]=0;
  work.updateSource(patch);writeState(work,next);work.reset();
  const max=work.system.attributes.hp.max;
  if(!Number.isFinite(max)||max<1||rank(work,k)!==1||ranks(work)!==1||availableAP(work)!==0||
    work.items.filter(i=>i.type==="subclass").length!==Number(keepSub)||
    !sameProfessionState(work.getFlag(ID,"professions")??null,a.getFlag(ID,"professions")??null)||
    preserved.some(i=>!work.items.has(i.id))||!sameProfessionState(state(work),next)||!sameProfessionState(work.getFlag(ID,"progressionBackup"),next))
   throw Error("Level-one revival could not be verified. No crystal was spent.");
  work.updateSource({"system.attributes.hp.value":max});
  const {item,target}=check();
  if(!game.user.isActiveGM||target.uuid!==a.uuid||item.uuid!==crystal.uuid||item.system.quantity!==qty||JSON.stringify(a.toObject())!==before)
   throw Error("The character or crystal changed during revival. Please retry.");
  const operations=[],payer=item.actor,paidId=item.id;
  if(item.actor.uuid===a.uuid)consume(work,item.id);
  else operations.push(costOperation(item));
  const data=work.toObject(),items=data.items;
  delete data.items;delete data.effects;
  const keep=new Set(items.map(i=>i._id)),removed=a.items.filter(i=>!keep.has(i.id)).map(i=>i.id);
  operations.push(...revivalCleanup(a,removed,game.combats));
  // The crystal, death conditions and progression are submitted in one Foundry batch.
  await a.performBulkUpdate({operations,actor:data,delete:removed,create:items.filter(i=>!a.items.has(i._id)),
   item:items.filter(i=>a.items.has(i._id)&&!sameProfessionState(a.items.get(i._id).toObject(),i))},
   {isAdvancement:true,updateOptions:{diff:false,recursive:false}});
  if(!sameProfessionState(state(a),next)||rank(a,k)!==1||ranks(a)!==1||availableAP(a)!==0||a.system.attributes.hp.value<=0||
    (payer.items.get(paidId)?.system.quantity??0)!==qty-1)
   throw Error("Revival was submitted but could not be verified. Inspect both inventories and the target before retrying.");
  try{await (await import("./system-caches.mjs")).awardRevival(a);}
  catch(e){console.error(ID,e);ui.notifications.warn("Revival succeeded. Award The Price of Tomorrow from the Achievement Registry.");}
 });
}

async function reverseToFirstRank(a,s,k,keepSub,replacing,existingSub,revive=false){
 const work=stage(a),{low,high}=initialFeatureIds(a,k,{includeSubclass:keepSub});
 const oldSubGrants=replacing?subclassGrantIds(a,existingSub):new Set();
 const replacedGrant=i=>replacing&&!low.has(i.id)&&(oldSubGrants.has(i.id)||i.getFlag(ID,"progressionSource")==="ascension:"+k);
 const initialSource=i=>i.getFlag(ID,"progressionSource")==="class:"+k||keepSub&&i.getFlag(ID,"progressionSource")==="ascension:"+k;
 const root=i=>i.type==="class"&&norm(i.system.identifier??i.name)===k||keepSub&&i.type==="subclass"&&norm(i.system.classIdentifier)===k;
 const protectedFeature=i=>!replacedGrant(i)&&(low.has(i.id)||initialSource(i)&&Number(i.getFlag(ID,"progressionRank"))===1&&!high.has(i.id));
 const removed=i=>{
 if(revive&&(i.getFlag(ID,"bookKey")||String(i.getFlag(ID,"progressionSource")??"").startsWith("book:")))return false;
 if(root(i)||protectedFeature(i))return false;
 if(replacedGrant(i))return true;
 if(revive&&high.has(i.id))return true;
 if(revive&&i.type==="spell"&&!i.getFlag(ID,"featSpellSource")&&Number(i.system.level)>1&&initialSource(i))return true;
 if(["class","subclass"].includes(i.type))return true;
 if(initialSource(i)){
 // Legacy grants without a rank tag are removed by native advancement
 // reversal when they belong to a higher rank; keep surviving starting
 // spells that were added by the independent spell entitlement checker.
 return high.has(i.id)||Number(i.getFlag(ID,"progressionRank"))>1||!!i.getFlag(ID,"bookKey");
 }
 return !!i.getFlag(ID,"bookKey")||/^(class:|ascension:|book:)/.test(String(i.getFlag(ID,"progressionSource")??""));
 };
 const shared=sharedGrantRecords(a,removed,i=>root(i)||initialSource(i)?1:Infinity);
 // Preserve actual low-rank items through reversal of another line/book.
 for(const i of a.items.filter(protectedFeature)){
 const data=i.toObject();data.flags??={};data.flags[ID]??={};
 if(!revive)delete data.flags[ID].bookKey;shared.set(i.id,data);
 }
 // A skill book may have replaced a rank-one item. Restore that original
 // document only when its ID is still granted or it was a starting spell.
 for(const data of s.initialFeatures??[]){
 const id=data._id,source=data.flags?.[ID]?.progressionSource;
 if(revive&&(data.type==="spell"&&Number(data.system?.level)>1))continue;
 if(!id||a.items.has(id)||replacing&&!low.has(id)&&(oldSubGrants.has(id)||source==="ascension:"+k)||!(low.has(id)||data.type==="spell"&&source==="class:"+k))continue;
 const restored=foundry.utils.deepClone(data);delete restored.flags?.[ID]?.bookKey;shared.set(id,restored);
 }
 // Remove non-permanent subclasses before reversing their classes.
 for(const sub of work.items.filter(i=>i.type==="subclass"&&!root(i))){
 // Reverse dependent advancements while their feature documents still exist.
 // Shared features survive through their independent granting source.
 if(replacing&&sub.id===existingSub?.id){
 const dependents=[...oldSubGrants].reverse();
 for(const id of dependents){const item=work.items.get(id);if(item?.hasAdvancement&&!low.has(id)&&!shared.has(id))await reverseTree(work,item,rank(work,k));}
 }
 await reverseTree(work,sub,rank(work,norm(sub.system.classIdentifier)));work.items.delete(sub.id);work.reset();
 }
 for(const cls of work.items.filter(i=>i.type==="class"&&!root(i)).reverse()){
 await reverseTree(work,cls,Number(cls.system.levels));work.items.delete(cls.id);work.reset();
 }
 // Reverse the original class and any rank-one subclass only above rank 1.
 const cls=classItem(work,k),sub=work.items.find(i=>i.type==="subclass"&&root(i));
 const top=Number(cls.system.levels);
 for(let n=top;n>=2;n--){
 if(sub)await reverseTree(work,sub,n,n);
 await reverseTree(work,cls,n,n);
 cls.updateSource({"system.levels":n-1});work.reset();
 }
 if(!revive)for(const i of work.items.filter(i=>i.getFlag(ID,"bookKey")||String(i.getFlag(ID,"progressionSource")??"").startsWith("book:"))){
 if(root(i)||protectedFeature(i)||shared.has(i.id)){const flags=foundry.utils.deepClone(i.flags?.[ID]??{});delete flags.bookKey;i.updateSource({flags:{[ID]:professionFlagDelta(i.flags?.[ID]??{},flags)}},{recursive:true});continue;}
 if(i.hasAdvancement)await reverseTree(work,i,ranks(a));work.items.delete(i.id);work.reset();
 }
 for(const i of work.items.filter(removed))if(!shared.has(i.id))work.items.delete(i.id);
 work.reset();restoreSharedGrants(work,shared);
 return {work,cls};
}

export async function respec(a){if(!respecReady(a))throw Error("SIDE respecialization has not been authorized.");return exclusive(a,async()=>{
 const s=state(a);if(!respecReady(a))throw Error("SIDE respecialization has not been authorized.");
 const authorization=s.respecAuthorization,originalActor=JSON.stringify(a.toObject());
 const plan=respecPlan(s),k=plan.initial;
 if(!k)throw Error("Original Tower attunement is missing from this older character. Restore the original skill line before respecializing.");
 if(rank(a,k)<1)throw Error("Restore the locked first rank of "+title(k)+" in Progression before respecializing. Its AP is already reserved.");
 const refund=Math.max(0,s.level-1);
 const early=ASC_RANK[k]===1;
 let chosen=null;
 if(early){
 try{chosen=await chooseRespecOrigin(k,s.lines[k]);}
 catch(err){if(err.message==="Character initialization canceled.")return;throw err;}
 plan.retained[k].ascension=chosen.name;plan.retained[k].baseOrigin=chosen.name;
 }
 const existingSub=a.items.find(i=>i.type==="subclass"&&norm(i.system.classIdentifier)===k);
 const keepSub=early&&!!existingSub&&sameOrigin(existingSub.name,chosen?.name);
 const replacing=early&&!keepSub;
 const original=skillLineName(k,plan.retained[k].ascension);
 if(!await workflowConfirm("S.I.D.E OVERRIDE AUTHORIZED",respecWarning(a,s,plan,k,original,keepSub,existingSub,refund),{confirmLabel:"Proceed",compact:true,override:true}))return;
 const {work,cls}=await reverseToFirstRank(a,s,k,keepSub,replacing,existingSub);
 s.lines=plan.retained;s.initial=k;s.books=[];s.approved=false;s.respecAuthorization=null;
 work.updateSource({"system.details.originalClass":cls.id});writeState(work,s);work.reset();
 let finished=work;
 try{await reselectCreationChoices(work,k,{keepSub});}
 catch(err){if(err.message==="Character initialization canceled.")return;throw err;}
 if(replacing){
 const before=new Set(work.items.map(i=>i.id)),manager=M().forNewItem(work,cloneData(chosen));
 try{
 await runSystemAdvancement(M(),manager,{}, {stageOnly:true,prepare:clone=>tagNew(clone,before,"ascension:"+k,1)});
 }catch(err){if(err.message==="Character initialization canceled.")return;throw err;}
 finished=manager.clone;
 writeState(finished,s);finished.reset();
 }
 // Check the exact subclass document, not just the progression label.
 const correctSubclass=actor=>{
 const list=actor.items.filter(i=>i.type==="subclass");
 return early?list.length===1&&norm(list[0].system.classIdentifier)===k&&sameOrigin(list[0].name,chosen.name):list.length===0;
 };
 if(!correctSubclass(finished))throw Error("The selected rank-one specialization could not be applied; respecialization canceled without saving.");
 try{
 await prepareStartingMagic(finished,k,{staged:true});
 await completeClassChoices(finished,k,1,plan.retained[k].ascension??"",{managerClass:M()});
 }catch(err){if(err.message==="Character initialization canceled.")return;throw err;}
 {
 const {low:nowLow}=initialFeatureIds(finished,k);
 const allowedSources=new Set(["class:"+k,"ascension:"+k]);
 s.initialFeatures=finished.items.filter(i=>!["class","subclass"].includes(i.type)&&(nowLow.has(i.id)||allowedSources.has(i.getFlag(ID,"progressionSource")))).map(i=>i.toObject());
 writeState(finished,s);finished.reset();
 }
 if(rank(finished,k)!==1||ranks(finished)!==1)throw Error("Staged respecialization did not preserve the permanent first rank.");
 if(missingStartingMagic(finished,k))throw Error("The permanent attunement is missing starting spells. Respecialization canceled without saving; repair starting spells first.");
 if(!await workflowConfirm("S.I.D.E OVERRIDE AUTHORIZED","<div class='ts-respec-warning'><p>Attunement reconfiguration ready.</p><p><strong>"+esc(original)+" — Rank 1</strong></p><p>Available AP: "+refund+"</p><p>Proceed with respecialization?</p></div>",{confirmLabel:"Respecialize",compact:true,override:true}))return;
 if(!respecReady(a)||state(a).respecAuthorization!==authorization)throw Error("SIDE authorization is no longer valid.");
 if(JSON.stringify(a.toObject())!==originalActor)throw Error("Character changed during respecialization. Reopen the System and retry.");
 await commit(a,finished);
 const matches=record=>!!record&&Object.keys(record.lines??{}).sort().join("|")===Object.keys(s.lines).sort().join("|")&&Object.keys(s.lines).every(key=>record.lines[key].ascension===s.lines[key].ascension&&record.lines[key].acquiredVia===s.lines[key].acquiredVia)&&!record.books?.length&&record.initial===k&&record.respecAuthorization===null&&(!early||sameOrigin(record.lines[k].baseOrigin,chosen.name));
 if(!matches(state(a)))await saveProgression(a,s);
 if(!matches(state(a))||rank(a,k)!==1||ranks(a)!==1||!correctSubclass(a)||availableAP(a)!==refund)throw Error("Respecialization could not be verified; check actor data.");
 ui.notifications.info("Reconfiguration complete. "+original+" · Rank 1. "+refund+" AP available.");
 });}

export function learnedSkills(a){
 return liveBooks(a).map(b=>({...b,item:a.items.find(i=>i.getFlag(ID,"bookKey")===b.key),inactive:!!(b.cls&&!rank(a,b.cls)||b.requires?.some(r=>!hasFeature(a,r)))}));
}
// Foundry merges object-valued flags by default. Replace the actual saved
// progression object, including its lines map, rather than omitting a deleted key.
async function saveRemovedLine(a,s,k){
 await saveProgression(a,s);
 const saved=state(a);
 if(!saved||Object.hasOwn(saved.lines??{},k))throw Error("Skill line removal was not saved. Check the actor update permissions or console.");
}
async function removeLine(a,k){if(state(a)?.recoveryIncomplete)throw Error("Restore a complete progression backup before removing a skill line.");
 if(!game.user.isGM)throw Error("GM only");
 return exclusive(a,async()=>{
 const s=state(a);if(!s?.lines[k])return;
 if(k===initialKey(s))throw Error("The original Tower attunement is permanent. SIDE Respecialization can reset it to rank 1, but it cannot be removed.");
 const n=rank(a,k);
 if(!await confirm("Remove Skill Line","<p>Remove "+esc(skillLineName(k,s.lines[k].ascension))+" and its "+n+" ranks? Class and subclass features will be removed, "+n+" AP refunded, and learned Skill Books retained. Books that lose prerequisites will become inactive.</p>"))return;
 delete s.lines[k];if(s.initial===k)s.initial=Object.keys(s.lines)[0]??null;
 // Unranked lines have no native advancements to undo. Avoid the bulk item
 // operation entirely, but still clean up any orphaned class/subclass items.
 const hasItems=a.items.some(i=>i.type==="subclass"&&norm(i.system.classIdentifier)===k||["class:"+k,"ascension:"+k].includes(i.getFlag(ID,"progressionSource"))&&!i.getFlag(ID,"bookKey"));
 if(n===0&&!classItem(a,k)&&!hasItems){
 await saveRemovedLine(a,s,k);ui.notifications.info(title(k)+" skill line removed.");return;
 }
 const removed=i=>i.type==="class"&&norm(i.system.identifier??i.name)===k||i.type==="subclass"&&norm(i.system.classIdentifier)===k||["class:"+k,"ascension:"+k].includes(i.getFlag(ID,"progressionSource"))&&!i.getFlag(ID,"bookKey");
 const shared=sharedGrantRecords(a,removed);
 const work=stage(a);
 const sub=work.items.find(i=>i.type==="subclass"&&norm(i.system.classIdentifier)===k);
 if(sub){await reverseTree(work,sub,n);work.items.delete(sub.id);work.reset();}
 const cls=classItem(work,k);
 if(cls){await reverseTree(work,cls,n);work.items.delete(cls.id);work.reset();}
 for(const item of work.items.filter(removed))if(!shared.has(item.id))work.items.delete(item.id);
 work.reset();restoreSharedGrants(work,shared);
 // Preserve a learned book even when it originally shared a class-granted feature.
 for(const b of s.books){
 if(work.items.some(i=>i.getFlag(ID,"bookKey")===b.key))continue;
 const previous=a.items.find(i=>i.getFlag(ID,"bookKey")===b.key);
 if(previous){const restored=previous.toObject();restored.flags??={};restored.flags[ID]={...(restored.flags[ID]??{}),progressionSource:"book:"+b.key};work.updateSource({items:[...work.items.map(i=>i.toObject()),restored]});work.reset();}
 }
 if(cls&&work.system.details.originalClass===cls.id)work.updateSource({"system.details.originalClass":work.items.find(i=>i.type==="class")?.id??null});
 // Explicitly replace the staged flag too so bulk serialization cannot retain the old key.
 writeState(work,s);work.reset();
 await commit(a,work);
 if(rank(a,k)!==0||classItem(a,k)||a.items.some(i=>i.type==="subclass"&&norm(i.system.classIdentifier)===k))throw Error("Class advancement removal did not complete; skill line removal was not verified.");
 await saveRemovedLine(a,s,k);
 ui.notifications.info(title(k)+" skill line removed"+(n?"; "+n+" AP refunded.":"."));

 });
}
// Cache only immutable compendium preview data; current ranks are always read from the actor.
const previewCache=new Map();
function rawAdvancements(doc,n){
 if(!doc)return [];
 const byLevel=doc.advancement?.byLevel?.[n];
 if(byLevel)return Array.from(byLevel);
 const raw=Object.values(doc.system?.advancement??{});
 return raw.filter(v=>Number(v.level)===n||Number(v.configuration?.choices?.[n]?.count??0)>0);
}
async function milestoneNames(doc,n){
 const names=[];
 for(const v of rawAdvancements(doc,n)){
 const data=v.toObject?.()??v,c=data.configuration??v.configuration??{};
 const type=data.type??v.type;
 if(type==="HitPoints"||type==="Subclass")continue;
 if(type==="AbilityScoreImprovement"){names.push("Ability Score Improvement");continue;}
 if(type==="ScaleValue"){
 const next=scaleDisplay(v.valueForLevel?.(n)??c.scale?.[n]),previous=scaleDisplay(v.valueForLevel?.(n-1));
 if(next!=null&&next!==previous)names.push(game.i18n.localize(v.name||data.title||prettyKey(c.identifier??"Class Resource"))+": "+(previous!=null?previous+" → ":"")+next);continue;
 }
 if(type==="ItemChoice"){const count=Number(c.choices?.[n]?.count??0);if(count)names.push("Choose "+count+" — "+game.i18n.localize(v.name||data.title||"Feature"));continue;}
 if(type==="ItemGrant"){
 const grants=await Promise.all(Array.from(c.items??[]).map(async e=>{
 const uuid=e.uuid??e;try{return (await fromUuid(uuid))?.name;}catch{return null;}
 }));
 if(grants.some(Boolean)){names.push(...grants.filter(Boolean));continue;}
 }
 const name=v.name||data.title||data.name||v.typeName||type;
 if(name)names.push(game.i18n.localize(name));
 }
 return names;
}
function previewFor(k,ascension){
 const cacheKey=k+":"+String(ascension??"");
 if(!previewCache.has(cacheKey)){
 const pending=(async()=>{
 const [source,sub]=await Promise.all([classDoc(k),ascension?subclassDoc(k,ascension):null]);
 if(!source)throw Error("Class preview unavailable: "+title(k));
 return Promise.all(Array.from({length:20},async(_,i)=>{
 const n=i+1,names=[...await milestoneNames(source,n)];
 if(sub&&ascensionReady(k,n)){
 const levels=n===ASC_RANK[k]?Array.from({length:n+1},(_,j)=>j):[n];
 for(const l of levels)names.push(...await milestoneNames(sub,l));
 }
 if(n===ASC_RANK[k])names.push(ascension?"Activate "+skillLineName(k,ascension):"Ascension milestone");
 if(k==="sorcerer"&&[3,10,17].includes(n))names.push("Choose "+(n===3?2:1)+" Metamagic option"+(n===3?"s":""));
 return [...new Set(names)];
 }));
 })().catch(e=>{previewCache.delete(cacheKey);throw e;});
 previewCache.set(cacheKey,pending);
 }
 return previewCache.get(cacheKey);
}
// All rank-one markers identify the base class, including crystal
// specializations and classes whose subclass activates at rank one.
const classRankGlyphs={
 artificer:'<path d="M14 5a5 5 0 0 0-6 6L3 16a2.8 2.8 0 0 0 4 4l5-5a5 5 0 0 0 6-6l-3 3-3-3 2-4Z"/><path d="m16 4 4-2m-1 6 3 1"/>',
 barbarian:'<path d="M12 3v18M12 4C8 4 5 2 3 3v9c4 1 7-1 9-4m0-4c4 0 7-2 9-1v9c-4 1-7-1-9-4"/>',
 bard:'<path d="M9 18V5l11-3v13M9 9l11-3"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="17" cy="15" rx="3" ry="2.5"/>',
 cleric:'<circle cx="12" cy="12" r="4"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4M4 4l3 3m10 10 3 3M20 4l-3 3M7 17l-3 3"/>',
 druid:'<path d="M4 20c0-9 6-16 16-17 0 11-6 17-16 17ZM4 20l12-12M10 14v-5m0 5h5"/>',
 fighter:'<path d="m4 3 5 2 11 13-2 2L5 9 4 3Zm16 0-5 2L4 18l2 2L19 9l1-6ZM3 14l7 7m4 0 7-7"/>',
 monk:'<path d="M5 13V8a2 2 0 0 1 4 0v2-5a2 2 0 0 1 4 0v5-4a2 2 0 0 1 4 0v5-2a2 2 0 0 1 4 0v7l-4 5H9l-5-6a2 2 0 0 1 1-2Z"/>',
 paladin:'<path d="m12 2 9 4v6c0 5-5 8-9 10-4-2-9-5-9-10V6l9-4Z"/><path d="M12 7v10M7 12h10"/>',
 ranger:'<path d="M5 3c12 1 12 17 0 18L5 3Zm0 9h16m-4-4 4 4-4 4"/>',
 rogue:'<path d="m5 21 3-6m-4-2 7 5M8 15l8-11 5-2-1 6-9 10M16 4l4 4"/>',
 sorcerer:'<path d="M12 2c1 5 7 6 7 12a7 7 0 0 1-14 0c0-3 2-5 4-7 0 3 1 4 2 4 2-3 2-5 1-9Z"/><path d="M12 15c-3 3-2 5 0 5s3-2 0-5Z"/>',
 warlock:'<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path d="M12 2v2m0 16v2"/>',
 wizard:'<path d="M12 5C8 2 4 3 2 4v15c4-2 7-1 10 1 3-2 6-3 10-1V4c-4-1-7-2-10 1Zm0 0v15M5 8l4 1m-4 4 4 1m6-5 4-1m-4 6 4-1"/>'
};
function classRankGlyph(k){
 return '<i class="ts-rank-class-glyph"><svg viewBox="0 0 24 24" aria-hidden="true">'+(classRankGlyphs[k]??'<circle cx="12" cy="12" r="7"/>')+'</svg></i>';
}
function milestoneShape(k,n,ascension,features,spells,resources,loaded){
 if(n===1)return "class";
 if(ascension&&n===ASC_RANK[k])return "ascension";
 const prev=spellEntitlement(k,n-1,ascension??""),next=spellEntitlement(k,n,ascension??"");
 const asi=features.some(x=>/\b(?:ability score improvement|ability score increase|ASI)\b/i.test(x));
 const isAsi=x=>/\b(?:ability score improvement|ability score increase|ASI)\b/i.test(x);
 const isHP=x=>/^(?:hit points?|\+HP|hit dice|hit die)$/i.test(x);
 const routineSpell=x=>/^(?:Choose \d+\s*(?:—|-|:)?\s*)?(?:Spellcasting|Pact Magic|Cantrips?|Spells Known|Spells Prepared|Spellbook|Spells? \(|Spell Slots|Choose Spells|Learn Spells|Prepare Spells|Review prepared spells)(?:\b|$)/i.test(x);
 const resourceScale=x=>x.includes(" → ")||/^[^:]+:\s*(?:\d+|d\d+|unlimited)(?:\s|$)/i.test(x);
 const major=next.max>prev.max||spells.some(x=>/Magical Secrets|Mystic Arcanum/i.test(x))||features.some(x=>{
 if(isAsi(x)||isHP(x)||/^Ascension milestone$/i.test(x))return false;
 if(/\b(?:Extra Attack|Metamagic|Fighting Style|Combat Maneuvers)\b/i.test(x))return true;
 return !resourceScale(x)&&!routineSpell(x);
 });
 if(major)return "major";
 // ASIs have their own strong circle marker even when a routine resource
 // increase accompanies the ASI. A genuinely new major feature wins.
 if(asi)return "asi";
 const resource=resources.length>0||spells.length>0||features.some(x=>!isHP(x)&&!/^Ascension milestone$/i.test(x)&&(resourceScale(x)||routineSpell(x)));
 if(resource)return "resource";
 // While previews load, don't claim there are no other rewards.
 return loaded?"hp-only":"unloaded";
}
// Rank ten unlocks the second half of a skill line. The current rank,
// not a pending AP selection, determines how many milestones are shown.
const trackReveals=new WeakMap(),TRACK_REVEAL_MS=780;
function trackLayout(root,k,current,now=performance.now()){
 let tracks=trackReveals.get(root);
 if(!tracks){tracks=new Map();trackReveals.set(root,tracks);}
 const limit=visibleRankLimit(current),previous=tracks.get(k);
 let started=limit===20&&previous?.limit===10?now:limit===20?previous?.started??null:null;
 if(started!==null&&now-started>=TRACK_REVEAL_MS)started=null;
 tracks.set(k,{limit,started});
 return {limit,revealing:started!==null,elapsed:started===null?0:Math.max(0,now-started)};
}
function trackStyle(layout){
 return "--ts-rank-count:"+layout.limit+";--ts-track-inset:"+(50/layout.limit)+"%;--ts-reveal-delay:"+(-Math.round(layout.elapsed))+"ms";
}
function trackGlowSegments(current,target=current){
 const limit=visibleRankLimit(current),step=100/limit;
 const clamp=n=>Math.max(0,Math.min(limit,Math.trunc(Number(n)||0)));
 const earned=clamp(current),pending=Math.max(earned,clamp(target));
 const segments=[];
 const add=(kind,from,to)=>{if(to>from)segments.push({kind,left:(from-.5)*step,width:(to-from)*step});};
 add("earned",1,earned);
 add("pending",Math.max(1,earned),pending);
 return segments;
}
function trackGlowMarkup(current,target){
 return trackGlowSegments(current,target).map(({kind,left,width})=>'<span aria-hidden="true" class="ts-track-glow ts-glow-'+kind+'" style="left:'+left+'%;width:'+width+'%"></span>').join("");
}
function renderSkillTrack(a,k,root,ascension){
 const layout=trackLayout(root,k,rank(a,k));
 return '<div class="ts-line-track'+(layout.revealing?" ts-track-revealing":"")+'" data-rank-limit="'+layout.limit+'" style="'+trackStyle(layout)+'">'+trackMarkup(a,k,null,ascension)+'</div>';
}
function trackMarkup(a,k,names=null,ascension=state(a)?.lines?.[k]?.ascension){
 const current=rank(a,k),selection=windows.get(a.uuid)?.dataset;
 const target=selection?.pendingKey===k?Number(selection.pendingRank):current;
 const validTarget=rankTargetCost(a,k,target)<=availableAP(a)?target:current;
 return trackGlowMarkup(current,validTarget)+Array.from({length:visibleRankLimit(current)},(_,i)=>{
 const n=i+1,features=names?.[i]??[],star=n>1&&!!ascension&&n===ASC_RANK[k],locked=n===1&&k===initialKey(state(a));
 const spells=rankSpellMilestones(k,n,ascension??"").map(x=>x.replace(" (single-class progression)",""));
 const resources=rankResourceMilestones(k,n,ascension??"");
 const lines=["+HP",...spells,...resources,...features.filter(x=>!(spells.some(v=>/^Choose .*cantrip/i.test(v))&&/^Cantrips?:\s*\d/i.test(x))&&!(spells.some(v=>/^Choose .*spell/i.test(v))&&/^Spells Known:\s*\d/i.test(x)))];
 if(locked)lines.unshift("Permanent Tower attunement — first AP is locked for life.");
 if(ascension&&n===ASC_RANK[k]&&!lines.some(x=>x==="Activate "+skillLineName(k,ascension)))lines.unshift("Activate "+skillLineName(k,ascension));
 if(n===10&&current<10)lines.push("Reveals ranks 11–20.");
 if(!names)lines.push("Loading additional feature details…");
 const detail=[...new Set(lines)].join("\n");
 const label="Rank "+n+"\n"+detail;
 const shape=milestoneShape(k,n,ascension,features,spells,resources,!!names);
 const symbol=n===1?classRankGlyph(k):star?'<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.4 15.1 8.3 22.6 9 17 14 18.8 21.5 12 17.6 5.2 21.5 7 14 1.4 9 8.9 8.3Z"/></svg></i>':"<i></i>";
 const cost=rankTargetCost(a,k,n),reachable=cost<=availableAP(a),pending=n>current&&n<=validTarget;
 return '<button type="button" data-op="milestone" data-key="'+esc(k)+'" data-rank="'+n+'" style="--ts-reveal-shift:'+((n-.5)*100)+'%" aria-disabled="'+(!reachable)+'" aria-pressed="'+!!pending+'" class="ts-track-node '+(reachable?"reachable ":"")+(pending?"pending ":"")+(n<=current?"earned ":"")+((shape!=="hp-only"&&shape!=="unloaded")?"milestone ":"")+"ts-rank-"+shape+" "+(star?"ascension-star ":"")+(locked?"attunement-locked ":"")+(n===current+1?"next ":"")+'" title="'+esc(label)+'" aria-label="'+esc(label)+'">'+symbol+'<small>'+n+'</small></button>';
 }).join("");
}

// Repair missing legacy spell-feat choices without changing AP or recreating the actor.
async function restoreFeatChoices(a){return exclusive(a,async()=>{
 if(!hasMissingFeatChoices(a)){ui.notifications.info("No completely missing spell-feat choices found.");return;}
 const original=JSON.stringify(a.toObject()),work=stage(a);
 await runSystemAdvancement(M(),{actor:a,clone:work,steps:[]},{},{stageOnly:true,repairSpellFeats:true});
 if(!await confirm("Restore Feat Choices","<p>Apply the selected feat spells? No AP will be spent and existing spells will be retained.</p>"))return;
 if(JSON.stringify(a.toObject())!==original)throw Error("The character changed while selecting feat spells. Retry the repair.");
 await commit(a,work);
 await rememberInitialFeatures(a);
 ui.notifications.info("Missing feat choices restored.");
 });}


export function gmProgressionStatus(a){
 if(!game.user.isGM)throw Error("GM only.");
 const s=state(a);if(!s)return {exists:false,lines:[],books:[],missingFeats:hasMissingFeatChoices(a)};
 return {exists:true,level:s.level,ap:availableAP(a),approved:!!s.approved,respec:respecReady(a),incomplete:!!s.recoveryIncomplete,missingFeats:hasMissingFeatChoices(a),
 lines:Object.entries(s.lines).map(([key,v])=>({key,name:skillLineName(key,v.ascension),rank:rank(a,key),removable:key!==initialKey(s)&&!s.recoveryIncomplete,missingSpells:rank(a,key)===1&&missingStartingMagic(a,key),missingChoices:missingClassChoices(a,key,rank(a,key),v.ascension??"")})),
 books:learnedSkills(a).filter(b=>b.item).map(b=>({id:b.item.id,name:b.name}))};
}
export async function runGMProgression(a,action,key=""){
 if(!game.user.isGM)throw Error("GM only.");
 if(!a?.isOwner||a.type!=="character"||a.getFlag(ID,"draft"))throw Error("Select a completed character.");
 a=currentProgressionActor(a,game.actors);if(!a)throw Error("Character no longer exists.");
 if(action==="recover")return recoverProgression(a);
 if(action==="restorefeats")return restoreFeatChoices(a);
 const s=state(a);if(!s)throw Error("Restore this character's progression first.");
 switch(action){
 case "authorize":await approveLevel(a);ui.notifications.info(a.name+" — Level up authorized.");break;
 case "unlock":await unlock(a);break;
 case "grant":if(s.level>=20)throw Error("Maximum level reached.");if(await confirm("Grant Level / AP","<p>Grant "+esc(a.name)+" one System level and one AP without requiring XP?</p>")){const current=state(a);if(!current||current.level!==s.level)throw Error("Progression changed. Retry.");current.level++;current.approved=false;await saveProgression(a,current);}break;
 case "authorizerespec":await authorizeRespec(a,true);break;
 case "revokerespec":await authorizeRespec(a,false);break;
 case "removeline":await removeLine(a,key);break;
 case "restore":await restoreStartingSpells(a,key);break;
 case "restorechoices":await restoreClassChoices(a,key);break;
 case "forgetbook":{const b=learnedSkills(a).find(b=>b.item?.id===key);if(!b)throw Error("Learned Skill Book no longer exists.");if(await confirm("Forget Skill Book","<p>Permanently remove "+esc(b.name)+" from "+esc(a.name)+" and free its slot? The book will not be refunded.</p>")){await b.item.delete();await pruneDeletedBooks(a);}break;}
 default:throw Error("Unknown GM progression action.");
 }
 refresh(a);
}

export function openProgression(a,{focus=true}={}){
 a=currentProgressionActor(a,game.actors);
 if(!a?.isOwner)return;const s=state(a);if(!s){ui.notifications.warn(game.user.isGM?"Progression is missing. Use GM Controls → Progression → Restore Progression.":"Progression is missing. Ask the GM to restore it. Do not recreate the character.");return;}
 let root=windows.get(a.uuid);const opening=!root?.isConnected;
 if(opening){
 root=document.createElement("section");root.className="ccs-cs ts-progression";root.dataset.actor=a.uuid;document.body.append(root);windows.set(a.uuid,root);
 root.addEventListener("click",async e=>{
 const b=e.target.closest("button[data-op]");if(!b||b.disabled)return;
 try{switch(b.dataset.op){
 case "close":root.remove();windows.delete(a.uuid);return;
 case "milestone":{
 const k=b.dataset.key,n=Number(b.dataset.rank),cost=rankTargetCost(a,k,n);
 if(cost>availableAP(a)||!state(a)?.lines[k])return;
 root.dataset.pendingKey=k;root.dataset.pendingRank=String(n);break;
 }
 case "confirmrank":{
 const k=root.dataset.pendingKey,n=Number(root.dataset.pendingRank);
 delete root.dataset.pendingKey;delete root.dataset.pendingRank;
 await advance(a,k,n);break;
 }
 case "cancelrank":delete root.dataset.pendingKey;delete root.dataset.pendingRank;break;
 case "level":if(levelReady(a))await levelUpFighter(a);break;
 case "respec":await respec(a);break;
 }}catch(err){console.error(ID,err);ui.notifications.error(err.message);}refresh(a);
 });
 }
 if(!opening&&focus)raiseWindow(root);
 const revision=String(Number(root.dataset.revision??0)+1);root.dataset.revision=revision;
 const btn=(op,label,key="",disabled=false,tip=label)=>'<button type="button" data-op="'+op+'" data-key="'+esc(key)+'" title="'+esc(tip)+'" '+(disabled?"disabled":"")+'>'+esc(label)+'</button>';
 const top='<div class="ts-progress-stats"><span>Level <b>'+s.level+'</b></span><span>Available AP <b>'+availableAP(a)+'</b></span><span>Skill Books <b>'+s.books.length+'/'+bookCapacity(a)+'</b></span></div>';
 const pendingKey=root.dataset.pendingKey,pendingRank=Number(root.dataset.pendingRank),cost=rankTargetCost(a,pendingKey,pendingRank,s);
 if(!Number.isFinite(cost)||cost>availableAP(a)){delete root.dataset.pendingKey;delete root.dataset.pendingRank;}
 const lines=Object.entries(s.lines).map(([k,v])=>'<section class="ts-skill-line" data-skill-line="'+esc(k)+'"><div class="ts-line-head">'+skillLineHeader(a,k,v.ascension,s)+'<small>Rank '+rank(a,k)+'</small>'+'<small class="ts-line-hitdie" title="Hit Die gained each rank">d'+esc(HIT_DICE[k]??"?")+'</small>'+'</div>'+renderSkillTrack(a,k,root,v.ascension)+'</section>').join("")||'<small>No skill lines unlocked.</small>';
 const pending=root.dataset.pendingKey?'<div class="ts-rank-confirm"><span>'+esc(title(pendingKey))+' · Rank '+rank(a,pendingKey)+' → '+pendingRank+' · '+cost+' AP</span>'+btn("cancelrank","Cancel")+btn("confirmrank","Continue")+'</div>':"";
 const controls='<div class="ts-progress-controls">'+(levelReady(a)?btn("level","Level Up"):"")+(respecReady(a)?btn("respec","SIDE Respecialization"):"")+'</div>';
 root.innerHTML='<header><span>◆ SYSTEM / PROGRESSION</span>'+btn("close","×")+'</header><div class="ccs-cs-main">'+top+(s.recoveryIncomplete?'<p>Incomplete recovered progression. Ask the GM to restore the full record before SIDE respec.</p>':'')+'<div class="ts-skill-lines">'+lines+'</div>'+pending+controls+'</div>';
 if(opening)registerWindow(root,"progression",{actor:a});
 for(const [k,v] of Object.entries(s.lines))previewFor(k,v.ascension).then(names=>{
 if(!root.isConnected||root.dataset.revision!==revision)return;
 const el=[...root.querySelectorAll("[data-skill-line]")].find(x=>x.dataset.skillLine===k)?.querySelector(".ts-line-track");if(el){
 // Keep the running reveal animation in phase when compendium previews arrive.
 const layout=trackLayout(root,k,rank(a,k));
 el.classList.toggle("ts-track-revealing",layout.revealing);
 el.dataset.rankLimit=String(layout.limit);
 el.style.cssText=trackStyle(layout);
 el.innerHTML=trackMarkup(a,k,names,v.ascension);
 }
 }).catch(err=>{
 console.warn(ID,err);if(!root.isConnected||root.dataset.revision!==revision)return;
 const el=[...root.querySelectorAll("[data-skill-line]")].find(x=>x.dataset.skillLine===k)?.querySelector(".ts-line-track");if(el)el.title="Class milestone preview unavailable. Check installed class content.";
 });
 const h=root.querySelector("header");h.addEventListener("pointerdown",e=>{if(e.target.closest("button")||e.button!==0)return;const b=root.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;h.setPointerCapture(e.pointerId);const move=e=>{root.style.left=Math.max(0,e.clientX-x)+"px";root.style.top=Math.max(0,e.clientY-y)+"px";};h.addEventListener("pointermove",move);h.addEventListener("lostpointercapture",()=>h.removeEventListener("pointermove",move),{once:true});});
}
export function toggleProgression(a){a=currentProgressionActor(a,game.actors);if(!a)return;const w=windows.get(a.uuid);if(w?.isConnected){w.remove();windows.delete(a.uuid);}else openProgression(a);}
function refresh(a){if(windows.get(a?.uuid)?.isConnected)openProgression(a,{focus:false});}
// An advancement or roll can update several embedded documents in one
// frame. Repaint each open progression window once, without raising it.
const progressionRefreshes=new Map();let progressionFrame=0;
function queueProgressionRefresh(a){
 if(!windows.get(a?.uuid)?.isConnected)return;
 progressionRefreshes.set(a.uuid,a);
 if(progressionFrame)return;
 progressionFrame=requestAnimationFrame(()=>{
  progressionFrame=0;const actors=[...progressionRefreshes.values()];progressionRefreshes.clear();
  for(const actor of actors)refresh(actor);
 });
}
Hooks.on("updateActor",queueProgressionRefresh);for(const h of ["createItem","updateItem","deleteItem"])Hooks.on(h,i=>{if(i.actor)queueProgressionRefresh(i.actor);});
// A real user deletion is permanent. Internal staged advancement already writes its own book state.
async function pruneDeletedBooks(a){const s=state(a);if(!s?.books?.length||!a.isOwner)return;const books=liveBooks(a,s);if(books.length!==s.books.length){s.books=books;await saveProgression(a,s);}}
Hooks.on("deleteItem",(item,options,userId)=>{const a=item.actor??item.parent;if(!a||a.documentName!=="Actor"||userId!==game.user.id||options?.isAdvancement||locks.has(a.uuid)||!item.getFlag(ID,"bookKey"))return;pruneDeletedBooks(a).catch(e=>{console.error(ID,e);ui.notifications.error("Unable to remove learned Skill Book record: "+e.message);});});
Hooks.once("ready",async()=>{if(!game.user.isGM||game.users.activeGM?.id!==game.user.id&&game.users.activeGM)return;for(const a of game.actors.filter(a=>a.type==="character"&&a.getFlag(ID,"progression"))){try{await pruneDeletedBooks(a);}catch(e){console.error(ID,"Book record repair failed",a.name,e);}}});
Hooks.on("deleteActor",a=>{windows.get(a.uuid)?.remove();windows.delete(a.uuid);});
Hooks.once("init",()=>{
 // Native class ranks remain intact; augment the real actor's derived character level and proficiency
 // before its derived calculations. Staged clones deliberately retain native rank-derived levels.
 const proto=CONFIG.Actor.dataModels.character?.prototype;if(proto?.prepareBaseData){const original=proto.prepareBaseData;proto.prepareBaseData=function(...args){const result=original.apply(this,args),a=this.parent,s=a?.getFlag(ID,"progression");if(s&&game.actors?.get(a.id)===a){this.details.level=s.level;this.attributes.prof=2+Math.floor((s.level-1)/4);const xp=this.details.xp;xp.min=a.getLevelExp(Math.max(0,s.level-1));xp.max=s.level>=20?Infinity:a.getLevelExp(s.level);xp.pct=s.level>=20?100:Math.max(0,Math.min(100,100*(xp.value-xp.min)/Math.max(1,xp.max-xp.min)));}return result;};}
 game.keybindings.register(ID,"progression",{name:"Open progression",editable:[{key:"KeyT",modifiers:["Alt"]}],onDown:()=>{const a=canvas?.tokens?.controlled?.[0]?.actor??game.user.character;if(a?.isOwner)toggleProgression(a);return true;}});
});
Hooks.once("ready",()=>Object.assign(game.modules.get(ID).api??={},{openProgression,toggleProgression,recoverProgression,openTalents:openProgression,toggleTalents:toggleProgression,levelUpFighter,approveLevel,authorizeRespec,respecReady,respec,useProgressionItem,gmProgressionStatus,runGMProgression}));
Hooks.on("dnd5e.preUseActivity",activity=>{const i=activity?.item;const b=i?.getFlag(ID,"bookKey");if(b&&i.actor){const record=state(i.actor)?.books.find(x=>x.key===b);if(record&&(record.cls&&!rank(i.actor,record.cls)||record.requires?.some(r=>!hasFeature(i.actor,r)))){ui.notifications.warn("This Skill Book ability is inactive until its requirements are restored.");return false;}}if(!i?.getFlag(ID,"consumable"))return;useProgressionItem(i).catch(e=>ui.notifications.error(e.message));return false;});
Hooks.on("renderApplicationV2",app=>{const item=app.document;if(item?.documentName!=="Item"||!item.actor||!item.isOwner||!item.getFlag(ID,"consumable"))return;const h=app.element?.querySelector(".window-header");if(!h||h.querySelector(".ts-learn"))return;const b=document.createElement("button");b.className="ts-learn header-control";b.title="Use progression item";b.innerHTML='<i class="fas fa-book-open"></i>';b.onclick=()=>useProgressionItem(item).catch(e=>ui.notifications.error(e.message));h.append(b);});

const recoveryWindows=new Set();
export async function recoverProgression(a){
 if(!game.user.isGM)throw Error("GM only.");
 a=currentProgressionActor(a,game.actors);
 if(!a?.isOwner||a.type!=="character")throw Error("Select an owned character.");
 if(state(a)&&!state(a).recoveryIncomplete)return openProgression(a);
 if(recoveryWindows.has(a.uuid))return;
 recoveryWindows.add(a.uuid);
 try{
  const existing=state(a),candidates=recoveryCandidates(a,game.scenes,norm,CLASSES).filter(c=>!c.record.recoveryIncomplete),draft=reconstructionDraft(a,norm,CLASSES),initial=candidates[0]?.record??existing??draft;
  const sourceLabel=candidates.length?esc(candidates[0].label):initial?"No matching full backup was found. A draft based only on the existing class items is shown.":"No matching backup was found.";
  const classText=a.items.filter(i=>i.type==="class").map(i=>esc(i.name)+" "+Number(i.system.levels??0)).join(", ")||"No class items";
  const content='<p>The saved System progression for <b>'+esc(a.name)+'</b> is missing or invalid. Existing classes, inventory and profession data have not been changed.</p><p>Current class ranks: '+classText+'.</p><p>'+sourceLabel+' '+(candidates.length?'Review the recovered record before restoring.':'Paste a previous actor export for exact recovery. If none exists, review and edit the draft: level defaults to invested ranks, unspent AP and zero-rank lines must be restored manually, and book prerequisites or acquisition sources may be missing. Keep recoveryIncomplete true for a reconstruction. SIDE respec and skill-line removal remain disabled for incomplete records.')+'</p>'+(candidates.length>1?'<label>Available recovery records</label><select name="source"><option value="">Use pasted record</option>'+candidates.map((c,i)=>'<option value="'+i+'">'+esc(c.label)+'</option>').join("")+'</select>':'')+'<textarea name="record" rows="12" style="width:100%;font:12px monospace" spellcheck="false" placeholder="Paste saved progression JSON">'+esc(initial?JSON.stringify(initial,null,2):"")+'</textarea>';
  const answer=await foundry.applications.api.DialogV2.wait({window:{title:"Restore System Progression"},position:{width:650},content,buttons:[{action:"restore",label:"Restore Progression",callback:(_event,button)=>({text:button.form.elements.record.value,source:button.form.elements.source?.value??""})},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
  if(!answer)return;
  const record=answer.source!==""?candidates[Number(answer.source)]?.record:extractProgression(JSON.parse(answer.text));
  if(!progressionMatchesActor(record,a,norm,CLASSES))throw Error("The recovery record is invalid or does not match this character’s current class ranks. No data was changed.");
  if(!sameProfessionState(state(a),existing))throw Error("Progression changed during recovery. Reopen the window.");
  const summary=Object.keys(record.lines).map(k=>esc(skillLineName(k,record.lines[k].ascension))).join(", ");
  if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Confirm Progression Recovery"},content:"<p>Restore "+esc(a.name)+" to System level "+record.level+" with skill lines "+summary+" and "+record.books.length+" recorded Skill Books? Only the progression record is restored. No class ranks, items, XP or professions are changed.</p>"+(record.recoveryIncomplete?"<p>Incomplete reconstruction: review level, original attunement, missing skill lines and Skill Book metadata. SIDE respec and line removal are disabled.</p>":"")}))return;
  if(!sameProfessionState(state(a),existing))throw Error("Progression changed during recovery. Reopen the window.");
  if(!progressionMatchesActor(record,a,norm,CLASSES))throw Error("Class ranks changed during recovery.");
  await saveProgression(a,foundry.utils.deepClone(record));ui.notifications.info("System progression restored.");openProgression(a);
 }finally{recoveryWindows.delete(a.uuid);}
}
