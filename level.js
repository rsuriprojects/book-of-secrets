// Decides how hard the next page is. Pure rules, so they can be tested on their own.
const LEVELS = ['Easy', 'Medium', 'Hard', 'Expert', 'Impossible'];
// A clean solve moves you up half a step, so it takes two to climb a full level.
// A miss costs three quarters, so you never drop more than one level at a time.
function step(s) {
  if (!s || !s.mark) return s && s.skipped ? -.25 : 0;
  if (s.mark === 'got') return s.hints === 0 ? .5 : s.hints < 3 ? .25 : 0;
  return s.mark === 'part' ? -.25 : -.75;
}
// Worked out from the whole path each time, so changing a mark never counts twice.
const skill = (path, pages) => path.reduce((k, id) => Math.min(4.4, Math.max(1, k + step(pages[id]))), 1);
const levelNow = (path, pages) => Math.round(skill(path, pages));
function nextPuzzle(path, pages, all) {
  const boss = path.length % 10 === 9, now = levelNow(path, pages);
  const want = boss ? Math.min(5, Math.max(3, now + 1)) : now;
  const left = all.filter(p => !path.includes(p.id) && !!p.boss === boss);
  const far = p => { const d = LEVELS.indexOf(p.level) + 1 - want; return Math.abs(d) + (d > 0 ? .1 : 0); };
  return left.reduce((a, b) => !a || far(b) < far(a) ? b : a, null);
}
if (typeof module !== 'undefined') module.exports = { LEVELS, skill, levelNow, nextPuzzle };
