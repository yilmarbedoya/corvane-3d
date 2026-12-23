import { buildWorld, LEVELS, FLOOR_H, SEA_Y } from './world.js';

const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* ---------- residences (sample data) ---------- */
const homes = [];
const status = { '2A': 'Sold', '2B': 'Sold', '3A': 'Sold', '4B': 'Reserved', '5A': 'Sold', '6B': 'Reserved', '8': 'Reserved' };
for (let n = 2; n <= 7; n++) {
  for (const side of ['A', 'B']) {
    homes.push({ id: n + side, level: n, side, name: `Residence ${n}${side}`, beds: 2, baths: 2, inside: 1200, outside: 775,
      price: 1180000 + (n - 2) * 45000 + (side === 'B' ? 30000 : 0) });
  }
}
for (let n = 8; n <= 10; n++) {
  homes.push({ id: String(n), level: n, name: `Residence ${n}`, beds: 3, baths: 3, inside: 1900, outside: n === 8 ? 2070 : 1380,
    price: 2350000 + (n - 8) * 120000 });
}
homes.push({ id: 'PH', level: 11, name: 'Penthouse 11–12', beds: 4, baths: 4, inside: 1740, outside: 3440, price: 3950000 });
for (const h of homes) h.status = status[h.id] || 'Available';

const usd = (v) => '$' + v.toLocaleString('en-US');
const eyeHeight = (level) => (level - 1) * FLOOR_H + 0.3 + 1.6 - SEA_Y;      // metres above the sea
const horizonMiles = (level) => 3.57 * Math.sqrt(eyeHeight(level)) * 0.6214; // geometric horizon
const feet = (m) => Math.round(m * 3.281);

$('eye').textContent = `Standing in the living room you are ${feet(eyeHeight(9))} feet above the water. On a clear day the horizon is ${Math.round(horizonMiles(9))} miles away.`;

let selected = homes.find((h) => h.id === '9');
const rows = [];
for (let n = 11; n >= 2; n--) rows.push([n === 11 ? '11–12' : String(n), homes.filter((h) => h.level === n)]);
$('rows').innerHTML = rows.map(([label, list]) =>
  `<div class="row"><span>${label}</span><div>${list.map((h) =>
    `<button type="button" data-id="${h.id}" data-s="${h.status}" aria-label="${h.name}, ${h.status}">${h.id}</button>`).join('')}</div></div>`).join('');
$('fhome').innerHTML = homes.filter((h) => h.status !== 'Sold').reverse()
  .map((h) => `<option value="${h.id}">${h.name}</option>`).join('');

function showCard() {
  const h = selected;
  for (const b of $('rows').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.id === h.id);
  $('card').innerHTML = `
    <div class="top"><h3>${h.name}</h3><b>${h.status}</b></div>
    <dl><div><dt>Price</dt><dd>${h.status === 'Sold' ? 'Sold' : usd(h.price)}</dd></div>
    <div><dt>Bedrooms</dt><dd>${h.beds}, with ${h.baths} baths</dd></div>
    <div><dt>Inside</dt><dd>${h.inside.toLocaleString('en-US')} sq ft</dd></div>
    <div><dt>Loggia and terrace</dt><dd>${h.outside.toLocaleString('en-US')} sq ft</dd></div></dl>
    <button class="btn" id="see" type="button">See the view, ${feet(eyeHeight(h.level))} ft up</button>`;
  if (h.status !== 'Sold') $('fhome').value = h.id;
}
showCard();

/* ---------- sun section: real noon geometry at 36° north ---------- */
{
  const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const S = 74, floorY = 430, archX = 560, glassX = archX - 2 * S, head = 2.7; // S = pixels per metre
  const X = (m) => archX - m * S;
  const draw = () => {
    const m = +$('month').value;
    const day = 30.4 * m + 20;
    const decl = 23.44 * Math.sin((2 * Math.PI * (284 + day)) / 365);
    const alt = 90 - 36 + decl;
    const reach = head / Math.tan((alt * Math.PI) / 180);   // metres past the arch
    const lit = Math.max(0, reach - 2);                     // metres past the glass
    const topY = floorY - head * S;
    const rise = Math.tan((alt * Math.PI) / 180);
    const far = 760 + 40;
    const sunX = 560 + 330 * Math.cos((alt * Math.PI) / 180) * 0.55, sunY = topY + 60 - 330 * Math.sin((alt * Math.PI) / 180) * 0.62;
    $('section').innerHTML = `
      <rect width="760" height="560" fill="#8ecbd6"/>
      <path d="M540 470Q640 440 760 462V560H540Z" fill="#1d7480"/>
      <circle cx="${sunX}" cy="${sunY}" r="30" fill="#ffd98a"/>
      <rect x="0" y="${topY - 30}" width="${glassX}" height="${floorY - topY + 30}" fill="#f7e6da"/>
      <polygon points="${archX},${topY} ${X(reach)},${floorY} ${archX},${floorY}" fill="#ffd98a" opacity=".75"/>
      <polygon points="${archX},${topY} ${archX},${floorY} ${far},${floorY} ${far},${floorY - 6} ${far},${topY - (far - archX) * rise}" fill="#ffd98a" opacity=".22"/>
      <g fill="#7f2c1c"><rect x="60" y="${floorY - 34}" width="150" height="26" rx="8"/><rect x="60" y="${floorY - 66}" width="26" height="56" rx="8"/><rect x="70" y="${floorY - 10}" width="8" height="10"/><rect x="194" y="${floorY - 10}" width="8" height="10"/></g>
      <g fill="#2b1512"><circle cx="286" cy="${floorY - 117}" r="10"/><path d="M274 ${floorY - 102}q12-9 24 0l3 45h-6l-3 57h-12l-3-57h-6z"/></g>
      <rect x="0" y="${topY - 62}" width="${archX + 14}" height="40" fill="#ad432d"/>
      <rect x="${archX - 20}" y="${topY - 62}" width="34" height="62" fill="#ad432d"/>
      <rect x="0" y="${floorY}" width="${archX + 14}" height="34" fill="#ad432d"/>
      <rect x="0" y="${floorY + 34}" width="${archX + 14}" height="96" fill="#7f2c1c"/>
      <rect x="${glassX - 3}" y="${topY - 22}" width="6" height="${floorY - topY + 22}" fill="#0f5661"/>
      <rect x="${X(reach)}" y="${floorY}" width="${archX - X(reach)}" height="8" fill="#ffd98a"/>
      <g font-family="Figtree,system-ui,sans-serif" font-size="20" font-weight="600" fill="#fffaf5">
        <text x="28" y="${floorY + 76}">Living room</text><text x="${glassX + 22}" y="${floorY + 76}">Loggia</text></g>`;
    $('mname').textContent = names[m];
    $('month').setAttribute('aria-valuetext', names[m]);
    $('sunout').textContent = lit > 0.05
      ? `The sun stands ${Math.round(alt)}° high and reaches ${feet(lit)} ${feet(lit) === 1 ? 'foot' : 'feet'} into the living room.`
      : `The sun stands ${Math.round(alt)}° high and stops ${feet(2 - reach)} ${feet(2 - reach) === 1 ? 'foot' : 'feet'} short of the glass.`;
  };
  $('month').addEventListener('input', draw);
  draw();
}

