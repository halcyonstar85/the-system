// Decides what stands in each room. Every kind of room has a recipe, so things only turn up where they make sense.
// Nothing of Foundry in here. All numbers are squares; x, y is the middle of a piece.
import { at, dice, lines } from "./map-maker-plan.mjs";

// how: "wall" back against a wall, "corner" stacked in a corner, "middle" in a tidy row in the middle, "sides" rows down both sides, "centre" exactly in the centre,
// A fourth word swaps the last one of a row for another piece: one vat of four has burst.
// "free" anywhere on open floor, a little askew, the way a chair or a trolley was left,
// "line" several units pushed together along one wall. What matters most comes first: it gets the best place.
export const RECIPES = {
  kitchen: [[["kitchen-worktop", "kitchen-range", "kitchen-griddle", "kitchen-sink"], "line", 1], ["kitchen-fridge", "corner", 1], ["kitchen-island", "centre", 1], ["shelf-cold", "wall", 2], ["crate-wood", "corner", 2], ["trolley-hand", "free", 1]],
  lab: [["bench-lab", "middle", 1], ["bench-lab-notes", "wall", 1], ["bench-lab-claw", "wall", 1], ["cabinets-filing", "wall", 1], ["servers", "wall", 1], ["gas-bottles", "corner", 1], ["chair-office", "free", 3], ["trolley-tools", "free", 1]],
  surgery: [["table-surgery", "centre", 1], ["bench-lab-claw", "wall", 1], ["case-metal", "corner", 1], ["bed-medical", "wall", 2], ["gas-bottles", "corner", 1], ["trolley-tools", "free", 1]],
  cold: [["shelf-cold", "wall", 5], ["shelf-cold", "middle", 3], ["crate-wood", "corner", 2], ["trolley-hand", "free", 1]],
  hatchery: [["incubator", "middle", 8], ["bench-lab-notes", "wall", 1], ["case-metal", "corner", 1], ["cabinets-filing", "wall", 1], ["trolley-hand", "free", 1], ["chair-office", "free", 1]],
  control: [["desk-control", "wall", 1], ["case-metal", "corner", 1], ["servers", "wall", 3], ["chair-office", "free", 2], ["cabinets-filing", "wall", 1]],
  security: [["desk-control", "wall", 1], ["lockers", "wall", 1], ["case-metal", "corner", 1], ["servers", "wall", 1], ["sofa", "wall", 1], ["cabinets-filing", "wall", 1], ["chair-office", "free", 2], ["table-side", "wall", 1]],
  generator: [["breaker", "wall", 1], ["generator", "middle", 2], ["barrels-pallet", "corner", 2], ["case-metal", "corner", 1], ["gas-bottles", "corner", 2], ["trolley-tools", "free", 1], ["trolley-hand", "free", 1]],
  cryo: [["tank-burst", "centre", 1], ["tank-cryo", "sides", 8]],
  dock: [["barrels-pallet", "corner", 2], ["crate-wood", "corner", 4], ["case-metal", "corner", 2]],
  lift: [["crate-wood", "corner", 4], ["barrels-pallet", "corner", 2], ["cage-transport", "wall", 1], ["trolley-hand", "wall", 1]],
  staff: [["lockers", "wall", 1], ["table-cards", "centre", 1], ["sofa", "wall", 2], ["table-side", "wall", 1], ["plant-tub", "corner", 2], ["cabinets-filing", "wall", 1]],
  decon: [["shower", "wall", 3], ["gas-bottles", "corner", 1]],
  holding: [["case-metal", "corner", 3], ["crate-wood", "corner", 4], ["cage-transport", "wall", 3], ["trolley-hand", "free", 1]],
  pen: [["nest-raptor", "centre", 1]],
  lobby: [], museum: [], ruined: [], walk: [], viewing: [],                              // these tell the story: placed by hand in the plan ("set")
  exhibit: [["trough", "wall", 1], ["nest-raptor", "centre", 1]], shop: [["table-toys", "centre", 1], ["shelf-souvenirs", "wall", 1], ["crate-wood", "corner", 1], ["plant-tub", "corner", 2], ["table-side", "wall", 1], ["trolley-hand", "free", 1]],
  fossil: [["bench-lab", "middle", 1], ["bench-lab-claw", "wall", 1], ["showcase-fossil", "wall", 1], ["crate-wood", "corner", 2], ["drawers-fossil", "wall", 1], ["cabinets-filing", "wall", 1], ["chair-office", "free", 2], ["trolley-hand", "free", 1], ["trolley-tools", "free", 1]],
  cloning: [["vat-cloning", "middle", 4, "vat-burst"], ["bench-lab-notes", "wall", 1], ["servers", "wall", 2], ["gas-bottles", "corner", 2], ["chair-office", "free", 1], ["cabinets-filing", "wall", 1]], nursery: [["cot-nursery", "middle", 8], ["case-metal", "corner", 1], ["table-side", "wall", 1], ["cabinets-filing", "wall", 1], ["trolley-tools", "free", 1], ["chair-office", "free", 1]],
  office: [["desk-director", "centre", 1], ["case-metal", "corner", 1], ["sofa", "wall", 1], ["cabinets-filing", "wall", 1], ["plant-tub", "corner", 2], ["table-side", "wall", 1], ["drawers-fossil", "wall", 1]], bunks: [["lockers", "wall", 1], ["bunk-made", "wall", 5], ["bunk", "wall", 1], ["bunk-tipped", "wall", 1], ["table-side", "wall", 1], ["sofa", "wall", 1], ["plant-tub", "corner", 1]],
  contract: [["table-contract", "centre", 1], ["case-metal", "corner", 1], ["cabinets-filing", "wall", 1], ["sofa", "wall", 1], ["plant-tub", "corner", 2], ["table-side", "wall", 1]], workshop: [["rack-harness", "wall", 1], ["crate-contract", "middle", 1], ["case-metal", "corner", 2], ["trolley-tools", "free", 1], ["gas-bottles", "corner", 1], ["cage-transport", "wall", 2], ["trolley-hand", "free", 1], ["chair-office", "free", 1]],
  shipping: [["crate-contract", "middle", 1], ["barrels-pallet", "corner", 4], ["crate-wood", "corner", 8], ["case-metal", "corner", 2], ["cage-transport", "wall", 2], ["trolley-hand", "free", 2], ["gas-bottles", "corner", 1]],
  empty: []
};

