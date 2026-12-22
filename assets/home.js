const $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const seen = (el, share, run) => new IntersectionObserver((all, eye) => { if (all.some(e => e.isIntersecting)) { eye.disconnect(); run(); } }, { threshold: share }).observe(el);

// One hot day over Harlem: 133 pictures, one every 5 minutes from 8 am, 20 a second. It plays once to 3 pm and rests there.
const film = $('film'), hour = $('hour'), FROM = 480, STEP = 5, RATE = 20, toTime = m => ((m - FROM) / STEP + .5) / RATE;
const clock = m => `${(Math.floor(m / 60) + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'am' : 'pm'}`;
let stop = 1140, loading;
const tell = m => { hour.value = m; $('clock').textContent = clock(m); hour.setAttribute('aria-valuetext', clock(m)); };
const load = () => loading ??= fetch('/assets/img/harlem-day.mp4').then(r => r.blob()).then(b => new Promise(ok => { film.onloadeddata = ok; film.src = URL.createObjectURL(b); film.load(); }));
const button = on => { $('play').setAttribute('aria-pressed', on); $('play').setAttribute('aria-label', on ? 'Pause' : 'Play the day'); };
function pause() { film.pause(); button(false); }
async function go(m) { await load(); film.classList.add('on'); film.currentTime = toTime(m); }
function follow() {
  if (film.paused) return;
  const m = Math.min(stop, FROM + STEP * Math.floor(film.currentTime * RATE)); tell(m);
  if (m >= stop) { pause(); film.currentTime = toTime(stop); }
}
const frames = () => { follow(); if (!film.paused) requestAnimationFrame(frames); };
film.ontimeupdate = follow;
async function play(from, to) { stop = to; button(true); await go(from); if ($('play').getAttribute('aria-pressed') !== 'true') return; tell(from); await film.play().catch(pause); frames(); }
film.onended = () => { tell(stop); button(false); film.currentTime = toTime(stop); };
$('play').onclick = () => $('play').getAttribute('aria-pressed') === 'true' ? pause() : play(+hour.value >= 1140 ? FROM : +hour.value, 1140);
hour.oninput = () => { pause(); tell(+hour.value); go(+hour.value); };
addEventListener('load', () => { if (!still && !navigator.connection?.saveData && +hour.value === 900) play(FROM, 900); });

// Two trees. Heat each has removed by each year (block/method.html), as a share of the sunny tree's 30-year total.
const removed = { sun: [0, 428, 1060, 1928, 2870, 3848, 4893], shade: [0, 15, 50, 145, 315, 565, 913] };
const years = $('years'), pictures = new Map(), file = y => `/assets/img/pair-${String(y).padStart(2, '0')}.avif`;
function show(y) {
  years.value = y; $('street').src = file(y); $('when').textContent = y ? `In ${y} years` : 'Today'; years.setAttribute('aria-valuetext', $('when').textContent);
  for (const k in removed) $(`b-${k}`).style.setProperty('--v', removed[k][y / 5] / 4893);
}
$('grow').hidden = false;
let growing, touched;
years.oninput = () => { touched = true; clearInterval(growing); show(+years.value); };
seen($('street'), .1, () => { for (let y = 0; y <= 30; y += 5) { const i = new Image(); i.src = file(y); pictures.set(y, i); } });
seen($('street'), .6, () => {
  if (touched) return; if (still) return show(20);
  growing = setInterval(() => { show(+years.value + 5); if (+years.value >= 20) clearInterval(growing); }, 700);
});
