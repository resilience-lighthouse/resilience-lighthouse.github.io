// The block as the model sees it: city records turned into buildings, trees, sidewalks and roads in plan metres.
// A frame says which piece of the city: { lat, lon: its centre, rot: turns the street onto the x axis (radians),
// hx, hy: half its length and width in metres, far: how far past it buildings still count, edge: how far past it, along the
// street, sidewalk still counts, trees: how far past it standing trees count }.
import { DAY, sun, heightGrid, fill, inRings } from './heat.js';
import { crownOf, later } from './grow.js';

const RAD = Math.PI / 180, KY = 110574, KX = lat => 111320 * Math.cos(lat * RAD);
export function axes({ lat, lon, rot }) {
  const kx = KX(lat), c = Math.cos(rot), s = Math.sin(rot);
  return {
    plan: ([a, b]) => { const e = (a - lon) * kx, n = (b - lat) * KY; return [e * c - n * s, e * s + n * c]; },
    lonlat: ([x, y]) => [lon + (x * c + y * s) / kx, lat + (y * c - x * s) / KY],
    sunAt(hour) { const q = sun(hour, { ...DAY, lat, lon }); return { x: q.e * c - q.n * s, y: q.e * s + q.n * c, up: q.up }; },
  };
}
// The four city datasets for a frame. soda(id, where) fetches one.
export async function records(frame, soda) {
  const { lat, lon, hx, hy, far, trees, box: d } = frame, { lonlat } = axes(frame);
  const X = hx + far, Y = hy + far, corners = d ? [[-d, -d], [d, -d], [d, d], [-d, d], [-d, -d]].map(([x, y]) => [lon + x, lat + y]) : [[-X, -Y], [X, -Y], [X, Y], [-X, Y], [-X, -Y]].map(lonlat);
  const hit = `intersects(the_geom,'POLYGON((${corners.map(p => p.join(' ')).join(',')}))')`, round = d ? 230 : Math.ceil(Math.hypot(hx + trees, hy + trees));
  return Promise.all([soda('5zhs-2jue', hit), soda('hn5i-inap', `within_circle(location,${lat},${lon},${round})`), soda('52n9-sdep', hit), soda('i36f-5ih7', hit)]);
}
export function ground(frame, [B, T, W, R]) {
  const { hx, hy, far, edge } = frame, { plan, sunAt } = axes(frame), mean = (r, i) => r.reduce((s, p) => s + p[i], 0) / r.length;
  const within = (x, y, m = 0) => Math.abs(x) <= hx + m && Math.abs(y) <= hy + m;
  const polys = (rows, f) => rows.flatMap(x => x.the_geom.coordinates.map(p => f(p.map(r => r.map(plan)), x)));
  const buildings = polys(B.filter(b => b.height_roof), (r, b) => ({ r, h: b.height_roof * .3048, x: mean(r[0], 0), y: mean(r[0], 1) })).filter(b => within(b.x, b.y, far));
  const trees = T.filter(t => t.tpstructure === 'Full' && +t.dbh > 0).map(t => { const [x, y] = plan(t.geometry.match(/-?[\d.]+/g).map(Number)); return { x, y, sp: t.genusspecies, cm: t.dbh * 2.54 }; }).filter(t => within(t.x, t.y, frame.trees));
  const walks = polys(W, r => r), roads = polys(R, r => r), grid = heightGrid(buildings, hx + far, hy + far);
  // What is underfoot: 0 building or yard, 1 road, 2 sidewalk. Worked out once at the middle of every square metre; points
  // between the middles are tested against the outlines, each with its bounds so that most are skipped.
  const X = hx + edge, Y = hy + 20, w = 2 * X, h = 2 * Y, squares = new Uint8Array(w * h);
  for (const r of walks) fill(r, .5 - X, .5 - Y, w, h, n => { squares[n] = 2; }); for (const r of roads) fill(r, .5 - X, .5 - Y, w, h, n => { squares[n] = 1; });
  const bounded = ps => ps.map(r => { const a = r[0].map(p => p[0]), b = r[0].map(p => p[1]); return [r, Math.min(...a), Math.max(...a), Math.min(...b), Math.max(...b)]; }), bw = bounded(walks), br = bounded(roads);
  const inAny = (ps, x, y) => ps.some(([r, a, b, c, d]) => x >= a && x <= b && y >= c && y <= d && inRings(r, x, y));
  const kind = (x, y) => {
    if (grid.at(x, y) > 0) return 0;
    const i = x + X - .5, j = y + Y - .5;
    if (Number.isInteger(i) && Number.isInteger(j) && i >= 0 && j >= 0 && i < w && j < h) return squares[j * w + i];
    return inAny(br, x, y) ? 1 : inAny(bw, x, y) ? 2 : 0;
  };
  const walk = []; for (let y = .5 - Y; y < Y; y++) for (let x = .5 - X; x < X; x++) if (kind(x, y) === 2) walk.push({ x, y });
  // The standing trees, grown by some years. They grow along with the new one.
  const grown = new Map(), treesAt = y => { if (!grown.has(y)) grown.set(y, trees.map(t => ({ ...t, ...crownOf(t.sp, later(t.sp, t.cm, y)) }))); return grown.get(y); };
  return { buildings, trees, walks, roads, grid, kind, walk, treesAt, within, sunAt };
}
