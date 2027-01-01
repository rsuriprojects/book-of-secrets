// Friends-only leaderboard. One private file per group, holding nicknames and scores and nothing else.
// The group code is the only way in, and each member has a secret key that only their phone knows.
import { get, put } from '@vercel/blob';
import { createHash, randomBytes, randomInt } from 'node:crypto';

const SITE = 'https://rsuriprojects.github.io', MAX = 30;
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';       // no 0/O or 1/I/L
const hash = s => createHash('sha256').update(s).digest('hex');
const file = code => `groups/${code}.json`;
class Stop extends Error { constructor(status, error) { super(error); this.status = status; } }

const nick = v => {
  const n = typeof v === 'string' ? v.normalize('NFC').replace(/[\p{C}<>&"]/gu, '').replace(/\s+/g, ' ').trim() : '';
  if (!n || [...n].length > 16) throw new Stop(400, 'nickname');
  return n;
};
const int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max ? v : 0;
const score = s => ({ keys: int(s?.keys, 5000), solved: int(s?.solved, 5000), streak: int(s?.streak, 3000), best: int(s?.best, 3000), day: /^20\d\d-\d\d-\d\d$/.test(s?.day) ? s.day : '' });
const code = v => { const c = String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 8) throw new Stop(404, 'group'); return c; };

async function read(c) {
  const r = await get(file(c), { access: 'private', useCache: false });
  if (!r || !r.stream) throw new Stop(404, 'group');
  return { group: JSON.parse(await new Response(r.stream).text()), etag: r.blob.etag };
}
const write = (c, group, etag) => put(file(c), JSON.stringify(group), { access: 'private', contentType: 'application/json', addRandomSuffix: false, ...(etag ? { allowOverwrite: true, ifMatch: etag } : {}) });

// Two friends may save at the same moment, so a clash means read again and retry.
async function change(c, fn) {
  for (let i = 0; ; i++) {
    const { group, etag } = await read(c);
    if (fn(group) === false) return group;
    try { await write(c, group, etag); return group; }
    catch (e) { if (e?.constructor?.name !== 'BlobPreconditionFailedError' || i === 4) throw e; await new Promise(r => setTimeout(r, 60 + Math.random() * 250)); }
  }
}
const board = (c, g, me) => ({ code: c, members: Object.entries(g.members).map(([id, m]) => ({ nick: m.nick, ...m.score, me: id === me })) });
const member = (name, s) => { const id = randomBytes(6).toString('hex'), key = randomBytes(18).toString('base64url'); return { id, key, entry: { nick: name, key: hash(key), score: score(s) } }; };
const mine = (g, b) => { const m = g.members[String(b.id)]; if (!Object.hasOwn(g.members, String(b.id)) || m.key !== hash(String(b.key))) throw new Stop(403, 'member'); return m; };

async function run(b) {
  if (b.do === 'create') {
    const m = member(nick(b.nick), b.score), c = Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join(''), g = { members: { [m.id]: m.entry } };
    await write(c, g);
    return { ...board(c, g, m.id), id: m.id, key: m.key };
  }
  const c = code(b.code);
  if (b.do === 'join') {
    const m = member(nick(b.nick), b.score);
    const g = await change(c, g => {
      const all = Object.values(g.members);
      if (all.length >= MAX) throw new Stop(409, 'full');
      if (all.some(x => x.nick.toLowerCase() === m.entry.nick.toLowerCase())) throw new Stop(409, 'taken');
      g.members[m.id] = m.entry;
    });
    return { ...board(c, g, m.id), id: m.id, key: m.key };
  }
  if (b.do === 'sync') {                                    // send my score, get everyone's
    const g = await change(c, g => { const m = mine(g, b), s = score(b.score); if (JSON.stringify(s) === JSON.stringify(m.score)) return false; m.score = s; });
    return board(c, g, String(b.id));
  }
  if (b.do === 'leave') {
    await change(c, g => { mine(g, b); delete g.members[String(b.id)]; });
    return { left: true };
  }
  throw new Stop(400, 'request');
}

export default async function handler(req, res) {
  const from = req.headers.origin;
  res.setHeader('Access-Control-Allow-Origin', SITE);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '86400');
    return res.status(204).end();
  }
  if (req.method !== 'POST' || from !== SITE) return res.status(403).json({ error: 'request' });
  if (Number(req.headers['content-length'] || 0) > 2000) return res.status(413).json({ error: 'request' });
  try { res.status(200).json(await run(typeof req.body === 'object' && req.body ? req.body : {})); }
  catch (e) {
    if (e instanceof Stop) return res.status(e.status).json({ error: e.message });
    console.error(e); res.status(500).json({ error: 'server' });
  }
}
