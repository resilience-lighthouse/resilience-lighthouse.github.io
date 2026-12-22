import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { tree, formOf } from './tree.js';
import { WEATHER, sunlight, sky, horizon, felt, toF } from './heat.js';
import { street as survey, newTree, LIFE } from './place.js';
import { axes, ground, records } from './ground.js';
import { areas, inScope, openMap, reaches, why } from './map.js';
import { HOME, atHome, facing, locate, nearest, search, soda } from './site.js';

const $ = id => document.getElementById(id), RAD = Math.PI / 180, ASKED = new URLSearchParams(location.search);
const KINDS = { t: ['tree', 'trees'], c: ['shade canopy', 'shade canopies'] }, CANOPY = { a: 3, b: 1.5, z: 3 };
// ?embed: the drawing alone, on a clear background, driven by the page around it through window.block.
const EMBED = ASKED.has('embed');
if (EMBED) document.documentElement.classList.add('embed');
const say = m => { $('msg').textContent = m; };
// The loading bar. Each stage is shown before its work starts; the short pause lets the browser paint it.
const stage = (text, share) => { $('step').textContent = text; $('bar').value = share; return document.hidden ? null : new Promise(r => setTimeout(r, 30)); };

// ---------- the address. It works from the first moment, also while a street loads or when one could not be found.
$('find').onsubmit = async e => {
  e.preventDefault(); const text = $('q').value.trim(); if (!text) return;
  $('hits').replaceChildren(); $('found').textContent = 'Searching';
  let hits; try { hits = await search(text); } catch { $('found').textContent = 'The address search did not answer. Try again in a moment.'; return; }
  $('found').textContent = hits.length ? 'Choose your address:' : 'No address found. Try a house number, a street and a borough.';
  $('hits').replaceChildren(...hits.map(h => { const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.textContent = h.label; b.onclick = () => go(h); li.append(b); return li; }));
  $('hits').querySelector('button')?.focus();
};
const map = note => openMap($('map'), { note, pick: go, close: F ? () => { $('map').hidden = true; $('pick').focus(); } : null });
$('pick').onclick = () => map('');
async function go(h) {
  if (!atHome(h)) { let list; try { list = await areas(); } catch { /* the check runs again when the block loads */ } if (list && !reaches(list, [[h.lon, h.lat]], 80)) { $('hits').replaceChildren(); $('found').textContent = ''; map(why(list, h.lon, h.lat)); return; } }
  if (atHome(h)) { if (F?.home) { $('hits').replaceChildren(); $('found').textContent = 'That address is on the street you see.'; $('map').hidden = true; } else location.href = './'; return; }
  location.href = `?at=${h.lat.toFixed(5)},${h.lon.toFixed(5)}&st=${encodeURIComponent(h.street)}`;
}
// The place comes from the page address: ?at= is an address just picked, ?block= a frame already worked out, so that a shared
// link keeps its trees where they were. With neither, the page opens West 134th Street.
async function place() {
  const read = (k, n) => { const v = (ASKED.get(k) || '').split(',').map(Number); return v.length === n && v.every(Number.isFinite) ? v : null; }, street = ASKED.get('st') || '';
  const b = read('block', 5), p = b || read('at', 2); if (!p) return ASKED.has('at') || ASKED.has('block') ? null : HOME;
  const [lat, lon, deg, hx, hy] = p; if (lat < 40.4 || lat > 41 || lon < -74.3 || lon > -73.6) return null;
  if (b && !(Math.abs(deg) <= 90 && [hx, hy].every(Number.isInteger) && hx >= 60 && hx <= 180 && hy >= 48 && hy <= 90)) return null;
  $('load').querySelector('.name').textContent = 'Your block'; await stage('Finding the street and its two corners', 6);
  const f = await locate(b ? { lat, lon, street, rot: deg * RAD, hx, hy } : { lat, lon, street }); if (!f) return null;
  if (!b) history.replaceState(null, '', `?block=${f.lat},${f.lon},${(f.rot / RAD).toFixed(2)},${f.hx},${f.hy}&st=${encodeURIComponent(f.street)}${EMBED ? '&embed' : ''}`);
  return f;
}
const stop = m => { $('step').textContent = m; $('bar').hidden = true; };
let F, city, outside;
try { F = await place(); if (F && !F.home && !EMBED) { const list = await areas(); if (!inScope(list, F)) { outside = why(list, F.lon, F.lat); F = null; } } } catch (e) { stop('City data did not load. Reload the page to try again.'); throw e; }
if (outside) { $('reset').hidden = false; $('load').hidden = true; $('work').hidden = true; map(outside); throw new Error('outside the neighborhoods this tool covers'); }
if (!F) { $('reset').hidden = false; $('load').querySelector('.name').textContent = 'No street found there'; stop('Search for another address in New York City.'); throw new Error('no street at this address'); }
const between = F.home ? '' : F.ends.every(Boolean) ? ` between ${F.ends.join(' and ')}` : F.ends.some(Boolean) ? ` at ${F.ends.find(Boolean)}` : '';
document.title = `Where should the next tree go? ${F.street}, ${F.where}`; $('load').querySelector('.name').textContent = `${F.street}, ${F.where}`;
$('c').setAttribute('aria-label', `Axonometric of ${F.street}, colored by felt temperature`);
$('here').textContent = F.home ? 'West 134th Street at Adam Clayton Powell Jr. Boulevard, Harlem' : `${F.street}${between}, ${F.borough}${F.cut ? `. This block is long, so you see the ${Math.round(F.cut * 3.281 / 50) * 50} feet around your address.` : ''}`;
$('reset').hidden = !!F.home; $('sheet').classList.toggle('away', !F.home); $('unchecked').hidden = F.checked;
await stage('Loading buildings, trees and sidewalks from NYC Open Data', 10);
try { city = await records(F, async (id, where) => { const r = await soda(id, where); $('bar').value += 9; return r; }); } catch (e) { stop('City data did not load. Reload the page to try again.'); throw e; }
await stage('Following the sun between the buildings', 48);
const D = ground(F, city), { grid, within, treesAt, kind: kindAt, sunAt: direction } = D, { hx: HX, hy: HY } = F, { lonlat: toLonLat } = axes(F);
for (const t of D.trees) t.form = formOf(t.sp);
// The tallest building near a block that agreed with SOLWEIG is 102 m; the two blocks beside towers of 205 m and more did not.
if (!F.home && grid.top > 110) { $('towers').hidden = false; $('unchecked').hidden = true; }

