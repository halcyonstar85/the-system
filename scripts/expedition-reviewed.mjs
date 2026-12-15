// Reviewed adventure plans: premise -> objective -> physical locations -> threat.
const R=(name,text,gm,actions,features="")=>({name,text,gm,actions,features});
const M=(room,kind,name,notes)=>({room,kind,name,notes});
const O=(id,text)=>({id,text});
const site={cavern:"an abandoned underground excavation",forest:"an abandoned woodland outpost",swamp:"an abandoned marsh causeway station",ruins:"a ruined fortified waystation"};
export const REVIEWED={
hold:{
 title:"Hold the Crossing",mission:"defense",bossAt:3,layout:3,guardAt:4,resources:[2,5],npc:false,threat:"predator",
 premise:"A violet crystal beneath this abandoned waystation has fractured and is leaking energy that attracts dangerous creatures. Royal Scouts deployed a portable S.I.D.E. stabilizer beside the portal, but withdrew when a creature attacked it. The stabilizer must run for thirty uninterrupted minutes to drain the crystal into the System. The party may eliminate the threat before activating it, or defend the device while it runs.",
 brief:"Royal Scouts abandoned a portable stabilizer beside the portal after a creature attacked them. Restart it and protect it for thirty minutes while the System drains the fractured crystal. You may clear the threat first or defend the device during operation.",
 objectives:[O("start","Activate the portable stabilizer beside the portal."),O("resolve","Keep the stabilizer operating for three uninterrupted Dungeon Turns and confirm the crystal is drained.")],
 rooms:[
 R("Abandoned scout station","Beyond the portal sits a brass cage on a bent metal tripod. Inside it is a head-sized blue crystal. Deep gouges score the ground around it. A discarded scout's satchel contains a note: 'Restart the stabilizer. It needs thirty uninterrupted minutes. The creature came as soon as we switched it on.'","This is the device the party must defend. It drains the fractured crystal in Room 4 remotely. It is currently off. The attack route is the passage to Room 3.","Activate it with no check when ready using Start Defense in the tracker. Device AC 15, 15 HP; an adjacent creature can attack it instead of a character. If destroyed, stop/reset the countdown. Two DC {dc} Arcana or tool successes, each costing one turn, repair it to 15 HP. Restart afterward.","Tripod stabilizer, power switch, scout note, claw marks."),
 R("Scout supply shelter","A sagging canvas cover shelters short boards, iron stakes, rope and a half-empty toolbox. A tag reads 'Emergency barricade kit.'","The scouts left the materials for defending the station against creatures approaching through Room 3. No puzzle is required.","One character can spend a turn making a 10-foot barricade across the Room 1–3 passage. It grants half cover, is difficult terrain to cross, and has AC 12 and 15 HP. Alternatively use the supplies for a diversion or other preparation.","Boards, stakes, rope, tools."),
 R("Creature approach","A well-worn trail crosses the middle of the site. Fresh gouges match those around the tripod, and a trail of displaced debris leads toward the scout station.","{boss} starts here and is attracted to the stabilizer when it is switched on. Check its live location before narrating its presence.","Survival DC {dc} identifies the route toward Room 1. The party can hunt the creature before activation, prepare an ambush, or hold the choke point. Once activated, the tracker proposes movement toward Room 1 on defense turns.","Tracks, approach to the stabilizer."),
 R("Fractured crystal","A jagged violet crystal protrudes from a cracked stone base. Thin strands of light seep from the fracture and disappear into the air. Tracks cluster around the base.","This crystal is the anomaly. It is leaking the energy that attracts the creatures. The portable stabilizer is designed to drain it remotely.","Arcana DC {dc} confirms the connection to the tripod. Smashing the crystal risks releasing its remaining energy and does not grant automatic clearance. If any supporting creatures are present, they can be dealt with before activation.","Fractured violet crystal, cracked base."),
 R("Emergency shelter","A sheltered recess contains an abandoned blanket, empty waterskins and a scratched arrow pointing back toward the scout station.","The scouts used this place while withdrawing. This is an optional fallback position, not another defense objective.","Regroup or treat injuries here if the area is clear. Abandoning the tripod while enemies remain may allow them to reach it. Clearance requires three uninterrupted operating turns and GM confirmation.","Sheltered rest area, optional resources.")
 ],markers:[M(1,"objective","Portable stabilizer","Activate and defend for three uninterrupted turns. AC 15, 15 HP."),M(2,"loot","Barricade kit","Boards, stakes, rope and tools."),M(4,"objective","Fractured violet crystal","The actual anomaly; drained remotely by the stabilizer."),M(5,"safe","Fallback shelter","Not automatically safe if creatures enter.")],reward:"Hazard compensation; bonus if the stabilizer completes without damage.",behavior:"Drawn to the energy leak. After activation, approaches the stabilizer and attacks it if able.",defense:{room:1,turns:3}
},
wounded:{
 title:"Mercy for the Wounded",mission:"hunt",bossAt:4,layout:1,guardAt:null,resources:[2,5],npc:false,threat:"animal",
 premise:"A shard from a fractured anomaly embedded itself in a local creature. It siphons energy through the living host, causing pain and violent behavior. Removing the shard or killing the host ends the leak; the System needs the shard to absorb its stored energy. No other creature is responsible.",
 brief:"Locate the wounded animal carrying an unstable crystal shard. Remove the shard if possible, kill the creature if necessary, and recover the shard for the System.",
 objectives:[O("resolve","Remove and recover the embedded shard, either from the living creature or after defeating it.")],
 rooms:[
 R("Blood-stained arrival","Droplets of blood glow faintly blue along a trail. Long scratches interrupt the bloodstains where something dragged itself forward.","The blood carries energy from the shard; the injured creature caused the trail.","Medicine or Survival DC {dc} identifies a bleeding wound and direction of travel."),
 R("Abandoned resting place","Flattened debris and dried blood fill a sheltered hollow. Clear splinters glitter among deep scratches.","The creature rested here and tried to scrape out the shard.","Examining a splinter reveals the same blue pulse. Optional gathering nodes are separate from the evidence."),
 R("Fractured crystal bed","A fist-sized cavity in a blue crystal formation is surrounded by sharp fragments.","The creature was impaled by the missing crystal when the anomaly formed.","Arcana DC {dc} identifies the crystal as the source of the injury and leak. Prepare a restraint, distraction or treatment."),
 R("Wounded creature's shelter","Deep scratches and bloodstains converge on a protected recess.","{boss} starts here but may roam. Describe the injury using its actual anatomy only if present.","A calm or restrained creature permits Medicine DC {dc} to remove the shard. Failure provokes a reaction; retry if safe. Defeating the host permits recovery without a check. Submit the shard."),
 R("Medical cache","A weatherproof bundle contains bandages, clean cloth and small metal implements.","The scouts left treatment supplies when they withdrew.","Recover supplies if useful. No additional mandatory encounter.")
 ],markers:[M(3,"objective","Fractured crystal bed","Identifies the missing shard."),M(4,"objective","Shard recovery","Shard remains with the apex until removed."),M(5,"loot","Medical supplies","Bandages and ordinary instruments.")],reward:"Recovery pay; preservation bonus if the creature survives.",behavior:"Wounded, defensive; seeks shelter and reacts to threats."
},
anchors:{
 title:"Three Broken Anchors",mission:"containment",bossAt:4,layout:3,guardAt:null,resources:[2,5],npc:false,threat:"predator",puzzle:{at:2,type:"circuit",name:"First anchor circuit"},
 premise:"A local ward was built to hold a magical fissure shut. An anomaly damaged three anchor stones and widened the opening. Restoring any two anchors narrows the fissure enough for the System to absorb the energy; restoring all three preserves the ward permanently. A creature has been drawn to the exposed energy.",
 brief:"Restore at least two of the three ward anchors, then return to the fissure and authorize the System to absorb its energy. Repairing the third anchor is optional.",
 objectives:[O("resolve","Restore at least two anchors and authorize closure at the fissure.")],
 rooms:[
 R("Fractured ward","Light bends above a carved stone ring. Three glowing lines lead toward separate chambers, each ending in a flickering symbol.","The ring is the closure point. Two working anchors are sufficient.","Explore the anchors in any order. Return here after two are restored and authorize closure without another check."),
 R("Broken circuit anchor","A cracked blue crystal sits in a brass frame. Three metal strips lie loose in channels leading to its base.","Anchor A is disconnected.","Solve the circuit or make two DC {dc} Arcana or tool checks, one per turn. Success produces a steady glow. Record Anchor A."),
 R("Dislodged anchor","A heavy carved stone lies beside a matching socket. A scrape shows where it slid out.","Anchor B is intact but misaligned.","Athletics DC {dc}, or spend two turns with rope and leverage. Record Anchor B."),
 R("Resonating anchor","A brass cage vibrates around a glowing crystal. Tracks cluster around it.","{boss} starts here because the crystal attracts it.","Distract or defeat the creature if present, then tighten the cage over one turn. Record Anchor C."),
 R("Maintenance shelter","A charcoal sketch shows the ward ring and three anchor symbols. Lines connect each pair.","The sketch confirms that two anchors permit closure and all three preserve the ward.","Provide the clue without a check. Grant the preservation bonus for all three.")
 ],markers:[M(1,"objective","Fissure","Authorize closure after two anchors."),M(2,"objective","Anchor A","Circuit repair."),M(3,"objective","Anchor B","Reposition stone."),M(4,"objective","Anchor C","Tighten cage.")],reward:"Closure pay and enchanting reagents; bonus for all three anchors.",behavior:"Attracted to anchor energy; investigates disturbances."
},
cargo:{
 title:"The Missing Survey Core",mission:"recovery",bossAt:4,layout:1,guardAt:null,resources:[2,5],npc:false,threat:"predator",
 premise:"Royal Scouts recovered a recording crystal carrying a survey of the anomaly, but its copper collar started emitting a pulse that attracted a hostile creature. They abandoned their load and withdrew. Switching off the collar breaks the anomalous connection; destroying the crystal loses valuable evidence.",
 brief:"Find the Royal Scouts' recording crystal in case R-17, disable its copper collar, and return it intact to S.I.D.E.",
 objectives:[O("resolve","Recover recording crystal R-17 intact and disable its anomalous pulse.")],
 rooms:[
 R("Abandoned load","A tipped carrying frame lies beside a torn red strap. A note reads 'Survey core in case R-17. Do not smash. Switch off collar.'","The scouts abandoned their gear when attacked.","The note identifies the exact item and how to handle it. Follow the tracks."),
 R("Discarded freight","Open crates surround a sealed box labeled R-04. Loose survey equipment lies nearby.","This is ordinary cargo, not the core.","Open R-04 normally to recover a manifest confirming R-17 and the collar instruction."),
 R("Scout hideout","A blanket conceals a small pack and a folded route sketch with a red mark at a collection station.","The scouts left a route to the missing core.","Read the sketch; no roll required."),
 R("Lost collection station","A reinforced case marked R-17 emits a blue flicker and a repeating tone through its lid.","{boss} begins near the pulse but can roam.","Open the ordinary latch and switch off the collar. The pulse ceases and the System drains the leak. Divert or fight the creature only if needed; keep the core intact."),
 R("Packing cache","A sheltered shelf holds spare padding and a carrying strap.","Supplies for protecting the fragile recording crystal.","Pack the crystal and return it. No further lock or encounter is required.")
 ],markers:[M(4,"objective","Recording crystal R-17","Open latch, switch off collar and recover intact."),M(5,"loot","Packing supplies","Padding and straps.")],reward:"Recovery pay; ordinary scout gear as approved salvage.",behavior:"Investigates the recording pulse and loud disturbances."
},
evacuation:{
 title:"No One Left Behind",mission:"rescue",bossAt:4,layout:1,guardAt:null,resources:[3,5],npc:true,threat:"predator",
 premise:"Three local travelers sheltered at the old station after a cracked stone lantern released energy that attracted a hostile creature. {person} is protecting two relatives, one with a sprained ankle. S.I.D.E. authorizes emergency evacuation through the portal. Removing the lantern crystal ends the energy leak.",
 brief:"Locate three stranded locals, including one injured survivor. Disable the lantern attracting the creature and escort all three back through the portal.",
 objectives:[O("resolve","Disable the fractured lantern and evacuate all three survivors through the portal.")],
 rooms:[
 R("Emergency markings","Red strips of cloth hang from stakes beside the portal. A scratched arrow points toward a shelter, with the words 'Three alive.'","The survivors left these marks before sheltering.","Follow the marks to Room 2. The arrival portal is the evacuation point."),
 R("Family shelter","A low barricade shields a resting area. Someone calls, 'There are three of us. My brother can't walk far. Please don't bring that thing back here.'","{person} protects two relatives; one has a sprained ankle.","A credible plan earns trust. One character can support the injured relative, or two can carry an improvised stretcher."),
 R("Damaged supply path","Broken boards obstruct a narrow route. A coil of rope remains on a sheltered support.","The obstruction slows the injured survivor.","Clear it with Athletics DC {dc} over one turn, or use an actual alternate route. Failure costs time."),
 R("Fractured lantern","A stone lantern has split open, exposing a blue crystal. Tracks converge around its flickering light.","{boss} starts near the lantern because its energy attracts it.","Divert or defeat the creature if necessary. Lift the crystal with tools or thick cloth; the System drains it. The family can be evacuated before or after this."),
 R("Assembly shelter","A sheltered recess has room to set down packs and tend injuries.","Optional regrouping point, not a mandatory destination.","Count the three survivors, escort them through the portal, and confirm the lantern is disabled.")
 ],markers:[M(2,"npc","Three stranded locals","Spokesperson and two relatives; one injured."),M(4,"objective","Fractured lantern","Remove the crystal.")],reward:"Rescue compensation and bonus for all survivors.",behavior:"Drawn to the lantern; reacts to nearby movement."
},
witness:{
 title:"The Contradictory Witness",mission:"investigation",bossAt:4,layout:1,guardAt:null,resources:[3,5],npc:true,threat:"predator",
 premise:"A cracked local mirror projects an image of the station's former walls over the real surroundings. A resident saw a creature apparently pass through solid stone because the projection hid an open doorway. The illusion conceals the creature's approach and makes navigation dangerous. Covering the mirror ends the projection so the System can absorb the energy.",
 brief:"Investigate a report of a creature walking through solid stone. Identify and disable the false image, then verify that the route can be navigated safely.",
 objectives:[O("resolve","Identify the mirror projection and disable the cracked mirror.")],
 rooms:[
 R("Impossible tracks","Fresh tracks lead toward an apparent wall. For a few seconds the surface shimmers, revealing an open passage before the stone image returns.","The image is projected over a real opening; it is not a solid wall.","Touch it or observe one cycle. The illusion is revealed without a check; use an actual map passage."),
 R("Witness refuge","A resident points to a sketch of the doorway. 'It went straight through the stone. I saw it twice.'","{person} is honest but mistaken about the cause.","Ask where and when. The sketch identifies the viewing direction."),
 R("Reflected beam","A faint beam of reflected light crosses the area. A doorway outline appears whenever the light flickers.","The beam connects the projection to the mirror.","Follow the beam or observe one turn. Investigation DC {dc} identifies the connection sooner."),
 R("Cracked mirror","A silvered mirror stands inside a wooden frame. A blue fracture pulses whenever the false wall appears.","{boss} starts near the mirror because its energy attracts it.","Cover the glass with cloth or rotate it away from the doorway; no check if reached safely. The projection ends and the System drains the remaining energy."),
 R("Verification route","The actual surfaces are visible once the flicker ceases.","The missing wall was never solid.","Observe one former projection cycle and confirm the route stays visible.")
 ],markers:[M(2,"npc","Local witness","Saw the projected wall."),M(4,"objective","Cracked mirror","Cover or rotate it.")],reward:"Investigation compensation and mundane local salvage.",behavior:"Uses cover near the mirror; attracted to its energy."
},
toll:{
 title:"The Closed Waystation",mission:"negotiation",bossAt:4,layout:1,guardAt:null,resources:[3,5],npc:true,threat:"predator",
 premise:"A local keeper closed the station after a cracked warning bell began ringing without anyone touching it. Its energy attracts a hostile creature onto the supply path. The keeper refuses to reopen the route until the bell is silenced or a genuinely safe alternative is arranged. The broken crystal clapper is the anomaly.",
 brief:"Speak to the keeper, find out why the supply path is closed, silence the bell attracting the creature, and agree on safe passage.",
 objectives:[O("resolve","Disable the anomalous bell and establish safe passage with the keeper.")],
 rooms:[
 R("Closed approach","A rope barrier crosses the path. A sign reads 'Closed after attacks. Speak to keeper before proceeding.'","The keeper protects travelers rather than extorting them.","Call for the keeper; bypassing the barrier reduces trust but does not lock the adventure."),
 R("Keeper's post","A person sits beside a ledger. 'I won't send another wagon down there until that bell stops ringing.'","{person} needs proof of safety and knows the attacks coincide with the bell.","Ask about the attacks and offer a plan. A credible plan earns permission without a compulsory check."),
 R("Abandoned supply path","A damaged carrying frame lies beside deep tracks. A bronze bell rings intermittently farther ahead.","The tracks support the keeper's account.","Inspect tracks or prepare a diversion. The bell is the destination."),
 R("Broken warning bell","A bronze bell hangs from a stout frame. A cracked blue crystal clapper swings on its own, striking the metal with each pulse.","{boss} starts near the bell because its pulse attracts it.","Wedge cloth between bell and clapper to silence it briefly; remove the crystal clapper to end the leak. Divert or fight the creature if necessary."),
 R("Reopened route","A sheltered junction leads back toward the keeper's post.","The keeper needs evidence that supplies can travel safely.","Return to the keeper and honor the agreement. The System absorbs the clapper's energy when removed.")
 ],markers:[M(2,"npc","Waystation keeper","Negotiate access and safe passage."),M(4,"objective","Broken warning bell","Remove the crystal clapper.")],reward:"Agreed compensation, goodwill and lawful resource access.",behavior:"Drawn to the bell; investigates disturbances."
}
};
const ACTIVE={
 cavern:/spider|centipede|scorpion|cave fisher|carrion crawler|ankheg|bulette|grick|roper|piercer|darkmantle|ooze|pudding|gelatinous cube|rust monster|basilisk|mimic|hook horror|umber hulk|wolf|bat|rat|elemental|animated armor|gargoyle/i,
 forest:/wolf|worg|bear|panther|tiger|lion|spider|owlbear|displacer beast|ankheg|ettercap|boar|hyena|stirge|blight|shambling mound|dragon|manticore|griffon|hippogriff|scorpion|cerberus/i,
 swamp:/crocodile|alligator|constrictor|snake|toad|frog|hydra|troll|lizardfolk|sahuagin|chuul|shambling mound|blight|wight|ghoul|zombie|ooze|pudding|dragon|spider|stirge|cerberus|water weird/i,
 ruins:/skeleton|zombie|ghoul|ghast|wight|specter|ghost|shadow|animated armor|helmed horror|gargoyle|golem|construct|guardian|mimic|rat|spider|hell hound|cerberus|elemental|mephit|basilisk|manticore/i
};
export function suitableThreat(row,biome,mode){
 if(!ACTIVE[biome]?.test(row.name)||/hadrosaur|triceratops|brontosaur|stegosaur|diplodoc|brachiosaur|herbivore|mantrap|swarm|familiar|summoned spirit/i.test(row.name))return false;
 if(mode==="animal")return ["beast","monstrosity"].includes(row.type)&&!/elemental|armor|golem|construct|mimic|ooze|blight|spirit|ghost/i.test(row.name);
 return true;
}
export function reviewedStory(id,biome,avg,apex,person){
 const s=REVIEWED[id];if(!s)throw Error("Scenario is not reviewed.");
 const dc=Math.min(18,11+Math.floor(avg/3)),expand=v=>v.replaceAll("{dc}",String(dc)).replaceAll("{boss}",apex.name).replaceAll("{person}",person);
 const rooms=s.rooms.map((r,i)=>({id:i+1,stage:i+1,name:r.name,text:(i===0?"The portal opens at "+site[biome]+". ":"")+expand(r.text),features:expand(r.features),gm:expand(r.gm),actions:expand(r.actions),guideVersion:2}));
 return {name:s.title,scenarioId:id,reviewed:true,person,dc,brief:"S.I.D.E. dispatch — "+expand(s.brief),overview:expand(s.premise)+"\n\nActual apex: "+apex.name+". "+s.behavior,objectives:s.objectives.map(o=>({...o,text:expand(o.text)})),rewards:s.reward+" Suggested base compensation: "+Math.max(5,avg*10)+" gp per character; GM awards manually.",rooms,bossAt:s.bossAt,bossProfile:{behavior:s.behavior,special:s.behavior},puzzle:s.puzzle??null,reviewMarkers:s.markers.map(m=>({...m,notes:expand(m.notes)})),defense:s.defense?{...s.defense,active:false,progress:0,completed:false}:null};
}
