import {inFolder} from "./dungeon-edit.mjs";
import {roomAtPoint,tokenOrigin} from "./dungeon-turn-rules.mjs";
import {reactionCue} from "./dungeon-tracker-state.mjs";
import {ROLE_FLAG} from "./progression-loot.mjs";

const ID = "the-system";
const esc = value => String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

export function dungeonRoster(scene, plan) {
 const authored = new Map((plan.enemies??[]).filter(e=>!e.liveRoster).map(enemy=>[enemy.tokenId,enemy]));
 const configured = Array.isArray(plan.apexRoster) ? new Map(plan.apexRoster.map(row=>[row.tokenId,row])) : null;
 return [...scene.tokens].flatMap(token=>{
  if (token.actor?.type!=="npc") return [];
  const enemy = authored.get(token.id);
  const entry = configured?.get(token.id)??token.getFlag(ID,"dungeonRoster");
  const authoredRole = enemy?.role==="boss"||token.getFlag(ID,ROLE_FLAG)==="boss" ? "apex" :
   ["normal","minion"].includes(enemy?.role) ? "patrol" : null;
  let role = entry?.role??(configured?null:authoredRole);
  if (!role && enemy?.role!=="npc" && !plan.excludedPatrols?.includes(token.id) && inFolder(token,plan.enemyFolderId)) role="patrol";
  if (!role) return [];
  const point = tokenOrigin(token,plan);
  const roomId = roomAtPoint(plan,point,scene);
  const room = plan.rooms.find(room=>room.id===roomId);
  return [{token,role,roomId,faction:entry?.faction??enemy?.faction??"",room:room?.name,alive:Number(token.actor.system?.attributes?.hp?.value??1)>0,
   elevation:point.elevation,level:point.level??null}];
 });
}

export function encountersInRoom(roster, roomId) {
 return roomId==null ? [] : roster.filter(entry=>entry.alive&&entry.roomId===roomId);
}

export function rosterContacts(roster) {
 const living = roster.filter(row=>row.alive&&row.roomId!=null);
 const meeting = living.filter((row,index)=>row.role==="apex"&&living.some((other,i)=>i!==index&&other.roomId===row.roomId&&
  other.elevation===row.elevation&&other.level===row.level&&
  (other.role==="apex"||row.faction&&other.faction&&row.faction.toLowerCase()!==other.faction.toLowerCase())));
 return [...new Set(meeting.map(row=>row.room))];
}

export function rosterHTML(floors, current) {
 return floors.filter(floor=>floor.roster.length).map(({scene,roster})=>{
  const encounters = rosterContacts(roster);
  return '<section class="ts-exp-roster-floor">'+(scene.id===current&&floors.length===1?"":"<h4>"+esc(scene.name)+"</h4>")+
   (encounters.length?'<p class="ts-exp-contact">Apex contact in '+esc(encounters.join(", "))+'</p>':"")+
   '<ul class="ts-exp-roster">'+roster.map(row=>'<li><span><b>'+esc(row.token.name)+'</b><small>'+
    esc([row.role==="apex"?"Apex":"Patrol",row.faction].filter(Boolean).join(" · "))+'</small></span><span>'+
    esc(!row.alive?"Defeated":row.room??"Outside tracked rooms")+'</span></li>').join("")+'</ul></section>';
 }).join("");
}

export function openingHTML(opening, candidates) {
 if (!opening) return "";
 const title = opening.roll===null ? "Sheltered turn" : opening.encounter ? "Random encounter" : "No encounter";
 const line = opening.encounter ?
  esc("Suggested starting separation: "+opening.distance+" ft if space allows · "+"Suggested reaction: "+reactionCue(opening.reaction)+" ("+opening.reaction+")") :
  opening.roll===null ? "" : "d8 · "+esc(opening.roll);
 return '<div class="ts-exp-event '+(opening.encounter?"threat":"")+'"><div class="ts-exp-event-head"><strong>'+title+'</strong>'+
  (opening.encounter?'<small>d8 · 1</small>':"")+'</div>'+
  (line?'<p>'+line+'</p>':"")+
  (opening.encounter&&opening.result?'<p>'+esc(opening.result)+'</p>':"")+
  (opening.encounter?'<p>'+esc(candidates.length?"In the area: "+candidates.map(row=>row.token.name).join(", "):"Use the room or your encounter table.")+'</p>'+
   '<small>This distance is for staging the encounter. Patrols move separately at turn end.</small>':"")+'</div>';
}
