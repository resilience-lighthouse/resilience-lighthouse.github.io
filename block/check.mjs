// Run: node check.mjs
import { utci } from './utci.js';
import { sun, WEATHER, felt, heightGrid, sunlight, sky, toF } from './heat.js';
import { crownOf, trunk, later, NEW } from './grow.js';
import { street, newTree } from './place.js';
import { chain, facing, nameOf } from './site.js';
import assert from 'node:assert';
const near = (a, b, e, m) => assert(Math.abs(a - b) <= e, `${m}: ${a} vs ${b}`);
near(utci(25, 25, 1, 50), 24.6, .05, 'UTCI documentation example');
const s = sun(12.94); near(Math.asin(s.up) * 180 / Math.PI, 90 - 40.815 + 23.4, .1, 'noon altitude'); near(s.e, 0, .01, 'due south at solar noon');
near(sun(5.42).up, 0, .02, 'sunrise');
// A 10 m wall 5 m south of the point: shade when tan(altitude) < 8.9/5, and about half the horizon taken.
const wall = heightGrid([{ r: [[[-60, -15], [60, -15], [60, -5], [-60, -5], [-60, -15]]], h: 10 }], 100, 100);
const at = deg => ({ x: 0, y: -Math.cos(deg * Math.PI / 180), up: Math.sin(deg * Math.PI / 180) });
assert.equal(sunlight(wall, [], 0, 0, at(55)), 0); assert.equal(sunlight(wall, [], 0, 0, at(65)), 1);
near(sky(wall, [], 0, 0).wall, .5 * (1 - Math.cos(Math.atan(8.9 / 5))), .06, 'long wall view factor');
const open = { open: 1, wall: 0, cover: 0 }, tree = { open: .45, wall: .1, cover: .45 };
for (const w of WEATHER) {
  const up = sun(w.hour).up, a = felt(w, up, open, 1, 1), b = felt(w, up, tree, .03, .1);
  console.log(w.hour, 'air', toF(w.ta).toFixed(0), '| sun mrt', a.mrt.toFixed(1), 'utci F', toF(a.utci).toFixed(0), '| shade mrt', b.mrt.toFixed(1), 'utci F', toF(b.utci).toFixed(0));
  assert(a.utci > b.utci && a.mrt < 80 && b.mrt > w.ta - 8);
}
// Growth: Queens equations against median trunks in city records, inches after 10, 8 and 6 years.
for (const [y, inch] of [[10, 6], [8, 5], [6, 4]]) near(trunk(y) / 2.54, inch, .15, `trunk after ${y} years`);
near(2 * crownOf(NEW, 81.6).r, 17.91, .1, 'zelkova crown at the largest trunk the equations cover');
near(later(NEW, trunk(10), 10), trunk(20), .01, 'standing trees follow the same curve'); assert(later('Platanus', 150, 30) === 150);
// Placement: an east-west street with a tall wall on its south side. A tree at the sunny north curb does more.
const kind = (x, y) => Math.abs(x) > 60 ? 0 : y > 4 && y < 9 ? 2 : y < -4 && y > -9 ? 2 : Math.abs(y) <= 4 ? 1 : 0, walk = [];
for (let y = -8.5; y < 9; y++) for (let x = -39.5; x < 40; x++) if (kind(x, y) === 2) walk.push({ x, y });
const south = heightGrid([{ r: [[[-60, -30], [60, -30], [60, -9], [-60, -9], [-60, -30]]], h: 18 }], 100, 100);
const S = street(south, () => [], walk, kind, h => { const q = sun(h); return { x: q.e, y: q.n, up: q.up }; }, x => Math.abs(x) < 10), r = S.at(20).today;
assert(r[0].y > 0 && r.at(-1).y < 0 && r[0].g > r.at(-1).g); assert(S.at(30).today[0].g > r[0].g && r[0].g > S.at(0).today[0].g);
const one = newTree(r[0].x, r[0].y, 20); assert.equal(S.at(20).gain([one], [one]), 0, 'a second tree in the same place adds nothing');
const worth = S.worth(), best = worth[0]; assert(best.g >= worth.at(-1).g); near(S.life(y => [newTree(best.x, best.y, y)]), best.g, 1e-9, 'a tree in the best spot scores 100');
// Counting under a shadow pattern gives the same heat, spot by spot, as working out every square metre anew.
for (const y of [0, 20]) for (const others of [[], [newTree(best.x, best.y, y)]]) for (const s of S.at(y).rank(others)) assert.equal(s.g, S.at(y).gain([newTree(s.x, s.y, y)], others), 'pattern count');
// The block: pieces of one street are joined until another street meets them.
const row = (name, ...line) => ({ name, line }), rows = [row('E  149 ST', [0, 0], [50, 0]), row('E  149 ST', [90, 2], [50, 0]), row('E  149 ST', [90, 2], [200, 5]), row('BROOK AVE', [0, -50], [0, 0]), row('ST ANNS AVE', [90, 2], [90, 80])];
const c = chain(rows, 60, 10, 'EAST 149 STREET'); if (c.line[0][0]) { c.line.reverse(); c.ends.reverse(); } assert.deepEqual([c.ends, c.line], [['Brook Avenue', 'St Anns Avenue'], [[0, 0], [50, 0], [90, 2]]]);
for (const [raw, name] of [['W  134 ST', 'West 134th Street'], ['BAY 07 STREET', 'Bay 7th Street'], ['AVE OF THE AMERICAS', 'Avenue of the Americas'], ['AVE S', 'Avenue S'], ['7 AVE S', '7th Avenue South'], ['GRAND CONC', 'Grand Concourse'], ['22 AVE', '22nd Avenue']]) assert.equal(nameOf(raw), name);
// A street at 20 degrees to the grid has the same open curb as a straight one: nothing is lost to a false corner.
const cs = Math.cos(.35), sn = Math.sin(.35), slant = (x, y) => kind(x * cs + y * sn, y * cs - x * sn), side = []; for (let y = -29.5; y < 30; y++) for (let x = -39.5; x < 40; x++) if (slant(x, y) === 2) side.push({ x, y });
const F = { lines: [[[-60 * cs, -60 * sn], [60 * cs, 60 * sn]]], from: -20, to: 20 }, none = heightGrid([], 100, 100), sunAt = h => { const q = sun(h); return { x: q.e, y: q.n, up: q.up }; };
const turned = street(none, () => [], side, slant, sunAt, () => true, facing(F, slant)); assert(turned.spots.length > 60 && turned.lost.corner === 0, 'open curb on a slanted street');
console.log('all checks pass');