// After its recipe a room goes on filling up, big rooms with more: first what stands along the walls, then what stands in the open.
export const FILL = {
  kitchen: [["shelf-cold", "rack", "crate-wood"], []],
  lab: [["bench-lab", "rack", "servers", "cabinets-filing"], ["bench-lab", "table-sort"]],
  surgery: [["bench-lab", "rack", "bed-medical", "servers"], ["bed-medical"]],
  hatchery: [["bench-lab", "rack"], ["incubator"]],
  control: [["servers", "cabinets-filing", "rack"], ["table-draw"]],
  security: [["cabinets-filing", "servers", "rack"], ["table-canteen"]],
  generator: [["rack", "gas-bottles", "servers"], ["table-work"]],
  dock: [["rack", "crate-wood", "barrels-pallet"], ["rack"]],
  shipping: [["rack", "crate-wood", "barrels-pallet", "cage-transport"], ["rack", "crate-wood"]],
  lift: [["rack", "crate-wood", "barrels-pallet"], []],
  staff: [["sofa", "cabinets-filing", "plant-tub"], ["table-canteen", "table-low"]],
  decon: [["rack", "gas-bottles"], []],
  holding: [["cage-transport", "rack", "crate-wood"], ["cage-transport"]],
  exhibit: [["plant-tub"], []],
  shop: [["shop-counter", "shop-long", "plant-tub", "crate-wood"], ["shop-plush", "shop-shirts", "shop-long", "shop-snacks"]],
  fossil: [["bench-lab", "rack", "drawers-fossil"], ["table-sort", "table-draw", "bench-lab"]],
  cloning: [["bench-lab", "servers", "rack", "gas-bottles"], ["bench-lab"]],
  nursery: [["rack", "bench-lab", "cabinets-filing"], ["cot-nursery"]],
  office: [["cabinets-filing", "rack", "drawers-fossil", "sofa"], ["table-draw", "table-low"]],
  bunks: [["bunk-made", "cabinets-filing"], ["table-low", "table-canteen"]],
  contract: [["cabinets-filing", "rack", "sofa"], ["table-low"]],
  workshop: [["rack", "table-work", "crate-wood"], ["table-work"]],
  cold: [["shelf-cold", "rack", "crate-wood"], ["shelf-cold", "rack"]],
  lobby: [["plant-tub", "bench-visitor"], []],
  viewing: [["bench-visitor", "plant-tub"], []],
  museum: [["plant-tub", "bench-visitor"], []]
};
const WALLS = .62, OPEN = { lift: 0, holding: .07, shipping: .1 }, OPEN_FLOOR = .17;      // how much of the walls and of the open floor is used; big animals need room
// rugs, mats and painted lines: under everything
const RUGS = {
  staff: ["rug-big"],
  office: ["rug-big"],
  contract: ["rug-big"],
  bunks: ["rug-round"],
  nursery: ["rug-round"],
  shop: ["rug-round"],
  lab: ["mat-rubber"],
  surgery: ["floor-drain"],
  decon: ["floor-drain"],
  kitchen: ["mat-rubber"],
  generator: ["hazard-box"],
  lift: ["hazard-box"],
  shipping: ["hazard-box", "walk-lines"],
  dock: ["hazard-box"],
  workshop: ["mat-rubber", "hazard-box"],
  holding: ["floor-drain", "hazard-box"],
  cold: ["floor-drain"],
  cloning: ["mat-rubber"],
  hatchery: ["mat-rubber"],
  fossil: ["mat-rubber"],
  control: ["mat-rubber"],
  security: ["mat-rubber"],
  pen: ["floor-drain"]
};

