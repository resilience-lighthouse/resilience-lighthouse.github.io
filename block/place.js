// Where on the block a new street tree helps most.
// Measure: sidewalk heat, the hours of very strong heat stress (UTCI above 38 C, 8 am to 7 pm) added up over every
// square metre of sidewalk.
import { WEATHER, PERSON, LEAF, sunlight, throughShade, sky, horizon, felt } from './heat.js';
import { crownOf, trunk, NEW } from './grow.js';

// Ages the model works out, and the years each one stands for.
export const LIFE = [[0, 5], [10, 10], [20, 10], [30, 5]];
const HOT = 38;
const past = (shades, x, y, d) => d.up <= .02 ? 0 : throughShade(shades, x, y, PERSON, d.x, d.y, d.up); // sun left after leaves and fabric
// Spacing from NYC Parks, Tree Planting Standards (2008): 25 ft from other trees, 30 ft from the crossing, room to pass.
const APART = 7.6, CORNER = 9.1, ROOM = 3;
export const newTree = (x, y, years) => ({ x, y, ...crownOf(NEW, trunk(years)) });

// treesAt(years): the standing trees, grown by that many years. walk: [{x, y}] sidewalk squares, 20 m past the frame so that
// no shade is missed; inFrame(x, y): may a tree go here; kind(x, y): 0 building or yard, 1 road, 2 sidewalk;
// dir(hour): sun in plan axes. facing(x, y): which way the road lies, as a unit vector, where the street bends or stands at an
// angle to the axes; without it the road is looked for along the axes.
export function street(grid, treesAt, walk, kind, dir, inFrame, facing) {
  const hours = WEATHER.map(w => ({ w, d: dir(w.hour) })), tops = new Map(), key = c => Math.floor(c.x / 2) + ',' + Math.floor(c.y / 2);
  // Buildings stay put, so their shade and horizon are worked out once. Sky view is shared by 2 m squares.
  const bare = walk.map(c => { const k = key(c); if (!tops.has(k)) tops.set(k, { x: c.x, y: c.y, t: horizon(grid, c.x, c.y) }); return { ...c, k, sun: hours.map(h => sunlight(grid, [], c.x, c.y, h.d)) }; });
  const AX = [[1, 0], [-1, 0], [0, 1], [0, -1]], spots = [], trunks = treesAt(0), lost = { narrow: 0, corner: 0, tree: 0 };
  const inset = facing ? 1 : 0; // look for the crossing a metre in from the curb, so a bend is not taken for a corner
  for (const { x, y } of walk) {
    if (!inFrame(x, y)) continue;
    const curb = facing ? facing(x, y) : AX.find(([a, b]) => kind(x + a * 1.2, y + b * 1.2) === 1); if (!curb) continue;
    const [a, b] = curb; let room = 0, corner = false;
    while (room < 9 && kind(x - a * room, y - b * room) === 2) room += .5;
    for (let d = 1; d <= CORNER; d++) for (const e of [d, -d]) if (kind(x - a * inset + b * e, y - b * inset - a * e) === 1) corner = true;
    if (room < ROOM) lost.narrow++; else if (corner) lost.corner++; else if (trunks.some(t => Math.hypot(t.x - x, t.y - y) < APART)) lost.tree++; else spots.push({ x, y });
  }
  const store = new Map();
  const at = years => { if (!store.has(years)) store.set(years, survey(years)); return store.get(years); };
  // The sidewalk squares and the open spots sit on one 1 m lattice, so a square is found by its place in the lattice.
  const x0 = Math.min(...walk.map(c => c.x)), y0 = Math.min(...walk.map(c => c.y)), wide = Math.max(...walk.map(c => c.x)) - x0 + 1, deep = Math.max(...walk.map(c => c.y)) - y0 + 1;
  const index = new Int32Array(walk.length ? wide * deep : 0).fill(-1); walk.forEach((c, n) => { index[(c.y - y0) * wide + c.x - x0] = n; });
  function survey(years) {
  const trees = treesAt(years), v = new Map([...tops].map(([k, o]) => [k, sky(grid, trees, o.x, o.y, o.t)]));
  const cells = bare.map(c => {
    const near = trees.filter(t => Math.hypot(t.x - c.x, t.y - c.y) < 60), w = v.get(c.k), lit = hours.map((h, k) => c.sun[k] && past(near, c.x, c.y, h.d));
    return { x: c.x, y: c.y, v: w, lit, hot: hours.map((h, k) => felt(h.w, h.d.up, w, lit[k], lit[k]).utci > HOT) };
  });
  const total = cells.reduce((s, c) => s + c.hot.filter(Boolean).length, 0);
  // Is this hot hour still hot with the others in place, and gone once `cut` of the sun is left?
  const goes = (c, k, left, cut) => {
    const h = hours[k]; if (left < 1 && felt(h.w, h.d.up, c.v, c.lit[k] * left, c.lit[k] * left).utci <= HOT) return false;
    const l = c.lit[k] * left * cut; return felt(h.w, h.d.up, c.v, l, l).utci <= HOT;
  };
  // Heat hours that shades take away, given others already placed. The sky view stays as today, which leaves out a small extra gain.
  function gain(shades, others = []) {
    let n = 0;
    for (const c of cells) {
      if (!shades.some(o => Math.hypot(o.x - c.x, o.y - c.y) < 60)) continue;
      hours.forEach((h, k) => {
        if (!c.hot[k]) return;
        const cut = past(shades, c.x, c.y, h.d); if (cut < 1 && goes(c, k, others.length ? past(others, c.x, c.y, h.d) : 1, cut)) n++;
      });
    }
    return n;
  }
  // The same count for one new tree on every open spot. Each new tree of one age has the same crown, so at a given hour its
  // shadow covers the same pattern of squares wherever it stands. Mark the squares where shade would end a hot hour, then
  // count the marks under the pattern. check.mjs holds this equal to gain().
  let shadow;
  const pattern = () => shadow ??= hours.map(h => {
    const t = [newTree(0, 0, years)], out = [];
    for (let y = -59; y < 60; y++) for (let x = -59; x < 60; x++) if (Math.hypot(x, y) < 60 && past(t, x, y, h.d) < 1) out.push([x, y]);
    return out;
  });
  const free = others => spots.filter(s => others.every(o => o.a || Math.hypot(o.x - s.x, o.y - s.y) >= APART));
  function rank(others = []) {
    const ends = hours.map((h, k) => Uint8Array.from(cells, c => c.hot[k] && goes(c, k, others.length ? past(others, c.x, c.y, h.d) : 1, LEAF)));
    return free(others).map(s => {
      let g = 0; const i = s.x - x0, j = s.y - y0;
      pattern().forEach((p, k) => { for (const [x, y] of p) { const a = i + x, b = j + y; if (a >= 0 && a < wide && b >= 0 && b < deep) { const n = index[b * wide + a]; if (n >= 0) g += ends[k][n]; } } });
      return { ...s, g };
    }).sort((a, b) => b.g - a.g);
  }
  return { total, gain, rank, today: rank() };
  }
  // A spot's worth: heat hours a day a tree there takes away, added up over its first 30 years. others(years): shades already placed.
  const life = shadesAt => LIFE.reduce((s, [y, w]) => s + w * at(y).gain(shadesAt(y)), 0);
  function worth(othersAt = () => []) {
    const m = new Map();
    for (const [y, w] of LIFE) for (const s of at(y).rank(othersAt(y))) { const k = s.x + ',' + s.y; m.set(k, { x: s.x, y: s.y, g: (m.get(k)?.g || 0) + w * s.g }); }
    return [...m.values()].sort((a, b) => b.g - a.g);
  }
  return { spots, lost, at, life, worth };
}