// ---------- the state: everything a shared link carries
const S = { hour: 15, years: 0, items: [], after: true }, AGES = [0, 5, 10, 15, 20, 25, 30];
const shapeOf = (o, y) => o.k === 'c' ? { ...o, ...CANOPY } : { ...o, ...newTree(o.x, o.y, y), form: y < 8 ? 'young' : 'vase' };
const placed = (y = S.years, items = S.items) => items.map(o => shapeOf(o, y));
function read() {
  const q = new URLSearchParams(location.hash.slice(1));
  const xy = s => { const v = (s || '').split(',').map(Number); return v.length === 2 && v.every(Number.isFinite) && within(...v) ? v : null; };
  const h = +q.get('h'); if (h >= 8 && h <= 19) S.hour = Math.round(h);
  if (AGES.includes(+q.get('y')) && q.has('y')) S.years = +q.get('y');
  if (q.has('i')) S.items = q.get('i').split(';').slice(0, 40).filter(s => KINDS[s[0]] && xy(s.slice(1))).map(s => { const [x, y] = xy(s.slice(1)); return { k: s[0], x, y }; });
  return q.has('i');
}
function write() {
  if (EMBED) return;
  const n = v => v.toFixed(1);
  history.replaceState(null, '', `#h=${S.hour}&y=${S.years}&i=${S.items.map(o => o.k + n(o.x) + ',' + n(o.y)).join(';')}`);
}

