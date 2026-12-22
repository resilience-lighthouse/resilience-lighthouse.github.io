// Every day in Central Park since 1870. A view picks the days that count; the rest turn pale.
const $ = id => document.getElementById(id), DAYS = 365, PALE = [243, 240, 234], ctx = $('c').getContext('2d');
const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, f)));
const cold = f => mix([143, 200, 198], [12, 70, 82], (32 - f) / 30), hot = f => mix([246, 176, 150], [156, 36, 48], (f - 70) / 12);
const any = f => f <= 50 ? mix([15, 105, 115], [200, 226, 224], f / 50) : mix([249, 220, 203], [156, 36, 48], (f - 50) / 50);
let D, view = 'freeze';
const VIEWS = {
  freeze: { key: 'tmin', on: f => f <= 32, color: cold, what: 'Freezing nights', title: 'Central Park has lost a month of freezing nights.', unit: 'freezing nights a year', how: 'Teal marks nights at 32°F or colder. The darker, the colder.' },
  hot: { key: 'tmin', on: f => f >= 70, color: hot, what: 'Hot nights', title: 'Twelve more nights a year now stay hot.', unit: 'nights a year that stay at 70°F or above', how: 'Red marks nights that never cool below 70°F. The darker, the hotter.' },
  spring: { key: 'tmax', what: 'First warm day', title: 'The first warm day comes five weeks earlier.', unit: 'average date of the first 60°F day', how: 'Teal marks the days before the first high of 60°F each year. Yellow marks that first warm day.' },
  own: { get key() { return $('metric').value; }, on: f => $('op').value === 'ge' ? f >= +$('t').value : f <= +$('t').value, color: any, get what() { return this.key === 'tmin' ? 'Nights' : 'Days'; }, title: 'Draw the line where it matters to you.', get unit() { return $('metric').value === 'tmin' ? 'nights a year' : 'days a year'; }, how: 'Days that meet your line are colored, teal for colder and red for hotter. The rest are pale.' },
};
const firstWarm = r => D.tmax[r].findIndex(f => f !== null && f >= 60);
const mean = (from, to, f) => { let s = 0; for (let y = from; y <= to; y++) s += f(y - D.startYear); return s / (to - from + 1); };
const date = day => new Date(Date.UTC(2024, 0, 1 + day)).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
function draw() {
  const v = VIEWS[view], rows = D.tmin.length, im = ctx.createImageData(DAYS, rows);
  for (let r = 0; r < rows; r++) {
    const warm = view === 'spring' ? firstWarm(r) : -1;
    for (let d = 0; d < DAYS; d++) {
      const f = D[v.key][r][d], k = (r * DAYS + d) * 4; if (f === null) continue;
      const c = view === 'spring' ? (Math.abs(d - warm) < 2 ? [255, 199, 44] : d < warm ? [80, 156, 158] : PALE) : v.on(f) ? v.color(f) : PALE;
      im.data.set([...c, 255], k);
    }
  }
  ctx.putImageData(im, 0, 0);
  const n = view === 'spring' ? firstWarm : r => D[v.key][r].filter(f => f !== null && v.on(f)).length;
  const say = x => view === 'spring' ? date(Math.round(x)) : x >= 10 || x === 0 ? Math.round(x) : x.toFixed(1);
  $('a').textContent = say(mean(1870, 1899, n)); $('b').textContent = say(mean(1996, 2025, n));
  const each = Array.from({ length: rows }, (_, r) => n(r)), top = view === 'spring' ? 121 : Math.max(10, Math.ceil(Math.max(...each) / 10) * 10), x = v => v / top * 100;
  $('each').setAttribute('d', each.map((v, r) => `M0 ${r}h${x(v)}v.72H0z`).join(''));
  $('line').setAttribute('d', 'M' + each.slice(29).map((_, i) => `${x(each.slice(i, i + 30).reduce((p, q) => p + q) / 30)} ${i + 29.5}`).join('L'));
  $('what').textContent = v.what; $('lo').textContent = view === 'spring' ? 'Jan' : 0; $('hi').textContent = view === 'spring' ? 'May' : top;
  $('title').textContent = v.title; $('unit').textContent = v.unit; $('how').textContent = v.how;
  $('own').hidden = view !== 'own'; $('limit').textContent = `${$('t').value}°F`;
}
for (const i of document.querySelectorAll('[name=view]')) { if (location.hash === '#' + i.value) { i.checked = true; view = i.value; } i.onchange = () => { view = i.value; history.replaceState(null, '', '#' + view); draw(); }; }
for (const id of ['metric', 'op', 't']) $(id).oninput = draw;
$('c').onpointermove = $('c').onpointerdown = e => {
  const b = $('c').getBoundingClientRect(), d = Math.floor((e.clientX - b.left) / b.width * DAYS), r = Math.floor((e.clientY - b.top) / b.height * D.tmin.length), lo = D?.tmin[r]?.[d], hi = D?.tmax[r]?.[d];
  if (lo == null || hi == null) return void ($('tip').hidden = true);
  const day = new Date(Date.UTC(D.startYear + r, 0, 1 + d)).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' });
  $('tip').textContent = `${day}: low ${Math.round(lo)}°F, high ${Math.round(hi)}°F`; $('tip').hidden = false;
  const w = $('tip').offsetWidth, x = e.clientX - b.left, y = e.clientY - b.top;
  $('tip').style.left = Math.max(0, Math.min(b.width - w, x - w / 2)) + 'px'; $('tip').style.top = (y > 60 ? y - 48 : y + 20) + 'px';
};
$('c').onpointerleave = () => { $('tip').hidden = true; };
fetch('central-park-daily.json').then(r => r.json()).then(j => { D = j; draw(); }).catch(() => { $('how').textContent = 'The record did not load. Reload the page to try again.'; });
