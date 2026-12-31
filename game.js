(() => {
'use strict';
const SAVE = 'book-of-secrets.save';           // this game's only saved-data name
const K = 'the first lock', STUCK = 240;       // seconds on a page before the hint speaks up
const ALL = window.PAGES, LENGTH = 10, leaf = document.getElementById('leaf');
const roman = ['I','II','III','IV','V','VI','VII','VIII','IX','X'];
const secret = p => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(p.secret), (c, i) => c.charCodeAt(0) ^ K.charCodeAt(i % K.length))));

/* ---------- saved progress: stored by puzzle id, so updates can add or move pages ---------- */
let save = { v: 1, mute: false, last: null, path: [], pages: {} };
try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s && s.pages) save = { ...save, ...s }; } catch (e) {}
const keep = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch (e) {} };
const st = p => save.pages[p.id] || (save.pages[p.id] = { hints: 0, time: 0 });
const peek = p => save.pages[p.id] || { hints: 0, time: 0 };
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
  lamp: `<path d="M-13-10h26l4 30h-34z" fill="${W}" stroke="${I}" stroke-width="3"/><path d="M0 16q-9-8 0-21 9 13 0 21z" fill="${C}"/><path d="M-13-11 0-20l13 9zM-19 22h38" fill="${I}" stroke="${I}" stroke-width="3"/><circle cy="-24" r="4" fill="none" stroke="${I}" stroke-width="3"/>`
};
const rays = [...Array(24)].map((_, i) => `<path transform="rotate(${i * 15})" d="${i % 2 ? 'M0-51 5-59 0-79-5-59z' : 'M0-51 4-57 0-66-4-57z'}"/>`).join('');
const emblem = (name, cls = '') => `<svg class="emblem ${cls}" viewBox="-80 -80 160 160" aria-hidden="true"><g class="rays" fill="${I}">${rays}</g><circle r="46" fill="${W}" stroke="${I}" stroke-width="5"/><g class="core">${art[name]}</g></svg>`;
const keyPath = 'M8 1a7 7 0 0 1 2 13.700V29H6v-3H2v-4h4v-7.300A7 7 0 0 1 8 1zm0 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z';
const keyRow = (n, pop) => `<span class="keys" role="img" aria-label="${n} of 3 keys">${[0, 1, 2].map(i => `<svg viewBox="0 0 16 30" class="${i < n ? (pop ? 'pop' : '') : 'no'}"><path d="${keyPath}" fill-rule="evenodd" ${i < n ? `fill="${C}"` : `fill="none" stroke="${I}" stroke-width="1.5"`}/></svg>`).join('')}</span>`;
const mk = { got: 'M4 14l6 7L23 5', part: 'M4 13q5-7 9 0t9 0', no: 'M6 6l14 14M20 6 6 20' };
const mIcon = m => `<svg viewBox="0 0 26 26" aria-hidden="true"><path d="${mk[m]}" fill="none" stroke="currentColor" stroke-width="3.500"/></svg>`;

/* ---------- screens ---------- */
let view = 'toc', cur = 0, asking = false, remark = false;
function show(html, turn) {
  leaf.innerHTML = html;
  if (turn) { leaf.classList.remove('turn'); void leaf.offsetWidth; leaf.classList.add('turn'); }
}
const soundBtn = () => `<button class="link" data-do="mute" aria-pressed="${save.mute}">${save.mute ? 'Sound off' : 'Sound on'}</button>`;

