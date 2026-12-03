import {activeClass,classTree,skipClassGrant} from "./class-talents.mjs";
import {buildFeats} from "./fighter-talents.mjs";
import {runSystemAdvancement,workflowWindow,workflowPage,workflowPending} from "./advancement.mjs";
const ID="the-system";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const milestones=[
 {id:"xF1VTcJ3AdkbTsdQ",level:2,branch:"Martial Foundation"},
 {id:"q9g1MLXuLZyxjQMg",level:5,branch:"Martial Foundation"},
 {id:"653ZHbNcmm7ZGXbw",level:9,branch:"Martial Foundation"}
];
const locks=new Set();
export async function expandFighterTree(actor,tree){
 const t=foundry.utils.deepClone(tree);
 for(const n of t.nodes){if(n.level===1&&n.group!=="core"){n.group="style";n.line=n.name.replace(/^Fighting Style\s*[:–-]\s*/i,"");}}
 for(const m of milestones){
 const doc=await fromUuid("Compendium.dnd5e.classfeatures.Item."+m.id);
 if(!doc)throw Error("Missing Fighter feature: "+m.id);
 if(!t.nodes.some(n=>n.uuid===doc.uuid||n.name===doc.name))t.nodes.push({uuid:doc.uuid,name:doc.name,img:doc.img,branch:m.branch,level:m.level,cost:1,group:"core"});
 const node=t.nodes.find(n=>n.name===doc.name);
 if(actor.items.some(i=>i.name===node.name||i.flags?.dnd5e?.sourceId===node.uuid)&&!t.learned.includes(node.uuid))t.learned.push(node.uuid);
 }
 const wind=await fromUuid("Compendium.dnd5e.classfeatures.Item.nTjmWbyHweXuIqwc");
 if(wind&&!t.nodes.some(n=>n.name===wind.name))t.nodes.push({uuid:wind.uuid,name:wind.name,img:wind.img,branch:"Martial Foundation",line:"Base",level:1,cost:0,group:"core"});
 for(const n of t.nodes.filter(n=>n.group==="core")){n.line="Base";n.prerequisites=[];if(actor.items.some(i=>i.name===n.name)&&!t.learned.includes(n.uuid))t.learned.push(n.uuid);}
 if(t.economyVersion!==2){const level=Number(actor.classes?.fighter?.system.levels??1);t.points+=Math.max(0,level-1-milestones.filter(m=>m.level<=level).length);t.economyVersion=2;}
 return buildFeats(actor,t);
}
export function eligibleTalent(actor,tree,n){
 return !!n&&!n.nativeOnly&&(n.prerequisites??[]).every(id=>tree.learned.includes(id))&&Object.entries(n.ability??{}).every(([k,v])=>actor.system.abilities[k]?.value>=v)&&Number(activeClass(actor)?.system.levels??0)>=n.level&&tree.points>=n.cost&&!tree.learned.includes(n.uuid)&&
 !(n.group==="style"&&tree.nodes.some(x=>x.group==="style"&&tree.learned.includes(x.uuid)))&&
 !actor.items.some(i=>i.name===n.name||i.flags?.dnd5e?.sourceId===n.uuid);
}
export function levelReady(actor){
 const level=Number(activeClass(actor)?.system.levels??0);
 if(!actor?.isOwner||actor.getFlag(ID,"draft")||!actor.getFlag(ID,"talentTree")||!level||level>=20||Object.keys(actor.classes).length!==1)return false;
 const xp=actor.system.details.xp;
 return Number(actor.getFlag(ID,"approvedLevel")??0)>level ||
 (game.settings.get("dnd5e","levelingMode")!=="milestone"&&Number.isFinite(xp?.max)&&xp.value>=xp.max);
}
export async function approveLevel(actor){
 if(!game.user.isGM)throw Error("GM permission required.");
 const level=Number(activeClass(actor)?.system.levels??0);
 if(!level||level>=20||!actor.getFlag(ID,"talentTree")||actor.getFlag(ID,"draft")||Object.keys(actor.classes).length!==1)throw Error("Select a completed single-class character.");
 await actor.setFlag(ID,"approvedLevel",level+1);
 ui.notifications.info(actor.name+" — Level Up Available");
}
function confirm(actor,clone,level,tree){
 return new Promise(resolve=>{
 const el=workflowWindow(),controller=new AbortController();
 const abilities=Object.entries(clone.system.abilities).filter(([k,v])=>v.value!==actor.system.abilities[k]?.value).map(([k,v])=>k.toUpperCase()+" "+actor.system.abilities[k].value+" → "+v.value);
 const hp=actor.system.attributes.hp.max, next=clone.system.attributes.hp.max;
 const before=actor.getFlag(ID,"talentTree")?.points??0;
 workflowPage(el,'<div class="ts-window"><header><small>THE SYSTEM / LEVEL UP</small><h1>'+esc(actor.name)+'</h1><small>'+esc(activeClass(actor).name.toUpperCase())+' '+(level-1)+' → '+level+'</small></header><main><div class="ts-grid"><aside><h3>Maximum HP</h3><p>'+hp+' → '+next+'</p></aside><aside><h3>Proficiency Bonus</h3><p>+'+actor.system.attributes.prof+' → +'+clone.system.attributes.prof+'</p></aside><aside><h3>Talent Points</h3><p>'+before+' → '+tree.points+'</p></aside></div>'+(abilities.length?'<aside><h3>Attributes</h3><p>'+esc(abilities.join(" / "))+'</p></aside>':"")+'</main><footer><button data-confirm="no">Cancel</button><button data-confirm="yes">Level Up</button></footer></div>');
 el.addEventListener("click",e=>{const v=e.target.closest("button")?.dataset.confirm;if(!v)return;controller.abort();workflowPending(el);resolve(v==="yes");},{signal:controller.signal});
 });
}
export async function levelUpFighter(actor){
 if(!levelReady(actor))throw Error("No level increase available.");
 if(!actor?.isOwner||actor.getFlag(ID,"draft"))throw Error("Select a completed character.");
 if(document.getElementById("ts-creator")||locks.has(actor.id))return false;
 const fighter=activeClass(actor);
 if(!fighter||Object.keys(actor.classes).length!==1)throw Error("Select a single-class character.");
 const current=Number(fighter.system.levels);
 if(current>=20)throw Error("Maximum level reached.");
 const oldTree=actor.getFlag(ID,"talentTree");if(!oldTree)throw Error("Initialize the talent tree first.");
 locks.add(actor.id);
 const el=workflowWindow();
 workflowPage(el,'<div class="ts-window"><header><small>THE SYSTEM / LEVEL UP</small><h1>'+esc(actor.name)+'</h1></header><main></main></div>');workflowPending(el);
 try{
 const M=game.dnd5e.applications.advancement.AdvancementManager;
 const manager=M.forLevelChange(actor,fighter.id,1);
 const level=current+1;
 const tree=fighter.name==="Fighter"?await expandFighterTree(actor,oldTree):await classTree(actor,oldTree);
 tree.points++;
 // Suppress only the three specific base grants moved into the talent tree and the archetype placeholder.
 const ids=new Set([...milestones.map(m=>m.id),"ax8M0X0q1GGWM26j"]);
 const skip=flow=>fighter.name==="Fighter"?flow.item.id===fighter.id&&flow.advancement.toObject().type==="ItemGrant"&&
 flow.advancement.configuration.items.every(x=>ids.has(x.uuid.split(".").pop())):skipClassGrant(flow,fighter,tree);
 const ok=await runSystemAdvancement(M,manager,{},{
 skip,
 prepare:async clone=>{const updated=fighter.name==="Fighter"?tree:await classTree(clone,tree);clone.updateSource({"flags.the-system.talentTree":updated,"flags.the-system.approvedLevel":0});clone.reset();},
 confirm:clone=>confirm(actor,clone,level,tree)
 });
 if(ok)ui.notifications.info(actor.name+" reached level "+level+".");
 return ok;
 }catch(err){if(err.message==="Character initialization canceled.")return false;throw err;}
 finally{el.remove();locks.delete(actor.id);}
}
