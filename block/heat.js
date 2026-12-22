// Felt temperature outdoors for a standing adult, from sun, shade and radiation. Units: metres, deg C, W/m2.
// Method follows SOLWEIG (Lindberg et al. 2008) in simplified form; surface values are SOLWEIG's own for concrete paving.
import { utci } from './utci.js';

export const DAY = { month: 6, day: 24, year: 2025, n: 175, lat: 40.81504, lon: -73.94504 };
// Eastern Daylight Time. ta, rh: Central Park station (KNYC), reading 9 minutes before the hour.
// dni, dif: ERA5 via Open-Meteo, converted from standard time.
export const WEATHER = [
  [8, 85, 58.91, 642.7, 82.9], [9, 88, 53.55, 735.1, 97.3], [10, 89, 48.45, 793.7, 107.4], [11, 91, 47.1, 827.6, 115.3],
  [12, 94, 44.42, 844.5, 119.8], [13, 97, 35.3, 850.4, 119.8], [14, 96, 33.93, 815.8, 125.2], [15, 97, 34.09, 732.3, 139.2],
  [16, 98, 29.75, 676.5, 132.2], [17, 95, 36.23, 670.8, 104.2], [18, 96, 30.52, 616.8, 82.5], [19, 96, 28.41, 464.8, 59.8],
].map(([hour, f, rh, dni, dif]) => ({ hour, ta: (f - 32) / 1.8, rh, dni, dif }));
export const WIND = 2.1; // m/s, mean of the station's readings from 10:51 am to 6:51 pm

const RAD = Math.PI / 180, SB = 5.67e-8;
const GROUND = { albedo: .2, emis: .95, k: .37, t0: -3.41 }, WALL = { albedo: .2, emis: .9, k: .37, t0: -3.41 };
const ABS_K = .7, ABS_L = .95, SIDE = .22, TOP = .06, STEP = 1;
export const PERSON = 1.1;
export const LEAF = .03, FABRIC = .1; // share of direct sun let through
const AZ = 32, EL = 6, REACH = 90;

// Sun direction as east, north, up (NOAA low-precision formulas).
export function sun(clock, d = DAY) {
  const G = 2 * Math.PI / 365 * (d.n - 1 + (clock - 12) / 24), c = Math.cos, s = Math.sin;
  const eq = 229.18 * (.000075 + .001868 * c(G) - .032077 * s(G) - .014615 * c(2 * G) - .040849 * s(2 * G));
  const dec = .006918 - .399912 * c(G) + .070257 * s(G) - .006758 * c(2 * G) + .000907 * s(2 * G) - .002697 * c(3 * G) + .00148 * s(3 * G);
  const H = ((clock * 60 + eq + 4 * d.lon + 240) / 4 - 180) * RAD, L = d.lat * RAD;
  return { e: -c(dec) * s(H), n: c(L) * s(dec) - s(L) * c(dec) * c(H), up: s(L) * s(dec) + c(L) * c(dec) * c(H) };
}
const NOON = sun(12.94).up, ALT_MAX = Math.asin(NOON) / RAD, SUNRISE = 5.42, HOTTEST = 16; // clock hours, EDT
const excess = (m, clock) => Math.max(0, (m.k * ALT_MAX + m.t0) * Math.sin((clock - SUNRISE) / (HOTTEST - SUNRISE) * Math.PI / 2));

