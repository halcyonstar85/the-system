const name = "ts-raid-bosses";
const id = "TSRaidLoomback01";

export async function seedRaidBosses() {
  if (!game.user.isGM || (game.users.activeGM && game.users.activeGM.id !== game.user.id)) return;
  let pack = game.packs.get("world." + name);
  if (pack && pack.documentName !== "Actor") throw new Error("Raid Bosses pack must contain Actors");
  if (pack && (await pack.getIndex()).has(id)) return;
  const url = foundry.utils.getRoute("modules/the-system/data/raid-bosses/The-Loomback.json");
  const response = await fetch(url + "?v=" + game.modules.get("the-system").version);
  if (!response.ok) throw new Error("Loomback data: " + response.status);
  const data = await response.json();
  const fresh = !pack;
  pack ??= await foundry.documents.collections.CompendiumCollection.createCompendium({
    name, label: "Raid Bosses", type: "Actor", package: "world",
    ownership: { PLAYER: "NONE", ASSISTANT: "OWNER" }
  });
  const lock = fresh || pack.locked;
  if (pack.locked) await pack.configure({locked: false});
  try {
    await Actor.createDocuments([{...data, _id: id}], {pack: pack.collection, keepId: true});
  } finally {
    if (lock) await pack.configure({locked: true});
  }
}

Hooks.once("ready", () => seedRaidBosses().catch(error => {
  console.error("The System | Raid Bosses", error);
  ui.notifications.error("The System could not load Raid Bosses. " + error.message);
}));