// what people leave on the floor, by kind of room: only in plans that ask for it ("clutter")
const CLUTTER = {
  lab: ["papers-loose", "papers-loose", "flask-broken", "flask-broken", "clipboard", "can-crushed"],
  fossil: ["papers-loose", "clipboard", "wrench-bolts", "boot"],
  cloning: ["papers-loose", "flask-broken", "flask-broken", "clipboard"],
  surgery: ["papers-loose", "flask-broken", "clipboard", "boot"],
  control: ["papers-loose", "chair-fallen", "can-crushed", "can-crushed", "clipboard"],
  security: ["papers-loose", "trash", "can-crushed", "boot", "chair-fallen"],
  staff: ["trash", "dishes-broken", "chair-fallen", "can-crushed", "can-crushed", "plush-torn"],
  kitchen: ["dishes-broken", "dishes-broken", "dishes-broken", "trash", "trash", "can-crushed", "bin-tipped"],
  bunks: ["things-dropped", "trash", "boot", "boot", "can-crushed", "plush-torn"],
  office: ["papers-loose", "papers-loose", "chair-fallen", "clipboard"],
  contract: ["papers-loose", "chair-fallen", "clipboard", "dishes-broken"],
  shop: ["bin-tipped", "trash", "things-dropped", "papers-loose", "plush-torn", "trash", "things-dropped", "papers-loose", "can-crushed"],
  hatchery: ["papers-loose", "clipboard", "flask-broken"],
  nursery: ["claw-gouges", "claw-gouges", "plush-torn", "things-dropped", "clipboard"],
  generator: ["papers-loose", "wrench-bolts", "wrench-bolts", "can-crushed"],
  shipping: ["trash", "papers-loose", "clipboard", "wrench-bolts", "can-crushed"],
  lift: ["claw-gouges", "boot", "wrench-bolts"],
  holding: ["claw-gouges", "claw-gouges", "boot", "clipboard"],
  workshop: ["trash", "wrench-bolts", "wrench-bolts", "can-crushed"],
  pen: ["claw-gouges"],
  cold: ["rubble", "clipboard", "flask-broken"],
  decon: ["trash", "boot"],
  exhibit: ["plush-torn", "trash"]
};

const hits = (a, b, gap = 0) => a.x0 < b.x1 + gap && a.x1 > b.x0 - gap && a.y0 < b.y1 + gap && a.y1 > b.y0 - gap;
const box = (x, y, w, h) => ({ x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2 });