/* ---------- form (demonstration only) ---------- */
$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('fname'), mail = $('fmail');
  const bad = !name.value.trim() ? [name, 'Write your name so we know who to answer.']
    : !/^\S+@\S+\.\S+$/.test(mail.value) ? [mail, 'Check the email address. It should look like name@example.com.'] : null;
  for (const f of [name, mail]) f.removeAttribute('aria-invalid');
  if (bad) { bad[0].setAttribute('aria-invalid', 'true'); bad[0].focus(); }
  $('sent').textContent = bad ? bad[1] : 'The form works. This is a concept site, so nothing was sent.';
});

/* ---------- header: hides on the way down, returns on the way up ---------- */
{
  let last = 0;
  const head = $('bar');
  const move = () => {
    const y = scrollY;
    head.classList.toggle('away', y > last && y > 160);
    head.classList.toggle('solid', y > $('sun').offsetTop - 80);
    last = y;
  };
  addEventListener('scroll', move, { passive: true });
}

/* ---------- 3D ---------- */
const steps = ['home', 'plan', 'view', 'residences'].map($);
let anchors = [];
const measure = () => {
  const vh = innerHeight;
  anchors = steps.map((s) => ({ from: s.offsetTop, to: s.offsetTop + s.offsetHeight - vh }));
};
measure();
addEventListener('resize', measure);

/* 0 = tower, 1 = open floor, 2 = inside, 3 = picker; whole numbers hold while a chapter is pinned */
function chapter() {
  const y = scrollY;
  for (let i = 0; i < anchors.length; i++) {
    if (y <= anchors[i].to) return i === 0 || y >= anchors[i].from ? i : i - 1 + clamp((y - anchors[i - 1].to) / (anchors[i].from - anchors[i - 1].to));
  }
  return anchors.length - 1;
}

let world;
try {
  world = buildWorld($('stage'), $('tags'));
} catch (err) {
  console.warn('3D is not available here, showing the still image.', err);
  $('stage').classList.add('flat');
  $('stage').style.setProperty('--dim', 0.6);
}

if (world) {
  let t = chapter(), inside = 0, wantInside = false, intro = still.matches || scrollY > 200 ? 1 : 0, last = performance.now();
  const target = $('residences');
  let slow = 0, seen = 0;

  const enter = (on) => {
    wantInside = on;
    target.classList.toggle('inside', on);
    if (on) $('leave').focus({ preventScroll: true });
    else $('see')?.focus({ preventScroll: true });
  };
  $('card').addEventListener('click', (e) => { if (e.target.id === 'see') enter(true); });
  $('leave').addEventListener('click', () => enter(false));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && wantInside) enter(false); });

  const frame = (now) => {
    requestAnimationFrame(frame);
    const gap = now - last;
    if (gap < 400) { seen++; if (gap > 26) slow++; }
    if (seen === 45) { if (slow > 25) world?.easeOff(); seen = slow = 0; }
    const dt = Math.min(0.05, gap / 1000);
    last = now;
    const covered = scrollY > $('sun').offsetTop;
    if (covered || document.hidden) return;
    const goal = chapter();
    if (still.matches) { t = Math.round(goal); inside = wantInside ? 1 : 0; intro = 1; }
    else {
      t += (goal - t) * (1 - Math.exp(-dt * 7));
      if (Math.abs(goal - t) < 0.0004) t = goal;
      intro = Math.min(1, intro + dt / 2.6);
      inside = clamp(inside + (wantInside ? dt : -dt) / 2.4);
    }
    if (goal < 2.7 && wantInside) { wantInside = false; target.classList.remove('inside'); }
    world.render({ t, intro, inside, home: selected, time: still.matches ? 0 : now / 1000 });
    const near = clamp(1 - Math.abs(t - 2) * 3);               // dark foot and caption belong to the view only
    $('stage').style.setProperty('--dim', near);
    $('view').style.setProperty('--say', near);
    $('stage').classList.add('ready');
  };
  requestAnimationFrame(frame);
}

$('rows').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  selected = homes.find((h) => h.id === b.dataset.id);
  showCard();
});
if (!world) $('card').addEventListener('click', (e) => { if (e.target.id === 'see') e.target.textContent = 'The view needs WebGL, which this browser has off'; });
