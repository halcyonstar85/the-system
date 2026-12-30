// Paints the floor and walls of a plan into one picture. Needs only a browser, not Foundry.
import { at, dice, lines } from "./map-maker-plan.mjs";

const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`Missing picture: ${src}`)); i.src = src; });
const sheet = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
const TINT = { cold: "rgba(70,120,160,.20)", warm: "rgba(130,105,45,.30)", oily: "rgba(45,32,18,.38)", dirty: "rgba(88,70,38,.30)", crawl: "rgba(30,20,10,.55)" };

export async function paint(plan, size, folder) {
  const [floor, wall, tiles, warm] = await Promise.all(["floor-concrete", "wall-concrete", "floor-tiles", "floor-public"].map(n => load(`${folder}/${n}.webp`)));
  const W = plan.width * size, H = plan.height * size, page = sheet(W, H), c = page.getContext("2d", { alpha: false }), rnd = dice(4);
  const between = (a, b) => a + (b - a) * rnd();
  c.fillStyle = "#07090c"; c.fillRect(0, 0, W, H);
  const cells = [];
  for (let y = 0; y < plan.height; y++) for (let x = 0; x < plan.width; x++) if (at(plan, x, y) !== ".") cells.push([x, y]);
  const zoom = size / 96;

  // the plain floor first, then soft-edged patches of it turned every which way, so no repeat is left to see
  c.save(); c.scale(zoom, zoom); c.fillStyle = c.createPattern(floor, "repeat"); for (const [x, y] of cells) c.fillRect(x * 96, y * 96, 96, 96); c.restore();
  const blob = sheet(512, 512), b = blob.getContext("2d"); b.drawImage(floor, 0, 0, 512, 512); b.globalCompositeOperation = "destination-in";
  const soft = b.createRadialGradient(256, 256, 0, 256, 256, 256); soft.addColorStop(0, "#000"); soft.addColorStop(.55, "#000"); soft.addColorStop(1, "transparent"); b.fillStyle = soft; b.fillRect(0, 0, 512, 512);
  for (let n = cells.length * .55; n > 0; n--) {
    const [x, y] = cells[Math.floor(rnd() * cells.length)], k = between(.8, 1.15) * zoom;
    c.save(); c.translate((x + rnd()) * size, (y + rnd()) * size); c.rotate(rnd() * 6.283); c.scale(k, k); c.drawImage(blob, -256, -256); c.restore();
  }
  // tiled rooms: two tiles to a square, dimmed to fit the rest, with stains from the concrete showing through
  for (const r of plan.rooms.filter(r => r.floor === "tiles")) {
    c.save(); c.translate(r.x * size, r.y * size); c.scale(zoom * .75, zoom * .75); c.fillStyle = c.createPattern(tiles, "repeat"); c.globalAlpha = .88; c.fillRect(0, 0, r.w * 128, r.h * 128); c.restore();
    c.fillStyle = "rgba(22,28,30,.42)"; c.fillRect(r.x * size, r.y * size, r.w * size, r.h * size);
  }
  // the visitors' side: one warm even floor 
  for (const [x, y, w, h] of [...plan.rooms.filter(r => r.floor === "public").map(r => [r.x, r.y, r.w, r.h]), ...(plan.publicHalls ?? [])]) {
    c.save(); c.beginPath(); c.rect(x * size, y * size, w * size, h * size); c.clip(); c.scale(zoom, zoom); c.fillStyle = c.createPattern(warm, "repeat"); c.globalAlpha = .8; c.fillRect(x * 96, y * 96, w * 96, h * 96); c.restore();
    c.fillStyle = "rgba(30,24,18,.45)"; c.fillRect(x * size, y * size, w * size, h * size);
  }
  // each room its own quiet tint
  const tint = new Map(plan.rooms.map(r => [r.key, TINT[r.floor]])); tint.set("c", TINT.crawl);
  for (const [x, y] of cells) if (tint.get(at(plan, x, y))) { c.fillStyle = tint.get(at(plan, x, y)); c.fillRect(x * size, y * size, size, size); }
  // big soft stains
  for (let n = cells.length * .1; n > 0; n--) {
    const [x, y] = cells[Math.floor(rnd() * cells.length)], r = between(2, 6) * size, px = (x + .5) * size, py = (y + .5) * size;
    const [rgb, a] = [["0,0,0", .18], ["0,0,0", .15], ["150,175,180", .1], ["74,62,34", .16]][Math.floor(rnd() * 4)], g = c.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(px - r, py - r, 2 * r, 2 * r);
  }
  // walls: shadow, then rock over everything outside, then the wall itself
  const all = lines(plan).filter(l => !l.kind), path = new Path2D(); for (const l of all) { path.moveTo(l.x1 * size, l.y1 * size); path.lineTo(l.x2 * size, l.y2 * size); }
  c.lineCap = c.lineJoin = "round"; c.strokeStyle = "rgba(0,0,0,.06)"; for (let w = 20; w < 150; w += 10) { c.lineWidth = w * zoom; c.stroke(path); }
  c.fillStyle = "#07090c"; for (let y = 0; y < plan.height; y++) for (let x = 0; x < plan.width; x++) if (at(plan, x, y) === ".") c.fillRect(x * size, y * size, size, size);
  const strip = sheet(wall.width * 2, wall.height * 2), s = strip.getContext("2d");
  for (const [fx, fy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { s.setTransform(fx, 0, 0, fy, fx < 0 ? strip.width : 0, fy < 0 ? strip.height : 0); s.drawImage(wall, 0, 0); }
  c.lineCap = "square"; c.strokeStyle = "#101315"; c.lineWidth = 30 * zoom; c.stroke(path); c.strokeStyle = c.createPattern(strip, "repeat"); c.lineWidth = 24 * zoom; c.stroke(path);
  // glass: a dark steel frame with a pale pane in it
  for (const l of lines(plan).filter(l => l.kind === "glass")) for (const [color, w] of [["#101315", 22], ["#59656a", 16], ["#a9d3d6", 8], ["#e2f4f4", 2]]) {
    c.lineCap = "butt"; c.strokeStyle = color; c.lineWidth = w * zoom; c.beginPath(); c.moveTo(l.x1 * size, l.y1 * size); c.lineTo(l.x2 * size, l.y2 * size); c.stroke();
  }
  return page;
}