// ---------- heat over the street, on a 1 m grid
const W = 2 * HX, H = 2 * HY, cells = [], street = new Uint8Array(W * H);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const x = i - HX + .5, y = j - HY + .5;
  if (street[j * W + i] = kindAt(x, y)) cells.push([i, j, x, y]);
}
const block = (i, j) => (j >> 1) * W + (i >> 1);
const views = new Map(); // one sky view for each 2 m square, today and with the added shade
for (const [i, j, x, y] of cells) if (!views.has(block(i, j))) views.set(block(i, j), { x, y, top: horizon(grid, x, y) });
const skies = new Map();
const skyAt = y => { if (!skies.has(y)) skies.set(y, new Map([...views].map(([k, c]) => [k, { ...c, v: sky(grid, treesAt(y), c.x, c.y, c.top) }]))); return skies.get(y); };
let skyBefore, skyAfter;
function reshade() {
  const mine = placed(), all = [...treesAt(S.years), ...mine];
  skyBefore = skyAt(S.years); skyAfter = new Map(skyBefore);
  if (mine.length) for (const [k, c] of skyBefore) if (mine.some(o => Math.hypot(o.x - c.x, o.y - c.y) < 22)) skyAfter.set(k, { ...c, v: sky(grid, all, c.x, c.y, c.top) });
}
const weather = hour => WEATHER.find(w => w.hour === hour);
function field(after) {
  const dir = direction(S.hour), w = weather(S.hour), shades = after ? [...treesAt(S.years), ...placed()] : treesAt(S.years), view = after ? skyAfter : skyBefore;
  const lit = new Float32Array(W * H), out = new Float32Array(W * H);
  for (const [i, j, x, y] of cells) lit[j * W + i] = sunlight(grid, shades, x, y, dir);
  for (const [i, j] of cells) {
    let s = 0, n = 0;
    for (let b = Math.max(0, j - 2); b <= Math.min(H - 1, j + 2); b++) for (let a = Math.max(0, i - 2); a <= Math.min(W - 1, i + 2); a++) if (street[b * W + a]) { s += lit[b * W + a]; n++; }
    out[j * W + i] = toF(felt(w, dir.up, view.get(block(i, j)).v, lit[j * W + i], s / n).utci);
  }
  return out;
}
// ---------- where a tree helps most (place.js)
await stage('Finding the open spots for a tree', 56);
const P = survey(grid, treesAt, D.walk, kindAt, direction, within, F.home ? undefined : facing(F, kindAt));
for (const [k, [y]] of LIFE.entries()) { await stage(y ? `Growing a tree on every open spot: ${y} years` : 'Planting a tree on every open spot', 66 + 8 * k); P.at(y); }
await stage('Drawing the street', 97);
// Score: heat a tree takes off the sidewalk over its first 30 years; one tree in the best open spot scores 100. It stays put while years and hours change.
// A block can lack open spots, or lie in shade so deep that a new tree changes nothing: then there is no score.
const ALL = P.worth().filter((s, i, all) => all[0].g > 0), BEST = ALL[0], score = items => BEST ? Math.round(100 * P.life(y => placed(y, items)) / BEST.g) : 0;
if (!BEST) {
  const { narrow, corner, tree } = P.lost, most = Math.max(narrow, corner, tree);
  $('none').hidden = false; $('tap').hidden = true;
  $('none').textContent = P.spots.length ? 'A new tree would not cool this block on a very hot day: buildings and trees already shade the sidewalk. Try the next block.'
    : 'This block has no open spot for a street tree. ' + (!most ? 'City records show no sidewalk along the curb here.' : most === tree ? 'Street trees already stand along it, and a new one needs 25 feet from each.' : most === narrow ? 'Most of the sidewalk is narrower than the 10 feet a street tree needs.' : 'The block is short, and a tree needs 30 feet from each corner.') + ' You can still add a shade canopy under More tools, or try the next block.';
}

// 100 is the best of this block only, so a block in deep shade needs a measure from outside.
const SHARE = BEST ? BEST.g / HOME.best : 1;
if (SHARE < .25) { $('none').hidden = false; $('none').textContent = `Buildings shade this block for much of the day. Even its best spot takes away ${SHARE < .05 ? 'less than 5' : `about ${Math.round(SHARE * 20) * 5}`} percent of the heat that the best spot on West 134th Street does, so a sunnier block nearby may be the better choice.`; }

