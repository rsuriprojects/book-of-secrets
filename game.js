(() => {
'use strict';
const SAVE = 'book-of-secrets.save';           // this game's only saved-data name
const K = 'the first lock', STUCK = 240;       // seconds on a page before the hint speaks up
const ALL = window.PAGES, LENGTH = 50, leaf = document.getElementById('leaf');
const roman = ['I','II','III','IV','V','VI','VII','VIII','IX','X'];
const secret = p => p.open || JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(p.secret), (c, i) => c.charCodeAt(0) ^ K.charCodeAt(i % K.length))));

/* ---------- saved progress: stored by puzzle id, so updates can add or move pages ---------- */
let save = { v: 1, mute: false, last: null, path: [], pages: {}, days: {} };
try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s && s.pages) save = { ...save, ...s }; } catch (e) {}
const keep = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch (e) {} };
const st = p => p.day ? save.days[p.day] || (save.days[p.day] = { hints: 0, time: 0 }) : save.pages[p.id] || (save.pages[p.id] = { hints: 0, time: 0 });
const peek = p => (p.day ? save.days[p.day] : save.pages[p.id]) || { hints: 0, time: 0 };
const done = p => !!peek(p).mark;
// The path is the order this player got their pages in. A page joins it only when it's first opened.
const PAGES = [];
const lay = () => { PAGES.length = 0; save.path = save.path.filter(id => ALL.some(p => p.id === id)); save.path.forEach(id => PAGES.push(ALL.find(p => p.id === id))); };
lay();
const past = i => done(PAGES[i]) || !!peek(PAGES[i]).skipped;
const isOpen = i => i < PAGES.length || (i === PAGES.length && i < LENGTH && (i === 0 || past(i - 1)));
const upcoming = () => nextPuzzle(save.path, save.pages, ALL);
const keysFor = s => s.mark === 'got' ? (s.hints === 0 ? 3 : s.hints < 3 ? 2 : 1) : s.mark === 'part' ? 1 : 0;

/* ---------- sound ---------- */
let ac;
const audio = () => { if (save.mute) return null; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); return ac; } catch (e) { return null; } };
function tone(f, at, len, vol, type = 'sine') {
  const a = audio(); if (!a) return; const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + len + .02);
}
function rustle(at, len, freq, vol) {
  const a = audio(); if (!a) return; const n = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = n.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / d.length);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .8; g.gain.value = vol;
  s.buffer = n; s.connect(f).connect(g).connect(a.destination); s.start(a.currentTime + at);
}
const click = at => { rustle(at, .03, 2400, .5); tone(150, at, .07, .25, 'triangle'); };
const snd = {
  page: () => rustle(0, .26, 1900, .22),
  hint: () => { tone(523, 0, .5, .08); tone(659, .09, .6, .07); },
  seal: () => { rustle(0, .06, 900, .7); rustle(.1, .4, 2600, .2); },
  solve: k => { click(0); click(.16); click(.42); [392, 494, 587, 784].slice(0, k + 1).forEach((f, i) => { tone(f, .5 + i * .13, 1.5, .11); tone(f * 2, .5 + i * .13, .9, .03); }); },
  soft: () => { tone(330, 0, .6, .07); tone(392, .12, .8, .06); }
};

