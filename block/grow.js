// Tree size from trunk diameter and years since planting, from trees measured in Queens, New York: USDA Forest Service
// Urban Tree Database (McPherson, van Doorn and Peper 2016), Northeast region. Diameters in cm, sizes in m.
const L = (a, b, m) => x => Math.exp(a + b * Math.log(Math.log(x + 1) + m / 2)), P = (...c) => x => c.reduceRight((s, k) => s * x + k, 0);
// max: largest trunk the equations are meant for; width, crown: crown width and depth; tall: tree height; age: trunk after x years.
const SPECIES = [
  [/Zelkova/, { max: 81.6, width: L(-.6785, 2.39897, .00585), crown: L(-1.05694, 2.5337, .04988), tall: L(.01056, 1.93455, .0362), age: P(2.17317, 1.32424) }],
  [/Gleditsia/, { max: 71.9, width: L(-.48922, 2.32541, .01534), crown: P(2.40141, .26137, -.00119), tall: P(2.72568, .40207, -.00231), age: L(1.68387, 1.59967, .06782) }],
  [/Platanus/, { max: 61.8, width: L(-.75195, 2.41418, .01977), crown: P(1.79463, .22161, -.00068), tall: P(3.29515, .30021, -.00109), age: P(2.40322, 1.2942, -.00705) }],
  [/Ginkgo/, { max: 82.6, width: P(.56506, .23562, -.00074), crown: P(.04776, .3524, -.00197), tall: P(1.50395, .44055, -.00251), age: P(1.91918, 1.0947, -.00307) }],
  [/Pyrus/, { max: 54.9, width: P(.41182, .28531), crown: L(-.51013, 2.04284, .05353), tall: L(.39228, 1.55901, .02317), age: P(4.13514, 1.2698) }],
  [/Quercus/, { max: 100, width: P(1.13733, .27575, -.00076), crown: P(1.45116, .25138, -.00092), tall: P(2.98261, .30808, -.00105), age: P(2.89687, .91156) }],
  [/Acer/, { max: 100, width: P(1.05784, .25365, -.00083), crown: P(2.1127, .09666, .00067), tall: P(3.16827, .19507), age: P(5.61705, .91636) }],
  [/Liquidambar/, { max: 80.1, width: P(.20226, .2869, -.0009), crown: P(.78667, .28607, -.0012), tall: P(1.22713, .4387, -.00425, .00002), age: P(3.42364, .88982, -.00252) }],
  [/./, { max: 100, width: P(1.13733, .27575, -.00076), crown: P(1.45116, .25138, -.00092), tall: P(2.98261, .30808, -.00105), age: P(2.89687, .91156) }], // others: red oak, a middle size
];
const CLEAR = 2.1; // city rule of thumb: branches over a sidewalk are pruned to 7 feet
// The crown as an ellipsoid: r across, rz up and down, z the height of its centre.
const find = species => SPECIES.find(([re]) => re.test(species || '-'))[1];
export function crownOf(species, cm) {
  const s = find(species), d = Math.min(cm, s.max), top = s.tall(d);
  const base = Math.min(Math.max(top - s.crown(d), CLEAR), top - 1), rz = (top - base) / 2;
  return { r: s.width(d) / 2, rz, z: base + rz };
}
// A new street tree: a zelkova, planted at about 3 inches of trunk. Years since planting to trunk diameter.
export const NEW = 'Zelkova serrata';
export const trunk = years => Math.max(7, 2.17317 + 1.32424 * years);
// The trunk of a standing tree some years from now: read its age off its species' curve, then move along the curve.
export function later(species, cm, years) {
  const s = find(species); if (!years || cm >= s.max) return cm;
  let a = 0, b = 150; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (s.age(m) < cm) a = m; else b = m; }
  return Math.min(s.max, Math.max(cm, cm + s.age(a + years) - s.age(a)));
}