// Marks every lattice point inside a shape, row by row: the same answer as inRings at each point, in far less time.
// The lattice has w by h points, the first at (x0, y0), one metre apart.
export function fill(rings, x0, y0, w, h, put) {
  let lo = Infinity, hi = -Infinity; for (const [, y] of rings[0]) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
  for (let j = Math.max(0, Math.floor(lo - y0)), j1 = Math.min(h - 1, Math.ceil(hi - y0)); j <= j1; j++) {
    const y = y0 + j, cross = [];
    for (const r of rings) for (let i = 0, k = r.length - 1; i < r.length; k = i++)
      if ((r[i][1] > y) !== (r[k][1] > y)) cross.push((r[k][0] - r[i][0]) * (y - r[i][1]) / (r[k][1] - r[i][1]) + r[i][0]);
    cross.sort((a, b) => a - b);
    for (let n = 0; n + 1 < cross.length; n += 2) for (let i = Math.max(0, Math.ceil(cross[n] - x0)); i < w && x0 + i < cross[n + 1]; i++) put(j * w + i);
  }
}
// Roof heights on a 1 m grid covering [-hx, hx] by [-hy, hy] in plan. top: the tallest roof.
export function heightGrid(buildings, hx, hy) {
  const w = Math.ceil(2 * hx / STEP), h = Math.ceil(2 * hy / STEP), z = new Float32Array(w * h); let top = 0;
  for (const b of buildings) { top = Math.max(top, b.h); fill(b.r, -hx + .5, -hy + .5, w, h, n => { if (z[n] < b.h) z[n] = b.h; }); }
  return { z, w, h, hx, hy, top, at(x, y) { const i = Math.floor((x + hx) / STEP), j = Math.floor((y + hy) / STEP); return i < 0 || j < 0 || i >= w || j >= h ? 0 : z[j * w + i]; } };
}
export function inRings(rings, x, y) {
  let c = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
}
// Crowns are ellipsoids {x, y, z, r, rz}; canopies are flat rectangles {x, y, z, a, b}.
export function throughShade(s, x, y, z, dx, dy, dz) {
  let t = 1;
  for (const o of s) {
    if (o.a) {
      const k = (o.z - z) / dz;
      if (k > 0 && Math.abs(x + dx * k - o.x) <= o.a && Math.abs(y + dy * k - o.y) <= o.b) t *= FABRIC;
    } else {
      const q = o.r / o.rz, X = x - o.x, Y = y - o.y, Z = (z - o.z) * q, D = dz * q;
      const a = dx * dx + dy * dy + D * D, b = X * dx + Y * dy + Z * D, c = X * X + Y * Y + Z * Z - o.r * o.r;
      const disc = b * b - a * c;
      if (disc > 0 && -b + Math.sqrt(disc) > 0) t *= LEAF;
    }
    if (t < .001) return 0;
  }
  return t;
}
// A ray stops at the edge of the grid, or once it is above every roof.
function blocked(grid, x, y, z, dx, dy, dz) {
  const flat = Math.hypot(dx, dy), ux = dx / flat, uy = dy / flat, rise = dz / flat, { z: roof, w, h, hx, hy, top } = grid;
  for (let d = STEP; d < REACH; d += STEP) {
    const i = Math.floor((x + ux * d + hx) / STEP), j = Math.floor((y + uy * d + hy) / STEP), ray = z + rise * d;
    if (i < 0 || j < 0 || i >= w || j >= h || ray > top) return false;
    if (roof[j * w + i] > ray) return true;
  }
  return false;
}
// Share of direct sun reaching a point at height z. dir is in plan axes: {x, y, up}.
export function sunlight(grid, shades, x, y, dir, z = PERSON) {
  if (dir.up <= .02 || blocked(grid, x, y, z, dir.x, dir.y, dir.up)) return 0;
  return throughShade(shades, x, y, z, dir.x, dir.y, dir.up);
}
// Shares of the sky dome, weighted for a horizontal surface: open sky, walls, and cover (leaves or fabric).
// horizon: how high buildings rise in each direction, the slow part, worked out once per point.
export function horizon(grid, x, y) {
  const tops = new Float32Array(AZ), { z, w, h, hx, hy } = grid;
  for (let a = 0; a < AZ; a++) {
    const az = (a + .5) / AZ * 2 * Math.PI, ux = Math.cos(az), uy = Math.sin(az); let top = 0;
    for (let d = STEP; d < REACH; d += STEP) {
      const i = Math.floor((x + ux * d + hx) / STEP), j = Math.floor((y + uy * d + hy) / STEP); if (i < 0 || j < 0 || i >= w || j >= h) break;
      const t = (z[j * w + i] - PERSON) / d; if (t > top) top = t;
    }
    tops[a] = top;
  }
  return tops;
}
export function sky(grid, shades, x, y, tops = horizon(grid, x, y)) {
  let open = 0, wall = 0;
  const near = shades.filter(o => Math.hypot(o.x - x, o.y - y) < 40);
  for (let a = 0; a < AZ; a++) {
    const az = (a + .5) / AZ * 2 * Math.PI, ux = Math.cos(az), uy = Math.sin(az);
    const top = tops[a];
    for (let e = 0; e < EL; e++) {
      const up = Math.sqrt((e + .5) / EL), f = Math.sqrt(1 - up * up); // equal shares of a cosine-weighted dome
      if (up / f < top) wall++; else open += throughShade(near, x, y, PERSON, ux * f, uy * f, up);
    }
  }
  const n = AZ * EL;
  return { open: open / n, wall: wall / n, cover: 1 - (open + wall) / n };
}
// lit: direct sun share at the body; litGround: direct sun share on the paving around the feet.
export function felt(w, up, v, lit, litGround) {
  const T = w.ta + 273.15, s = Math.max(up, 0), alt = Math.asin(s) / RAD, glob = w.dni * s + w.dif;
  const bounce = (v.wall) * WALL.albedo * .5 * (glob + w.dif);
  const kDown = w.dif * v.open + bounce, kUp = GROUND.albedo * (w.dni * s * litGround + kDown);
  const fp = .308 * Math.cos(alt * (1 - alt * alt / 48402) * RAD);
  const k = ABS_K * (w.dni * lit * fp + TOP * (kDown + kUp) + 4 * SIDE * .5 * (kDown + kUp));
  const ea = 6.107 * 10 ** (7.5 * w.ta / (237.3 + w.ta)) * w.rh / 100, m = 46.5 * ea / T;
  const skyE = 1 - (1 + m) * Math.exp(-Math.sqrt(1.2 + 3 * m));
  const lDown = SB * (v.open * skyE * T ** 4 + v.cover * .95 * T ** 4 + v.wall * WALL.emis * (T + .5 * excess(WALL, w.hour)) ** 4)
    + v.wall * (1 - WALL.emis) * skyE * SB * T ** 4;
  const lUp = SB * GROUND.emis * (T + excess(GROUND, w.hour) * litGround) ** 4 + (1 - GROUND.emis) * lDown;
  const l = ABS_L * (TOP * (lDown + lUp) + 4 * SIDE * .5 * (lDown + lUp));
  const mrt = ((k + l) / (ABS_L * SB)) ** .25 - 273.15;
  return { mrt, utci: utci(w.ta, mrt, WIND, w.rh) };
}
export const toF = c => c * 1.8 + 32;