/* ---------- drawings ---------- */
const I = 'var(--ink)', C = 'var(--red)', W = 'var(--paper)';
const art = {
  key: `<path d="M0-22a12 12 0 0 1 6 22l7 21h-26l7-21a12 12 0 0 1 6-22z" fill="${C}"/>`,
  jugs: `<path d="M-27-6h17l2 26h-21zM2-22h23l3 42H-1z" fill="${W}" stroke="${I}" stroke-width="3"/><path d="M-26 8h16l1 11h-18zM2 2h24l1.500 17H.5z" fill="${C}"/><path d="M26-12q9 3 1 18" fill="none" stroke="${I}" stroke-width="3"/>`,
  cake: `<path d="M-26-6v18a26 9 0 0 0 52 0V-6z" fill="${C}"/><ellipse cy="-6" rx="26" ry="9" fill="${W}" stroke="${I}" stroke-width="3"/><path d="M-26-6v18a26 9 0 0 0 52 0V-6" fill="none" stroke="${I}" stroke-width="3"/><path d="M-10-26v14M0-28v15M10-26v14" stroke="${I}" stroke-width="3"/>`,
  glass: `<path d="M-16-24h32c0 14-12 17-12 24s12 10 12 24h-32c0-14 12-17 12-24s-12-10-12-24z" fill="${W}" stroke="${I}" stroke-width="3"/><path d="M-9-12h18l-9 10zM-13 22q13-20 26 0z" fill="${C}"/><path d="M-21-25h42M-21 25h42" stroke="${I}" stroke-width="5"/>`,
  sack: `<path d="M-9-12c-26 16-20 36-9 36h36c11 0 17-20-9-36z" fill="${W}" stroke="${I}" stroke-width="3"/><path d="M-9-12-14-26q14 6 28 0L9-12z" fill="${C}" stroke="${I}" stroke-width="3"/><circle cy="8" r="8" fill="none" stroke="${I}" stroke-width="3"/>`,
  bulb: `<path d="M-8 10c0-8-9-10-9-20a17 17 0 0 1 34 0c0 10-9 12-9 20z" fill="${W}" stroke="${I}" stroke-width="3"/><path d="M-5 9-7-9l7 6 7-6-2 18" fill="none" stroke="${C}" stroke-width="3"/><path d="M-8 15H8M-6 21H6" stroke="${I}" stroke-width="4"/>`,
  board: `<g fill="${I}">${[...Array(16)].map((_, i) => { const x = i % 4, y = i >> 2; return (x + y) % 2 ? `<path d="M${x * 12 - 24} ${y * 12 - 24}h12v12h-12z"/>` : ''; }).join('')}</g><path d="M-12-24h36v36h-12v12h-36v-36h12z" fill="none" stroke="${I}" stroke-width="3"/><path d="M-10 2h20v8h-20z" fill="${C}" stroke="${W}" stroke-width="2"/>`,
  coin: `<circle r="25" fill="${I}"/><path d="M0-25a25 25 0 0 1 0 50z" fill="${C}"/><circle r="25" fill="none" stroke="${I}" stroke-width="3"/><path d="M-9-7v14M9-7v14M-15 0h6M9 0h6" stroke="${W}" stroke-width="3"/>`,
  hands: `<g stroke="${I}" stroke-width="3"><path d="M-22-6 22 14M-22-6 0-22M22 14-14 18M0-22 22 14M0-22-14 18" fill="none"/><circle cx="-22" cy="-6" r="6" fill="${W}"/><circle cy="-22" r="6" fill="${W}"/><circle cx="22" cy="14" r="6" fill="${C}"/><circle cx="-14" cy="18" r="6" fill="${C}"/><circle cx="23" cy="-14" r="6" fill="${W}"/></g>`,
  scale: `<path d="M0-24v46M-12 23h24M-22-12 22-20M-22-12-30 6M-22-12-14 6M22-20 14-2M22-20 30-2" stroke="${I}" stroke-width="3" fill="none"/><path d="M-31 6h18a9 9 0 0 1-18 0z" fill="${C}"/><path d="M13-2h18a9 9 0 0 1-18 0z" fill="${I}"/>`,
  boat: `<path d="M-28 6h56l-9 16h-38z" fill="${C}" stroke="${I}" stroke-width="3"/><path d="M0 6v-32" stroke="${I}" stroke-width="3"/><path d="M4-24 22 0H4z" fill="${W}" stroke="${I}" stroke-width="3"/>`,
  sum: `<path d="M-26-22h52v36h-52z" fill="${I}"/><path d="M-17-4h14M-10-11v14M4-8h14M4 0h14" stroke="${W}" stroke-width="3.5"/><path d="M-16 14-22 27M16 14l6 13" stroke="${C}" stroke-width="4"/>`,
  trophy: `<path d="M-14-24h28c0 20-4 30-14 30s-14-10-14-30z" fill="${C}" stroke="${I}" stroke-width="3"/><path d="M-14-19h-11q0 15 14 16M14-19h11q0 15-14 16M0 6v13M-13 22h26" fill="none" stroke="${I}" stroke-width="4"/>`,
  rope: `<path d="M-24 22c20 0-4-22 14-22s-4-20 14-20" fill="none" stroke="${I}" stroke-width="7"/><path d="M-24 22c20 0-4-22 14-22s-4-20 14-20" fill="none" stroke="${W}" stroke-width="2" stroke-dasharray="3 4"/><path d="M15-10q-9-8 1-20 10 12-1 20z" fill="${C}"/>`,
  chest: `<path d="M-26 0v-6a16 14 0 0 1 16-14h20a16 14 0 0 1 16 14v6z" fill="${C}" stroke="${I}" stroke-width="3"/><path d="M-26 0h52v22h-52z" fill="${W}" stroke="${I}" stroke-width="3"/><path d="M-5-4H5V8H-5z" fill="${I}"/>`,
  padlock: `<path d="M-12 0v-10a12 13 0 0 1 24 0V0" fill="none" stroke="${I}" stroke-width="5"/><path d="M-20-2h40v27h-40z" fill="${C}" stroke="${I}" stroke-width="3"/><path d="M0 6v10" stroke="${W}" stroke-width="5"/>`,
  fork: `<path d="M0 28V6L-20-18M0 6l20-24" fill="none" stroke="${I}" stroke-width="9"/><path d="M0 25V6L-19-16M0 6l19-22" fill="none" stroke="${W}" stroke-width="2" stroke-dasharray="4 4"/><path d="M-10-28h20v12h-20z" fill="${C}"/>`,
  peak: `<path d="M-30 22-4-24 26 22z" fill="${I}"/><path d="M-12-9-4-24 6-9l-6 5-4-4-4 4z" fill="${W}"/><path d="M-18 20q22-5 10-13t10-10" fill="none" stroke="${C}" stroke-width="4"/>`,
  horse: `<path d="M-13 25c-18-20-12-49 13-49s31 29 13 49" fill="none" stroke="${I}" stroke-width="11"/><path d="M-17 11-19-3-12-15M17 11 19-3 12-15M-3-24h6" fill="none" stroke="${W}" stroke-width="3" stroke-dasharray="3 6"/><path d="M0-8l3 7 7 1-6 5 2 8-6-4-6 4 2-8-6-5 7-1z" fill="${C}"/>`,
  potion: `<path d="M-6-22v14l-15 26q-2 6 4 6h34q6 0 4-6L6-8v-14z" fill="${W}" stroke="${I}" stroke-width="3"/><path d="M-12 7h24l7 13H-19z" fill="${C}"/><path d="M-10-24h20" stroke="${I}" stroke-width="5"/>`,
  orb: `<circle cy="-3" r="20" fill="${W}" stroke="${I}" stroke-width="3"/><path d="M-17 2q17 9 34 0a18 18 0 0 1-34 0z" fill="${C}"/><path d="M-10-12q4-5 9-5" fill="none" stroke="${I}" stroke-width="3"/><path d="M-15 25h30l-6-8H-9z" fill="${I}"/>`,
  hat: `<path d="M-15 12v-34h30v34z" fill="${I}"/><path d="M-15 1h30v8h-30z" fill="${C}"/><path d="M-28 14h56" stroke="${I}" stroke-width="6"/>`,
  toast: `<path d="M-22 22V-4c-12-10 2-20 12-18h20C20-24 34-14 22-4v26z" fill="${W}" stroke="${I}" stroke-width="4"/><path d="M-12-8l24 24M-4-14 18 8M-16 2 4 22" stroke="${C}" stroke-width="3"/>`,
  sock: `<path d="M-8-26H12V4c0 6-24 26-32 18S-8 8-8 0z" fill="${W}" stroke="${I}" stroke-width="3"/><path d="M-8-26H12v9H-8zM-22 14q-2 12 8 10l5-6z" fill="${C}"/>`,
  snail: `<path d="M-28 20h46c12 0 12-14 10-26" fill="none" stroke="${I}" stroke-width="6"/><circle cx="-5" cy="0" r="18" fill="${W}" stroke="${I}" stroke-width="3"/><path d="M-5 0a5 5 0 1 1 6 4 10 10 0 1 1 5-10" fill="none" stroke="${C}" stroke-width="4"/><path d="M28-6l5-9M28-6l-4-10" stroke="${I}" stroke-width="2.500"/>`,
  cups: `<path d="M-28-14h22l-4 30h-14z" fill="${W}" stroke="${I}" stroke-width="3"/><path d="M-26 0h18l-3 14h-12z" fill="${C}"/><path d="M6 16h22l-4-30H10z" fill="${W}" stroke="${I}" stroke-width="3"/>`,
  wheel: `<circle r="24" fill="${I}"/><circle r="13" fill="${W}"/><circle r="5" fill="${C}"/><path d="M0-13v26M-13 0h26" stroke="${I}" stroke-width="2.500"/>`,
  pipe: `<path d="M-13-26v50h26v-50" fill="${W}" stroke="${I}" stroke-width="5"/><path d="M-10 4h20v17h-20z" fill="${C}"/><circle cy="-3" r="8" fill="${W}" stroke="${I}" stroke-width="3"/>`,
  flame: `<path d="M0-28c4 12 20 18 20 36a20 18 0 0 1-40 0c0-10 8-12 9-22 6 3 8 6 8 10 4-6 5-14 3-24z" fill="${C}" stroke="${I}" stroke-width="3"/><path d="M0 4q10 9 6 16a7 7 0 0 1-12 0Q-8 12 0 4z" fill="${W}"/>`,
  chain: `<g fill="none" stroke-width="6"><rect x="-29" y="-8" width="24" height="16" rx="8" stroke="${I}"/><rect x="5" y="-8" width="24" height="16" rx="8" stroke="${I}"/><rect x="-12" y="-8" width="24" height="16" rx="8" stroke="${C}"/></g>`,
  tiles: `<g stroke="${I}" stroke-width="2.500"><path d="M-24 8h16v16h-16z" fill="${C}"/><path d="M-24-8H8v32H-8V8h-16z" fill="${W}"/><path d="M-24-24h48v48H8V-8h-32z" fill="${I}"/></g><path d="M-24-8H8v32" fill="none" stroke="${W}" stroke-width="2"/>`,
  bridge: `<path d="M-30-6q30-22 60 0v10h-60z" fill="${C}" stroke="${I}" stroke-width="3"/><path d="M-22 4v14M-8 4v10M8 4v10M22 4v14" stroke="${I}" stroke-width="5"/><path d="M-30 22q8-6 15 0t15 0 15 0 15 0" fill="none" stroke="${I}" stroke-width="3"/>`,
  match: `<g stroke-width="4" stroke="${I}"><path d="M-18 24v-36M-6 24v-36M6 24v-36M18 24-2-20"/></g><g fill="${C}"><ellipse cx="-18" cy="-15" rx="4.500" ry="7"/><ellipse cx="-6" cy="-15" rx="4.500" ry="7"/><ellipse cx="6" cy="-15" rx="4.500" ry="7"/></g>`,
  clock: `<circle r="25" fill="${W}" stroke="${I}" stroke-width="4"/><path d="M0-20v5M0 15v5M-20 0h5M15 0h5" stroke="${I}" stroke-width="3"/><path d="M0-12V0l11 7" fill="none" stroke="${C}" stroke-width="5"/>`,
  door: `<path d="M-18 26v-36a18 18 0 0 1 36 0v36z" fill="${C}" stroke="${I}" stroke-width="4"/><circle cx="9" cy="6" r="4" fill="${W}"/><path d="M-28 27h56" stroke="${I}" stroke-width="5"/>`,
  bug: `<path d="M-8-4-26-16M-9 4h-19M-8 11l-16 12M8-4l18-12M9 4h19M8 11l16 12M-4-18l-7-9M4-18l7-9" stroke="${I}" stroke-width="3"/><ellipse cy="7" rx="11" ry="15" fill="${C}" stroke="${I}" stroke-width="3"/><circle cy="-13" r="8" fill="${I}"/>`,
  globe: `<circle r="22" fill="${W}" stroke="${I}" stroke-width="3"/><path d="M0-22c-14 12-14 32 0 44 14-12 14-32 0-44z" fill="none" stroke="${I}" stroke-width="2.500"/><ellipse rx="29" ry="8" fill="none" stroke="${C}" stroke-width="5"/>`,
  ticket: `<path d="M-28-15h56v9a7 7 0 0 0 0 13v9h-56v-9a7 7 0 0 0 0-13z" fill="${C}" stroke="${I}" stroke-width="3"/><path d="M10-13v27" stroke="${W}" stroke-width="3" stroke-dasharray="4 4"/><path d="M-18-4h20M-18 5h14" stroke="${W}" stroke-width="4"/>`,
  paw: `<path d="M0 0c11 0 19 12 15 19s-11 2-15 2-11 5-15-2S-11 0 0 0z" fill="${C}" stroke="${I}" stroke-width="3"/><g fill="${I}"><ellipse cx="-20" cy="-4" rx="5.500" ry="8"/><ellipse cx="-8" cy="-16" rx="5.500" ry="9"/><ellipse cx="8" cy="-16" rx="5.500" ry="9"/><ellipse cx="20" cy="-4" rx="5.500" ry="8"/></g>`,
  eye: `<path d="M-31 0q31-36 62 0-31 36-62 0z" fill="${W}" stroke="${I}" stroke-width="4"/><circle r="13" fill="${C}"/><circle r="5.500" fill="${I}"/>`,
  cards: `<g stroke="${I}" stroke-width="3"><path transform="rotate(-20)" d="M-20-22h24v34h-24z" fill="${I}"/><path transform="rotate(12)" d="M-8-20h26v37H-8z" fill="${W}"/></g><path transform="rotate(12)" d="M5-10l8 9-8 9-8-9z" fill="${C}"/>`,
  tree: `<path d="M-5 4h10v24H-5z" fill="${I}"/><path d="M0-30c11 0 17 8 15 15 9 2 10 16 0 19-8 3-22 3-30 0-10-3-9-17 0-19-2-7 4-15 15-15z" fill="${C}" stroke="${I}" stroke-width="3"/><path d="M-18 28h36" stroke="${I}" stroke-width="4"/>`,
  fish: `<path d="M-24 0q18-20 40 0-22 20-40 0z" fill="${C}" stroke="${I}" stroke-width="3"/><path d="M14 0 29-12V12z" fill="${I}"/><circle cx="-13" cy="-3" r="3" fill="${W}"/><path d="M-3-7q5 7 0 14" fill="none" stroke="${W}" stroke-width="3"/>`,
  magnet: `<path d="M-22-22v22a22 22 0 0 0 44 0v-22H8V0A8 8 0 0 1-8 0v-22z" fill="${C}" stroke="${I}" stroke-width="3"/><path d="M-22-22h14v11h-14zM8-22h14v11H8z" fill="${W}" stroke="${I}" stroke-width="3"/>`,
  egg: `<path d="M-10-20c10 0 16 16 16 26a16 15 0 0 1-32 0c0-10 6-26 16-26z" fill="${W}" stroke="${I}" stroke-width="3"/><path d="M14-12c8 0 13 13 13 21a13 12 0 0 1-24 4c4-6 2-14 1-17 2-5 6-8 10-8z" fill="${C}" stroke="${I}" stroke-width="3"/>`,
  table: `<path d="M-28-12h56v9h-56z" fill="${C}" stroke="${I}" stroke-width="3"/><path d="M-22-3v24M22-3v18M-10-3v14M10-3v14" stroke="${I}" stroke-width="4"/><path d="M-30 23q14-3 26-2t16-4 18 0" fill="none" stroke="${I}" stroke-width="3"/>`,
  frog: `<path d="M-26 18c-2-14 8-26 26-26S28 4 26 18z" fill="${C}" stroke="${I}" stroke-width="3"/><g stroke="${I}" stroke-width="3" fill="${W}"><circle cx="-13" cy="-11" r="8"/><circle cx="13" cy="-11" r="8"/></g><circle cx="-13" cy="-11" r="3" fill="${I}"/><circle cx="13" cy="-11" r="3" fill="${I}"/><path d="M-13 6q13 9 26 0" fill="none" stroke="${I}" stroke-width="3"/><path d="M-30 20h60" stroke="${I}" stroke-width="4"/>`,
  tower: `<path d="M0-28v48" stroke="${I}" stroke-width="5"/><g stroke="${I}" stroke-width="3"><path d="M-10-16h20v10h-20z" fill="${C}"/><path d="M-17-4h34V6h-34z" fill="${W}"/><path d="M-24 8h48v10h-48z" fill="${C}"/></g><path d="M-30 22h60" stroke="${I}" stroke-width="5"/>`,
  lamp: `<path d="M-13-10h26l4 30h-34z" fill="${W}" stroke="${I}" stroke-width="3"/><path d="M0 16q-9-8 0-21 9 13 0 21z" fill="${C}"/><path d="M-13-11 0-20l13 9zM-19 22h38" fill="${I}" stroke="${I}" stroke-width="3"/><circle cy="-24" r="4" fill="none" stroke="${I}" stroke-width="3"/>`
};
// Each chapter has its own colours (style.css) and its own frame around the pictures.
const CHAPTERS = ['The First Lock', 'The Clockwork Room', 'The Smuggler’s Map', 'The Observatory', 'The Walled Garden'];
const FRAMES = [
  i => i % 2 ? 'M0-51 5-59 0-79-5-59z' : 'M0-51 4-57 0-66-4-57z',                         // sunburst
  i => i % 2 ? 'M-6.500-50h13l-2-22h-9z' : '',                                            // cog
  i => i % 6 === 0 ? 'M0-51 8-58 0-80-8-58z' : i % 3 === 0 ? 'M0-51 5-57 0-70-5-57z' : 'M-1.500-52h3v7h-3z', // compass
  i => i % 2 ? 'M0-78l2.500 6 6 2.500-6 2.500-2.500 6-2.500-6-6-2.500 6-2.500z' : 'M0-60a2.800 2.800 0 1 0 .1 0z', // stars
  i => i % 2 ? 'M0-50c11-8 9-20 0-29-9 9-11 21 0 29z' : 'M-1.200-50h2.400v14h-2.400z'        // petals
];
let chap = 0;
const look = c => { chap = c; document.documentElement.dataset.chapter = c + 1; const t = document.querySelector('meta[name=theme-color]'); if (t) t.content = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim(); };
const rays = () => [...Array(24)].map((_, i) => `<path transform="rotate(${i * 15})" d="${FRAMES[chap](i)}"/>`).join('');
const emblem = (name, cls = '') => `<svg class="emblem ${cls}" viewBox="-80 -80 160 160" aria-hidden="true"><g class="rays" fill="${I}">${rays()}</g><circle r="46" fill="${W}" stroke="${I}" stroke-width="5"/><g class="core">${art[name]}</g></svg>`;
const keyPath = 'M8 1a7 7 0 0 1 2 13.700V29H6v-3H2v-4h4v-7.300A7 7 0 0 1 8 1zm0 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z';
const keyRow = (n, pop) => `<span class="keys" role="img" aria-label="${n} of 3 keys">${[0, 1, 2].map(i => `<svg viewBox="0 0 16 30" class="${i < n ? (pop ? 'pop' : '') : 'no'}"><path d="${keyPath}" fill-rule="evenodd" ${i < n ? `fill="${C}"` : `fill="none" stroke="${I}" stroke-width="1.5"`}/></svg>`).join('')}</span>`;
const mk = { got: 'M4 14l6 7L23 5', part: 'M4 13q5-7 9 0t9 0', no: 'M6 6l14 14M20 6 6 20' };
const mIcon = m => `<svg viewBox="0 0 26 26" aria-hidden="true"><path d="${mk[m]}" fill="none" stroke="currentColor" stroke-width="3.500"/></svg>`;

