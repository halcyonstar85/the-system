import {distance,inspectPath,detects,outcome,tileData,wireFromTile} from "./tripwire-rules.mjs";
import {canvasView,mapToClient,clientToMap} from "./map-geometry.mjs";
import {safeShopAudioPath} from "./shop-sounds.mjs";

const ID="the-system",KEY="tripwires";
const wires=s=>Array.from(s?.tiles??[],wireFromTile).filter(Boolean);
const gm=()=>game.user.isGM&&(!game.users.activeGM||game.users.activeGM.id===game.user.id);
function sameLevel(s,w,level){
 const levels=s.tiles.get(w.id)?.levels;
 return !level||!levels||!(levels.size??levels.length)||Array.from(levels).some(l=>(l.id??l)===level);
}
async function place(s,wire,level){
 const [tile]=await s.createEmbeddedDocuments("Tile",[tileData(wire,level)]);
 if(!tile||!wireFromTile(s.tiles.get(tile.id)))throw Error("Tripwire tile was not saved.");
 return tile;
}
async function migrate(s,level){
 const legacy=s.getFlag(ID,KEY);
 if(!gm()||!Array.isArray(legacy)||!legacy.length)return;
 for(const w of legacy)if(!wires(s).some(x=>x.source===w.id))await place(s,w,level);
 await s.unsetFlag(ID,KEY);
}
const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const units=s=>s.grid.distance/s.grid.size;
const center=(t,p=t)=>({x:p.x+t.width*t.parent.grid.size/2,y:p.y+t.height*t.parent.grid.size/2});
function owners(t){
 const users=game.users.filter(u=>!u.isGM&&t.actor?.testUserPermission(u,"OWNER"));
 const assigned=users.filter(u=>u.character?.id===t.actor.id);
 return (assigned.length?assigned:users).map(u=>u.id);
}
const pc=t=>t.actor?.type==="character";
const visible=w=>game.user.isGM||(w.state==="armed"&&w.seen.includes(game.user.id));
const inReach=(t,w)=>distance(center(t),w.a,w.a)*units(t.parent)<=5+1e-6;
const tools=a=>a.items.some(i=>i.type==="tool"&&(i.system.type?.baseItem==="thief"||/thieves['\u2019]? tools/i.test(i.name)));
const dispel=i=>i.type==="spell"&&(i.system.identifier==="dispel-magic"||/^dispel magic$/i.test(i.name));
const report=e=>{console.error(ID,"Tripwire",e);ui.notifications.error(e.message);};
let chain=Promise.resolve();
function change(s,fn){
 chain=chain.then(async()=>{
  if(!gm())return;
  const before=wires(s),list=structuredClone(before),alerts=[];
  if(!fn(list,alerts))return;
  const updates=[],removed=[];
  for(const old of before){
   const next=list.find(x=>x.id===old.id);
   if(!next){removed.push(old.id);continue;}
   if(JSON.stringify(old)===JSON.stringify(next))continue;
   const {id,a,b,...config}=next;
   updates.push({_id:id,name:next.name,["flags."+ID+".tripwire"]:config});
  }
  if(updates.length)await s.updateEmbeddedDocuments("Tile",updates);
  if(removed.length)await s.deleteEmbeddedDocuments("Tile",removed);
  for(const text of alerts)await ChatMessage.create({content:"<strong>Tripwire</strong> &mdash; "+esc(text),whisper:ChatMessage.getWhisperRecipients("GM").map(u=>u.id)});
 }).catch(report);
 return chain;
}
function reveal(w,ids){
 const next=[...new Set([...w.seen,...ids])];
 if(next.length===w.seen.length)return false;
 w.seen=next;return true;
}
function checkMovement(t,m){
 const s=t.parent;
 if(!gm()||!pc(t)||!wires(s).length)return;
 const points=[m?.origin,...(m?.passed?.waypoints??[]),...(m?.pending?.waypoints??[]),m?.destination??t]
  .filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)).map(p=>center(t,p));
 const path=m?.method==="teleport"?[points.at(-1)]:points;
 const ids=owners(t),skill=t.actor.system.skills?.prc;
 const passive=skill?.passive?.value??skill?.passive??(Number.isFinite(skill?.total)?10+skill.total:undefined);
 return change(s,(list,alerts)=>{
  let dirty=false;
  for(const w of list){
   if(w.state!=="armed"||!sameLevel(s,w,t.level?.id??t.level))continue;
   const result=inspectPath(w,path,units(s),passive);
   if(result==="triggered"){
    w.state=result;dirty=true;alerts.push(t.name+" triggered "+w.name+" on "+s.name+".");
    ui.notifications.warn(alerts.at(-1));
   }else if(result==="found"&&reveal(w,ids)){
    dirty=true;ui.notifications.info(t.name+" spotted "+w.name+" (passive Perception).");
   }
  }
  return dirty;
 });
}
function scan(s){
 if(gm()&&wires(s).length)for(const t of s.tokens)checkMovement(t);
}
function rolled(msg){
 if(!gm())return;
 const attempt=msg.getFlag(ID,"tripwireAttempt"),skill=msg.system?.skill??msg.flags?.dnd5e?.roll?.skillId;
 if(!attempt&&!["prc","inv"].includes(skill))return;
 const user=msg.author,s=game.scenes.get(attempt?.scene??msg.speaker.scene??user?.viewedScene??canvas.scene?.id);
 if(!user||!s||!wires(s).length)return;
 const candidates=s.tokens.filter(t=>t.actor?.id===msg.speaker.actor);
 const t=s.tokens.get(attempt?.token??msg.speaker.token)??(candidates.length===1?candidates[0]:null);
 if(!t||!pc(t)||(msg.speaker.actor&&t.actor.id!==msg.speaker.actor)||!t.actor.testUserPermission(user,"OWNER"))return;
 const total=msg.rolls?.[0]?.total,p=center(t),ids=owners(t);
 if(!Number.isFinite(total))return;
 change(s,(list,alerts)=>{
  let dirty=false;
  for(const w of list){
   if(w.state!=="armed"||!sameLevel(s,w,t.level?.id??t.level))continue;
   if(!attempt){
    if(detects(w,p,units(s),skill,total)&&reveal(w,ids)){
     dirty=true;ui.notifications.info(t.name+" spotted "+w.name+" ("+total+").");
    }
    continue;
   }
   if(w.id!==attempt.id||(!user.isGM&&!w.seen.includes(user.id))||!inReach(t,w))continue;
   const {method}=attempt,ability=msg.system.ability;
   if(method==="tools"&&(msg.system.tool!=="thief"||ability!=="dex"||!tools(t.actor)))continue;
   if(method==="arcana"&&(skill!=="arc"||ability!=="int"))continue;
   if(method==="dispel"&&(!t.actor.items.some(dispel)||ability!==t.actor.spellcastingAbility))continue;
   const result=outcome(w,method,total);
   if(!result)continue;
   if(result!=="failed")w.state=result;
   alerts.push(t.name+" attempted "+w.name+" ("+total+") - "+result+".");
   dirty=true;
  }
  return dirty;
 });
}
const dialog=(title,content,buttons,render)=>foundry.applications.api.DialogV2.wait({
 window:{title},position:{width:460},content,...(render?{render}:{}),buttons:[...buttons,{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null
});
async function playCue(path){
 const src=safeShopAudioPath(path);
 if(!src)return;
 try{
  await foundry.audio.AudioHelper.play({src,autoplay:true,volume:0.7,loop:false},false);
 }catch(error){
  console.warn(ID,"Tripwire audio",error);
  if(game.user.isGM)ui.notifications.warn("Could not play tripwire sound. Check the audio file.");
 }
}
function bindSound(_event,app){
 const root=app.element,input=root.querySelector('input[name="sound"]');
 root.querySelector("[data-browse-sound]").onclick=()=>{
  new foundry.applications.apps.FilePicker.implementation({
   type:"audio",current:input.value,callback:path=>{input.value=path;}
  }).render(true);
 };
 root.querySelector("[data-preview-sound]").onclick=()=>playCue(input.value);
}
async function attempt(w){
 const tokens=canvas.tokens.controlled.filter(o=>o.actor?.isOwner&&pc(o.document));
 if(tokens.length!==1)return ui.notifications.warn("Select one player character.");
 const t=tokens[0].document,a=t.actor;
 if(!inReach(t,w))return ui.notifications.warn("Move within 5 ft of the anchor.");
 if(!game.users.activeGM)return ui.notifications.warn("A GM must be online.");
 const spell=a.items.find(dispel);
 const method=await dialog(w.magic?"Magical tripwire":"Mechanical tripwire",
  "<p>"+esc(t.name)+" &mdash; Disarm at the anchor?</p>",w.magic?
  [{action:"arcana",label:"Intelligence (Arcana)"},...(spell?[{action:"dispel",label:"Cast Dispel Magic"}]:[])]:
  [{action:"tools",label:"Dexterity (Thieves' Tools)"}]);
 if(!method||!inReach(t,w)||!wires(t.parent).some(x=>x.id===w.id&&x.state==="armed"&&visible(x)))return;
 const data={speaker:ChatMessage.getSpeaker({token:t,actor:a}),flags:{[ID]:{tripwireAttempt:{scene:t.parent.id,token:t.id,id:w.id,method}}}};
 const config={options:{chooseAbility:false}};
 if(method==="tools"){
  if(!tools(a))return ui.notifications.warn("Thieves' tools are required.");
  return a.rollToolCheck({tool:"thief",ability:"dex"},config,{data});
 }
 if(method==="arcana")return a.rollSkill({skill:"arc",ability:"int"},config,{data});
 if(method==="dispel"&&spell){
  const ability=a.spellcastingAbility;
  if(!ability)return ui.notifications.warn("Set a spellcasting ability first.");
  if(!spell.system.activities?.some(activity=>activity.canUse))return ui.notifications.warn("No usable Dispel Magic activity.");
  if(!await spell.use())return;
  data.flavor="Dispel Magic - Tripwire";
  return a.rollAbilityCheck({ability},{configure:false},{data});
 }
}

let layer,frame,drawing;
function paint(){
 layer?.remove();layer=null;
 if(!canvas.ready)return;
 const list=wires(canvas.scene).filter(w=>visible(w)&&sameLevel(canvas.scene,w,canvas.level?.id));
 if(drawing?.a)list.push(drawing);
 if(!list.length)return;
 layer=document.createElementNS("http://www.w3.org/2000/svg","svg");
 layer.style.cssText="position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:50;overflow:hidden";
 document.body.append(layer);
 for(const w of list){
  const a=mapToClient(canvas,w.a),b=mapToClient(canvas,w.b);
  if(!a||!b)continue;
  const color=w.state==="disarmed"?"#70d7b3":w.state==="triggered"?"#ff6856":"#ffcc52";
  const group=document.createElementNS(layer.namespaceURI,"g");
  const line='x1="'+a.x+'" y1="'+a.y+'" x2="'+b.x+'" y2="'+b.y+'"';
  group.innerHTML='<line '+line+' stroke="#101923" stroke-width="5"/><line '+line+' stroke="#b9c9d1" stroke-width="2.5"/><line '+line+' stroke="#52616d" stroke-width="2" stroke-dasharray="3 5"/>'+
   '<circle cx="'+b.x+'" cy="'+b.y+'" r="4" fill="#8796a3" stroke="#111"/>'+
   '<g transform="translate('+((a.x+b.x)/2)+' '+((a.y+b.y)/2)+')"><path d="M0 -14L14 10H-14Z" fill="'+color+'" stroke="#101923" stroke-width="2"/><path d="M0 -6V2M0 4V7" stroke="#101923" stroke-width="3"/></g>'+
   '<g transform="translate('+a.x+' '+a.y+')"><rect x="-16" y="-16" width="32" height="32" rx="5" fill="#132739" stroke="'+color+'" stroke-width="2"/>'+
   '<g fill="'+color+'">'+Array.from({length:8},(_,i)=>'<rect x="-2" y="-12" width="4" height="6" transform="rotate('+i*45+')"/>').join("")+
   '<circle r="9"/></g><circle r="4" fill="#132739"/></g>';
  if(w!==drawing&&!drawing){
   const anchor=group.lastElementChild;
   anchor.style.cssText="pointer-events:all;cursor:pointer";
   const title=document.createElementNS(layer.namespaceURI,"title");
   title.textContent=game.user.isGM?w.name+" - "+w.state:"Disarm tripwire";
   anchor.append(title);
   anchor.addEventListener("click",e=>{e.stopPropagation();(game.user.isGM?edit(canvas.scene,w):attempt(w)).catch(report);});
  }
  layer.append(group);
 }
}
function redraw(){
 if(!frame)frame=requestAnimationFrame(()=>{frame=null;paint();});
}
function draw(s,settings){
 drawing?.stop();
 const cover=document.createElement("div"),abort=new AbortController();
 cover.style.cssText="position:fixed;inset:0;cursor:crosshair;z-index:99999;touch-action:none";
 document.body.append(cover);
 function stop(){abort.abort();cover.remove();drawing=null;redraw();}
 drawing={stop};
 const pos=e=>clientToMap(canvas,{x:e.clientX,y:e.clientY},canvasView(canvas));
 window.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();stop();}},{signal:abort.signal,capture:true});
 cover.oncontextmenu=e=>{e.preventDefault();stop();};
 cover.onpointermove=e=>{if(drawing?.a){drawing.b=pos(e)??drawing.b;redraw();}};
 function finish(b){
  const a=drawing.a;
  if(!b||Math.hypot(b.x-a.x,b.y-a.y)<5)return;
  stop();
  const wire={...settings,a,b,id:foundry.utils.randomID(),state:"armed",seen:[]};
  place(s,wire,canvas.level).then(()=>{
   ui.notifications.info(wire.name+" placed. Click the gearbox to edit.");
   if(canvas.scene===s)refresh(s,false);
   scan(s);
  }).catch(report);
 }
 cover.onpointerdown=e=>{
  if(e.button!==0)return;
  if(drawing.a)return finish(pos(e));
  drawing.a=drawing.b=pos(e);
 };
 cover.onpointerup=e=>{if(e.button===0&&drawing?.a)finish(pos(e));};
 ui.notifications.info("Click the anchor, then the far end, or drag between them. Esc cancels.");
}
async function edit(s,w){
 const v=w??{name:"Tripwire "+(wires(s).length+1),passiveRange:15,activeRange:15,passiveDC:15,activeDC:15,disarmDC:15,dispelDC:15,sound:CONFIG.sounds?.notification??""};
 const field=(label,html)=>'<div class="form-group"><label>'+label+'</label>'+html+'</div>';
 const number=(label,key)=>field(label,'<input type="number" required min="0" name="'+key+'" value="'+v[key]+'">');
 const content=field("Name",'<input name="label" required maxlength="70" value="'+esc(v.name)+'">')+
  field("Type",'<select name="kind"><option value="mechanical">Mechanical</option><option value="magic" '+(v.magic?"selected":"")+'>Magical</option></select>')+
  number("Passive range (ft)","passiveRange")+number("Passive Perception DC","passiveDC")+
  number("Active range (ft)","activeRange")+number("Perception / Investigation DC","activeDC")+
  number("Disarm DC","disarmDC")+number("Dispel Magic DC","dispelDC")+
  field("Trigger on failed attempt",'<input type="checkbox" name="onFail" '+(v.onFail?"checked":"")+'>')+
  field("Reveal &amp; trigger sound",'<div class="form-fields"><input type="text" name="sound" value="'+esc(v.sound??"")+'" placeholder="Silent"><button type="button" data-browse-sound title="Browse audio"><i class="fas fa-folder-open"></i></button><button type="button" data-preview-sound title="Preview sound"><i class="fas fa-play"></i></button></div>');
 const result=await dialog("Tripwire"+(w?" - "+w.state:""),content,[
  {action:"save",label:w?"Save":"Draw Tripwire",callback:(_e,b)=>{
   const f=new FormData(b.form),settings={name:f.get("label").trim()||"Tripwire",magic:f.get("kind")==="magic",onFail:f.has("onFail"),sound:safeShopAudioPath(b.form.elements.sound.value)};
   for(const k of ["passiveRange","activeRange","passiveDC","activeDC","disarmDC","dispelDC"])settings[k]=Number(f.get(k));
   return settings;
  }},...(w?[{action:"reset",label:"Rearm & Hide"},{action:"delete",label:"Delete"}]:[])],bindSound);
 if(!result||s!==canvas.scene)return;
 if(!w)return draw(s,result);
 if(result==="delete"&&!await foundry.applications.api.DialogV2.confirm({window:{title:"Delete tripwire"},content:"<p>Remove "+esc(w.name)+"?</p>",rejectClose:false}))return;
 await change(s,list=>{
  const i=list.findIndex(x=>x.id===w.id);
  if(i<0)return false;
  if(result==="delete")list.splice(i,1);
  else Object.assign(list[i],result==="reset"?{state:"armed",seen:[]}:result);
  return true;
 });
 scan(s);
}
export async function configureTraps(){
 if(!gm()||!canvas.ready)return ui.notifications.warn("Open a scene as the active GM.");
 const s=canvas.scene,list=wires(s);
 if(!list.length)return edit(s);
 const id=await dialog("Configure Traps",'<select name="trap">'+list.map(w=>'<option value="'+w.id+'">'+esc(w.name)+" - "+w.state+'</option>').join("")+'</select>',[
  {action:"new",label:"New Tripwire"},{action:"edit",label:"Edit Selected",callback:(_e,b)=>b.form.elements.trap.value}]);
 if(id&&canvas.scene===s)return edit(s,list.find(w=>w.id===id));
}

