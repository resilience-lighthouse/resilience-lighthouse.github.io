// Low-poly trees. A crown is a few faceted lumps filling the unit sphere, so scaled by (r, rz, r) it matches the
// ellipsoid that heat.js shades with. The form (round, oval, vase) follows the species.
import * as THREE from 'three';

const LUMPS = { // x, y (up), z, size
  round: [[0, .22, 0, .74], [.44, -.12, .2, .54], [-.42, -.06, .28, .55], [.06, -.2, -.48, .52], [-.2, .42, -.2, .5]],
  oval: [[0, -.28, 0, .7], [.24, .02, .16, .56], [-.24, .12, -.12, .54], [.03, .5, .02, .47]],
  vase: [[.48, .22, .06, .52], [-.44, .26, .24, .54], [.02, .3, -.5, .5], [.04, .42, .22, .55], [0, -.3, 0, .5]],
  young: [[0, -.15, 0, .8], [.1, .4, .05, .55]],
};
const FORM = [[/Zelkova|Ulmus|Gleditsia|Styphnolobium|Sophora|Prunus/, 'vase'], [/Ginkgo|Pyrus|Quercus palustris|Tilia|Liquidambar|Taxodium|Metasequoia|Carpinus/, 'oval']];
export const formOf = species => (FORM.find(([re]) => re.test(species || '')) || [, 'round'])[1];

function rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function crown(form, seed) {
  const rand = rng(seed), pos = [], col = [];
  for (const [x, y, z, s] of LUMPS[form]) {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, moved = new Map();
    const turn = new THREE.Euler(rand() * 6, rand() * 6, rand() * 6), v = new THREE.Vector3();
    const pts = [];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const key = v.toArray().map(n => n.toFixed(3)).join();
      if (!moved.has(key)) moved.set(key, .86 + rand() * .24); // the same corner moves the same way in every face
      v.multiplyScalar(moved.get(key) * s).applyEuler(turn); v.y *= .88; v.add(new THREE.Vector3(x, y, z));
      if (v.length() > 1) v.setLength(1);
      pts.push(v.clone());
    }
    for (let i = 0; i < pts.length; i += 3) {
      const mid = (pts[i].y + pts[i + 1].y + pts[i + 2].y) / 3, tone = .8 + .2 * (mid + 1) / 2 + (rand() - .5) * .09;
      for (let k = 0; k < 3; k++) { pos.push(...pts[i + k].toArray()); col.push(tone, tone, tone); }
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeVertexNormals(); return out;
}
const store = new Map(), VARIANTS = 4;
const shape = (form, n) => { const k = form + n; if (!store.has(k)) store.set(k, crown(form, 11 + n * 101 + form.length * 7)); return store.get(k); };

const paint = (color, opacity) => new THREE.MeshLambertMaterial({ color, vertexColors: true, flatShading: true, transparent: true, opacity });
const LEAF = paint('#a9c9c4', .9), ADDED = paint('#ffc72c', 1), BARK = new THREE.MeshLambertMaterial({ color: '#4a4744', flatShading: true });
const MASK = new THREE.MeshBasicMaterial({ colorWrite: false }); // depth first, so a crown reads as one surface
const limb = new THREE.CylinderGeometry(.55, 1, 1, 5); limb.translate(0, .5, 0);

// o: { x, y, z: crown centre height, r, rz, form }. Returns a group standing at the origin.
export function tree(o, added) {
  const g = new THREE.Group(), rand = rng(Math.round(o.x * 97 + o.y * 389)), form = o.form || 'round';
  const c = new THREE.Mesh(shape(form, Math.floor(rand() * VARIANTS)), added ? ADDED : LEAF);
  c.scale.set(o.r, o.rz, o.r); c.position.y = o.z; c.rotation.y = rand() * Math.PI * 2; c.renderOrder = 2; c.castShadow = true;
  const m = new THREE.Mesh(c.geometry, MASK); m.scale.copy(c.scale); m.position.copy(c.position); m.rotation.copy(c.rotation); m.renderOrder = 1;
  g.add(c, m);
  const fork = o.z - o.rz * .72, w = Math.max(.07, o.r * .055);
  const branch = (from, to, a) => { const b = new THREE.Mesh(limb, BARK), d = to.clone().sub(from); b.scale.set(a, d.length(), a); b.position.copy(from); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); b.castShadow = true; g.add(b); };
  const base = new THREE.Vector3(0, 0, 0), top = new THREE.Vector3((rand() - .5) * o.r * .1, fork, (rand() - .5) * o.r * .1);
  branch(base, top, w);
  const spin = rand() * 6;
  for (let i = 0; i < 3; i++) branch(top, new THREE.Vector3(Math.cos(spin + i * 2.1) * o.r * .42, o.z, Math.sin(spin + i * 2.1) * o.r * .42), w * .55);
  return g;
}
