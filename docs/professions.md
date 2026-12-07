# Professions (0.1.35)
Open a character's **Professions** button in the compact sheet footer. The profession window is separate from AP and survives class respecs. Learn up to two crafting professions and any gathering or secondary profession. Rank thresholds are 0, 30, 70, 120, 180, 250, 330, 420, 520, 630 PXP; ranks 2–10 each award a talent point.

## GM setup
Open the profession window on a character as GM. The footer contains Catalog (editable JSON; includes the full starter catalog), Scene Nodes, Harvest, Give Material, Award XP, Teach Recipe, Contract, Collect Ready, Build Crystals and Lunker Reward. Catalog edits are world-local and persist; new built-in IDs are merged with overrides. Custom harvest profiles can be set on an NPC via `await actor.setFlag("the-system","harvestProfile",{hide:2,venom:1})`. Harvest processes all defeated unharvested NPC tokens on the current scene and grants selected components to the open character. Use a different character for distribution or transfer material stacks normally. Reset a token's harvest flag only if you intend a fresh harvest.

Scene Nodes uses a JSON array. Example:
```json
[
 {"id":"river","name":"Riverbank","profession":"fishing","environment":"freshwater","dc":10,"uses":2,"rank":1,"bait":true,"treasure":true,"lunker":true},
 {"id":"voidpool","name":"Void Pool","profession":"fishing","environment":"extraplanar","dc":16,"uses":1,"rank":8,"bait":true,"worldfish":true,"treasure":true},
 {"id":"iron","name":"Iron Vein","profession":"mining","material":"iron","quantity":3,"rank":1,"uses":1},
 {"id":"herbs","name":"Medicinal Plants","profession":"herbalism","material":"herb","quantity":3,"rank":1}
]
```
Optional x/y are pixel coordinates and radius is in pixels. Characters must have a token in the scene. Attempts reset by in-game day. No dependency on World of Io. GM resolves lunker encounters; use Lunker Reward to grant a Harpooner crystal after a legendary lunker is defeated. Build Crystals creates two world compendiums with native subclasses, feature grants and consumables. The Worldfish reward requires an eligible extraplanar spot, rank 8 and Treasure Fishing's final talent.

## Crafting
Give Material creates flagged, stackable inventory items. Recipes consume these specific material IDs or tag matches. Native item recipes copy installed 2014 item data (activities/effects retained); custom items have rules descriptions and require GM adjudication unless explicitly implemented. Time advances through Foundry world time. Projects reserve ingredients and are collected from Projects when ready, or GM Collect Ready. Duplicate claims are prevented within the character state; do not run concurrent GM/client operations on the same actor. GM can teach discovered recipes. Profession talents that grant field actions are rules text unless explicitly implemented by the crafting, gathering or fishing engine. Recipes and materials are starter content; later-tier and custom recipe content can be added through Catalog.

## Verification
The module targets Foundry 14 / dnd5e 6.0.6. Runtime testing in a live world is required, particularly native subclass advancements, custom item templates and bulk updates. No premium content is copied.

## Update 0.1.37 — harvesting and compendiums
All character actors start with Harvesting (rank 1) and a Harvest ability; existing actors receive it on GM startup. Other professions require GM training or a Profession Skill Book; books are separate from combat books. Two crafting-profession limit remains. Target exactly one defeated NPC and use Harvest in Actions or in the Professions window. An active GM handles the shared token claim and awards items directly to the harvesting character. Each corpse is claimable once, even on a total miss. A failed transaction leaves a pending claim for GM review instead of risking duplicate loot. Each component rolls independently. Default rank 1 chances by rarity: 75/50/25/10/3/1%; each subsequent rank adds 2/4/5/4/3/2 percentage points, capped at 100%. Rank and talents improve yield; epic+ or boss-tagged components are capped at the profile quantity. Default profile entries are maximum quantities; custom profiles accept either a positive integer or {quantity, chance, unique}. The GM can manually drag material stacks from compendiums; Build Compendiums updates five world packs, including materials, training books, recipes, crafted outputs and talent reference items. Native item source availability may affect crafted output generation. Talent references are not unlock items. No Io dependency.

## 0.1.39 startup compatibility
Harvesting rank 1 and the compact sheet Harvest action are available without writing to character documents at startup. Use Build Compendiums in the GM Professions window to create or refresh the five world compendiums explicitly. Existing generated packs and character profession progress are retained. Install Native Harvest is an optional GM action for the standard character sheet. The builder validates item data with the installed document model before saving and logs item-specific failures.