// ---------- the drawing
const canvas = $('c'), R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: EMBED, preserveDrawingBuffer: true });
R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); if (!EMBED) scene.background = new THREE.Color('#ffffff');
const cam = new THREE.OrthographicCamera(); cam.position.set(-190, 260, 260);
const ctl = new OrbitControls(cam, canvas); ctl.maxPolarAngle = 1.2; ctl.minZoom = .7; ctl.maxZoom = 6; ctl.target.set(0, 0, 0);
scene.add(new THREE.HemisphereLight('#ffffff', '#d9d4ca', 2.3));
const light = new THREE.DirectionalLight('#ffffff', 1.7); light.castShadow = true; light.shadow.mapSize.set(2048, 2048); light.shadow.normalBias = .4;
const REACH = F.home ? 170 : 170 * Math.max(1, HX / 90), HIGH = Math.max(400, 1.5 * grid.top + 200);
Object.assign(light.shadow.camera, { left: -REACH, right: REACH, top: REACH, bottom: -REACH, near: 1, far: HIGH + 500 }); scene.add(light);
const flat = (w, h, m, y) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.rotation.x = -Math.PI / 2; p.position.y = y; scene.add(p); return p; };
flat(W, H, new THREE.MeshBasicMaterial({ color: '#efece5' }), -.1);
const RAMP = [[90, 0x0f7681], [96.6, 0x8fc8c6], [102.1, 0xf9dccb], [107.2, 0xef8272], [112, 0x9c2430]].map(([t, c]) => [t, c >> 16, c >> 8 & 255, c & 255]);
function color(t) {
  if (t <= 90) return RAMP[0].slice(1);
  for (let k = 1; k < RAMP.length; k++) if (t <= RAMP[k][0]) { const a = RAMP[k - 1], b = RAMP[k], f = (t - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(c => a[c] + (b[c] - a[c]) * f); }
  return RAMP.at(-1).slice(1);
}
const paint = document.createElement('canvas'); paint.width = W; paint.height = H; const px = paint.getContext('2d');
const tex = new THREE.CanvasTexture(paint); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
flat(W, H, new THREE.MeshBasicMaterial({ map: tex, transparent: true }), 0);
const ink = new THREE.LineBasicMaterial({ color: '#17383f', transparent: true, opacity: .6 });
const curb = [];
for (const r of D.roads) for (const ring of r) for (let i = 1; i < ring.length; i++) { const [a, b] = [ring[i - 1], ring[i]]; if (within(...a) && within(...b)) curb.push(a[0], .08, -a[1], b[0], .08, -b[1]); }
scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(curb, 3)), ink));