/* ---------- screens ---------- */
let today = null;                               // today's riddle, while it's the page on screen
const dateKey = () => Daily.keyOf(new Date());
const nice = k => new Date(k + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
const page_ = () => today || PAGES[cur];
let tick, view = 'toc', cur = 0, asking = false, remark = false;
function show(html, turn) {
  leaf.innerHTML = html;
  if (turn) { leaf.classList.remove('turn'); void leaf.offsetWidth; leaf.classList.add('turn'); }
}
const soundBtn = () => `<button class="link" data-do="mute" aria-pressed="${save.mute}">${save.mute ? 'Sound off' : 'Sound on'}</button>`;

function toc(turn) {
  view = 'toc'; asking = remark = false; today = null; clearInterval(tick);
  const from = chap * 10, here = PAGES.slice(from, from + 10), last = from + 10 >= LENGTH;
  const total = here.reduce((n, p) => n + keysFor(peek(p)), 0), solved = here.filter(done).length;
  const skipped = here.filter(p => peek(p).skipped && !done(p)).length, all = solved === 10;
  const through = !last && isOpen(from + 10);
  let next = here.findIndex(p => !done(p) && !peek(p).skipped);
  if (next < 0 && here.length < 10 && isOpen(PAGES.length)) next = here.length;
  const after = last && allPast();
  if (next < 0 && !through && !after) next = here.findIndex(p => !done(p));
  const started = here.length > 0;
  leaf.className = '';
  show(`<div class="head"><button class="link" data-do="stats" style="margin-left:-8px">Stats</button><button class="link" data-do="friends">Friends</button>${soundBtn()}</div>
  <div class="main" id="main">${emblem('key', all ? 'solved' : '')}
  <h1 tabindex="-1" id="title">${CHAPTERS[chap]}</h1>
  <p class="lvl chapno">The Book of Secrets, chapter ${roman[chap]}</p>
  <p class="intro">${all ? `The great lock is open. You hold ${total} of 30 keys.${last ? ' That was the last chapter, but there are loose pages left.' : ''}`
    : started ? `${solved} of 10 pages finished, ${total} ${total === 1 ? 'key' : 'keys'} earned.${skipped ? ` ${skipped} skipped, waiting for you.` : ''}`
    : chap ? 'A new chapter. The book still remembers how you’ve been doing.' : 'Work out how you’d do it, then check yourself against the solution. The book gets harder when you’re right and easier when you’re not.'}</p>
  ${dayCard()}
  <ol class="toc">${roman.map((_, i) => {
    const at = from + i, o = isOpen(at), p = PAGES[at] || (o ? { ...upcoming(), title: 'A new page' } : { title: 'Not yet opened', level: i === 9 ? '' : 'Depends on you' }), s = PAGES[at] ? peek(p) : {};
    const right = s.mark ? keyRow(keysFor(s)) : !o ? 'Sealed' : s.skipped ? 'Skipped' : s.seen ? 'Started' : 'New';
    return `<li><button data-open="${at}" ${o ? '' : 'disabled'}><span class="n">${roman[i]}</span><span class="t">${p.title}<small>${[p.level, i === 9 ? 'the great lock' : ''].filter(Boolean).join(', ').replace(/^t/, 'T')}</small></span><span class="s">${right}</span></button></li>`;
  }).join('')}</ol>
  <div class="row chapters">${chap ? `<button class="link" data-chap="${chap - 1}">Chapter ${roman[chap - 1]}</button>` : '<span></span>'}${through ? `<button class="link" data-chap="${chap + 1}">Chapter ${roman[chap + 1]}</button>` : after ? '<button class="link" data-do="loose">Loose pages</button>' : ''}</div></div>
  ${next >= 0 ? `<div class="foot"><button class="big" data-open="${from + next}">${started ? 'Go to page ' + roman[next] : chap ? 'Begin the chapter' : 'Open the book'}</button></div>`
    : through ? `<div class="foot"><button class="big" data-chap="${chap + 1}">Go to chapter ${roman[chap + 1]}</button></div>` : after ? '<div class="foot"><button class="big" data-do="loose">Open the loose pages</button></div>' : ''}`, turn);
  useUpdate();
}

// After the last chapter: every puzzle that's left, at whichever difficulty you choose.
const allPast = () => PAGES.length >= LENGTH && past(LENGTH - 1);
const unread = l => ALL.filter(p => p.level === l && !save.path.includes(p.id));
function loose(turn) {
  view = 'loose'; leaf.className = ''; today = null; clearInterval(tick); look(CHAPTERS.length - 1);
  const mine = PAGES.slice(LENGTH), left = LEVELS.reduce((n, l) => n + unread(l).length, 0);
  show(`<div class="head"><button class="link" data-do="toc" style="margin-left:-8px">Contents</button>${soundBtn()}</div>
  <div class="main" id="main"><h1 tabindex="-1" id="title">The Loose Pages</h1>
  <p class="intro">${left ? `${left} puzzles fell out of the book. Choose how hard you want the next one.` : 'You’ve opened every puzzle in the book.'}</p>
  <div class="pick">${LEVELS.map(l => { const n = unread(l).length; return `<button data-level="${l}" ${n ? '' : 'disabled'}><b>${l}</b><span>${n ? `${n} left` : 'None left'}</span></button>`; }).join('')}</div>
  ${mine.length ? `<h2>Pages you’ve opened</h2><ol class="toc">${mine.map((p, i) => { const s = peek(p); return `<li><button data-open="${LENGTH + i}"><span class="t">${p.title}<small>${p.level}</small></span><span class="s">${s.mark ? keyRow(keysFor(s)) : s.skipped ? 'Skipped' : 'Started'}</span></button></li>`; }).reverse().join('')}</ol>` : ''}</div>`, turn);
}
const home = turn => !today && view === 'page' && cur >= LENGTH ? loose(turn) : toc(turn);

let shownDay = '';
function dayCard() {
  const k = shownDay = dateKey(), p = Daily.make(k), s = peek(p), run = Daily.streak(save.days, k);
  return `<button class="day" data-do="daily"><span class="t">Today’s riddle<small>${nice(k)}, ${p.level.toLowerCase()}${run ? `. ${run} ${run === 1 ? 'day' : 'days'} in a row` : ''}</small></span><span class="s">${s.mark ? keyRow(keysFor(s)) : s.seen ? 'Started' : 'New'}</span></button>`;
}

function stats(turn, note = '') {
  view = 'stats'; leaf.className = ''; today = null; clearInterval(tick);
  const all = PAGES.filter(done), got = all.filter(p => peek(p).mark === 'got'), days = Object.values(save.days).filter(d => d.mark), k = dateKey();
  const keys = PAGES.reduce((n, p) => n + keysFor(peek(p)), 0) + days.reduce((n, d) => n + keysFor(d), 0);
  const row = (n, t) => `<div><dt>${t}</dt><dd>${n}</dd></div>`;
  show(`<div class="head"><button class="link" data-do="toc" style="margin-left:-8px">Contents</button>${soundBtn()}</div>
  <div class="main" id="main"><h1 tabindex="-1" id="title">Your stats</h1>
  <dl class="nums">${row(keys, 'keys earned')}${row(got.length + days.filter(d => d.mark === 'got').length, 'solved')}${row([...got.map(peek), ...days].filter(s => s.mark === 'got' && !s.hints).length, 'with no hints')}${row(days.length, 'daily riddles')}${row(Daily.streak(save.days, k), 'days in a row')}${row(Daily.bestStreak(save.days), 'best streak')}</dl>
  <h2>By difficulty</h2>
  <table><caption>Chapter pages only. The daily doesn’t change your level.</caption><thead><tr><th>Level</th><th>Solved</th><th>Partly</th><th>Missed</th></tr></thead><tbody>${LEVELS.map(l => { const a = all.filter(p => p.level === l), c = m => a.filter(p => peek(p).mark === m).length; return `<tr><th>${l}</th><td>${c('got')}</td><td>${c('part')}</td><td>${c('no')}</td></tr>`; }).join('')}</tbody></table>
  <h2>Backup</h2><p>Your progress is only on this device. Copy the backup and keep it somewhere safe, like your notes.</p>
  <button class="big ink" data-do="copy">Copy my backup</button>
  <label for="paste">To restore, paste a backup here:</label><textarea id="paste" rows="2" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
  <button class="big ink" data-do="restore">Restore it</button><p class="say" role="status" id="say">${note}</p></div>`, turn);
}
/* ---------- friends: the only part that uses the internet, and only if you join a group ---------- */
const BOARD = 'https://book-of-secrets-board.vercel.app/api/board';
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const myScore = () => {
  const all = [...PAGES.map(peek), ...Object.values(save.days)].filter(s => s.mark), k = dateKey(), fin = Object.keys(save.days).filter(d => save.days[d].mark).sort();
  return { keys: all.reduce((n, s) => n + keysFor(s), 0), solved: all.filter(s => s.mark === 'got').length, streak: Daily.streak(save.days, k), best: Daily.bestStreak(save.days), day: fin[fin.length - 1] || '' };
};
async function ask(body) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
  try {
    const r = await fetch(BOARD, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: stop.signal });
    const j = await r.json(); return r.ok ? j : { error: j.error || 'server' };
  } catch (e) { return { error: 'offline' }; } finally { clearTimeout(t); }
}
const oops = { nickname: 'Choose a nickname of 1 to 16 characters.', group: 'No group has that code. Check it and try again.', taken: 'Someone in that group already uses that nickname. Pick another one.', full: 'That group is full. It holds 30 people.', offline: 'Can’t reach the leaderboard. Check your connection and try again.', member: 'You’re not in that group any more.' };
const trouble = e => oops[e] || 'The leaderboard has a problem right now. Your own progress is safe, so try again later.';
async function sync() {
  const c = save.club; if (!c) return null;
  const r = await ask({ do: 'sync', code: c.code, id: c.id, key: c.key, score: myScore() });
  if (save.club !== c) return null;                       // left or restored a backup meanwhile
  if (r.members) { c.board = r.members; c.at = Date.now(); keep(); }
  if (r.error === 'member' || r.error === 'group') { save.club = null; keep(); }
  return r.error || null;
}
function friends(turn, note = '') {
  view = 'friends'; leaf.className = ''; today = null; clearInterval(tick); const c = save.club;
  const head = `<div class="head"><button class="link" data-do="toc" style="margin-left:-8px">Contents</button>${soundBtn()}</div><div class="main" id="main"><h1 tabindex="-1" id="title">Friends</h1>`;
  const status = `<p class="say" role="status" id="say">${note}</p>`;
  if (!c) return show(`${head}<p class="intro">See who earns the most keys and keeps the longest streak. Only people with your group’s code can join.</p>
    <label for="nick">Your nickname</label><input id="nick" maxlength="16" autocomplete="off" autocapitalize="words" spellcheck="false">
    <p class="small">Your nickname and scores are stored online so your group can see them. Don’t use your full name.</p>
    <button class="big" data-do="create">Start a group</button>
    <label for="code">Or join one with its code</label><input id="code" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false">
    <button class="big ink" data-do="join">Join the group</button>${status}</div>`, turn);
  const k = dateKey(), by = c.by === 'streak' ? 'streak' : 'keys', run = m => m.day && m.day >= Daily.before(k) ? m.streak : 0, val = m => by === 'keys' ? m.keys : run(m);
  const rows = (c.board || []).slice().sort((a, b) => val(b) - val(a) || b.keys - a.keys || a.nick.localeCompare(b.nick)); let place = 0;
  show(`${head}<div class="two" role="group" aria-label="Rank by"><button data-by="keys" aria-pressed="${by === 'keys'}">Most keys</button><button data-by="streak" aria-pressed="${by === 'streak'}">Daily streak</button></div>
    <ol class="rank">${rows.map((m, i) => { if (!i || val(m) !== val(rows[i - 1])) place = i + 1; return `<li class="${m.me ? 'me' : ''}"><span class="n">${place}</span><span class="t">${esc(m.nick)}${m.me ? ' <small>you</small>' : ''}</span><span class="v">${val(m)}<small>${by === 'keys' ? (val(m) === 1 ? 'key' : 'keys') : (val(m) === 1 ? 'day' : 'days')}</small></span></li>`; }).join('')}</ol>
    <p class="small center" id="say" role="status">${note}</p>
    <div class="code"><span>Group code</span><b>${c.code.slice(0, 4)} ${c.code.slice(4)}</b></div>
    <button class="big" data-do="invite">Invite a friend</button>
    <p class="small">Everyone marks their own answers, so this only works if you’re all honest.</p>
    <div class="row"><button class="link" data-do="quit">Leave the group</button></div></div>`, turn);
}
async function openFriends() {
  friends(true, save.club ? 'Updating…' : ''); focus('#title');
  if (!save.club) return; const had = save.club, e = await sync(); if (view !== 'friends') return;
  const y = main().scrollTop;
  friends(false, !e ? 'Up to date.' : e === 'offline' && had.at ? `You’re offline. Last updated ${new Date(had.at).toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.` : trouble(e)); main().scrollTop = y;
}
async function enter(kind, b) {
  const v = id => document.getElementById(id).value.trim(), nick = v('nick'), code = v('code');
  if (!nick) { say(oops.nickname); document.getElementById('nick').focus(); return; }
  if (kind === 'join' && code.replace(/[^a-z0-9]/gi, '').length !== 8) { say('A group code has 8 letters and numbers.'); document.getElementById('code').focus(); return; }
  leaf.querySelectorAll('.main .big').forEach(x => x.disabled = true); say('One moment…');
  const r = await ask({ do: kind, nick, code, score: myScore() });
  if (r.members) { save.club = { code: r.code, id: r.id, key: r.key, board: r.members, at: Date.now() }; keep(); if (view === 'friends') { snd.hint(); friends(false, kind === 'create' ? 'Your group is ready. Now invite someone.' : 'You’re in.'); main().scrollTop = 0; } return; }
  if (view !== 'friends') return; leaf.querySelectorAll('.main .big').forEach(x => x.disabled = false); say(trouble(r.error));
}
const say = t => { const e = document.getElementById('say'); if (e) { e.textContent = t; e.scrollIntoView({ block: 'nearest' }); } };
const copy = async t => { try { await navigator.clipboard.writeText(t); return true; } catch (e) { return false; } };
const pack = () => 'BOOK1.' + btoa(unescape(encodeURIComponent(JSON.stringify(save))));
function unpack(t) {
  try {
    const s = JSON.parse(decodeURIComponent(escape(atob(t.trim().replace(/^BOOK1\./, '').replace(/\s/g, '')))));
    const obj = o => o && typeof o === 'object' && !Array.isArray(o);
    if (!obj(s) || !obj(s.pages) || !Array.isArray(s.path)) return null;
    const ok = o => Object.fromEntries(Object.entries(obj(o) ? o : {}).filter(([k, v]) => /^[a-z0-9-]{1,30}$/.test(k) && obj(v)).map(([k, v]) => { const r = { hints: Math.min(3, Math.max(0, v.hints | 0)), time: Math.max(0, v.time | 0) }; if (['got', 'part', 'no'].includes(v.mark)) r.mark = v.mark; for (const f of ['seen', 'broken', 'skipped']) if (v[f]) r[f] = 1; return [k, r]; }));
    const c = s.club, club = obj(c) && ['code', 'id', 'key'].every(f => /^[\w-]{6,40}$/.test(c[f])) ? { code: c.code, id: c.id, key: c.key } : null;
    return { v: 1, mute: !!s.mute, last: null, club, path: [...new Set(s.path.filter(i => typeof i === 'string'))], pages: ok(s.pages), days: ok(s.days) };
  } catch (e) { return null; }
}