function toc(turn) {
  view = 'toc'; asking = remark = false;
  const total = PAGES.reduce((n, p) => n + keysFor(peek(p)), 0), solved = PAGES.filter(done).length;
  const skipped = PAGES.filter(p => peek(p).skipped && !done(p)).length, all = solved === LENGTH;
  let next = PAGES.findIndex((p, i) => isOpen(i) && !done(p) && !peek(p).skipped);
  if (next < 0 && isOpen(PAGES.length)) next = PAGES.length;
  if (next < 0) next = PAGES.findIndex(p => !done(p));
  const started = Object.keys(save.pages).length > 0;
  leaf.className = '';
  show(`<div class="head"><span>Chapter I</span>${soundBtn()}</div>
  <div class="main" id="main">${emblem('key', all ? 'solved' : '')}
  <h1 tabindex="-1" id="title">The Book of Secrets</h1>
  <p class="intro">${all ? `The first lock is open. You hold ${total} of 30 keys, and the next chapter is still being written.`
    : started ? `${solved} of 10 pages finished, ${total} ${total === 1 ? 'key' : 'keys'} earned.${skipped ? ` ${skipped} skipped, waiting for you.` : ''}`
    : 'Work out how you’d do it, then check yourself against the solution. The book gets harder when you’re right and easier when you’re not.'}</p>
  <ol class="toc">${roman.map((_, i) => {
    const o = isOpen(i), p = PAGES[i] || (o ? { ...upcoming(), title: 'A new page' } : { title: 'Not yet opened', level: i === 9 ? '' : 'Depends on you' }), s = PAGES[i] ? peek(p) : {};
    const right = s.mark ? keyRow(keysFor(s)) : !o ? 'Sealed' : s.skipped ? 'Skipped' : s.seen ? 'Started' : 'New';
    return `<li><button data-open="${i}" ${o ? '' : 'disabled'}><span class="n">${roman[i]}</span><span class="t">${p.title}<small>${[p.level, i === 9 ? 'the great lock' : ''].filter(Boolean).join(', ').replace(/^t/, 'T')}</small></span><span class="s">${right}</span></button></li>`;
  }).join('')}</ol></div>
  ${next >= 0 ? `<div class="foot"><button class="big" data-open="${next}">${started ? 'Go to page ' + roman[next] : 'Open the book'}</button></div>` : ''}`, turn);
  useUpdate();
}

function page(turn, opt = {}) {
  const p = PAGES[cur], s = st(p), x = secret(p); view = 'page';
  const ahead = s.mark && cur === PAGES.length - 1 && cur < LENGTH - 1 ? upcoming().level : '';
  const gap = ahead ? LEVELS.indexOf(ahead) - LEVELS.indexOf(p.level) : 0;
  if (!s.seen) s.seen = 1; save.last = p.id; keep();
  const marked = !!s.mark && !remark, k = keysFor(s);
  let foot;
  leaf.className = 'page' + (p.text.join('').length > 300 ? ' long' : '') + (s.broken || asking ? '' : ' thinking');
  if (marked) foot = `<div class="result">${keyRow(k, opt.solved)}<span role="status">${s.mark === 'got' ? (k === 3 ? 'Solved with no hints' : 'Solved') : s.mark === 'part' ? 'Partly there' : 'This one got away'}${ahead ? `<small>${gap > 0 ? 'Next one is harder' : gap < 0 ? 'Next one is easier' : 'Next one is about the same'}: ${ahead}</small>` : ''}</span></div>
    <button class="big ink" data-do="next">${cur < LENGTH - 1 ? 'Turn the page' : 'Finish the chapter'}</button>
    <div class="row"><button class="link" data-do="toc">Contents</button><button class="link" data-do="remark">Change my mark</button></div>`;
  else if (s.broken) foot = `<p class="ask" id="q">Did your method work?</p><div class="marks" role="group" aria-labelledby="q">
    <button class="mark" data-mark="got">${mIcon('got')}Got it</button><button class="mark" data-mark="part">${mIcon('part')}Partly</button><button class="mark" data-mark="no">${mIcon('no')}Not this time</button></div>`;
  else if (asking) foot = `<p class="ask">This shows the whole solution. Got your method ready?</p><button class="big" data-do="break">Break the seal</button><div class="row"><button class="link" data-do="wait">Keep thinking</button></div>`;
  else foot = `<button class="big" data-do="ask">Check the solution</button><div class="row"><button class="link" data-do="skip">Skip this page</button>${s.hints < 3 ? `<button class="link ${s.time >= STUCK ? 'stuck' : ''}" data-do="hint" id="hint">${hintLabel(s)}</button>` : ''}</div>`;
  const names = ['A nudge', 'A bigger clue', 'Almost there'];
  show(`<div class="head"><button class="link" data-do="toc" style="margin-left:-8px">Contents</button><span>Page ${roman[cur]}</span></div>
  <div class="main" id="main">${emblem(p.icon, opt.solved ? 'solved' : '')}
  <p class="lvl">${p.level}${cur === 9 ? ', the great lock' : ''}</p>
  <div class="riddle" tabindex="-1" id="title">${p.text.map(t => `<p>${t}</p>`).join('')}</div>
  ${s.hints ? `<ul class="hints">${x.hints.slice(0, s.hints).map((h, i) => `<li class="${opt.hint && i === s.hints - 1 ? 'new' : ''}"><b>${names[i]}</b>${h}</li>`).join('')}</ul>` : ''}
  ${s.broken ? `<section class="sol ${opt.broke ? 'open' : ''}" id="sol"><h2 tabindex="-1">The solution</h2><ol>${x.steps.map(t => `<li>${t}</li>`).join('')}</ol><h3>Why it works</h3><p>${x.why}</p><h3>Did it a different way?</h3><p>${x.check}</p></section>` : ''}
  </div><div class="foot"><span class="more" aria-hidden="true"><svg viewBox="0 0 30 16"><path d="M3 3l12 10L27 3" fill="none" stroke="currentColor" stroke-width="3.500"/></svg></span>${foot}</div>`, turn);
  const m = main(), f = () => leaf.querySelector('.more').classList.toggle('on', m.scrollHeight - m.scrollTop - m.clientHeight > 40);
  m.addEventListener('scroll', f, { passive: true }); f(); document.fonts.ready.then(() => { if (m.isConnected) f(); });
  timer();
}
const hintLabel = s => s.time >= STUCK ? 'Stuck? Take a hint' : s.hints ? 'Another hint' : 'Hint';

