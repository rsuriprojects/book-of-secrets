// Makes one puzzle per date, the same on every phone, with no connection needed.
// Numbers come from the date, and every solution is worked out here, so it's always solvable.
const Daily = (() => {
  const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const dayNo = key => Math.round(Date.UTC(...key.split('-').map((n, i) => i === 1 ? n - 1 : +n)) / 864e5);
  const keyOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const before = key => new Date((dayNo(key) - 1) * 864e5).toISOString().slice(0, 10);
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const mins = n => `${n} minute${n === 1 ? '' : 's'}`;

  const an = n => `${n === 8 || n === 11 || n === 18 ? 'an' : 'a'} ${n}`;

  function jugs(r) {
    for (;;) {
      const a = 3 + Math.floor(r() * 11), b = a + 1 + Math.floor(r() * 9), t = 1 + Math.floor(r() * (b - 1));
      if (t === a || t === b - a) continue;
      const from = { '0,0': null }, q = [[0, 0]]; let end;
      while (q.length && !end) {
        const [x, y] = q.shift(), p = Math.min(x, b - y), o = Math.min(y, a - x);
        for (const [n, say] of [[[a, y], `Fill the ${a}-litre jug.`], [[x, b], `Fill the ${b}-litre jug.`], [[0, y], `Empty the ${a}-litre jug.`], [[x, 0], `Empty the ${b}-litre jug.`],
          [[x - p, y + p], `Pour from the ${a} into the ${b}${x - p ? ' until it’s full' : ''}.`], [[x + o, y - o], `Pour from the ${b} into the ${a}${y - o ? ' until it’s full' : ''}.`]])
          if (!(n in from)) { from[n] = { at: [x, y], say }; q.push(n); if (n[0] === t || n[1] === t) { end = n; break; } }
      }
      if (!end) continue;
      const steps = []; for (let n = end; from[n]; n = from[n].at) steps.unshift(`${from[n].say} Now they hold ${n[0]} and ${n[1]}.`);
      if (steps.length < 6 || steps.length > 12) continue;
      return { title: 'Two Jugs', icon: 'jugs', level: steps.length < 8 ? 'Medium' : 'Hard',
        text: [`You have a tap, ${an(a)}-litre jug and ${an(b)}-litre jug. Neither has any markings.`, `How do you get exactly ${t} ${t === 1 ? 'litre' : 'litres'}?`],
        hints: ['Every time you top up a jug that’s partly full, you leave a new amount behind in the other one.', `${steps[0].split('. ')[0]} first. Then always pour in the same direction, emptying or refilling only when you have to.`, `It starts like this: ${steps.slice(0, Math.ceil(steps.length / 2)).map(s => s.split('. Now')[0].replace(/^./, c => c.toLowerCase())).join(', then ')}.`],
        steps, why: `Keep pouring the same way and the amounts change by ${a} or ${b} each time, so new numbers keep turning up until ${t} appears. This is the shortest way, with ${steps.length} moves.`,
        check: `Yours counts if you end with exactly ${t} in one jug and never judged an amount by eye. More moves is fine.`, facts: { a, b, t } };
    }
  }

  function glasses(r) {
    for (;;) {
      const a = 3 + Math.floor(r() * 5), b = a + 1 + Math.floor(r() * 6), T = b + 1 + Math.floor(r() * 14);
      if (T % a === 0 || T % b === 0 || T === a + b) continue;
      let best = null;
      const go = (t, x, y, log, flips) => {            // x, y: sand still to fall in each glass
        if (t === T && log.length) { if (!best || flips < best.flips) best = { log, flips }; return; }
        if (t >= T || (best && flips >= best.flips)) return;
        for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const nx = fx ? a - x : x, ny = fy ? b - y : y, live = [nx, ny].filter(v => v > 0); if (!live.length) continue;
          const d = Math.min(...live);
          go(t + d, Math.max(0, nx - d), Math.max(0, ny - d), [...log, { t, fx, fy, nx, ny, x, y }], flips + fx + fy);
        }
      };
      go(0, 0, 0, [], 0);
      if (!best || best.flips < 4 || best.flips > 6) continue;
      const L = best.log, steps = []; let px = 0, py = 0;
      L.forEach((e, i) => {
        const out = i ? [px > 0 && e.x === 0 && `the ${a}`, py > 0 && e.y === 0 && `the ${b}`].filter(Boolean) : [];
        const f = [e.fx && `the ${a}`, e.fy && `the ${b}`].filter(Boolean);
        const left = [e.fx && e.nx < a && `The ${a} now has ${mins(e.nx)} left to run.`, e.fy && e.ny < b && `The ${b} now has ${mins(e.ny)} left to run.`].filter(Boolean).join(' ');
        if (!i) steps.push(`Minute 0: start ${list(f)}.`);
        else if (f.length) steps.push(`Minute ${e.t}: ${list(out)} ${out.length > 1 ? 'run' : 'runs'} out. Flip ${list(f)}.${left ? ' ' + left : ''}`);
        px = e.nx; py = e.ny;
      });
      const z = L[L.length - 1], d = T - z.t, last = [z.nx === d && `the ${a}`, z.ny === d && `the ${b}`].filter(Boolean);
      steps.push(`Minute ${T}: ${list(last)} ${last.length > 1 ? 'run' : 'runs'} out. That’s it.`);
      if (!L.some((e, i) => i && ((e.fx && e.x > 0) || (e.fy && e.y > 0)))) continue;   // must need an early flip
      return { title: 'Two Hourglasses', icon: 'glass', level: best.flips < 5 ? 'Medium' : 'Hard',
        text: [`You have ${an(a)}-minute hourglass and ${an(b)}-minute hourglass, and nothing else to tell the time.`, `How do you time exactly ${T} minutes, starting right now?`],
        hints: ['You can flip a glass before it’s finished. The sand that has already fallen runs back in the same time it took to fall.', steps[0] + ' ' + steps[1], `It continues like this: ${steps.slice(2, -1).join(' ') || steps[1]}`],
        steps, why: 'Flipping a glass early turns the time it has already run into time you can use. That’s how you get amounts neither glass can measure alone.',
        check: `Yours counts if it starts straight away, ends at exactly ${T}, and you only flip at a moment when one of them has just run out.`, facts: { a, b, T, log: L } };
    }
  }

  function bridge(r) {
    for (;;) {
      const s = new Set(); while (s.size < 4) s.add(1 + Math.floor(r() * 20)); const [a, b, c, d] = [...s].sort((x, y) => x - y);
      const one = a * 2 + b + c + d, two = a + 3 * b + d; if (one === two || d < 6) continue;
      const best = Math.min(one, two), steps = two < one
        ? [`${a} and ${b} cross: ${b} minutes.`, `${a} brings the torch back: ${b + a} so far.`, `${c} and ${d} cross together: ${b + a + d}.`, `${b} brings the torch back: ${2 * b + a + d}.`, `${a} and ${b} cross again: ${best} in total.`]
        : [`${a} and ${d} cross: ${d} minutes.`, `${a} brings the torch back: ${d + a} so far.`, `${a} and ${c} cross: ${d + a + c}.`, `${a} brings the torch back: ${d + 2 * a + c}.`, `${a} and ${b} cross: ${best} in total.`];
      return { title: 'The Torch and the Bridge', icon: 'lamp', level: two < one ? 'Hard' : 'Medium',
        text: [`Four people must cross a dark bridge with one torch, which has to be carried on every crossing. At most two can cross at once, at the slower one’s speed.`, `They take ${a}, ${b}, ${c} and ${d} minutes. What’s the fastest they can all get across, and how?`],
        hints: ['There are two good plans. Either the fastest person walks everyone over, or the two slowest cross together.', 'Work out the total for both plans. Which one is better depends on the numbers, so don’t trust your first idea.', two < one ? `Here the two slowest should cross together. Someone fast has to be waiting on the other side first.` : `Here it’s best if the person who takes ${a} walks each of the others across.`],
        steps, why: `If the fastest walks everyone over, it takes ${one} minutes. If the two slowest cross together, it takes ${two}. ${two < one ? `Pairing them hides the ${c} inside the ${d}, and that saves more than it costs.` : `The ${b} is too slow to carry the torch back, so pairing the slowest two doesn’t pay off here.`}`,
        check: `Yours counts if the torch goes on every crossing and it adds up to ${best}.`, facts: { a, b, c, d, best } };
    }
  }

  function matches(r) {
    for (;;) {
      const k = 3 + Math.floor(r() * 7), N = 20 + Math.floor(r() * 60), lose = r() < .5, m = k + 1, target = lose ? 1 : 0, take = ((N - target) % m + m) % m;
      if (take === 0 && r() < .6) continue;
      const safe = []; for (let x = N - take; x > 0 && safe.length < 4; x -= m) safe.push(x);
      const end = lose ? 'whoever takes the last one loses' : 'whoever takes the last one wins';
      return { title: lose ? 'Don’t Take the Last' : 'Take the Last', icon: 'match', level: lose ? 'Hard' : 'Medium',
        text: [`${N} matches lie on a table. Two players take turns, taking from 1 to ${k} each time, and ${end}.`, 'You choose who starts. How do you make sure you win?'],
        hints: [`Work backwards. How many matches would you like to leave for the other player right at the end?`, `You want to leave ${lose ? 1 : m}. Whatever they take, you can always make the two turns add up to ${m}.`, `So the numbers to leave are ${lose ? `1, ${1 + m}, ${1 + 2 * m}` : `${m}, ${2 * m}, ${3 * m}`} and so on, going up in ${m}s. How do you get onto that list from ${N}?`],
        steps: [take ? `Go first and take ${take}, leaving ${N - take}.` : `Let the other player go first, because ${N} is already a losing number to face.`, `After that, whatever they take, take enough to make ${m} together. If they take 1, you take ${k}.`, `So they always face ${safe.join(', ')}${safe[safe.length - 1] - m > 0 ? ' and so on' : ''}, down to ${lose ? 1 : m}.`, lose ? 'They’re left with the last match and have to take it.' : `Whatever they take from the last ${m}, you take the rest.`],
        why: `You can always complete a group of ${m}, whatever they do, because you can take anything from 1 to ${k}. So once you’re on the list, they can’t push you off it.`,
        check: `Yours counts if you ${take ? `start by taking ${take}` : 'let them start'} and have an answer to everything they could do.`, facts: { N, k, lose, take } };
    }
  }

  const COL = ['red', 'blue', 'green', 'black', 'white'];
  function chests(r) {
    for (;;) {
      const n = r() < .5 ? 4 : 5, C = COL.slice(0, n), want = 1 + Math.floor(r() * 2), pick = i => { let j; do j = Math.floor(r() * n); while (j === i); return j; };
      const S = C.map((_, i) => { const k = Math.floor(r() * 5), j = pick(i); let h = pick(i); while (h === j) h = pick(i);
        return k === 0 ? { s: 'The key is in me.', f: x => x === i } : k === 1 ? { s: 'The key isn’t in me.', f: x => x !== i } : k === 2 ? { s: `The key is in the ${C[j]} chest.`, f: x => x === j }
          : k === 3 ? { s: `The key isn’t in the ${C[j]} chest.`, f: x => x !== j } : { s: `The key is in the ${C[j]} or the ${C[h]} chest.`, f: x => x === j || x === h }; });
      if (new Set(S.map(z => C.map((_, x) => +z.f(x)).join(''))).size < n) continue;
      const count = C.map((_, x) => S.filter(z => z.f(x)).length), fit = count.map((v, i) => v === want ? i : -1).filter(i => i >= 0);
      if (fit.length !== 1 || count.some(v => v === 0) || new Set(count).size < 2) continue;
      const key = fit[0], truth = x => C.filter((_, i) => S[i].f(x));
      const order = C.map((_, i) => i).filter(i => i !== key);
      const line = x => { const t = truth(x); return `${t.length === 1 ? 'only' : ''} ${list(t)} ${t.length === 1 ? 'tells' : 'tell'} the truth`.trim(); };
      return { title: 'The Talking Chests', icon: 'chest', level: n === 4 ? 'Medium' : 'Hard',
        text: [`${n === 4 ? 'Four' : 'Five'} chests stand in a row, and one holds a key. Each has a message on its lid. Exactly ${want === 1 ? 'one message is' : 'two messages are'} true.`, ...C.map((c, i) => `${c[0].toUpperCase() + c.slice(1)}: “${S[i].s}”`), 'Where’s the key, and how do you know?'],
        hints: ['Don’t try to decide who’s lying first. Put the key in one chest, then count the true messages.', `Try it with the ${C[order[0]]} chest. Then ${line(order[0])}. Is that the right number?`, `It isn’t in the ${list(order.slice(0, n - 2).map(i => C[i]))} chest${n > 3 ? 's' : ''}. That leaves two to check.`],
        steps: [...order.map(x => `If it were in the ${C[x]} chest, ${line(x)}. That’s ${count[x]}, so no.`), `If it’s in the ${C[key]} chest, ${line(key)}. That’s exactly ${want}.`, `So the key is in the ${C[key]} chest.`],
        why: 'There are only a few places the key could be, so you can test every one of them. Only one gives the right number of true messages.',
        check: `Yours counts if you got the ${C[key]} chest and ruled out all the others.`, facts: { want, key, count } };
    }
  }

  const KINDS = [chests, jugs, matches, glasses, bridge];
  function make(key) {
    const n = dayNo(key), p = KINDS[((n % 5) + 5) % 5](rng(Math.imul(n, 2654435761)));
    return { id: 'day-' + key, day: key, title: p.title, icon: p.icon, level: p.level, text: p.text, open: { hints: p.hints, steps: p.steps, why: p.why, check: p.check }, facts: p.facts };
  }
  // Days in a row with the daily finished. Today not being done yet doesn't break it.
  function streak(days, today) {
    const fin = k => days[k] && days[k].mark; let k = fin(today) ? today : before(today), n = 0; while (fin(k)) { n++; k = before(k); } return n;
  }
  const bestStreak = days => Object.keys(days).filter(k => days[k].mark).reduce((m, k) => Math.max(m, streak(days, k)), 0);
  return { make, keyOf, before, streak, bestStreak };
})();
if (typeof module !== 'undefined') module.exports = Daily;