function page(turn, opt = {}) {
  const p = page_(), s = st(p), x = secret(p), single = !today && cur >= LENGTH, no = today || single ? 0 : cur % 10; view = 'page'; if (!today) look(Math.min(CHAPTERS.length - 1, Math.floor(cur / 10)));
  const ahead = !today && !single && s.mark && cur === PAGES.length - 1 && no < 9 ? upcoming().level : '';
  const gap = ahead ? LEVELS.indexOf(ahead) - LEVELS.indexOf(p.level) : 0;
  if (!s.seen) s.seen = 1; if (!today) save.last = p.id; keep();
  const marked = !!s.mark && !remark, k = keysFor(s);
  let foot;
  leaf.className = 'page' + (p.text.join('').length > 300 ? ' long' : '') + (s.broken || asking ? '' : ' thinking');
  if (marked) foot = `<div class="result">${keyRow(k, opt.solved)}<span role="status">${s.mark === 'got' ? (k === 3 ? 'Solved with no hints' : 'Solved') : s.mark === 'part' ? 'Partly there' : 'This one got away'}${ahead ? `<small>${gap > 0 ? 'Next one is harder' : gap < 0 ? 'Next one is easier' : 'Next one is about the same'}: ${ahead}</small>` : ''}</span></div>
    ${today ? '<button class="big ink" data-do="share">Share my result</button>' : `<button class="big ink" data-do="next">${single ? 'Pick another page' : no < 9 ? 'Turn the page' : 'Finish the chapter'}</button>`}
    <div class="row"><button class="link" data-do="toc">Contents</button><button class="link" data-do="remark">Change my mark</button></div>`;
  else if (s.broken) foot = `<p class="ask" id="q">Did your method work?</p><div class="marks" role="group" aria-labelledby="q">
    <button class="mark" data-mark="got">${mIcon('got')}Got it</button><button class="mark" data-mark="part">${mIcon('part')}Partly</button><button class="mark" data-mark="no">${mIcon('no')}Not this time</button></div>`;
  else if (asking) foot = `<p class="ask">This shows the whole solution. Got your method ready?</p><button class="big" data-do="break">Break the seal</button><div class="row"><button class="link" data-do="wait">Keep thinking</button></div>`;
  else foot = `<button class="big" data-do="ask">Check the solution</button><div class="row">${today ? '<span></span>' : '<button class="link" data-do="skip">Skip this page</button>'}${s.hints < 3 ? `<button class="link ${s.time >= STUCK ? 'stuck' : ''}" data-do="hint" id="hint">${hintLabel(s)}</button>` : ''}</div>`;
  const names = ['A nudge', 'A bigger clue', 'Almost there'];
  show(`<div class="head"><button class="link" data-do="toc" style="margin-left:-8px">Contents</button><button class="link" data-do="draw">Whiteboard</button><span>${today ? 'Today' : single ? 'Loose page' : 'Page ' + roman[no]}</span></div>
  <div class="main" id="main">${emblem(p.icon, opt.solved ? 'solved' : '')}
  <p class="lvl">${today ? nice(p.day) + ', ' + p.level.toLowerCase() : p.level}${no === 9 ? ', the great lock' : ''}</p>
  <div class="riddle" tabindex="-1" id="title">${p.text.map(t => `<p>${t}</p>`).join('')}</div>
  ${s.hints ? `<ul class="hints">${x.hints.slice(0, s.hints).map((h, i) => `<li class="${opt.hint && i === s.hints - 1 ? 'new' : ''}"><b>${names[i]}</b>${h}</li>`).join('')}</ul>` : ''}
  ${s.broken ? `<section class="sol ${opt.broke ? 'open' : ''}" id="sol"><h2 tabindex="-1">The solution</h2><ol>${x.steps.map(t => `<li>${t}</li>`).join('')}</ol><h3>Why it works</h3><p>${x.why}</p><h3>Did it a different way?</h3><p>${x.check}</p></section>` : ''}
  </div><div class="foot"><span class="more" aria-hidden="true"><svg viewBox="0 0 30 16"><path d="M3 3l12 10L27 3" fill="none" stroke="currentColor" stroke-width="3.500"/></svg></span>${foot}</div>`, turn);
  const m = main(), f = () => leaf.querySelector('.more').classList.toggle('on', m.scrollHeight - m.scrollTop - m.clientHeight > 40);
  m.addEventListener('scroll', f, { passive: true }); f(); document.fonts.ready.then(() => { if (m.isConnected) f(); });
  timer();
}
/* ---------- whiteboard: the riddle stays on top, the rest is yours ---------- */
let board = null, peekOpen = true;
function draw() {
  const p = page_(); view = 'draw'; leaf.className = 'drawing';
  const pen = (t, v, n) => `<button data-tool="${t}" aria-label="${n}" aria-pressed="${t === 0}"><svg viewBox="0 0 34 24" aria-hidden="true"><path d="M3 17c6-15 10-13 9-5s5 7 9-1 7-5 10 0" fill="none" stroke="var(${v})" stroke-width="4" stroke-linecap="round"/></svg></button>`;
  const ico = (act, n, d) => `<button data-act="${act}" aria-label="${n}"><svg viewBox="0 0 34 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round"/></svg></button>`;
  show(`<div class="head"><button class="link" data-do="undraw" style="margin-left:-8px">Back</button><button class="link" data-act="peek" aria-expanded="${peekOpen}">${peekOpen ? 'Hide riddle' : 'Show riddle'}</button><button class="link" data-act="clear" style="margin-right:-8px">Clear</button></div>
  <div class="recall" id="recall" tabindex="0" ${peekOpen ? '' : 'hidden'}>${p.text.map(t => `<p>${t}</p>`).join('')}</div>
  <div class="sheet"><canvas id="canvas" role="img" aria-label="Blank whiteboard. Draw with a finger, stylus or mouse."></canvas><button class="fit" data-act="fit" hidden>Show all</button><p class="full" role="status" id="full"></p></div>
  <div class="tools" role="toolbar" aria-label="Drawing tools">${pen(0, '--ink', 'Dark pen')}${pen(1, '--red', 'Bright pen')}${pen(2, '--green', 'Second colour pen')}
  <button data-tool="3" aria-label="Eraser" aria-pressed="false"><svg viewBox="0 0 34 24" aria-hidden="true"><path d="M5 15 16 4l11 9-7 8h-9zM11 9.500l10 9M4 21h26" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round"/></svg></button>
  ${ico('undo', 'Undo', 'M13 4 6 10l7 6M6 10h14a6 6 0 0 1 0 11h-5')}${ico('redo', 'Redo', 'M21 4l7 6-7 6M28 10H14a6 6 0 0 0 0 11h5')}</div>`, false);
  const q = s => leaf.querySelector(s);
  board = Board.open(document.getElementById('canvas'), p.id, s => {
    if (view !== 'draw') return;
    leaf.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.tool === s.tool));
    q('[data-act=undo]').disabled = !s.undo; q('[data-act=redo]').disabled = !s.redo; q('[data-act=clear]').disabled = s.empty; q('[data-act=fit]').hidden = !s.moved;
    q('#full').textContent = s.full ? 'This board is full, so new lines won’t be saved. Clear it to start fresh.' : '';
  });
  timer();
}
function undraw() { if (board) { board.close(); board = null; } page(false); focus('[data-do=draw]'); }
const hintLabel = s => s.time >= STUCK ? 'Stuck? Take a hint' : s.hints ? 'Another hint' : 'Hint';