let known=new Set(),armed=new Set();
function refresh(s,notify){
 const here=wires(s).filter(w=>sameLevel(s,w,canvas.level?.id));
 const found=here.filter(visible);
 const triggered=here.filter(w=>w.state==="triggered"&&armed.has(w.id));
 armed=new Set(here.filter(w=>w.state==="armed").map(w=>w.id));
 redraw();
 if(notify)for(const w of triggered)void playCue(w.sound);
 if(notify&&!game.user.isGM)for(const w of found)if(!known.has(w.id)){
  ui.notifications.warn("Tripwire detected!");
  void playCue(w.sound);
 }
 known=new Set(found.map(w=>w.id));
}
const positions=new WeakMap();
function remember(t){positions.set(t,{x:t.x,y:t.y});}
Hooks.on("canvasReady",()=>{
 const s=canvas.scene;
 for(const t of s.tokens)remember(t);
 refresh(s,false);
 migrate(s,canvas.level).catch(report).finally(()=>{
  if(canvas.scene===s){refresh(s,false);scan(s);}
 });
});
Hooks.on("canvasTearDown",()=>{drawing?.stop();cancelAnimationFrame(frame);frame=null;layer?.remove();layer=null;known.clear();armed.clear();});
Hooks.on("canvasPan",()=>{if(layer||drawing)redraw();});
for(const hook of ["createTile","updateTile","deleteTile"])Hooks.on(hook,tile=>{
 if(tile.parent===canvas.scene&&tile.flags?.[ID]?.tripwire)refresh(tile.parent,true);
});
const moved=new WeakMap();
Hooks.on("moveToken",(t,m)=>{
 remember(t);moved.delete(t);
 return checkMovement(t,m);
});
Hooks.on("updateToken",(t,delta)=>{
 if(!("x" in delta||"y" in delta))return;
 const origin=positions.get(t);
 remember(t);
 if(!gm()||!pc(t)||!wires(t.parent).length)return;
 // Plain document position edits can bypass the movement workflow.
 const fallback={origin,destination:positions.get(t)};
 moved.set(t,fallback);
 setTimeout(()=>{if(moved.get(t)===fallback){moved.delete(t);checkMovement(t,fallback);}},100);
});
Hooks.on("createToken",t=>{remember(t);return checkMovement(t);});
Hooks.on("createChatMessage",rolled);
Hooks.on("updateChatMessage",(msg,delta)=>{if(delta.rolls&&!msg.getFlag(ID,"tripwireAttempt"))rolled(msg);});