export function furnish(plan, library, seed = 1) {
  const rnd = dice(seed), doors = lines(plan).filter(l => l.kind), all = [];
  for (const room of plan.rooms) {
   // several tries for each room, the fullest one wins
   const want = (RECIPES[room.use] ?? []).reduce((n, [piece, , count]) => n + (Array.isArray(piece) ? piece.length : count), 0);
   let best = [], fill = null;
   for (let go = 0; go < 14 && (!go || best.length < want); go++) {
    const props = [];
    const inside = { x0: room.x + .15, x1: room.x + room.w - .15, y0: room.y + .15, y1: room.y + room.h - .15 }, placed = plan.rooms.filter(r => r !== room && r.x >= room.x && r.y >= room.y && r.x + r.w <= room.x + room.w && r.y + r.h <= room.y + room.h).map(r => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h }));      // a room inside this one is in the way
    // the floor in front of every doorway stays empty: two squares, a bit less in small rooms
    const deepClear = Math.min(room.w, room.h) < 10 ? 1.4 : 2;
    const clear = doors.filter(d => hits(box((d.x1 + d.x2) / 2, (d.y1 + d.y2) / 2, .2, .2), { x0: room.x, x1: room.x + room.w, y0: room.y, y1: room.y + room.h }))
      .map(d => d.x1 === d.x2 ? { x0: d.x1 - deepClear, x1: d.x1 + deepClear, y0: d.y1 - .2, y1: d.y2 + .2 } : { x0: d.x1 - .2, x1: d.x2 + .2, y0: d.y1 - deepClear, y1: d.y1 + deepClear });
    const ways = clear.map(d => middleSquare(plan, room, d)).filter(Boolean);

    const story = (plan.set ?? []).filter(p => !/mural|tracks/.test(p.piece)).map(p => box(p.x, p.y, ...((p.turn ?? 0) % 180 > 45 && (p.turn ?? 0) % 180 < 135 ? [...library.pieces[p.piece].size].reverse() : library.pieces[p.piece].size)));
    const put = (piece, x, y, turn, gap, tilt = 0, filling = false) => {
      // the burst tank is never flipped: its torn side faces the broken gate
      const [w, h] = library.pieces[piece].size, side = turn % 180 !== 0, area = box(x, y, side ? h : w, side ? w : h);
      if (area.x0 < inside.x0 - .01 || area.x1 > inside.x1 + .01 || area.y0 < inside.y0 - .01 || area.y1 > inside.y1 + .01) return false;
      if (clear.some(d => hits(area, d)) || placed.some(p => hits(area, p, gap)) || !open(room, [...placed, area], ways)) return false;
      // what only fills up the room stays off the story and off the spots where creatures start
      if (filling && (story.some(p => hits(area, p, .3)) || (plan.keepClear ?? []).some(([cx, cy, far]) => Math.hypot(Math.max(area.x0 - cx, 0, cx - area.x1), Math.max(area.y0 - cy, 0, cy - area.y1)) < far))) return false;
      placed.push(area); props.push({ piece, x, y, w, h, turn: (turn + tilt + 360) % 360, flip: rnd() < .5 && piece !== "tank-burst", room: room.key }); return true;
    };
    const tries = (n, one) => { while (n-- > 0) if (one()) return true; return false; };

    for (const [piece, how, count, swap] of RECIPES[room.use] ?? []) {
      if (how === "line") {
        const sizes = piece.map(n => library.pieces[n].size), w = sizes.reduce((n, s) => n + s[0], 0), h = Math.max(...sizes.map(s => s[1]));
        tries(120, () => {
          const side = Math.floor(rnd() * 4), flat = side % 2 === 0, long = (flat ? room.w : room.h) - w - .4; if (long < 0) return false;
          const start = .2 + long * rnd(), deep = h / 2 + .2, turn = side * 90, names = side === 2 || side === 3 ? [...piece].reverse() : piece, spot = along => [[room.x + along, room.y + deep], [room.x + room.w - deep, room.y + along], [room.x + along, room.y + room.h - deep], [room.x + deep, room.y + along]][side];
          const [mx, my] = spot(start + w / 2), area = box(mx, my, flat ? w : h, flat ? h : w);
          if (clear.some(d => hits(area, d)) || placed.some(p => hits(area, p, .4)) || !open(room, [...placed, area], ways)) return false;
          placed.push(area); let along = start;
          for (const n of names) { const [pw, ph] = library.pieces[n].size, [x, y] = spot(along + pw / 2); props.push({ piece: n, x, y, w: pw, h: ph, turn, flip: false, room: room.key }); along += pw; }
          return true;
        });
        continue;
      }
      const [w, h] = library.pieces[piece].size, cx = room.x + room.w / 2, cy = room.y + room.h / 2;
      if (how === "centre") put(piece, cx, cy, 0, .5) || put(piece, cx, cy, 90, .5) || tries(90, () => put(piece, cx + (rnd() - .5) * 3, cy + (rnd() - .5) * 4, rnd() < .5 ? 0 : 90, .4));
      else if (how === "sides") {
        const each = Math.ceil(count / 2), step = (room.h - 2) / each;
        for (let i = 0; i < count; i++) {
          const x = i % 2 ? room.x + room.w - 3.4 : room.x + 3.4, y = room.y + 1 + step * (Math.floor(i / 2) + .5), turn = 90 * Math.floor(rnd() * 4);
          [0, .5, -.5, 1, -1, 1.5, -1.5].some(off => put(piece, x, y + off, turn, .4));      // slide along a little to stay out of a doorway
        }
      } else if (how === "middle") {
        const across = Math.max(1, Math.min(count, Math.floor((room.w - 3) / (w + 1.2)))), down = Math.ceil(count / across);
        for (let i = 0; i < count; i++) {
          const x = cx + (i % across - (across - 1) / 2) * (w + 1.2), y = cy + (Math.floor(i / across) - (down - 1) / 2) * (h + 2.2);
          [[0, 0], [-.5, 0], [.5, 0], [0, -.5], [0, .5], [0, -1.25], [0, 1.25], [-1, 0], [1, 0], [-2, 0], [2, 0], [-3, 0], [3, 0]].some(([a, b]) => put(piece, x + a, y + b, 0, .9));
        }
        const last = swap && props.findLast(p => p.piece === piece); if (last) last.piece = swap;
      } else if (how === "free") for (let i = 0; i < count; i++) tries(60, () => put(piece, room.x + 1 + rnd() * (room.w - 2), room.y + 1 + rnd() * (room.h - 2), 90 * Math.floor(rnd() * 4), .5, Math.round((rnd() - .5) * 50)));
      else for (let i = 0; i < count; i++) tries(80, () => {
        const side = Math.floor(rnd() * 4), flat = side % 2 === 0, deep = h / 2 + .2, long = (flat ? room.w : room.h) - w - .4;
        if (long < 0) return false;
        const end = rnd() < .5 ? rnd() * .18 : 1 - rnd() * .18, along = .2 + w / 2 + long * (how === "corner" ? end : rnd());
        const [x, y] = [[room.x + along, room.y + deep], [room.x + room.w - deep, room.y + along], [room.x + along, room.y + room.h - deep], [room.x + deep, room.y + along]][side];
        return put(piece, x, y, side * 90, how === "corner" ? .15 : .4, how === "corner" ? Math.round((rnd() - .5) * 8) : 0);
      });
    }
    if (props.length > best.length || !go) { best = props; fill = () => fillUp(props, put); }
   }
   if (plan.clutter) fill?.();
   if (plan.clutter) for (const rug of RUGS[room.use] ?? []) if (library.pieces[rug]) {
     const [w, h] = library.pieces[rug].size; if (room.w < w + 1 || room.h < h + 1) continue;
     const near = best.filter(p => /sofa|table|desk|bench|cot|rack|generator/.test(p.piece)).sort(() => rnd() - .5)[0], hold = (n, a, b) => Math.min(b, Math.max(a, n));
     let x = hold(near ? near.x : room.x + room.w / 2, room.x + w / 2 + .3, room.x + room.w - w / 2 - .3), y = hold(near ? near.y : room.y + room.h / 2, room.y + h / 2 + .3, room.y + room.h - h / 2 - .3);
     if (rug === "floor-drain") {      // a drain lies in the open, never under a shelf
       const free = () => ![...best, ...(plan.set ?? []).filter(p => library.pieces[p.piece]).map(p => ({ x: p.x, y: p.y, w: library.pieces[p.piece].size[0], h: library.pieces[p.piece].size[1] }))].some(p => Math.hypot(p.x - x, p.y - y) < Math.max(p.w, p.h) / 2 + .9);
       let go = 0; do { x = room.x + 1.5 + rnd() * (room.w - 3); y = room.y + 1.5 + rnd() * (room.h - 3); } while (!free() && ++go < 60);
       if (go >= 60) continue;
     }
     all.push({ piece: rug, x, y, w, h, turn: 0, flip: false, room: room.key, rug: true });
   }
   all.push(...best);

   function fillUp(props, put) {
     const [walls, open] = (FILL[room.use] ?? [[], []]).map(l => l.filter(n => library.pieces[n])), often = {};
     // nobody owns eleven sofas: a thing with one look stands there three times at most, with more looks more often
     const most = n => ({ "crate-wood": room.use === "shop" ? 2 : 6, "barrels-pallet": 4, "cabinets-filing": 2, "bench-visitor": 4 })[n] ?? 2 * (library.looks?.[n]?.length ?? 1), room4 = n => props.filter(p => p.piece === n).length < most(n);
     const next = list => list.filter(room4).map(n => [(often[n] ?? props.filter(p => p.piece === n).length) + rnd() * .9, n]).sort((a, b) => a[0] - b[0])[0]?.[1];
     const did = n => { often[n] = (often[n] ?? props.filter(p => p.piece === n).length) + 1; }, along = () => props.filter(p => Math.min(p.x - room.x, room.x + room.w - p.x, p.y - room.y, room.y + room.h - p.y) < 1.2).reduce((n, p) => n + p.w, 0);
     for (let go = 0; go < 160 && walls.length && along() < WALLS * 2 * (room.w + room.h); go++) {
       const piece = next(walls); if (!piece) break; const [w, h] = library.pieces[piece].size, side = Math.floor(rnd() * 4), flat = side % 2 === 0, deep = h / 2 + .2, long = (flat ? room.w : room.h) - w - .4; if (long < 0) { did(piece); continue; }
       const a = .2 + w / 2 + long * rnd(), [x, y] = [[room.x + a, room.y + deep], [room.x + room.w - deep, room.y + a], [room.x + a, room.y + room.h - deep], [room.x + deep, room.y + a]][side];
       if (put(piece, x, y, side * 90, .12, 0, true)) did(piece); else if (go % 8 === 7) did(piece);
     }
     const used = () => props.filter(p => Math.min(p.x - room.x, room.x + room.w - p.x, p.y - room.y, room.y + room.h - p.y) >= 1.2).reduce((n, p) => n + p.w * p.h, 0);
     for (let go = 0; go < 90 && open.length && used() < (OPEN[room.use] ?? OPEN_FLOOR) * room.w * room.h; go++) {
       const piece = next(open); if (!piece) break; const x = Math.round((room.x + 2.4 + rnd() * (room.w - 4.8)) * 2) / 2, y = Math.round((room.y + 2.4 + rnd() * (room.h - 4.8)) * 2) / 2;
       if (put(piece, x, y, rnd() < .7 ? 0 : 90, 1.1, 0, true)) did(piece); else if (go % 9 === 8) did(piece);
     }
   }
  }
  // clutter: on free floor, any way round
  if (plan.clutter) for (const room of plan.rooms) for (const piece of CLUTTER[room.use] ?? []) {
    const [w, h] = library.pieces[piece].size, r = Math.max(w, h) / 2, near = [...all, ...(plan.set ?? [])].map(p => box(p.x, p.y, ...((p.turn ?? 0) % 180 ? [...(library.pieces[p.piece].size)].reverse() : library.pieces[p.piece].size)));
    if (room.w < 2 * r + .6 || room.h < 2 * r + .6) continue;
    for (let go = 0; go < 60; go++) {
      const x = room.x + .3 + r + rnd() * (room.w - .6 - 2 * r), y = room.y + .3 + r + rnd() * (room.h - .6 - 2 * r);
      if (near.some(a => hits(a, box(x, y, w, h), .1))) continue;
      if ((plan.keepClear ?? []).some(([cx, cy, far]) => Math.hypot(x - cx, y - cy) < far + Math.hypot(w, h) / 2)) continue;      // a creature starts here
      all.push({ piece, x, y, w, h, turn: Math.floor(rnd() * 360), flip: rnd() < .5, room: room.key }); break;
    }
  }
  // the story: what the plan puts in its own place (the alarms are only lights, see builder.mjs)
  for (const [n, p] of (plan.set ?? []).entries()) {
    if (p.piece === "tracks-raptor" && library.pieces["print-raptor"]) { all.push(...trail(plan, library, p, n + 1, rnd)); continue; }
    const [w, h] = library.pieces[p.piece].size, k = p.scale ?? 1; all.push({ piece: p.piece, x: p.x, y: p.y, w: w * k, h: h * k, turn: p.turn ?? 0, flip: !!p.flip, room: at(plan, Math.floor(p.x), Math.floor(p.y)), set: n + 1 }); }
  vary(all, library, rnd);
  return all.sort((a, b) => !!b.rug - !!a.rug || !!library.pieces[b.piece].flat - !!library.pieces[a.piece].flat);      // what lies flat goes underneath
}

