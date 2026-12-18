# The System — development instructions

## Project and handoff
The System is a Foundry VTT module for The Tower Saga, an MMORPG-inspired D&D 5e (2014 rules) campaign. Do not migrate to 2024 mechanics or treat this as a replacement game system. Runtime target at handoff (2026-12-17): Foundry v14.370, dnd5e 6.0.6; module.json on main reported 0.1.440. Always inspect current manifest and source; this snapshot is not a claim that every feature is implemented or tested.

Repository: https://github.com/halcyonstar85/the-system
Manifest: https://raw.githubusercontent.com/halcyonstar85/the-system/main/module.json
Deployment uses Foundry manifest installation on a hosted server. Preserve existing module ID, asset paths, compendium identifiers, and saved-world compatibility. No user-side coding or terminal work should be required for routine development. Ask only for essential permissions, inaccessible runtime evidence, or material design decisions that cannot safely be inferred.

## Engineering contract
- Follow the requested scope literally; no unsolicited gameplay redesign, UI rearrangement, unrelated cleanup, feature removal, or new dependencies. Preserve all existing functionality unless the requested change explicitly supersedes it.
- Start by reading git status, current branch, recent history, module.json, and relevant source; inspect callers and data formats, not just the first matching function. Preserve existing uncommitted changes. Do not reset, force-push, overwrite assets, or discard work.
- Use version-specific Foundry v14 and dnd5e 6.0.6 APIs. Verify schema and lifecycle hooks rather than guessing. Prefer supported APIs and libWrapper where appropriate; avoid global prototype patches, deprecated APIs and conflicting listeners. Keep GM/player ownership and socket authority correct.
- Make small coherent changes. Reuse existing utilities and styling. Consider permissions, data migration, multiple clients, duplicate hooks, cleanup on scene change, and persistence after reload.
- Inspect existing tests and CI before choosing validation. At handoff there was no root package.json at the checked path; do not invent npm scripts. Run available tests, syntax-check changed JS/MJS, parse changed JSON, check manifest references, review git diff, and exercise changed behavior when possible. For UI changes test actual interaction and viewport sizing in a safe environment if available. For performance changes measure or clearly label hypotheses; preserve functionality and low-end client compatibility.
- Prefer building regression tests for reproducible defects. Never claim a live Foundry test passed unless actually performed. Distinguish static checks, automated tests, and unverified live behavior. Use a disposable test world, not production actors/scenes, for runtime tests.
- Maintain current project context in this file or a linked repo document when a confirmed design changes; note unresolved issues separately. Do not publish private campaign spoilers, player data, chat transcripts, credentials or server access information in this public repository.
- Use local branches or worktrees if appropriate. Do not push to main or release until the owner requests it (including "push it"). A direct push to main affects the manifest/download workflow; inspect versioning and release procedure before publishing and bump the module version consistently for runtime releases. Documentation-only handoff does not require a runtime version bump. Never make unrelated changes during release. Report commit, actual checks, limitations, and the manifest URL on every release/update. Do not require manual file-by-file installation.
- Be direct about mistakes and uncertainty; do not agree reflexively or promise untested results. A concise completion report should cover changes, validation, blockers, and deviations.

## Source orientation (verified from module.json at handoff)
- Progression and compendia: scripts/progression.mjs, scripts/progression-packs.mjs
- Character creation and sheet: scripts/creator.mjs, scripts/character-sheet.mjs
- Professions and GM controls: scripts/professions.mjs, scripts/gm-controls.mjs
- Quests and hunting: scripts/quests.mjs, scripts/hunting-log.mjs
- HUD and layouts: scripts/floating-chat.mjs, scripts/floating-sidebar.mjs, scripts/floating-hud.mjs, scripts/publish-layout.mjs, scripts/party-frame.mjs, scripts/actor-action-hud.mjs
- Combat and markers: scripts/combat-carousel.mjs, scripts/npc-facing-ring.mjs, scripts/side-turn-marker.mjs
- Gestures/UI: scripts/side-gestures.mjs, scripts/side-petitions.mjs, scripts/side-pause.mjs, scripts/side-dialogs.mjs, scripts/background-loading.mjs
- Compendium filters: scripts/compendium-filters.mjs
- Styles are listed in module.json. Inspect imported helpers/templates/assets and other files as needed; this is not an exhaustive tree.

