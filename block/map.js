// The neighborhoods this tool covers, and the map that leads to a block: the city, one neighborhood, one street.
// areas.json: c code, n name, b borough, h Heat Vulnerability Index rank (0: park, cemetery or airport), t tree canopy in 2021 (%),
// p outlines in 1/100000 degree. Made by _prep/studies/areas.py.
import { inRings } from './heat.js';
import { axes } from './ground.js';
import { nameOf, nearest, soda } from './site.js';

export const LEAST = 4; // the lowest rank the tool covers
const KX = Math.cos(40.7 * Math.PI / 180) * 111320, KY = 110574, SVG = 'http://www.w3.org/2000/svg';
let all; export const areas = () => all ??= fetch(new URL('areas.json', import.meta.url)).then(r => { if (!r.ok) throw new Error('areas'); return r.json(); });
export const covered = a => a.h >= LEAST;
export const areaAt = (list, lon, lat) => list.find(a => a.p.some(r => inRings([r], lon * 1e5, lat * 1e5)));
// Points around a place: a street on the border of a covered neighborhood belongs to it too.
const around = (lon, lat, m) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]].map(([x, y]) => [lon + x * m / KX, lat + y * m / KY]);
export const reaches = (list, points, m) => points.some(([lon, lat]) => around(lon, lat, m).some(p => { const a = areaAt(list, ...p); return a && covered(a); }));
// A block counts when any part of the street between its corners lies in, or within 30 m of, a covered neighborhood.
export function inScope(list, F) {
  const { lonlat } = axes(F), out = []; for (let x = F.from; x <= F.to + 1; x += 20) { const l = F.lines[0], p = nearest(l, x, l.reduce((s, v) => s + v[1], 0) / l.length).p; out.push(lonlat(p)); }
  return reaches(list, out, 30);
}
export const why = (list, lon, lat) => {
  const a = areaAt(list, lon, lat), rule = `This tool covers the ${list.filter(covered).length} neighborhoods the city ranks most vulnerable to heat: 4 and 5 on a scale of 5.`;
  return !a ? `${rule} That place is outside them.` : a.h ? `${rule} ${a.n} ranks ${a.h}.` : `${rule} ${a.n} has no rank, because few people live there.`;
};

