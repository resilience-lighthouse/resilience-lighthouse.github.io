// From an address to a block: the street between two corners, its direction, its names and its community board.
import { axes } from './ground.js';

const CITY = 'https://data.cityofnewyork.us/resource/', RAD = Math.PI / 180, LONG = 320, MARGIN = 20;
const BOROUGHS = ['Manhattan', 'Bronx', 'Brooklyn', 'Queens', 'Staten Island'];
// The block the tool opens with. Its frame is fixed, so its scores and every link shared before addresses existed stay the same.
export const HOME = { lat: 40.81504, lon: -73.94504, rot: 29 * RAD, hx: 90, hy: 48, far: 95, edge: 20, trees: 45, box: .0024, home: true,
  street: 'West 134th Street', where: 'Harlem', borough: 'Manhattan', board: 10, checked: true,
  best: 7615 }; // heat hours its best spot takes away over 30 years, December 2026: the yardstick for blocks in deep shade
// Centres of the four areas compared with SOLWEIG, each 180 by 96 m along the Harlem street grid.
const CHECKED = [[40.81504, -73.94504], [40.8100, -73.9485], [40.8092, -73.9483], [40.8027, -73.9535]];

// One city dataset. A request that fails or takes over 12 seconds is tried once more, then given up.
export async function soda(id, query, again = true) {
  try {
    const r = await fetch(`${CITY}${id}.json?` + new URLSearchParams(typeof query === 'string' ? { $where: query, $limit: 5000 } : query), { signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw new Error(`NYC Open Data answered ${r.status}`);
    return await r.json();
  } catch (e) { if (again) return soda(id, query, false); throw e; }
}
// ---------- names. The city writes W  134 ST, BAY 07 STREET, AVE OF THE AMERICAS.
const LONGER = { ST: 'Street', AVE: 'Avenue', BLVD: 'Boulevard', PL: 'Place', RD: 'Road', DR: 'Drive', LN: 'Lane', CT: 'Court', TER: 'Terrace', PKWY: 'Parkway', SQ: 'Square', PLZ: 'Plaza', EXPY: 'Expressway', HWY: 'Highway', CIR: 'Circle', CRES: 'Crescent', TPKE: 'Turnpike', CONC: 'Concourse', VLG: 'Village', GDNS: 'Gardens', GRN: 'Green', ALY: 'Alley', TRL: 'Trail', PROM: 'Promenade', ESPL: 'Esplanade', HL: 'Hill', CV: 'Cove' };
const FIRST = { E: 'East', W: 'West', N: 'North', S: 'South', AVE: 'Avenue', FT: 'Fort', MT: 'Mount', SAINT: 'St' }, SMALL = new Set(['of', 'the', 'and']);
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
export function nameOf(raw) {
  const w = String(raw || '').trim().toUpperCase().replace(/B'WAY/, 'BROADWAY').replace(/'(?= |$)/g, '').split(/\s+/), last = w.length - 1;
  const side = last > 1 && 'EWNS'.includes(w[last]) && w[last].length === 1 && w[0] !== 'AVE'; // Central Park W, 7 Ave S; but Ave S is a letter
  return w.map((t, i) => {
    if (/^\d+$/.test(t)) return nth(+t);
    if (i === 0 && last && FIRST[t]) return FIRST[t];
    if (i === last && side) return FIRST[t];
    if (i && LONGER[t] && i === last - side) return LONGER[t];
    const s = t.toLowerCase(); return i && SMALL.has(s) ? s : s.replace(/(^|[-'])[a-z]/g, c => c.toUpperCase());
  }).join(' ');
}
const ALSO = { '6th avenue': 'avenue of the americas', 'lenox avenue': 'malcolm x boulevard' }, plain = raw => { const n = nameOf(raw).toLowerCase(); return ALSO[n] || n; };
const same = (a, b) => plain(a) === plain(b);

// ---------- address search (NYC Planning GeoSearch). The visitor picks from the list, since one address can exist in two boroughs.
export async function search(text) {
  const r = await fetch('https://geosearch.planninglabs.nyc/v2/search?' + new URLSearchParams({ text, size: 6 }), { signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error(`Address search answered ${r.status}`);
  const seen = new Set();
  return (await r.json()).features.map(({ geometry: { coordinates: [lon, lat] }, properties: p }) => ({
    lat, lon, street: p.housenumber ? p.street : '', label: [p.housenumber ? `${p.housenumber} ${nameOf(p.street)}` : nameOf(p.name), p.neighbourhood, p.borough].filter(Boolean).join(', '),
  })).filter(p => !seen.has(p.label) && seen.add(p.label));
}

// ---------- the block
const len = l => l.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0);
// Nearest point of a line: { d: distance, p: the point, inside: false when it is one of the line's two ends }
export function nearest(line, x, y) {
  let best = { d: Infinity };
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy, t = q ? ((x - a[0]) * dx + (y - a[1]) * dy) / q : 0, u = Math.max(0, Math.min(1, t));
    const p = [a[0] + u * dx, a[1] + u * dy], d = Math.hypot(p[0] - x, p[1] - y);
    if (d < best.d) best = { d, p, inside: !(t < 0 && i === 1 || t > 1 && i === line.length - 1) };
  }
  return best;
}
// Pure part, so that check.mjs can test it: rows from the city's Centerline, in metres. Returns the chain of pieces between two corners.
export function chain(rows, x, y, street) {
  const named = rows.filter(r => same(r.name, street)), near = (list, far) => list.map(r => ({ r, d: nearest(r.line, x, y).d })).filter(o => o.d < far).sort((a, b) => a.d - b.d)[0]?.r;
  const first = street && near(named, 150) || near(rows, 150); if (!first) return null;
  const touch = (r, p) => [r.line[0], r.line.at(-1)].some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.5), used = new Set([first]);
  let line = first.line; const ends = [null, null];
  for (const side of [0, 1]) for (;;) {
    const [p, back] = side ? [line.at(-1), line.at(-2)] : [line[0], line[1]], here = rows.filter(r => !used.has(r) && touch(r, p));
    const other = here.filter(r => !same(r.name, first.name)).map(r => nameOf(r.name)).sort()[0]; if (other) { ends[side] = other; break; }
    // The same street goes on: take the piece that bends least.
    const go = [p[0] - back[0], p[1] - back[1]], n = Math.hypot(...go);
    const next = here.map(r => { const l = Math.hypot(r.line[0][0] - p[0], r.line[0][1] - p[1]) < 1.5 ? r.line : [...r.line].reverse(), v = [l[1][0] - l[0][0], l[1][1] - l[0][1]]; return { r, l, c: (go[0] * v[0] + go[1] * v[1]) / n / (Math.hypot(...v) || 1) }; }).sort((a, b) => b.c - a.c)[0];
    if (!next || next.c < 0 || len(line) > 1500) break;
    used.add(next.r); line = side ? [...line, ...next.l.slice(1)] : [...[...next.l].reverse().slice(0, -1), ...line];
  }
  return { name: first.name, line, ends, used };
}
// Is this address inside the drawing the tool opens with?
export const atHome = ({ lat, lon, street }) => { const [x, y] = axes(HOME).plan([lon, lat]); return same(street, HOME.street) && Math.abs(x) <= HOME.hx && Math.abs(y) <= HOME.hy; };
// place: { lat, lon, street } from the search, or { lat, lon, street, rot, hx, hy } from a shared link, whose frame is kept.
export async function locate(place) {
  const { lat, lon, street } = place, a = .0032, b = .0042, box = [[-b, -a], [b, -a], [b, a], [-b, a], [-b, -a]].map(([x, y]) => `${lon + x} ${lat + y}`).join(',');
  const [rows, cd] = await Promise.all([
    soda('inkn-q76z', { $select: 'the_geom,full_street_name', $where: `intersects(the_geom,'POLYGON((${box}))') and rw_type='1' and status='2' and full_street_name is not null`, $limit: 2000 }),
    soda('5crt-au7u', { $select: 'boro_cd', $where: `intersects(the_geom,'POINT(${lon} ${lat})')` }),
  ]);
  const flat = axes({ lat, lon, rot: 0 }), lines = rows.flatMap(r => r.the_geom.coordinates.map(l => ({ name: r.full_street_name, line: l.map(flat.plan) })));
  const c = chain(lines, 0, 0, street); if (!c) return null;
  // The street runs along the x axis from corner to corner, west to east. A very long block is cut to the part around the address.
  let [p, q] = [c.line[0], c.line.at(-1)]; if (q[0] < p[0]) { [p, q] = [q, p]; c.line.reverse(); c.ends.reverse(); }
  const span = Math.hypot(q[0] - p[0], q[1] - p[1]), whole = span > 1 ? Math.atan2(q[1] - p[1], q[0] - p[0]) : 0, cut = span > LONG;
  let frame = place.hx ? place : null;
  if (!frame) {
    const cs = Math.cos(whole), sn = Math.sin(whole), turn = ([x, y]) => [x * cs + y * sn, y * cs - x * sn], l = c.line.map(turn), at = nearest(l, 0, 0).p[0];
    const lo = l[0][0], hi = l.at(-1)[0], x0 = cut ? Math.max(lo, Math.min(hi - LONG, at - LONG / 2)) : lo, x1 = cut ? x0 + LONG : hi;
    const ys = l.filter(([x]) => x >= x0 - 1 && x <= x1 + 1).map(v => v[1]).concat(cut ? [nearest(l, x0, 0).p[1], nearest(l, x1, 0).p[1]] : []), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, [clon, clat] = flat.lonlat([mx * cs - my * sn, mx * sn + my * cs]);
    // Rounded as the link writes them, so a shared link gives the very same squares.
    frame = { lat: +clat.toFixed(6), lon: +clon.toFixed(6), rot: +(-whole / RAD).toFixed(2) * RAD, hx: Math.max(60, Math.ceil((x1 - x0) / 2) + MARGIN), hy: Math.max(48, Math.min(90, Math.ceil((y1 - y0) / 2) + 40)) };
  }
  const { plan } = axes(frame), here = l => l.map(v => plan(flat.lonlat(v))), main = here(c.line), xs = main.map(v => v[0]), half = frame.hx - (frame.hx > 60 ? MARGIN : 0);
  const from = Math.max(-half, Math.min(...xs)), to = Math.min(half, Math.max(...xs));
  // The other carriageway of a divided street has the same name and runs alongside.
  const twins = lines.filter(r => !c.used.has(r) && same(r.name, c.name)).map(r => here(r.line)).filter(l => { const m = l.map(v => v[0]), y = l.reduce((s, v) => s + v[1], 0) / l.length; return Math.abs(y) < 45 && Math.min(to, Math.max(...m)) - Math.max(from, Math.min(...m)) > 10; });
  const code = +cd[0]?.boro_cd || 0, borough = BOROUGHS[Math.floor(code / 100) - 1] || 'New York City', board = code % 100;
  return {
    lat: frame.lat, lon: frame.lon, rot: frame.rot, hx: frame.hx, hy: frame.hy, far: 130, edge: 40, trees: 80,
    street: nameOf(c.name), where: borough, borough, board: board >= 1 && board <= 18 ? board : 0, ends: c.ends, cut: cut ? LONG : 0, lines: [main, ...twins], from, to,
    checked: CHECKED.some(([a, b]) => { const [x, y] = axes({ lat: a, lon: b, rot: HOME.rot }).plan([frame.lon, frame.lat]); return Math.abs(x) <= HOME.hx && Math.abs(y) <= HOME.hy; }),
  };
}
// Which way the road lies from a spot on this block's sidewalk, square to the street. Nothing on any other street.
export const facing = ({ lines, from, to }, kind) => (x, y) => {
  if (x < from || x > to) return null;
  const n = lines.map(l => nearest(l, x, y)).sort((a, b) => a.d - b.d)[0]; if (!n.inside || n.d > 22 || n.d < 1.2) return null;
  const v = [(n.p[0] - x) / n.d, (n.p[1] - y) / n.d]; if (kind(x + v[0] * 1.2, y + v[1] * 1.2) !== 1) return null;
  for (let d = 2; d < n.d; d++) if (kind(x + v[0] * d, y + v[1] * d) === 2) return null; // another sidewalk or a median lies between
  return v;
};
