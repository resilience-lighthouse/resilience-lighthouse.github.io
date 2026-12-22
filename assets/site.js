// Shared by every page: the phone menu, the dots that show where you are, and the way back to the top.
document.documentElement.classList.add('js');
const top_ = document.querySelector('.top'), menu = document.getElementById('menu');
const openMenu = on => { top_.classList.toggle('opened', on); menu.setAttribute('aria-expanded', on); menu.textContent = on ? 'Close' : 'Menu'; };
menu.onclick = () => openMenu(menu.getAttribute('aria-expanded') !== 'true');
top_.querySelector('nav').onclick = e => { if (e.target.closest('a')) openMenu(false); };
addEventListener('keydown', e => { if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { openMenu(false); menu.focus(); } });

// One dot for each part of the page that carries data-dot; data-nav names the header link it belongs to.
const parts = [...document.querySelectorAll('[data-dot]')], links = [...top_.querySelectorAll('nav a')];
const dots = document.createElement('nav'); dots.className = 'dots'; dots.setAttribute('aria-label', 'On this page');
dots.innerHTML = parts.map(p => `<a href="#${p.id}"><span>${p.dataset.dot}</span></a>`).join('');
const up = document.createElement('a'); up.className = 'up'; up.href = '#top'; up.setAttribute('aria-label', 'Back to top');
if (parts.length > 1) document.body.append(dots); document.body.append(up);
let last = 0, queued;
function place() {
  queued = false; const y = scrollY, line = innerHeight * .4, end = y + innerHeight >= document.documentElement.scrollHeight - 4;
  let now = 0; parts.forEach((p, i) => { if (p.getBoundingClientRect().top <= line) now = i; }); if (end) now = parts.length - 1;
  [...dots.children].forEach((a, i) => i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  dots.classList.toggle('light', !!parts[now]?.matches('.work'));
  const here = parts[now]?.dataset.nav; if (here !== undefined) links.forEach(a => a.getAttribute('href') === here ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  // On a small screen the button would sit on the text, so it shows only while the reader moves up.
  up.classList.toggle('on', y > innerHeight * .9 && (innerWidth > 1100 || y < last)); last = y;
}
addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(place); } }, { passive: true }); addEventListener('resize', place); place();