/* ---------- time on a page (only while you're looking at it) ---------- */
function timer() {
  clearInterval(tick); if (view !== 'page' && view !== 'draw') return; const s = st(page_());
  if (s.broken || s.mark || document.hidden) return;
  tick = setInterval(() => { s.time += 10; keep(); if (s.time >= STUCK) { const b = document.getElementById('hint'); if (b) { b.textContent = hintLabel(s); b.classList.add('stuck'); } } }, 10000);
}

/* ---------- taps ---------- */
const main = () => document.getElementById('main');
const focus = sel => { const e = leaf.querySelector(sel); if (e) e.focus({ preventScroll: true }); };
function go(i) { today = null; if (i === PAGES.length) { const p = upcoming(); save.path.push(p.id); PAGES.push(p); keep(); } cur = i; asking = remark = false; if (view !== 'page') history.pushState({ p: 1 }, ''); snd.page(); page(true); focus('#title'); }
function leave() { snd.page(); if (history.state && history.state.p) history.back(); else { clearInterval(tick); home(true); focus('#title'); } }
addEventListener('popstate', () => { clearInterval(tick); if (view === 'draw') { undraw(); return; } if (view !== 'toc') { home(true); focus('#title'); } });
const same = (opt) => { const y = main().scrollTop; page(false, opt); main().scrollTop = y; };
const to = sel => { const m = main(), e = leaf.querySelector(sel); if (e) m.scrollTo({ top: e.getBoundingClientRect().top - m.getBoundingClientRect().top + m.scrollTop - 12, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };

leaf.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.open) return go(+d.open);
  if (d.tool) { board.use(+d.tool); return; }
  if (d.act === 'peek') { peekOpen = !peekOpen; document.getElementById('recall').hidden = !peekOpen; b.textContent = peekOpen ? 'Hide riddle' : 'Show riddle'; b.setAttribute('aria-expanded', peekOpen); return; }
  if (d.act) { board[d.act](); return; }
  if (d.level) { const u = unread(d.level); if (!u.length) return; const p = u[Math.floor(Math.random() * u.length)]; save.path.push(p.id); PAGES.push(p); keep(); return go(PAGES.length - 1); }
  if (d.by) { save.club.by = d.by; keep(); friends(false); focus(`[data-by=${d.by}]`); return; }
  if (d.chap) { look(+d.chap); snd.page(); toc(true); focus('#title'); return; }
  const s = view === 'page' ? st(page_()) : null;
  if (d.mark) {
    s.mark = d.mark; delete s.skipped; remark = false; keep();
    if (today) sync(); const win = d.mark !== 'no'; page(false, { solved: win }); win ? snd.solve(keysFor(s)) : snd.soft(); focus(today ? '[data-do=share]' : '[data-do=next]'); return;
  }
  switch (d.do) {
    case 'mute': save.mute = !save.mute; keep(); b.textContent = save.mute ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', save.mute); if (!save.mute) snd.hint(); break;
    case 'toc': leave(); break;
    case 'stats': history.pushState({ p: 1 }, ''); snd.page(); stats(true); focus('#title'); break;
    case 'daily': today = Daily.make(dateKey()); asking = remark = false; history.pushState({ p: 1 }, ''); snd.page(); page(true); focus('#title'); break;
    case 'loose': history.pushState({ p: 1 }, ''); snd.page(); loose(true); focus('#title'); break;
    case 'friends': history.pushState({ p: 1 }, ''); snd.page(); openFriends(); break;
    case 'create': case 'join': enter(d.do, b); break;
    case 'invite': send(`Join my group in The Book of Secrets. Open the game, tap Friends and enter this code: ${save.club.code.slice(0, 4)} ${save.club.code.slice(4)}\nhttps://rsuriprojects.github.io/book-of-secrets/`, b); break;
    case 'quit': {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Yes, leave and delete my scores'; break; }
      const c = save.club; b.disabled = true;
      ask({ do: 'leave', code: c.code, id: c.id, key: c.key }).then(r => { const ok = r.left || r.error === 'member' || r.error === 'group'; if (ok && save.club === c) { save.club = null; keep(); } if (view === 'friends') friends(false, ok ? 'You’ve left, and your scores are gone from the group.' : trouble(r.error)); }); break;
    }
    case 'share': share(b); break;
    case 'copy': copy(pack()).then(ok => { if (ok) return say('Backup copied. Paste it somewhere safe.'); const t = document.getElementById('paste'); t.value = pack(); t.select(); say('Your phone didn’t allow copying. The backup is in the box, so copy it from there.'); }); break;
    case 'restore': {
      const n = unpack(document.getElementById('paste').value);
      if (!n) { say('That isn’t a complete backup. Copy the whole text, starting with BOOK1, and try again.'); break; }
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Yes, replace my progress'; say(`This backup has ${Object.values(n.pages).filter(p => p.mark).length} finished pages. Restoring it replaces what’s on this device now.`); break; }
      save = n; lay(); keep(); stats(false, 'Restored. Your progress is back.'); document.getElementById('say').scrollIntoView({ block: 'nearest' }); break;
    }
    case 'draw': asking = false; history.pushState({ p: 2 }, ''); snd.page(); draw(); break;
    case 'undraw': history.back(); break;
    case 'hint': s.hints++; s.time = 0; keep(); snd.hint(); same({ hint: true }); to('.hints li:last-child'); focus('#hint'); break;
    case 'ask': asking = true; same(); focus('[data-do=break]'); break;
    case 'wait': asking = false; same(); focus('[data-do=ask]'); break;
    case 'break': s.broken = 1; asking = false; keep(); snd.seal(); same({ broke: true }); focus('#sol h2'); to('#sol'); break;
    case 'remark': remark = true; same(); focus('.mark'); break;
    case 'skip': s.skipped = 1; keep(); cur < LENGTH && cur % 10 < 9 ? go(cur + 1) : leave(); break;
    case 'next': cur < LENGTH && cur % 10 < 9 ? go(cur + 1) : leave(); break;
  }
});

