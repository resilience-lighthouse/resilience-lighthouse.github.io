// Where on the block a new street tree helps most.
// Measure: sidewalk heat, the hours of very strong heat stress (UTCI above 38 C, 8 am to 7 pm) added up over every
// square metre of sidewalk.
import { WEATHER, sunlight, sky, horizon, felt } from './heat.js';
import { crownOf, trunk, NEW } from './grow.js';

// Ages the model works out, and the years each one stands for.
export const LIFE = [[0, 5], [10, 10], [20, 10], [30, 5]];
const HOT = 38, OPEN = { at: () => 0 };
// Spacing from NYC Parks, Tree Planting Standards (2008): 25 ft from other trees, 30 ft from the crossing, room to pass.
const APART = 7.6, CORNER = 9.1, ROOM = 3;
export const newTree = (x, y, years) => ({ x, y, ...crownOf(NEW, trunk(years)) });

// treesAt(years): the standing trees, grown by that many years. walk: [{x, y}] sidewalk squares, 20 m past the frame so that
// no shade is missed; inFrame(x, y): may a tree go here; kind(x, y): 0 building or yard, 1 road, 2 sidewalk;
// dir(hour): sun in plan axes.
export function street(grid, treesAt, walk, kind, dir, inFrame) {
  const hours = WEATHER.map(w => ({ w, d: dir(w.hour) })), tops = new Map(), key = c => Math.floor(c.x / 2) + ',' + Math.floor(c.y / 2);
  // Buildings stay put, so their shade and horizon are worked out once. Sky view is shared by 2 m squares.
  const bare = walk.map(c => { const k = key(c); if (!tops.has(k)) tops.set(k, { x: c.x, y: c.y, t: horizon(grid, c.x, c.y) }); return { ...c, k, sun: hours.map(h => sunlight(grid, [], c.x, c.y, h.d)) }; });
  const AX = [[1, 0], [-1, 0], [0, 1], [0, -1]], spots = [], trunks = treesAt(0);
  for (const { x, y } of walk) {
    if (!inFrame(x, y)) continue;
    const curb = AX.find(([a, b]) => kind(x + a * 1.2, y + b * 1.2) === 1); if (!curb) continue;
    const [a, b] = curb; let room = 0, corner = false;
    while (room < 9 && kind(x - a * room, y - b * room) === 2) room += .5;
    for (let d = 1; d <= CORNER; d++) if (kind(x + b * d, y + a * d) === 1 || kind(x - b * d, y - a * d) === 1) corner = true;
    if (room >= ROOM && !corner && trunks.every(t => Math.hypot(t.x - x, t.y - y) >= APART)) spots.push({ x, y });
  }
  const store = new Map();
  const at = years => { if (!store.has(years)) store.set(years, survey(years)); return store.get(years); };
  function survey(years) {
  const trees = treesAt(years), v = new Map([...tops].map(([k, o]) => [k, sky(grid, trees, o.x, o.y, o.t)]));
  const cells = bare.map(c => {
    const near = trees.filter(t => Math.hypot(t.x - c.x, t.y - c.y) < 60), w = v.get(c.k), lit = hours.map((h, k) => c.sun[k] && sunlight(OPEN, near, c.x, c.y, h.d));
    return { x: c.x, y: c.y, v: w, lit, hot: hours.map((h, k) => felt(h.w, h.d.up, w, lit[k], lit[k]).utci > HOT) };
  });
  const total = cells.reduce((s, c) => s + c.hot.filter(Boolean).length, 0);
  // Heat hours that shades take away, given others already placed. The sky view stays as today, which leaves out a small extra gain.
  function gain(shades, others = []) {
    let n = 0;
    for (const c of cells) {
      if (!shades.some(o => Math.hypot(o.x - c.x, o.y - c.y) < 60)) continue;
      hours.forEach((h, k) => {
        if (!c.hot[k]) return;
        const left = others.length ? sunlight(OPEN, others, c.x, c.y, h.d) : 1, cut = sunlight(OPEN, shades, c.x, c.y, h.d);
        if (cut === 1 || (left < 1 && felt(h.w, h.d.up, c.v, c.lit[k] * left, c.lit[k] * left).utci <= HOT)) return;
        const l = c.lit[k] * left * cut; if (felt(h.w, h.d.up, c.v, l, l).utci <= HOT) n++;
      });
    }
    return n;
  }
  const free = others => spots.filter(s => others.every(o => o.a || Math.hypot(o.x - s.x, o.y - s.y) >= APART));
  const rank = (others = []) => free(others).map(s => ({ ...s, g: gain([newTree(s.x, s.y, years)], others) })).sort((a, b) => b.g - a.g);
  return { total, gain, rank, today: rank() };
  }
  // A spot's worth: heat hours a day a tree there takes away, added up over its first 30 years. others(years): shades already placed.
  const life = shadesAt => LIFE.reduce((s, [y, w]) => s + w * at(y).gain(shadesAt(y)), 0);
  function worth(othersAt = () => []) {
    const m = new Map();
    for (const [y, w] of LIFE) for (const s of at(y).rank(othersAt(y))) { const k = s.x + ',' + s.y; m.set(k, { x: s.x, y: s.y, g: (m.get(k)?.g || 0) + w * s.g }); }
    return [...m.values()].sort((a, b) => b.g - a.g);
  }
  return { spots, at, life, worth };
}