/* ---------- time on a page (only while you're looking at it) ---------- */
let tick;
function timer() {
  clearInterval(tick); const s = st(PAGES[cur]);
  if (view !== 'page' || s.broken || s.mark || document.hidden) return;
  tick = setInterval(() => { s.time += 10; keep(); if (s.time >= STUCK) { const b = document.getElementById('hint'); if (b) { b.textContent = hintLabel(s); b.classList.add('stuck'); } } }, 10000);
}

/* ---------- taps ---------- */
const main = () => document.getElementById('main');
const focus = sel => { const e = leaf.querySelector(sel); if (e) e.focus({ preventScroll: true }); };
function go(i) { if (i === PAGES.length) { const p = upcoming(); save.path.push(p.id); PAGES.push(p); keep(); } cur = i; asking = remark = false; if (view !== 'page') history.pushState({ p: 1 }, ''); snd.page(); page(true); focus('#title'); }
function leave() { snd.page(); if (history.state && history.state.p) history.back(); else { clearInterval(tick); toc(true); focus('#title'); } }
addEventListener('popstate', () => { clearInterval(tick); if (view === 'page') { toc(true); focus('#title'); } });
const same = (opt) => { const y = main().scrollTop; page(false, opt); main().scrollTop = y; };
const to = sel => { const m = main(), e = leaf.querySelector(sel); if (e) m.scrollTo({ top: e.getBoundingClientRect().top - m.getBoundingClientRect().top + m.scrollTop - 12, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };

leaf.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.open) return go(+d.open);
  const s = view === 'page' ? st(PAGES[cur]) : null;
  if (d.mark) {
    s.mark = d.mark; delete s.skipped; remark = false; keep();
    const win = d.mark !== 'no'; page(false, { solved: win }); win ? snd.solve(keysFor(s)) : snd.soft(); focus('[data-do=next]'); return;
  }
  switch (d.do) {
    case 'mute': save.mute = !save.mute; keep(); b.textContent = save.mute ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', save.mute); if (!save.mute) snd.hint(); break;
    case 'toc': leave(); break;
    case 'hint': s.hints++; s.time = 0; keep(); snd.hint(); same({ hint: true }); to('.hints li:last-child'); focus('#hint'); break;
    case 'ask': asking = true; same(); focus('[data-do=break]'); break;
    case 'wait': asking = false; same(); focus('[data-do=ask]'); break;
    case 'break': s.broken = 1; asking = false; keep(); snd.seal(); same({ broke: true }); focus('#sol h2'); to('#sol'); break;
    case 'remark': remark = true; same(); focus('.mark'); break;
    case 'skip': s.skipped = 1; keep(); cur < LENGTH - 1 ? go(cur + 1) : leave(); break;
    case 'next': cur < LENGTH - 1 ? go(cur + 1) : leave(); break;
  }
});

/* ---------- updates: fetched quietly, switched on only from the contents page ---------- */
let reg, switching = false;
function useUpdate() { if (reg && reg.waiting && view === 'toc' && !switching) { switching = true; reg.waiting.postMessage('use-new-version'); } }
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (switching) location.reload(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
    reg = r; useUpdate(); if (r.active) r.active.postMessage('check-files');
    r.addEventListener('updatefound', () => { const w = r.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) useUpdate(); }); });
  }).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (view === 'page') timer(); if (!document.hidden && reg) reg.update().then(useUpdate).catch(() => {}); });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

/* ---------- open where you left off ---------- */
history.replaceState(null, '');
const li = PAGES.findIndex(p => p.id === save.last);
toc(false);
if (li >= 0 && peek(PAGES[li]).seen && !done(PAGES[li]) && !peek(PAGES[li]).skipped) setTimeout(() => { if (view === 'toc' && !switching) { cur = li; history.pushState({ p: 1 }, ''); page(false); } }, 0);
})();