const el = (tag, at = {}, ns) => { const e = ns ? document.createElementNS(SVG, tag) : document.createElement(tag); for (const k in at) k === 'text' ? e.textContent = at[k] : e.setAttribute(k, at[k]); return e; };
const flat = ([x, y]) => [(x / 1e5 + 74) * KX, (40.7 - y / 1e5) * KY];
// box: the element the map fills. pick({ lat, lon, street }): a street was chosen. close(): back to the drawing, or nothing if there is none.
export async function openMap(box, { note = '', pick, close }) {
  box.hidden = false; box.replaceChildren(el('p', { text: 'Loading the map', class: 'wait' }));
  let list; try { list = await areas(); } catch { box.firstChild.textContent = 'The map did not load. Search for an address instead.'; return; }
  const inn = list.filter(covered), head = el('div', { class: 'mhead' }), title = el('h2', { tabindex: -1 }), text = el('p', { role: 'status' }), row = el('div', { class: 'row' });
  const sel = el('select', { 'aria-label': 'Choose a neighborhood' }), svg = el('svg', { role: 'group', 'aria-label': 'Map of New York City neighborhoods' }, 1), tip = el('div', { class: 'tip', hidden: '' }), key = el('div', { class: 'mkey' });
  sel.append(el('option', { value: '', text: 'Choose a neighborhood' }));
  for (const b of [...new Set(inn.map(a => a.b))]) { const g = el('optgroup', { label: b }); inn.filter(a => a.b === b).forEach(a => g.append(el('option', { value: a.c, text: a.n }))); sel.append(g); }
  const back = el('button', { type: 'button', text: 'All neighborhoods' }), shut = el('button', { type: 'button', text: 'Close the map' });
  row.append(sel, back); if (close) row.append(shut); head.append(title, text, row); box.replaceChildren(head, svg, tip, key);
  const land = el('g', {}, 1), roads = el('g', { class: 'roads' }, 1), hot = el('path', { class: 'hot' }, 1); svg.append(land, roads, hot);
  const shape = new Map(), bounds = l => { const x = l.map(p => p[0]), y = l.map(p => p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
  const line = l => l.map((p, i) => (i ? 'L' : 'M') + p.map(v => v.toFixed(1)).join(' ')).join('');
  for (const a of list) { const e = el('path', { d: a.p.map(r => line(r.map(flat)) + 'Z').join(''), class: a.h === 5 ? 'r5' : a.h === 4 ? 'r4' : a.h ? 'r0' : 'rx', 'fill-rule': 'evenodd' }, 1); e.area = a; shape.set(a.c, e); land.append(e); }
  let here, streets = [], turn = 0;
  const view = ([a, b, c, d], pad) => svg.setAttribute('viewBox', [a - pad, b - pad, c - a + 2 * pad, d - b + 2 * pad].map(v => v.toFixed(0)).join(' '));
  const show = (e, t) => { tip.hidden = !t; if (!t) return; tip.replaceChildren(...t.map((s, i) => el(i ? 'span' : 'b', { text: s }))); const b = box.getBoundingClientRect(), w = tip.offsetWidth; tip.style.left = Math.max(6, Math.min(b.width - w - 6, e.clientX - b.left - w / 2)) + 'px'; const y = e.clientY - b.top; tip.style.top = (y > tip.offsetHeight + 24 ? y - tip.offsetHeight - 16 : y + 20) + 'px'; };
  const facts = a => a.h ? [a.n, `Heat vulnerability ${a.h} of 5`, `${a.t}% tree canopy`] : [a.n];
  function city(message, focus) {
    turn++; here = null; streets = []; roads.replaceChildren(); hot.removeAttribute('d'); svg.classList.remove('near'); back.hidden = true; sel.value = ''; show(null);
    shape.forEach(e => e.classList.remove('on')); view(bounds(list.flatMap(a => a.p.flat().map(flat))), 600);
    title.textContent = 'Choose a neighborhood'; text.textContent = message || 'The tool works where heat does the most harm.'; text.classList.toggle('say', !!message);
    key.innerHTML = '<b>Heat vulnerability</b><span><i class="k5"></i>5, highest</span><span><i class="k4"></i>4</span><span><i class="k0"></i>Outside this tool</span><small>NYC Health Department, Heat Vulnerability Index, 2020 neighborhoods. Tree canopy: City of New York, 2021.</small>';
    if (focus) title.focus({ preventScroll: true });
  }
  async function near(a) {
    const mine = ++turn; here = a; streets = []; roads.replaceChildren(); hot.removeAttribute('d'); show(null); back.hidden = false; sel.value = a.c; svg.classList.add('near');
    shape.forEach((e, c) => e.classList.toggle('on', c === a.c)); land.append(shape.get(a.c)); const big = a.p.reduce((m, r) => r.length > m.length ? r : m); view(bounds((a.p.length > 6 ? [big] : a.p).flat().map(flat)), 90);
    title.textContent = a.n; text.classList.remove('say'); text.textContent = 'Loading streets'; title.focus({ preventScroll: true });
    key.innerHTML = `<b>Heat vulnerability ${a.h} of 5</b><span>${a.t}% tree canopy in 2021. The city’s goal is 30%.</span><small>NYC Health Department; City of New York. Streets: NYC Centerline.</small>`;
    const poly = a.p.map(r => `((${[...r, r[0]].map(p => `${p[0] / 1e5} ${p[1] / 1e5}`).join(',')}))`).join(',');
    let rows; try { rows = await soda('inkn-q76z', { $select: 'the_geom,full_street_name', $where: `intersects(the_geom,'MULTIPOLYGON(${poly})') and rw_type='1' and status='2' and full_street_name is not null`, $limit: 5000 }); }
    catch { if (mine === turn) text.textContent = 'The streets did not load. Search for an address instead.'; return; }
    if (mine !== turn) return;
    streets = rows.flatMap(r => r.the_geom.coordinates.map(l => ({ name: r.full_street_name, line: l.map(p => flat([p[0] * 1e5, p[1] * 1e5])) })));
    roads.append(el('path', { d: streets.map(s => line(s.line)).join('') }, 1)); text.textContent = 'Tap a street to open that block, or search for an address.';
  }
  const at = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; };
  const closest = e => { const [x, y] = at(e), reach = 22 / svg.getScreenCTM().a; let b; for (const s of streets) { const n = nearest(s.line, x, y); if (n.d < (b?.d ?? reach)) b = { ...n, s }; } return b; };
  svg.onpointermove = e => {
    if (e.pointerType === 'touch') return;
    if (here && streets.length) { const b = closest(e); b ? hot.setAttribute('d', line(b.s.line)) : hot.removeAttribute('d'); show(e, b && [nameOf(b.s.name)]); svg.style.cursor = b ? 'pointer' : ''; return; }
    const a = e.target.area; show(e, !here && a ? covered(a) ? facts(a) : [...facts(a), 'Outside this tool'] : null); svg.style.cursor = a && covered(a) && !here ? 'pointer' : '';
  };
  svg.onpointerleave = () => { show(null); hot.removeAttribute('d'); };
  svg.onclick = e => {
    if (here) { const b = streets.length && closest(e); if (b) { hot.setAttribute('d', line(b.s.line)); text.textContent = `Opening ${nameOf(b.s.name)}`; pick({ lon: b.p[0] / KX - 74, lat: 40.7 - b.p[1] / KY, street: b.s.name }); } return; }
    const a = e.target.area; if (!a) return; if (covered(a)) near(a); else city(a.h ? `${a.n} ranks ${a.h} of 5 for heat vulnerability. This tool covers ranks 4 and 5.` : `${a.n} has no rank, because few people live there.`);
  };
  sel.onchange = () => { const a = list.find(a => a.c === sel.value); a ? near(a) : city(); }; back.onclick = () => city('', true); shut.onclick = () => { turn++; close(); };
  city(note, true);
}