/* ---------- sharing the daily: how it went, never what it was ---------- */
async function share(b) {
  const s = st(today), run = Daily.streak(save.days, today.day), n = keysFor(s);
  const text = `The Book of Secrets, ${nice(today.day)}\n${'🗝️'.repeat(n) + '▫️'.repeat(3 - n)} ${s.mark === 'got' ? (s.hints ? `Solved with ${s.hints} ${s.hints === 1 ? 'hint' : 'hints'}` : 'Solved with no hints') : s.mark === 'part' ? 'Partly there' : 'It got away'}${run > 1 ? `\n${run} days in a row` : ''}\nhttps://rsuriprojects.github.io/book-of-secrets/`;
  send(text, b);
}
async function send(text, b) {
  if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  b.textContent = await copy(text) ? 'Copied, now paste it anywhere' : 'Sharing isn’t available here';
}

/* ---------- updates: fetched quietly, switched on only from the contents page ---------- */
let reg, switching = false;
function useUpdate() { if (reg && reg.waiting && view === 'toc' && !switching) { switching = true; reg.waiting.postMessage('use-new-version'); } }
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (switching) { try { sessionStorage.setItem('book-of-secrets.stay', '1'); } catch (e) {} location.reload(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
    reg = r; useUpdate(); if (r.active) r.active.postMessage('check-files');
    r.addEventListener('updatefound', () => { const w = r.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) useUpdate(); }); });
  }).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (view === 'page' || view === 'draw') timer(); if (!document.hidden && view === 'toc' && shownDay !== dateKey()) toc(false); if (!document.hidden && reg) reg.update().then(useUpdate).catch(() => {}); });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

