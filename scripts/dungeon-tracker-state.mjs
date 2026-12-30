const ID = "the-system";
const FLAG = "expedition";
const CLOCK = "dungeonClock";

export const DUNGEON_TYPES = [
 ["dungeon", "Dungeon"],
 ["raid", "Raid Portal"],
 ["conflict", "Conflict Zone"]
];

export function dungeonRoot(journal) {
 const plan = journal?.getFlag(ID,FLAG);
 if (!plan) return null;
 const root = plan.dungeonRootId && game.journal.get(plan.dungeonRootId);
 return root?.getFlag(ID,FLAG) ? root : journal;
}

export function dungeonMembers(journal) {
 const root = dungeonRoot(journal);
 if (!root) return [];
 return [root, ...[...game.journal].filter(entry => entry.id !== root.id &&
  entry.getFlag(ID,FLAG)?.dungeonRootId === root.id)];
}

export function dungeonPlanForJournal(journal) {
 const plan = journal?.getFlag(ID,FLAG);
 if (!plan) return null;
 const root = dungeonRoot(journal);
 const shared = root?.getFlag(ID,CLOCK);
 if (!shared) return plan;
 const configuration = root.getFlag(ID,FLAG);
 return {...plan, ...shared, name:configuration.name, dungeonType:configuration.dungeonType,
  tracker:{...plan.tracker,...Object.fromEntries(
   ["manualTurns","confirmUnready","holdRooms","worldClock","marchingOrder","pace"].filter(key=>Object.hasOwn(configuration.tracker??{},key))
    .map(key=>[key,configuration.tracker[key]])
  )}};
}

export const dungeonUsesEncounterCheck = plan => !plan.tracker?.manualTurns &&
 (plan.manualMap || plan.checkProcedure === true || plan.imported && !plan.defense);

export function checkDungeonEncounter({skip = false, die = sides => 1+Math.floor(Math.random()*sides)} = {}) {
 if (skip) return {roll:null, encounter:false, distance:null, reaction:null};
 const roll = die(8);
 if (roll !== 1) return {roll, encounter:false, distance:null, reaction:null};
 const distance = (die(6)+die(6))*10;
 const reaction = die(6)+die(6);
 return {roll, encounter:true, distance, reaction};
}

export function reactionCue(result) {
 if (result <= 3) return "Aggressive";
 if (result <= 5) return "Hostile";
 if (result <= 8) return "Wary";
 if (result <= 10) return "Indifferent";
 return "Friendly";
}

export const effectTurnsLeft = (effect, turn) => Math.max(0,effect.ends-turn);

const clockState = plan => ({
 turn:plan.turn??0, effects:plan.effects??[], opening:plan.opening??null, lastActivity:plan.lastActivity??null, log:plan.log??[]
});

export async function saveDungeonClock(journal, clock) {
 const root = dungeonRoot(journal);
 if (root.getFlag(ID,CLOCK)) await root.setFlag(ID,CLOCK,{...clockState(dungeonPlanForJournal(root)),...clock});
 else await journal.update(Object.fromEntries(Object.entries(clock).map(([key,value])=>["flags."+ID+"."+FLAG+"."+key,value])));
}

export async function writeDungeonTurn(journal, plan) {
 const root = dungeonRoot(journal);
 if (!root.getFlag(ID,CLOCK)) {
  await journal.setFlag(ID,FLAG,plan);
  return;
 }
 // Room choices and clearance are local to the floor. The turn and log have one writer.
 const {turn,effects,opening,lastActivity,log,...local} = plan;
 await journal.setFlag(ID,FLAG,local);
 await saveDungeonClock(journal,clockState({turn,effects,opening,lastActivity,log}));
}

export async function linkDungeonScene(journal, other) {
 const root = dungeonRoot(journal);
 const plan = other?.getFlag(ID,FLAG);
 if (!root || !plan || root.id === other.id || plan.dungeonRootId || other.getFlag(ID,CLOCK) || plan.nextJournalId || plan.previousJournalId) {
  throw Error("Choose a scene outside any existing linked dungeon or chapter.");
 }
 if (!root.getFlag(ID,CLOCK)) await root.setFlag(ID,CLOCK,clockState(root.getFlag(ID,FLAG)));
 await other.update({["flags."+ID+"."+FLAG+".dungeonRootId"]:root.id});
}

export function dungeonCamp(plan, roomId) {
 if (roomId == null) return null;
 const room = plan.rooms.find(row=>row.id===roomId);
 if (!room?.safe && !plan.markers?.some(marker=>marker.room===roomId&&marker.kind==="safe")) return null;
 return {room, secured:plan.camps?.[roomId]??!!room?.secured};
}

export function campRestProgress(previous, roomId, resting, turn) {
 if (!resting || roomId == null) return null;
 return {room:roomId, turn, turns:Math.min(6,previous?.room===roomId&&previous.turn===turn-1?previous.turns+1:1)};
}
