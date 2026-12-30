# About this project

This is a module for Foundry Virtual Tabletop (Foundry VTT). Edit this file any time: every Claude reads it when it starts.

- Module goal: "The System" for The Tower Saga, an MMORPG-inspired D&D campaign: character creator, skill-line progression, professions, crafting, harvesting and a holographic HUD. It is mostly built; the current focus is appearance (images, icons) and optimization.
- Game system: dnd5e with the 2014 rules (do not move to 2024 mechanics). Local and hosted games ran dnd5e 6.1.2 as of 2026-12-27.
- Foundry version: 14

# Where to look

- `DIARY.md`: what was done recently and which images were made. Read the newest entries at the start, and add to it after each piece of work without being asked. Keep it under about 40 lines: when it gets longer, move the older entries unchanged into `diary-archive/` (one file per date, added to if it exists). Search the archive only when something older is needed. The diary and archive stay on this computer: never commit them.
- `art-styles/`: named art styles for images (default `tower-saga.md`). Put the chosen style in every image job and attach its reference picture.
- `MAP.md`: which files each feature lives in and what it saves. Read it first.
- `AGENTS.md`: design decisions for each feature. Do not read it whole; search it for the feature you are about to change. Its version numbers are older than the ones above.
- `TESTING.md` and `BUGS.md`: what to re-check and what is known to be broken.

# Rules

- The module id is `the-system`. The folder Foundry loads it from (`Data/modules/the-system`) must match that id.
- Check the official API docs for the Foundry version above before using an API: https://foundryvtt.com/api/ . Many online examples are for older versions.
- Build windows with ApplicationV2, not the older Application class.
- Never edit Foundry's own files or the game system. To test, copy (do not link) the module into the local `Data/modules/the-system`; make all edits in this folder.
- Never push to GitHub unless the person says to: the hosted game updates from `main`. Raise the version in `module.json` for a release.
- The GitHub repository is public: no campaign spoilers, player data or server access details in it.
- Put text shown to players in `lang/en.json`.
- Prefer plain JavaScript with no build step until the project clearly needs one.
- After a change, tell the person exactly how to test it: what to reload, what to click and what they should see. If it fails, ask for the red text in the browser console (F12).
