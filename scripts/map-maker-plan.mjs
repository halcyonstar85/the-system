// The rules of a dungeon plan, with nothing of Foundry in them, so they can be tested on their own.
// rows: one letter for each square: "." rock, "h" hallway, "c" crawl space, A-Z a room.
// kinds: door, gate (locked), vent, broken (torn open), open (nothing there), glass (see through, not walk through).
// doors: [x, y, "v" or "h", kind]: on the left ("v") or top ("h") edge of square x, y.

export const at = (plan, x, y) => plan.rows[y]?.[x] ?? ".";
const joined = (a, b) => a === b || (a + b === "hc") || (a + b === "ch");

/** Every edge between squares that is a wall or a door, one square long: [x, y, "v"/"h", kind or null]. */
function edges(plan) {
  const doors = new Map(plan.doors.map(([x, y, way, kind]) => [`${x},${y},${way}`, kind])), out = [];
  for (let y = 0; y <= plan.height; y++) for (let x = 0; x <= plan.width; x++) {
    for (const [way, bx, by] of [["v", x - 1, y], ["h", x, y - 1]]) {
      const a = at(plan, x, y), b = at(plan, bx, by), kind = doors.get(`${x},${y},${way}`) ?? null;
      if (a === "." && b === ".") continue;
      if (kind) out.push([x, y, way, kind]);
      else if (!joined(a, b) && !pen(plan, x, y, way)) out.push([x, y, way, null]);
    }
  }
  return out;
}
/** The short passage behind a pen gate belongs to the pen: no wall between them. */
function pen(plan, x, y, way) {
  return way === "v" && plan.doors.some(d => d[0] === x - 1 && d[1] === y && d[2] === "v" && d[3] === "gate")
    && at(plan, x - 1, y) === "h" && at(plan, x, y) !== "." && at(plan, x - 1, y - 1) !== at(plan, x, y) && isShort(plan, x - 1, y);
}
const isShort = (plan, x, y) => at(plan, x - 1, y) !== "h" && at(plan, x + 1, y) !== "h";

/** Walls and doors as long straight lines, in squares: {x1, y1, x2, y2, kind}. */
export function lines(plan) {
  const groups = new Map(), out = [];
  for (const [x, y, way, kind] of edges(plan)) {
    const key = `${way}|${way === "v" ? x : y}|${kind}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(way === "v" ? y : x);
  }
  for (const [key, spots] of groups) {
    const [way, line, kind] = key.split("|"), fixed = Number(line);
    spots.sort((a, b) => a - b);
    for (let i = 0; i < spots.length;) {
      let j = i; while (spots[j + 1] === spots[j] + 1) j++;
      const [from, to] = [spots[i], spots[j] + 1];
      out.push({ ...(way === "v" ? { x1: fixed, y1: from, x2: fixed, y2: to } : { x1: from, y1: fixed, x2: to, y2: fixed }), kind: kind === "null" ? null : kind });
      i = j + 1;
    }
  }
  return out;
}

/** Squares that can be walked to from the start, doors counted as open, glass as shut. */
export function reachable(plan) {
  const shut = new Set(edges(plan).filter(e => !e[3] || e[3] === "glass").map(([x, y, way]) => `${x},${y},${way}`));
  const seen = new Set([String(plan.start)]), todo = [plan.start];
  while (todo.length) {
    const [x, y] = todo.pop();
    for (const [nx, ny, edge] of [[x + 1, y, `${x + 1},${y},v`], [x - 1, y, `${x},${y},v`], [x, y + 1, `${x},${y + 1},h`], [x, y - 1, `${x},${y},h`]]) {
      if (at(plan, nx, ny) === "." || shut.has(edge) || seen.has(`${nx},${ny}`)) continue;
      seen.add(`${nx},${ny}`); todo.push([nx, ny]);
    }
  }
  return seen;
}

/** The same numbers every time for the same seed. */
export function dice(seed) {
  return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
