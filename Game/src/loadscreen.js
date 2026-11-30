// REAL — big-city loading screen: full-screen shots of the city that slowly drift and zoom, change every few
// seconds, with the place name, a tip and the progress in the corner. The shots are taken from the game itself.
import { tr } from './i18n.js';
import { assetURL } from './assetbytes.js';
const L = (n) => `assets/load/${n}.jpg.gz`;
const street = L('street'), sunset = L('sunset'), corner = L('corner'), midtown = L('midtown'), opportunity = L('opportunity'), night = L('night'), rainnight = L('rainnight');

const SLIDES = [
  [street, 'Starting District', 'Where every REAL begins'],
  [midtown, 'Midtown', 'Shops, jobs and big dreams'],
  [sunset, 'Starting District', 'Evenings on Main Street'],
  [opportunity, 'Opportunity District', 'Build something of your own'],
  [corner, 'Starting District', 'Every corner has a story'],
  [night, 'Starting District', 'The city never sleeps'],
  [rainnight, 'Starting District', 'Rainy nights'],
];
const TIPS = [
  'Tip: Open your phone to see your goals, money and lessons.',
  'Tip: Pay your bills on time to keep your home.',
  'Tip: Stuck on a question? Ask Heart for help.',
  'Tip: Take the bus to visit other parts of the city.',
  'Tip: Save a little money every payday.',
  'Tip: Sleep and eat so you have energy for work.',
  'Tip: You can play with a controller, a keyboard or touch.',
];
const CHANGE = 5200;
let el = null, timer = 0, idx = 0;

function build(host) {
  el = document.createElement('div'); el.className = 'ls'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<div class="ls-slides"></div><div class="ls-shade"></div>'
    + '<div class="ls-place"><b></b><span></span></div>'
    + '<div class="ls-brand"><span class="ls-word">REAL</span><span class="ls-crown">♛</span></div>'
    + '<div class="ls-tip"></div><div class="ls-spin"></div>';
  host.prepend(el);
}
function show(i) {
  const [src, place, line] = SLIDES[i % SLIDES.length];
  const box = el.querySelector('.ls-slides');
  const img = document.createElement('div'); img.className = 'ls-img k' + (i % 4);
  box.appendChild(img);
  assetURL(src).then((u) => { img.style.backgroundImage = `url(${u})`; requestAnimationFrame(() => img.classList.add('on')); }).catch(() => {});
  while (box.children.length > 2) box.firstChild.remove();
  const P = el.querySelector('.ls-place'); P.classList.remove('in'); void P.offsetWidth;
  P.querySelector('b').textContent = tr(place); P.querySelector('span').textContent = tr(line); P.classList.add('in');
  el.querySelector('.ls-tip').textContent = tr(TIPS[(i + Math.floor(Math.random() * TIPS.length)) % TIPS.length]);
}

/** turn the city slideshow on or off inside the loading screen */
export function loadScreen(on) {
  const host = document.getElementById('loading'); if (!host) return;
  clearInterval(timer);
  if (!on) { host.classList.remove('cine'); return; }
  if (!el) build(host);
  host.classList.add('cine');
  idx = Math.floor(Math.random() * SLIDES.length); show(idx);
  timer = setInterval(() => { if (host.hidden) return clearInterval(timer); show(++idx); }, CHANGE);
}