## Established design requirements
These are continuity notes from prior development discussions, not implementation verification. More recent explicit owner requests supersede earlier ones. If source and notes disagree, investigate history and distinguish a defect from an outdated requirement; do not silently overwrite working behavior.

### Character creation and progression
- Preserve 2014 rules, point buy, race/background/class proficiency selection without duplicates, race size choices, class-specific selections, clear validation tooltips on blocked continue/confirm actions.
- Native vs Immigrant character creation; Native variant human; exclude Custom Lineage and Gray Dwarf from creator. Fresh Start is an Immigrant-only voluntary memory-wipe background with an extra level-1 feat. Starting gold 50 gp, S.I.D.E. jumpsuit, explorer's pack initially empty.
- Skill lines use one AP per character level; selection confirms/locks, class milestones and subclass rank requirements (typically rank 3; cleric, warlock and sorcerer rank 1). Skill books and ascension crystals unlock appropriate skills/subclasses; Wizards still use a spellbook. Ascension crystals grant a rank-0 subclass line. S.I.D.E. lines persist through respec; initial attunement rank 1 and sorcerer initial subclass rank 1 remain. Respec is through S.I.D.E. Preserve class mechanics.
- Lucky banned; Silvery Barbs and Counterspell restricted to scroll/skill-book access. Do not show sourcebook references in player-facing item descriptions.
- Compact holographic sheet: HP/XP, AC, death saves/fatigue, rest buttons, actions/spells, favorites, equipment paper doll, attunement, quests and hunting log; skills grouped under passives. Actual items and actions should remain draggable to hotbar when appropriate.

### Professions and gathering
- Profession progression target: 50 ranks with two advancement-quest gates (expert and master/legendary); do not hardcode an unconfirmed threshold. One PTP per profession level; first craft/Discovery and Masterwork bonus XP/Discovery upgrades. Preserve actual recipe catalog; reconcile taxonomy from source and latest requests rather than deleting existing professions. Core lines discussed: Harvesting (default rank 1), Mining, Cooking, Alchemy, Blacksmithing, Enchanting, Fishing. Leatherworking was also requested for leather armor, belts, cured hides and armor components; verify current implementation and dependencies. Metal armor belongs to Blacksmithing. Item tooltips identify actual armor/weapon type.
- Nodes hidden until found; unified Search Area uses one configurable Nature check for all resource types, bounded by the current expedition room and elevation. Outside expeditions existing per-category search-range investments still apply (base 30 ft). Earlier profession-specific minor search effects are superseded in expeditions; preserve earned records pending any replacement design. Manifestation/glitch once per dawn. Harvesting/fishing consume one dungeon turn per node interaction as designed. Real-world configurable replenishment timer (0 disabled).
- Fishing supports normal and Leviathan nodes; combat catches only from Leviathan. Preserve multi-user reservations and depletion, early reel/cancel without inappropriate bait loss, Fly/Tinker/Enchanted styles. Bait stacks to 100. Pole/tackle slots; one tackle box (base 12 slots), optional fishing bag. Cannot use equipment/bait from packed bag or put catch directly there. Overflow blocks node interactions.
- Cooking minigame and talents; food grants rarity-scaled temp HP. Preserve approved special wizard tea/rest behavior if implemented. Enchanting uses runes by equipment/consumable category, rarity/bonuses, elemental/status effects, and unique ancient runes.
- Preserve profession station interaction, safe-area portable stations, GM universal artisan kit, max-level/recipe unlock controls, profession-specific compendium rebuild. No full compendium rebuild for a small unrelated update.

