// One defeat predicate for the encounter log, corpse interactions and vitals.
// The native combatant marker can be set before (or instead of) changing HP.
export function npcDefeated(token,combatant,actor){
 const doc=token?.document??token;
 const a=actor??doc?.actor??combatant?.actor;
 if(a?.type!=="npc")return false;
 const hp=a.system?.attributes?.hp?.value;
 if(hp!=null&&hp!==""&&Number.isFinite(Number(hp))&&Number(hp)<=0)return true;
 const c=combatant??doc?.combatant;
 if(c?.isDefeated||c?.defeated)return true;
 // Foundry's defeated status remains queryable after the encounter is removed.
 const status=globalThis.CONFIG?.specialStatusEffects?.DEFEATED??"dead";
 return !!(doc?.hasStatusEffect?.(status)||a.statuses?.has?.(status));
}

// Foundry v14 determines visibility using the token's own test points,
// elevation, detection modes and current floor. A second flat centre-point
// LOS test can reject tokens that the canvas actually displays.
export function visibleNpcToken(token){
 return !!(token?.document&&!token.document.hidden&&token.visible!==false&&token.isVisible!==false&&token.mesh?.visible!==false&&token.isFilteredOut!==true);
}

// A corpse's chest must be created on its floor, not the GM's/default floor.
export function corpseChestFloor(token){
 const level=typeof token?.level==="string"?token.level:token?.level?.id;
 return {elevation:Number(token?.elevation)||0,...(level?{levels:[level]}:{})};
}

// Resolve the knowledge perspective without exposing another character's log.
export function ownedSceneHuntingActors(rows){
 return [...new Map(Array.from(rows??[]).filter(t=>!t.document?.hidden&&t.actor?.type==="character"&&t.actor.isOwner).map(t=>[t.actor.uuid,t.actor])).values()];
}
export function huntingViewer(user,tokens,controlled){
 const selected=ownedSceneHuntingActors(controlled);
 if(selected.length===1)return selected[0];
 if(user?.isGM)return null;
 const assigned=user?.character;
 if(assigned?.type==="character"&&assigned.isOwner){
  if(!selected.length||selected.some(a=>a.uuid===assigned.uuid))return assigned;
 }
 if(selected.length>1)return null;
 const owned=ownedSceneHuntingActors(tokens);
 return owned.length===1?owned[0]:null;
}

// Expedition placement may inherit Neutral from an imported character prototype.
// Ownership is validated separately by the caller; a display disposition must
// not invalidate an expedition character's ability to search or harvest.
export function corpseParticipantToken(token,actor,scene){
 return !!(token?.actor?.type==="character"&&token.actor.uuid===actor?.uuid&&!token.hidden&&(Number(token.disposition)===1||scene?.getFlag?.("the-system","expeditionJournal")));
}