const wall = new THREE.MeshLambertMaterial({ color: '#ffffff' }), cut = new THREE.MeshBasicMaterial({ color: '#f8f6f1' });
const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const solids = [];
for (const b of D.buildings) {
  const v = r => r.map(p => new THREE.Vector2(...p)), s = new THREE.Shape(v(b.r[0])); b.r.slice(1).forEach(h => s.holes.push(new THREE.Path(v(h))));
  const solid = (h, m) => { const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); const o = new THREE.Mesh(g, m); o.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 20), ink)); return o; };
  const caster = solid(b.h, ghost); caster.children.length = 0; caster.castShadow = true; scene.add(caster);
  if (!within(b.x, b.y) && (F.home || !b.r[0].some(([x, y]) => Math.abs(x) < HX - 10 && Math.abs(y) < HY - 15))) continue; // a deep building that fronts the block is drawn whole
  const full = solid(b.h, wall), stub = solid(.6, cut); full.receiveShadow = true; scene.add(full, stub); solids.push({ x: b.x, y: b.y, full, stub });
}
// Buildings between the viewer and the street are cut down to their plan.
const roadCells = cells.filter(c => street[c[1] * W + c[0]] === 1 && Math.abs(c[2]) < 40);
const MID = roadCells.reduce((s, c) => s + c[3], 0) / roadCells.length, middle = x => F.home ? MID : nearest(F.lines[0], x, 0).p[1]; // the middle of the street, which may bend
let focus; // on the printed page: buildings between the viewer and this tree are cut down too
const hides = s => { if (!focus) return false; const d = [cam.position.x - ctl.target.x, ctl.target.z - cam.position.z], n = Math.hypot(...d), a = s.x - focus.x, b = s.y - focus.y, along = (a * d[0] + b * d[1]) / n; return along > 0 && along < 60 && Math.abs(a * d[1] - b * d[0]) / n < 24; };
function cutaway() {
  const south = cam.position.z > ctl.target.z;
  for (const s of solids) { const front = (south ? s.y < middle(s.x) : s.y > middle(s.x)) || hides(s); s.full.visible = !front; s.stub.visible = front; }
}
const bark = new THREE.MeshLambertMaterial({ color: '#17383f' }), cloth = new THREE.MeshLambertMaterial({ color: '#128590' });
const stem = new THREE.CylinderGeometry(.14, .18, 1, 6), slab = new THREE.BoxGeometry(1, 1, 1);
function canopy(o) {
  const g = new THREE.Group(), add = (geo, mat, s, p) => { const q = new THREE.Mesh(geo, mat); q.scale.set(...s); q.position.set(...p); q.castShadow = true; g.add(q); };
  add(slab, cloth, [2 * o.a, .12, 2 * o.b], [0, o.z, 0]);
  for (const i of [-1, 1]) for (const j of [-1, 1]) add(stem, bark, [.4, o.z, .4], [i * (o.a - .2), o.z / 2, j * (o.b - .2)]);
  return g;
}
const draw3 = (o, isNew) => { const g = o.a ? canopy(o) : tree(o, isNew); g.position.set(o.x, 0, -o.y); return g; };
const standing = new THREE.Group(); scene.add(standing); let drawn;
function stand() { if (drawn === S.years) return; drawn = S.years; standing.clear(); for (const t of treesAt(S.years)) if (within(t.x, t.y)) standing.add(draw3(t, false)); }
const added = new THREE.Group(), marks = new THREE.Group(); scene.add(added, marks);
// Open spots along the curb. The larger the dot, the more a tree there would do.
const dot = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), gold = new THREE.MeshBasicMaterial({ color: '#ffc72c' }), rim = new THREE.MeshBasicMaterial({ color: '#17383f' });
function mark() {
  marks.clear(); open = S.items.length && BEST ? P.worth(y => placed(y)) : ALL; if (!BEST) return;
  $('best-spot').hidden = S.items.some(o => Math.hypot(o.x - BEST.x, o.y - BEST.y) < 8); pin.set(BEST.x, .2, -BEST.y);
  const shown = []; for (const s of open) if (shown.every(o => Math.hypot(o.x - s.x, o.y - s.y) >= 3)) shown.push(s);
  for (const s of shown) { const r = .35 + 1.25 * Math.sqrt(s.g / BEST.g); for (const [m, k, y] of [[rim, r + .22, .1], [gold, r, .14]]) { const d = new THREE.Mesh(dot, m); d.scale.set(k, 1, k); d.position.set(s.x, y, -s.y); marks.add(d); } }
}
const pin = new THREE.Vector3();
let open = [];
const render = () => { cutaway(); R.render(scene, cam); const q = pin.clone().project(cam); $('best-spot').style.transform = `translate(${(q.x + 1) * 50}cqw, ${(1 - q.y) * 50}cqh)`; };
let fields = [], spots = true;
function show(after) {
  const f = fields[+after], im = px.createImageData(W, H);
  for (const [i, j] of cells) { const k = ((H - 1 - j) * W + i) * 4, [r, g, b] = color(f[j * W + i]); im.data[k] = r; im.data[k + 1] = g; im.data[k + 2] = b; im.data[k + 3] = 255; }
  px.putImageData(im, 0, 0); tex.needsUpdate = true; added.visible = after; marks.visible = !EMBED || spots; render();
}
// Half the width in view, in metres: the whole block where the screen has room, and never so wide that the dots get too small to tap.
const HALF = F.home ? 74 : Math.max(60, .405 * (F.to - F.from) + 20), across = w => Math.min(HALF, Math.max(74, w / 5));
function frame(w, h) { const v = EMBED ? 68 : Math.max(F.home ? 42 : Math.max(42, across(w) * .55), across(w) * h / w); Object.assign(cam, { top: v, bottom: -v, left: -v * w / h, right: v * w / h, near: -800, far: 1500 }); cam.updateProjectionMatrix(); R.setSize(w, h, false); }
function fit() { const b = $('view').getBoundingClientRect(); if (b.width) { frame(b.width, b.height); render(); } }