### Inventory, equipment and bank
- Base backpack 12 slots; backpack equipment slot only. Replace even if nonempty, respecting resulting capacity/overflow. Universal-slot utility variants retain base capacity at their tier and add one universal bag slot; do not conflate the main backpack with universal bags. Prepared bag tier examples: T1 +4 (profession +12), T2 +6 (profession +14). Packed-bag capacity/Strength scaling and timer must be checked in current source (earlier fixed capacity and later scaling requests differ).
- Profession-specific routing first, then prepared, then overflow; withdrawing from bank honors appropriate bag routing. Potions excluded from prepared bags; potion slots alongside belt (belt-dependent capacity). Packed bag separate window, not ordinary inventory tab; other bags grouped by name/icon. Bank unlimited with 10 bag slots in design; remote deposit, withdraw at Obelisk; Obelisk permits inventory/pack access and travel.
- Auto-stack identical items on pickup or drag/drop, support split and merge; different items swap. Preserve stack limits, source/target quantities, container capacity, permissions and item identities. Overflow imposes half speed and prevents gathering/fishing until cleared. Dropped items consolidate into one chest in a 10-ft radius. Monster-owned actual inventory is guaranteed loot alongside table rolls; attacks/abilities are not drops.

### Quests and hunting
- All issuing/editing from GM quest manager, not quest tiles. Support All and Accept for All, completed tab, deleting from logs/trackers, template objective completion for all assigned actors and per-actor override. Keep editor within viewport, save controls accessible; stale trackers must be removable.
- Hunting log records defeated monsters after encounter, image/CR, harvested items and attacks actually used. Five defeats reveal AC including enemy bar; ten reveal resistances/weaknesses; bosses' HP hidden unless Boss Vision rare skill book unlocks it.

### Interface, combat and performance
- S.I.D.E. holographic blue visual language; compact navigation with tooltip scene names, layer buttons as small boxes, layers hidden by default. Prefer consistent UI dialogs without sacrificing accessibility. Global hotkeys: X ping hand, B inventory, K spells, P professions, R raise hand; GM-only G give-hand and F middle-finger. Respect text inputs and existing Foundry bindings.
- Ping hand is user-colored holographic cursor, left-click ping, right/shift-click chevron/camera; GM has distinct styles, drag grab/pinch, relaxed sway/idle drift, particle trail. Raise hand includes reactive portraits and GM confirmation.
- Combat rings: subtle under-token holographic quadrants; red hostile, green friendly, yellow neutral, encounter-only; persistent blue ring for trainer NPCs instead of floating trainer label. Enemy HP red, AC shield icon; bosses hide HP unless unlocked. Holographic turn marker, pause synchronization and background loading visuals.
- Avoid blocking chat/sidebar, drag/drop, browser clipboard, input focus, or Foundry shortcuts. Chat should remain full-sized; new messages should not shrink it. Prevent duplicate token creation and clipped portrait/token artwork. Optimize redraws, inventory recalculation, and canvas markers without changing mechanics; do not assume a module causes white maps without evidence.
- Art assets use established hand-painted fantasy style, clean silhouettes and existing naming/paths; don't introduce decorative clutter or alter existing assets unless requested.

### Scene conversion / adventure tools (when asked)
- Preserve source pixels per grid cell, original playable floor resolution, offsets, elevation, walls, doors and windows. Use exported Dungeon Alchemist JSON for exact coordinates when provided. No downsampling/recompression of playable interiors. Target source density typically 150 pixels per grid square, but verify actual files.
- Use official Better Roofs and version-appropriate Foundry scene/region behavior, not a custom replacement. Roofs visible outside; when inside, current floor visible and above layers hidden appropriately. Preserve uploaded server asset paths and produce import-ready JSON; hosted server cannot see local sandbox paths. Validate coordinates, extents, source dimensions, wall placement and schema before delivery.
- Weekly portals are built around the Five Room Dungeon framework and a dungeon-turn procedure; bosses can roam. Distinguish approved mechanics from new drafts. Keep generated encounter/quest/resource placement consistent with actual map entrances. Programmatic map schematics are preferred for adventure outlines.
- Expedition patrol/apex suggestions require GM confirmation. Confirm Automatic Move moves the existing token with Foundry v14 animation, using authored connections and native pathfinding for copied maps; preserve hidden state and retain incomplete suggestions for manual arrival confirmation or dismissal. Never auto-move during active combat or across elevations; painted-only terrain cannot be detected by pathfinding if no walls or movement restrictions are configured.