/* ---------- keep the page above the on-screen keyboard ---------- */
if (window.visualViewport) {
  const fit = () => { const v = visualViewport, b = document.getElementById('book'), up = v.scale === 1 && innerHeight - v.height > 120; b.style.height = up ? v.height + 'px' : ''; b.style.bottom = up ? 'auto' : ''; b.style.top = up ? v.offsetTop + 'px' : ''; const a = document.activeElement; if (up && a && /INPUT|TEXTAREA/.test(a.tagName)) a.scrollIntoView({ block: 'center' }); };
  visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit);
}

/* ---------- open where you left off ---------- */
history.replaceState(null, '');
let stay = false; try { stay = !!sessionStorage.getItem('book-of-secrets.stay'); sessionStorage.removeItem('book-of-secrets.stay'); } catch (e) {}
const li = stay ? -1 : PAGES.findIndex(p => p.id === save.last);
{ let n = PAGES.findIndex(p => !past(PAGES.indexOf(p))); if (n < 0) n = Math.min(PAGES.length, LENGTH - 1); look(Math.min(CHAPTERS.length - 1, Math.floor(n / 10))); }
toc(false);
if (li >= 0 && peek(PAGES[li]).seen && !done(PAGES[li]) && !peek(PAGES[li]).skipped) setTimeout(() => { if (view === 'toc' && !switching) { cur = li; history.pushState({ p: 1 }, ''); page(false); } }, 0);
})();