// ---------- numbers and words
const clock = h => `${(h + 11) % 12 + 1} ${h < 12 ? 'am' : 'pm'}`;
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'], cap = s => s[0].toUpperCase() + s.slice(1);
const count = () => Object.keys(KINDS).map(k => [S.items.filter(o => o.k === k).length, KINDS[k]]).filter(([n]) => n).map(([n, w]) => `${WORDS[n] ?? n} ${w[+(n > 1)]}`).join(' and ');
const when = y => y ? `In ${y} years` : 'Today';
let N, scored;
function update() {
  const d = direction(S.hour); light.position.set(d.x * HIGH, d.up * HIGH, -d.y * HIGH);
  stand(); added.clear(); placed().forEach(o => added.add(draw3(o, true)));
  const n = S.items.length, id = JSON.stringify(S.items); if (id !== scored) { scored = id; mark(); N = n ? score(S.items) : 0; } // only a change of place changes the score
  $('t').value = S.hour; $('to').textContent = clock(S.hour); $('t').setAttribute('aria-valuetext', clock(S.hour));
  $('y').value = S.years; $('yo').textContent = when(S.years); $('y').setAttribute('aria-valuetext', when(S.years));
  $('now').hidden = !n || !BEST; $('a').textContent = N; $('la').textContent = n > 1 ? `Your ${count()} together, over 30 years` : n ? `Your ${KINDS[S.items[0].k][0]}, over 30 years` : '';
  $('ua').textContent = n > 1 ? 'points' : 'out of 100'; $('def').textContent = n > 1 ? 'One tree in the best spot scores 100.' : N === 100 ? 'This is the best spot on the block.' : 'The best spot on the block scores 100.';
  $('scale').hidden = n > 1; $('scale').style.setProperty('--at', Math.min(100, N) + '%');
  $('toggle').textContent = S.after ? 'See the street without it' : 'See the street with it'; $('toggle').setAttribute('aria-pressed', !S.after);
  for (const k of ['undo', 'clear', 'toggle', 'page']) $(k).disabled = !n; $('best').disabled = !open.length; $('best').textContent = n ? 'Plant the next best' : 'Plant the best spot';
  fields = [field(false), field(true)]; show(S.after); write();
}
const lonlat = o => { const [lon, lat] = toLonLat([o.x, o.y]); return `${lat.toFixed(5)}, ${lon.toFixed(5)}`; };
const avenue = o => [-1.2, 1.2].some(a => kindAt(o.x + a, o.y) === 1), roadOf = o => F.home && avenue(o) && o.x > 0 ? 'Adam Clayton Powell Jr. Boulevard' : F.street;
const mean = y => { const r = P.at(y).today; return r.reduce((s, o) => s + o.g, 0) / r.length; };
// Clearly better open spots (20 points or more, the gap SOLWEIG confirms), a tree's spacing apart, best first.
function better() {
  const out = []; for (const s of ALL) if (100 * s.g / BEST.g >= N + 20 && out.length < 2 && out.every(o => Math.hypot(o.x - s.x, o.y - s.y) > 25)) out.push(s);
  return out;
}
function sheet() {
  const what = count(), trees = S.items.filter(o => o.k === 't'), has = k => S.items.some(o => o.k === k), many = S.items.length > 1;
  $('sh').textContent = !many && trees.length ? 'Please plant the next street tree here.' : `Please add ${what} to this block.`;
  const top = BEST && !many && trees.length && N === 100, others = !many && trees.length ? better() : [];
  $('where').textContent = `Shade request, ${[...new Set(S.items.map(roadOf))].join(' and ')}${between}, ${F.borough}${F.board ? ` Community District ${F.board}` : ''}`;
  $('ss').textContent = !BEST ? 'This block has no open spot for a street tree that would cool it, so this request has no score.' : many ? `Together they score ${N}, where one tree in the best open spot scores 100.`
    : top ? `Of ${P.spots.length} open spots on this block, it cools the sidewalk most: ${(BEST.g / (ALL.reduce((s, o) => s + o.g, 0) / ALL.length)).toFixed(1)}× the average spot over 30 years.`
      : others.length ? `The applicant chose this spot. It scores ${N} out of 100 for cooling the sidewalk.` : `This spot scores ${N} out of 100 for cooling the sidewalk, among the best on the block.`;
  const keep = [cam.zoom, ctl.target.clone(), cam.position.clone(), S.after], ratio = R.getPixelRatio(), c = S.items;
  const mid = i => c.reduce((s, o) => s + o[i], 0) / c.length;
  R.setPixelRatio(1);
  cam.zoom = 1.05; cam.position.sub(ctl.target); ctl.target.set(0, 0, 0); cam.lookAt(ctl.target); frame(1200, 1000);
  spotsToday(); show(false); $('i0').src = R.domElement.toDataURL('image/png'); mark();
  const near = new THREE.Vector3(Math.max(28 - HX, Math.min(HX - 28, mid('x'))), 0, -mid('y')); cam.position.add(near); ctl.target.copy(near); cam.zoom = 2.2; cam.lookAt(near); frame(1200, 1000);
  focus = trees[0]; show(true); $('i1').src = R.domElement.toDataURL('image/png');
  focus = null; cam.zoom = keep[0]; ctl.target.copy(keep[1]); cam.position.copy(keep[2]); cam.lookAt(ctl.target); R.setPixelRatio(ratio);
  $('i0').alt = BEST ? 'The block. Yellow dots mark open spots for a tree; larger dots would cool more.' : 'The block today'; $('c0').hidden = !BEST; $('c0b').textContent = BEST ? 'Every open spot' : 'The block today'; $('unchecked2').hidden = F.checked; $('i1').alt = `The street with ${what}, ${when(S.years).toLowerCase()}`;
  $('c1').textContent = `${when(S.years).toLowerCase()}, at ${clock(S.hour)}`; $('c1b').textContent = cap(what);
  const rows = [0, 10, 20, 30].map(y => [y ? `${y} years` : 'Newly planted', P.at(y).gain(placed(y)), !BEST ? null : top ? Math.round(mean(y)) : P.at(y).gain([newTree(BEST.x, BEST.y, y)])]);
  $('thb').hidden = !BEST; $('thb').textContent = top ? 'Average open spot' : 'Best spot';
  $('thc').textContent = trees.length > 1 || has('c') ? 'All of these' : 'This spot';
  $('tb').innerHTML = rows.map(r => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td>${BEST ? `<td>${r[2]}</td>` : ''}</tr>`).join('');
  $('ask').textContent = `${cap(what)} on this block, placed as shown${trees.length ? ` (${trees.map(lonlat).join('; ')})` : ''}.`
    + (trees.length ? ' Water and care in the first years, so the shade arrives.' : '') + (trees.length && !has('c') ? ' A shade canopy could cover the years until then.' : '')
    + (others.length ? ` ${F.board ? 'The board' : 'The city'} may also consider spots that score higher: ${others.map(o => `${F.home ? `${roadOf(o)} (${lonlat(o)})` : lonlat(o)}, ${Math.round(100 * o.g / BEST.g)} points`).join('; ')}.` : '');
  const BOARD = F.board ? 'the board' : '311';
  $('who').textContent = (F.board ? `${F.borough} Community Board ${F.board}. Each year the board sends budget requests to the city, and city agencies answer them.` : 'This block lies outside the community districts. Call 311 to learn which agency looks after it.')
    + (trees.length ? ` NYC Parks plants street trees neighborhood by neighborhood, so ask ${BOARD} when this block is due. Parks makes the final check of hydrants, pipes, entrances and driveways.` : '') + (has('c') ? ` A canopy on the sidewalk needs city approval; ask ${BOARD} which agency would own it.` : '');
  $('full').textContent = /^(localhost|127\.)/.test(location.hostname) ? 'Full method on the tool\'s page.' : `Full method: ${new URL('method.html', location.href).href}`;
  $('app').hidden = true; $('sheet').hidden = false; scrollTo(0, 0);
}
function spotsToday() { const items = S.items; S.items = []; mark(); S.items = items; }

// ---------- start, then listen
read();
const shift = EMBED ? 14 : F.home ? Math.max(-50, Math.min(50, S.items[0]?.x ?? 0)) : S.items[0]?.x ?? (across($('view').clientWidth) < HALF && BEST ? BEST.x : (F.from + F.to) / 2); ctl.target.x += shift; cam.position.x += shift;
if (EMBED) { ctl.target.y += 14; cam.position.y += 14; }
const changed = () => { reshade(); update(); };
// The first tree grows in front of the visitor, from today to 20 years; moving the slider takes over.
let growing;
function planted() {
  say(''); S.after = true; clearInterval(growing); const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (S.years === 0 && still) S.years = 20;
  changed(); if (S.years === 0) growing = setInterval(() => { S.years += 5; changed(); if (S.years >= 20) clearInterval(growing); }, 450);
}
let down;
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
  const b = canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
  const at = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3()); if (!at) return;
  const x = at.x, y = -at.z, k = document.querySelector('[name=k]:checked').value;
  if (k === 't') {
    const s = open.reduce((a, o) => { const q = Math.hypot(o.x - x, o.y - y); return q < a[0] ? [q, o] : a; }, [5])[1];
    if (!s) return say('No open tree spot there. Tap a yellow dot.');
    S.items.push({ k, x: s.x, y: s.y });
  } else { if (!within(x, y) || kindAt(x, y) !== 2) return say('Tap a sidewalk.'); S.items.push({ k, x, y }); }
  planted();
});
$('t').oninput = e => { S.hour = +e.target.value; update(); };
$('y').oninput = e => { clearInterval(growing); S.years = +e.target.value; S.after = true; changed(); };
$('best').onclick = () => { if (open[0]) { S.items.push({ k: 't', x: open[0].x, y: open[0].y }); planted(); } };
$('undo').onclick = () => { S.items.pop(); changed(); };
$('clear').onclick = () => { clearInterval(growing); S.items = []; S.years = 0; changed(); };
$('toggle').onclick = () => { S.after = !S.after; update(); };
$('link').onclick = async () => { try { await navigator.clipboard.writeText(location.href); say('Link copied.'); } catch { say('Copy the address from the top of your browser.'); } };
$('page').onclick = () => { if (growing) clearInterval(growing); sheet(); }; $('print').onclick = () => print();
$('back').onclick = () => { $('sheet').hidden = true; $('app').hidden = false; fit(); update(); };
ctl.addEventListener('change', () => { render(); const a = Math.atan2(cam.position.x - ctl.target.x, cam.position.z - ctl.target.z); $('north').firstChild.style.transform = `rotate(${(a - F.rot) / RAD}deg)`; });
new ResizeObserver(fit).observe($('view'));
changed(); fit(); ctl.dispatchEvent({ type: 'change' }); $('load').remove(); $('work').inert = false;
if (ASKED.has('sheet') && S.items.length) sheet();
document.body.dataset.ready = '1';
if (EMBED) {
  window.block = { // items: trees to draw; dots: show the open spots; view: { x, y, zoom } to frame
    set({ hour = S.hour, after = S.after, years = S.years, items = S.items, dots = spots, view }) {
      Object.assign(S, { hour, after, years, items }); spots = dots;
      if (view) { const t = new THREE.Vector3(view.x, 0, -view.y); cam.position.add(t).sub(ctl.target); ctl.target.copy(t); cam.zoom = view.zoom; cam.updateProjectionMatrix(); cam.lookAt(t); }
      changed(); return N;
    },
  };
  parent.postMessage('block-ready', location.origin);
}
window.sample = { S, P, ALL, D, F, score, get N() { return N; } };