## Latest verified repository checkpoint
At the 2026-12-17 handoff, the most recent commit returned by GitHub was 57a55578bf64aebecd9cf50ad92e0202b0c6a938 (Dec 16), "Repair orphaned quest trackers and add direct untrack control". Earlier nearby commits:
- 303455e: Constrain quest editor to viewport and keep save controls accessible.
- 6bc1571: Increase relaxed GM hand sway and add subtle idle drift.
- 2f908d3: Reduce repeated inventory calculations, HUD redraws and canvas marker work.
- b5825ac: Replace trainer text and icons with persistent blue NPC rings.
- a748d91: Separate primary backpacks and universal bags; preserve starter capacity.
These commit messages establish what was worked on, not proof of successful in-game testing. Inspect current HEAD before proceeding.

Known investigation context: large layered Moonlight Bay Dungeon Alchemist exports caused player white-map/crash reports even with UI still visible; disabling some modules did not resolve all cases. Flat base plus precise roof/floor tiles was pursued as a separate conversion workflow. No claim of verified root cause or production fix. Prior v14 warning involved deprecated Scene#templates in gesture setup; libWrapper conflict warning mentioned Region drag/drop with Baileywiki Mass Edit. Drag/drop/clipboard issue reportedly stopped when Foundry closed; root cause not established. Reproduce with logs before changing code. Do not start unsolicited fixes from this list.

## First Codex session
Read this file, inspect current checkout and manifest, recent commits, available tests and environment. Report what is actually available and any runtime-testing limitations. Do not refactor, release, or change game behavior simply to initialize the project. Wait for the next feature/bug request after orientation. Future sessions should load this context and continue normally, recording confirmed decisions in repo documentation as needed.

## Dungeon-turn update (development branch, 2026-12-17)
- Each conscious participating character declares one action and marks ready. GM tracker lists individual choices and readiness, advances the turn, and may explicitly override unready characters. Search opens a single ordinary configurable Nature check on the character owner's client when they mark ready, then the GM verifies the native chat roll and resolves discoveries on advancement for all resource categories in the character's current tracker-defined room and on the same elevation; outdoor virtual rooms use the same bounds. Do not search adjacent rooms, even if nearby. Outside expeditions use the unified Nature search with existing per-category range investments. Existing profession-specific search shortcuts route to Search Area; resource exploits and gathering mechanics remain separate. The previous profession-specific minor-search effect is not applied to the new single-action expedition flow; earned records are retained pending any replacement talent design.

## System Caches and achievements (2026-12-17)
- Sealed System Caches are individual inventory items and single-use. Curated caches contain GM-selected physical items; category/rarity caches draw from existing 2014 item/progression/profession catalogs. Default one equipment/recipe/skill book/ascension reward or three of one material. Empty or unresolved sealed caches are retained. Normal inventory routing, including overflow, applies.
- Error Cache holds 12 internal slots, is not equipped, opens in its own window, and cannot store another Error Cache. Stored item records travel with the container. Ordinary caches may be stored inside it. Existing packed access conditions still apply.
- Achievements are once per character, with a GM-defined registry and optional cache reward. Initial automatic rules: giant spider defeated on the first turn (encounter party credit), victory at exactly 1 HP, legendary/mythic masterwork. No retroactive achievement grants. GM controls / World & Scene manage caches and achievements; a player opens caches through inventory and achievements through the character sheet.


## Expedition usability pass (staged 0.1.445)
- The six external packed-backpack attachment zones hold one eligible bounded stack each; they remain accessible without unpacking, appear in the ordinary inventory, and are not general-purpose storage. Torch stacks cap at ten. Preserve ordinary bag priorities and packed access restrictions.
- Exploration uses ten-minute turns with Explore, Search (Perception or Investigation), Listen/Watch (Perception/passive Perception), Interact, Rest, Nature Survey, and existing gather/other/wait actions. Nature Survey alone reveals resource nodes in the current room/elevation. Track consecutive ready rest actions; the GM adjudicates interruptions and approves a short rest after six turns. Combat is handled in initiative.
- A carried torch consumes an accessible inventory torch and provides 20 feet bright plus 20 feet further dim light for an hour. Light uses the same distances and duration with a single active application per caster; hostile saves are GM adjudicated. Preserve original token lighting when these sources expire. Runtime tests remain necessary for Foundry token HUD, spell use and socket synchronization.
