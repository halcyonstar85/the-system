export const GM_TABS=[["progression","Progression"],["professions","Professions"],["encounters","Encounters"],["world","World & Scene"],["expeditions","Expeditions"]];
export const GM_GROUPS={
 professions:[
  {title:"Character professions",domain:"profession",actions:[["train","Train Profession"],["xp","Award Profession XP"],["setxp","Set Profession XP"],["teach","Teach Recipe"],["contract","Turn In Contract"],["complete","Collect Ready Projects"],["catalog","Material & Recipe Catalog"]]},
  {title:"Fishing",domain:"profession",actions:[["fishingtrainer","Fishing Trainer"],["resetfishing","Reset Fishing State"],["lunker","Lunker Reward"]]},
  {title:"Profession trainers & crafting stations",domain:"world",actions:[["professiontrainer","Configure Profession Trainer"],["createstation","Create Crafting Station Tile"],["station","Configure Selected Station"],["safearea","Configure Safe Crafting Area"]]},
  {title:"Gathering nodes",domain:"world",actions:[["botanical","Botanical Resource Nodes"],["miningnodes","Mining Resource Nodes"],["fishingnodes","Fishing Resource Nodes"],["spots","Legacy Resource Nodes"]]},
  {title:"Profession compendiums & configuration",domain:"world",actions:[["buildprofessions","Rebuild Profession Compendiums"],["iocrystals","Build Purchased Fishing Crystals"],["fishcatalogexport","Export Fish Artwork Catalog"],["config","Advanced Catalog Configuration"]]},
  {title:"GM testing",domain:"testing",actions:[["universalkit","Grant Universal Artisan Kit"]]}
 ],
 encounters:[
  {title:"Creature placement",domain:"world",actions:[["placecreature","Place Creature"],["creatureart","Use Avatar Art on Selected Creatures"]]},
  {title:"Character harvesting",domain:"profession",hint:"Use Foundry’s target marker on the creature. The selected character receives rewards.",actions:[["installharvest","Install Native Harvest"],["harvest","Harvest Target"]]},
  {title:"Creature loot & harvesting",domain:"world",actions:[["harvestbestiary","Bestiary"],["harvestpreview","Preview Harvest"],["creaturematerials","Export Target Materials"],["reviewharvest","Review Harvest Claim"]]}
 ],
 expeditions:[
  {title:"S.I.D.E. expedition operations",domain:"world",hint:"Generate a party-scaled portal adventure or manage the current expedition.",actions:[["generateexpedition","Generate Adventure"],["importexpedition","Import Adventure"],["exportexpedition","Export Adventure Context"],["exportpackage","Export Adventure Package (ZIP)"],["expeditiontracker","Dungeon Turn Tracker"],["repairresources","Verify / Repair Expedition Nodes"]]}
 ],
 world:[
  {title:"System rewards",domain:"world",actions:[["systemcaches","System Cache Allocation"],["systemachievements","Achievement Registry"]]},
  {title:"Quests, vendors & puzzles",domain:"world",actions:[["quests","Quest Manager"],["shop","Create / Manage Shop"],["puzzle","Create / Manage Puzzle"]]},
  {title:"Travel & guild access",domain:"world",actions:[["travel","Travel Network Manager"],["guildbank","Place Guild Obelisk"]]},
  {title:"World setup",domain:"world",actions:[["buildall","Build All Compendiums"],["partyframe","Select Party Folder"],["publishlayout","Publish HUD Layout to Players"]]}
 ]
};
export function gmGroupActions(group,actor){
 return group.actions.map(([id,label])=>({id,label,domain:group.domain,disabled:group.domain!=="world"&&(!actor||!!actor.getFlag?.("the-system","draft"))}));
}
