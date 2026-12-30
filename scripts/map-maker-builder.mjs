// Turns a plan into the data of a Foundry scene.
import { lines } from "./map-maker-plan.mjs";
export const SIZE = 96;

export function sceneData(plan, props, library, picture, folder, name = plan.name) {
  const size = plan.size ?? SIZE, walls = [], px = n => Math.round(n * size);      // big places use fewer pixels for a square, so the picture stays small enough
  for (const l of lines(plan)) {
    if (l.kind === "broken" || l.kind === "open") continue;                            // torn open: nothing in the way
    const wall = { c: [px(l.x1), px(l.y1), px(l.x2), px(l.y2)] };
    if (l.kind === "glass") Object.assign(wall, { sight: CONST.EDGE_SENSE_TYPES.NONE, light: CONST.EDGE_SENSE_TYPES.NONE, flags: { "the-system": { mapPiece: "glass" } } });   // see through it, but not walk through it
    else if (l.kind) Object.assign(wall, {
      door: CONST.WALL_DOOR_TYPES.DOOR, ds: l.kind === "gate" ? CONST.WALL_DOOR_STATES.LOCKED : CONST.WALL_DOOR_STATES.CLOSED,
      doorSound: l.kind === "gate" ? "futuristicHydraulic" : "futuristicFast",
      animation: { type: "slide", texture: `${folder}/door-security.webp`, duration: l.kind === "gate" ? 1200 : 500, strength: .92 },
      flags: { core: { textureGridSize: 164 }, "the-system": { mapPiece: l.kind } }
    });
    walls.push(wall);
  }
  const tiles = props.map((p, sort) => {
    const [w, h] = library.pieces[p.look ?? p.piece].px, margin = 2 * library.margin;           // the margin holds the soft shadow
    return { name: p.piece, texture: { src: `${folder}/${p.look ?? p.piece}.webp`, anchorX: .5, anchorY: .5, scaleX: p.flip ? -1 : 1 }, x: px(p.x), y: px(p.y),
      width: Math.round(p.w * size * (w + margin) / w), height: Math.round(p.h * size * (h + margin) / h), rotation: p.turn, sort, flags: { "the-system": { mapPiece: p.piece } } };
  });
  // alarm lamps turn red, slowly, on their last battery; the cryo tanks still glow a little
  const lights = (plan.lamps ?? []).map(([x, y]) => ({ x: px(x), y: px(y), config: { dim: 55, bright: 12, color: "#ff2a1a", alpha: .55, luminosity: .4, animation: { type: "siren", speed: 2, intensity: 6 } } }));
  if (plan.lamps) for (const p of props.filter(p => p.piece === "tank-cryo" || p.piece === "vat-cloning")) lights.push({ x: px(p.x), y: px(p.y), config: { dim: 15, bright: 4, color: "#6fd8d0", alpha: .35, luminosity: .4, animation: { type: "pulse", speed: 1, intensity: 2 } } });
  return {
    name, width: plan.width * size, height: plan.height * size, padding: 0, navigation: false,
    grid: { type: CONST.GRID_TYPES.SQUARE, size, color: "#000000", alpha: .18, distance: 5, units: "ft" },
    levels: [{ _id: "defaultLevel0000", name: "Ground", background: { src: picture, color: "#07090c" } }],
    environment: { darknessLevel: plan.darkness ?? 0, globalLight: { enabled: true } }, walls, tiles, lights, flags: { "the-system": { madeMap: plan.biome ?? "" } }
  };
}
