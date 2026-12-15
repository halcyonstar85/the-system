// Exploration activity decks: draw without replacement, with a repeat guard across reshuffles.
const GENERAL={
 environment:[
 "A cold draft reveals an air current from a nearby passage. Offer a clue about its direction.",
 "The anomaly flickers; nearby shadows briefly point toward its source. No damage.",
 "A loose object shifts in an adjoining area. Let the party hear it before investigating.",
 "A momentary magical interference distorts sound; whispers carry unusually far this turn.",
 "A patch of unstable footing is visible ahead. Treat it as difficult terrain if traversed.",
 "Conditions improve briefly. Offer the party a chance to move quietly or investigate.",
 "A familiar smell drifts from an unexplored route. Describe a plausible local source.",
 "A faint vibration interrupts concentration. Describe it; no automatic saving throw."
 ],
 omen:[
 "Fresh tracks cross the route. A successful Survival check identifies their direction and relative age.",
 "A distant sound reveals activity in another room; describe its direction if discernible.",
 "Something recently disturbed the surroundings. The party can investigate for one turn.",
 "The System detects a brief anomaly fluctuation. Offer a hint toward a known objective.",
 "An overlooked detail hints at a safer route or useful feature, if one exists.",
 "A sudden silence suggests a change in nearby activity.",
 "A fragment of debris or residue provides a clue about a local inhabitant.",
 "A distant echo is followed by stillness. No encounter occurs."
 ],
 opportunity:[
 "The party finds a moment of relative calm. A lookout can inspect a nearby approach.",
 "A small environmental clue helps explain a previously encountered obstacle.",
 "An accessible vantage point allows a brief look or listen into an adjacent area.",
 "A useful mundane object or feature is noticed; use only something plausible in this room.",
 "A brief lull in anomaly activity allows the party to reassess its route.",
 "A quiet interval offers a chance to organize equipment or compare notes."
 ]};
const BIOME={
 cavern:{environment:["A pebble shower rattles down a nearby wall; warn before anyone enters the unstable area.","A thin seep of water makes one passage slick; mark difficult terrain if relevant.","A mineral seam catches the light; it may reveal the direction of an existing deposit.","A distant hollow boom echoes through the stone, with no immediate damage.","Fungal spores drift through a nearby patch; avoid or investigate the visible cloud.","A narrow air current carries a mineral scent from a deeper passage.","A fragile rock shelf cracks audibly. It is a potential obstacle, not an automatic hit.","A pool rises slightly as water drains from a higher chamber."],omen:["A scrape in stone suggests a creature recently passed.","Scattered shell fragments or disturbed dust hint at an inhabitant.","A fungal patch has been flattened along a possible travel route."]},
 forest:{environment:["Wind moves through the canopy and masks footsteps for a turn.","A fallen branch obstructs a trail; step around it or clear it.","Mist gathers in a shaded clearing, reducing distant visibility.","A bird calls from another part of the forest, then stops.","A patch of wet roots is slippery; warn characters approaching it.","Light breaks through the canopy, revealing a trail feature.","A burst of pollen drifts from flowering growth; it is visible before contact.","A shower of leaves reveals movement in the branches."],omen:["Fresh bark scars suggest territorial activity.","A trail of bent grass points toward another area.","Animals scatter away from a particular direction."]},
 swamp:{environment:["A shallow channel rises; exposed mud becomes difficult terrain.","Bubbles break the surface of still water. They are visible before anyone approaches.","A floating branch drifts across a passage; it may serve as a crossing aid.","Fog thins momentarily, revealing an unfamiliar silhouette of terrain.","A muddy bank slumps nearby; the affected spot is visibly unstable.","A swarm of harmless insects gathers near standing water.","The current changes direction briefly around a submerged obstacle.","A patch of reeds bends against the wind; investigate or avoid."],omen:["Tracks vanish into shallow water.","A wake crosses an otherwise still pool.","Disturbed reeds reveal a recently used route."]},
 ruins:{environment:["Dust falls from a cracked arch. Mark that arch as unstable; only crossing it after the warning risks a collapse.","A loose shutter or metal fitting clatters in a distant room.","A forgotten mechanism clicks once, then stops.","A draft extinguishes an unattended mundane flame if one is present.","A shifting beam reveals faded markings on a wall.","A section of rubble settles; a route becomes easier or harder to traverse at GM discretion.","A faint magical pulse illuminates old inscriptions for a moment.","Water trickles from a cracked ceiling, revealing a drainage channel.","An old door groans on its hinges; investigate if the sound is nearby.","A fragment of masonry drops in an unoccupied area. No automatic damage."],omen:["Old scratch marks suggest a route used by a creature.","A rhythmic metallic sound comes from elsewhere in the ruin.","An inscription or damaged seal hints at the site's former purpose."]}
};
export function eventPool(plan,kind){
 const b=BIOME[String(plan.biome??"").toLowerCase()]??{},custom=plan.activityTables?.[kind]??[];
 const legacy=kind==="environment"?plan.event:kind==="omen"?plan.omen:null;
 return [...new Set([...custom,...(legacy?[legacy]:[]),...(plan.exclusiveActivity?[]:b[kind]??[]),...(plan.exclusiveActivity?[]:GENERAL[kind]??[])].filter(s=>typeof s==="string"&&s.trim()))];
}
export function drawActivity(plan,kind,rng=Math.random){
 const pool=eventPool(plan,kind);if(!pool.length)return "";
 plan.activityDecks??={};plan.recentActivity??=[];
 const recent=plan.recentActivity.slice(0,5);
 let deck=(plan.activityDecks[kind]??[]).filter(s=>pool.includes(s));
 if(!deck.length)deck=[...pool];
 let available=deck.filter(s=>!recent.includes(s));if(!available.length){deck=[...pool];available=deck.filter(s=>!recent.includes(s));}
 const result=(available.length?available:deck)[Math.floor(rng()*(available.length||deck.length))];
 plan.activityDecks[kind]=deck.filter(s=>s!==result);plan.recentActivity=[result,...recent].slice(0,5);
 return result;
}
// Preserve the d6/noise model but give quiet results a chance to yield a positive discovery.
export function activityRoll(noise,rng=Math.random){
 const d=()=>1+Math.floor(rng()*6),a=d(),b=noise==="Loud"?d():null,r=b===null?a:Math.min(a,b);
 return {a,b,r,apex:r===1||noise==="Extreme",kind:r===2?"patrol":r===3?"environment":r===4?"omen":r===5&&rng()<.35?"opportunity":"quiet"};
}