/** Footprints one by one: left, right, never quite straight, so no two trails are the same. */
function trail(plan, library, p, set, rnd) {
  const [w, h] = library.pieces["print-raptor"].size, out = [], steps = 6 + Math.floor(rnd() * 3), bend = (rnd() - .5) * 7;
  let way = p.turn ?? 0, x = p.x - Math.cos(way * Math.PI / 180) * 1.8, y = p.y - Math.sin(way * Math.PI / 180) * 1.8, foot = rnd() < .5 ? 1 : -1;
  for (let i = 0; i < steps; i++, foot = -foot) {
    const a = way * Math.PI / 180, off = foot * (.2 + rnd() * .08), px = x - Math.sin(a) * off, py = y + Math.cos(a) * off, room = at(plan, Math.floor(px), Math.floor(py));
    if (room !== ".") out.push({ piece: "print-raptor", x: px, y: py, w, h, turn: (way + (rnd() - .5) * 16 + 360) % 360, flip: false, room, set });
    const step = .5 + rnd() * .16; x += Math.cos(a) * step; y += Math.sin(a) * step; way += bend + (rnd() - .5) * 5;
  }
  return out;
}
/** Eyes find repeats at once. Things with several looks take the one that is least used and farthest from its twin. */
function vary(all, library, rnd) {
  const used = {};
  for (const p of all) {
    const looks = library.looks?.[p.piece]; if (!looks) continue;
    const score = n => { const mine = used[n] ?? [], near = Math.min(40, ...mine.map(o => Math.hypot(o.x - p.x, o.y - p.y))); return near - mine.length * 6 + rnd() * 3; };
    const look = looks.map(n => [score(n), n]).sort((a, b) => b[0] - a[0])[0][1], piece = library.pieces[look];
    (used[look] ??= []).push(p); p.look = look;
    if (piece.flat) { const k = p.piece === "print-raptor" ? 1 : .9 + rnd() * .2; [p.w, p.h] = piece.size.map(n => n * k); }      // furniture keeps the space that was measured for it
  }
}

const middleSquare = (plan, room, d) => {                         // the square just inside a doorway
  for (const [x, y] of [[d.x0 + .5, (d.y0 + d.y1) / 2], [d.x1 - .5, (d.y0 + d.y1) / 2], [(d.x0 + d.x1) / 2, d.y0 + .5], [(d.x0 + d.x1) / 2, d.y1 - .5]].map(p => p.map(Math.floor)))
    if (at(plan, x, y) === room.key) return [x, y];
  return null;
};
/** Can one still walk between all the doorways of the room? */
function open(room, areas, ways) {
  if (ways.length < 2) return true;
  const free = (x, y) => x >= room.x && y >= room.y && x < room.x + room.w && y < room.y + room.h && !areas.some(a => hits(a, { x0: x + .2, x1: x + .8, y0: y + .2, y1: y + .8 }));
  const seen = new Set([String(ways[0])]), todo = [ways[0]];
  while (todo.length) { const [x, y] = todo.pop(); for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (!seen.has(`${nx},${ny}`) && free(nx, ny)) { seen.add(`${nx},${ny}`); todo.push([nx, ny]); } }
  return ways.every(w => seen.has(String(w)));
}
