// Builds the data and photos for frontend/public/season-2026/ from a weekly
// backup. Awards come from the real /stats/yearly route run on an in-memory
// stand-in for Prisma, so the page cannot drift from the app's own rules.
//   node scripts/season-review.cjs [path/to/afc-YYYY-MM-DD.json.gz]
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib'), assert = require('assert');
const { execFileSync } = require('child_process');
const BACKEND = path.join(__dirname, '..');
require('ts-node').register({ transpileOnly: true, dir: BACKEND, compilerOptions: { module: 'commonjs' } });

const YEAR = 2026;
// Their app photos include children, and this page has no password.
const NO_PHOTO = new Set(['Rolando Abreu', 'Brandon Johnson']);
const OUT = path.join(BACKEND, '../frontend/public/season-2026');
const dir = path.join(os.homedir(), 'afc-backups');
const src = process.argv[2] || path.join(dir, fs.readdirSync(dir).filter(f => /^afc-[\d-]+\.json\.gz$/.test(f)).sort().pop());
const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(src)));
const tables = Array.isArray(raw.tables) || !raw.tables ? raw : raw.tables;

// The awards route skips the month in progress. Once no Saturday is left in the
// year the season is over, so let it see January and settle December.
const RealDate = Date;
const lastGame = new RealDate(Math.max(...tables.Game.filter(g => g.field !== 'cancelled' && g.createdAt.startsWith(YEAR)).map(g => +new RealDate(g.createdAt))));
const seasonOver = new RealDate(+lastGame + 7 * 864e5).getFullYear() > YEAR;
if (seasonOver) globalThis.Date = class extends RealDate { constructor(...a) { a.length ? super(...a) : super(YEAR + 1, 0, 2); } };

const DATES = /^(createdAt|updatedAt|startedAt|date)$/;
const rows = m => (tables[m[0].toUpperCase() + m.slice(1)] || []).map(r => {
  const o = { ...r };
  for (const k in o) if (DATES.test(k) && o[k]) o[k] = new Date(o[k]);
  return o;
});
const db = new Proxy({}, { get: (_, m) =>
  m === '$queryRawUnsafe' ? async () => rows('player').filter(p => p.pictureUrl).map(p => ({ id: p.id }))
  : m[0] === '$' ? () => {}
  : { findMany: async (a = {}) => {
        const r = rows(m), [k, v] = Object.entries(a.orderBy || {})[0] || [];
        return k ? r.sort((x, y) => (x[k] - y[k]) * (v === 'desc' ? -1 : 1)) : r;
      },
      findUnique: async a => rows(m).find(r => r.id === a.where.id) || null } });
const prismaPath = require.resolve(path.join(BACKEND, 'src/prisma.ts'));
require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: { __esModule: true, default: db } };
const router = require(path.join(BACKEND, 'src/routes/stats.ts')).default;
const { scoreFor, goalValue, isScoringGoal } = require(path.join(BACKEND, 'src/services/goals.ts'));
const { computeBalance, MATCH_QUALITY_LABEL } = require(path.join(BACKEND, 'src/services/matchQuality.ts'));
const call = (url, query, params = {}) => new Promise(res => {
  const h = router.stack.find(l => l.route && l.route.path === url).route.stack.at(-1).handle;
  h({ query, params, headers: {}, protocol: 'https', get: () => 'x' }, { json: res, status() { return this; } });
});

// Facts each caption relies on: if a score is corrected in the app, the build stops here.
const KEY_GAMES = [
  { n: 5, score: '5-6', title: 'Three down, won 6-5', text: 'White trailed 3-0, and 5-4 at half time. Morgan-Sean scored the equaliser and the winner after the break to finish a hat trick.' },
  { n: 14, score: '6-6', title: 'The 6-6', text: 'Twelve goals, the joint most of the year. White led 4-1 and then 6-4, and Manny scored the last two of a personal four to level it.' },
  { n: 29, score: '3-3', title: 'Game of the season', text: "The app's own pick. White led 1-0 at half time, then five goals went in within about eleven minutes and the lead changed hands." },
  { n: 34, score: '3-4', title: 'Scored for both sides', text: 'Color came from behind to level twice. Connor got the second equaliser, then put the winner into the wrong net.' },
  { n: 35, score: '3-4', title: 'The golden own goal', text: 'Color led 3-2 when the golden goal came into play. The next goal was an own goal worth two, and a win became a 4-3 loss.' },
  { n: 41, score: '3-6', title: 'David scores five', text: 'White were 3-1 down at half time, then scored five without reply. David got five of the six.' },
  { n: 45, score: '0-7', title: 'Seven without reply', text: 'The biggest winning margin of the year. Mofe scored four and set up two more.' },
  { n: 51, score: '2-1', title: 'Franco, twice, late', text: 'Manny had White ahead from the first half until the closing minutes. Franco levelled, then won it with the golden goal.' },
];

(async () => {
  const players = rows('player'), byId = new Map(players.map(p => [p.id, p]));
  const isMember = id => byId.has(id) && !byId.get(id).name.includes('Guest');
  const J = (s, f) => (s ? JSON.parse(s) ?? f : f);
  const all = rows('game').filter(g => g.createdAt.getFullYear() === YEAR).sort((a, b) => a.createdAt - b.createdAt);
  const played = all.filter(g => g.field !== 'cancelled').map(g => ({
    ...g, teams: J(g.teamAssignments, {}), events: J(g.gameEvents, []),
    goals: J(g.goals, []).slice().sort((a, b) => a.timestamp.localeCompare(b.timestamp)),
  }));

  // First name plus last initial. Single-word and "Dad - X" names stay as they are.
  const short = n => {
    if (/^Dad\b/.test(n)) return n.replace(' - ', ' ');
    const w = n.trim().split(/\s+/);
    return w.length < 2 ? n : `${w[0]} ${w.at(-1)[0].toUpperCase()}.`;
  };
  const ids = [...new Set(played.flatMap(g => Object.keys(g.teams)))].filter(isMember);
  const stat = new Map(ids.map(id => [id, { gp: 0, w: 0, d: 0, l: 0, g: 0, a: 0, pts: 0, run: 0, best: 0, race: [], log: [], mates: new Map(), together: new Map(), top: null }]));

  played.forEach((g, gi) => {
    const c = scoreFor(g.goals, 'color'), w = scoreFor(g.goals, 'white');
    for (const [id, s] of stat) {
      const team = g.teams[id];
      if (!team) { s.run = 0; s.log.push('-'); s.race.push(s.pts); continue; }
      const mine = team === 'color' ? c : w, theirs = team === 'color' ? w : c;
      const r = mine > theirs ? 'W' : mine < theirs ? 'L' : 'D';
      s.gp++; s[r.toLowerCase()]++; s.pts += { W: 3, D: 1, L: 0 }[r];
      s.best = Math.max(s.best, ++s.run); s.log.push(r); s.race.push(s.pts);
      const gg = g.goals.filter(x => x.scorerId === id && isScoringGoal(x)).length, aa = g.goals.filter(x => x.assisterId === id).length;
      s.g += gg; s.a += aa;
      const rank = (gg + aa) * 10 + { W: 2, D: 1, L: 0 }[r];
      if (gg + aa && (!s.top || rank > s.top.rank)) s.top = { rank, i: gi, g: gg, a: aa, r };
      for (const [o, t] of Object.entries(g.teams)) if (o !== id && t === team && isMember(o)) s.together.set(o, (s.together.get(o) || 0) + 1);
    }
    for (const x of g.goals) if (x.assisterId && stat.has(x.scorerId) && stat.has(x.assisterId))
      for (const [p, q] of [[x.scorerId, x.assisterId], [x.assisterId, x.scorerId]]) stat.get(p).mates.set(q, (stat.get(p).mates.get(q) || 0) + 1);
  });

  const order = ids.sort((a, b) => stat.get(b).pts - stat.get(a).pts || stat.get(a).gp - stat.get(b).gp || byId.get(a).name.localeCompare(byId.get(b).name));
  const ix = new Map(order.map((id, i) => [id, i]));
  const names = order.map(id => short(byId.get(id).name));
  const dup = names.filter((n, i) => names.indexOf(n) !== i);
  assert(!dup.length, 'short names collide: ' + dup);

  const y = await call('/yearly', { year: String(YEAR), limit: '25' });
  assert(!y.error, y.error);
  assert.equal(y.gamesPlayed, played.length);
  for (const [board, key] of [['points', 'pts'], ['goals', 'g'], ['assists', 'a'], ['appearances', 'gp']])
    for (const e of y.leaderboards[board]) assert.equal(stat.get(e.player.id)[key], e.value, `${board} ${e.player.name}`);

  const award = list => (list || []).map(e => ({ p: ix.get(e.player.id), v: e.value, n: e.games }));
  const combo = e => ({ ps: e.players.map(p => ix.get(p.id)), v: e.value, n: e.games });
  const longest = Math.max(...order.map(id => stat.get(id).best));
  const who = id => (ix.has(id) ? ix.get(id) : null);
  const max = (m) => { const v = Math.max(0, ...m.values()); return v ? { ps: [...m].filter(e => e[1] === v).map(e => ix.get(e[0])), v } : null; };

  const monthly = new Map();
  for (const id of order) monthly.set(id, (await call('/player/:id/awards', {}, { id })).filter(a => a.year === YEAR).map(a => ({ m: a.month - 1, a: a.award.replace(' of the Month', ''), v: a.value })).reverse());

  const months = Array.from({ length: 12 }, (_, m) => {
    const won = order.flatMap(id => monthly.get(id).filter(a => a.m === m && a.a === 'Player').map(a => [ix.get(id), a.v]));
    return { ps: won.map(x => x[0]), v: won[0]?.[1] ?? null };
  });
  for (const list of monthly.values()) for (const a of list) delete a.v;

  const day = d => d.toISOString().slice(0, 10);
  const games = played.map(g => {
    const b = computeBalance(g.goals), ht = g.events.find(e => e.type === 'halfTime')?.timestamp;
    return {
      n: g.gameNumber, d: day(g.createdAt), c: b.colorScore, w: b.whiteScore, q: MATCH_QUALITY_LABEL[b.quality], back: b.comeback === true,
      goals: g.goals.map(x => ({ t: x.team === 'color' ? 'c' : 'w', s: who(x.scorerId), a: x.assisterId ? who(x.assisterId) ?? -1 : null, v: goalValue(x), og: x.ownGoal ? 1 : 0, gg: x.goldenGoal ? 1 : 0, h2: ht ? +(x.timestamp > ht) : null })),
    };
  });
  const extra = all.filter(g => g.field === 'cancelled').map(g => ({ d: day(g.createdAt), off: 1 }));
  const key = KEY_GAMES.map(k => {
    const i = games.findIndex(g => g.n === k.n);
    assert.equal(`${games[i].c}-${games[i].w}`, k.score, `game ${k.n} no longer matches its caption`);
    return { i, title: k.title, text: k.text };
  });
  assert.equal(y.gameOfTheSeason.gameNumber, 29);
  const own = new Map();
  for (const g of played) for (const x of g.goals) if (x.ownGoal && ix.has(x.scorerId)) own.set(x.scorerId, (own.get(x.scorerId) || 0) + 1);

  fs.mkdirSync(path.join(OUT, 'img'), { recursive: true });
  for (const f of fs.readdirSync(path.join(OUT, 'img'))) fs.unlinkSync(path.join(OUT, 'img', f));
  const pics = order.filter(id => byId.get(id).pictureUrl && !NO_PHOTO.has(byId.get(id).name)).map(id => [ix.get(id), byId.get(id).pictureUrl.split(',')[1]]);
  execFileSync('python3', ['-I', '-c', `
import sys,json,base64,io
from PIL import Image,ImageOps
for i,b in json.load(sys.stdin):
    im=ImageOps.exif_transpose(Image.open(io.BytesIO(base64.b64decode(b)))).convert('RGB')
    ImageOps.fit(im,(200,200),Image.LANCZOS,centering=(.5,.35)).save(f'{sys.argv[1]}/{i}.jpg',quality=80)
`, path.join(OUT, 'img')], { input: JSON.stringify(pics), maxBuffer: 1 << 28 });

  const hasPic = new Set(pics.map(p => p[0]));
  const ptsAll = order.map(id => stat.get(id).pts);
  const data = {
    through: games.at(-1).d, months, games, extra, key,
    totals: { goals: y.totalGoals, comebacks: y.balance.comebacks, oneGoal: y.balance.oneGoalGames, ties: y.balance.ties, scorers: order.filter(id => stat.get(id).g).length },
    players: order.map((id, i) => { const s = stat.get(id); return {
      name: names[i], pic: hasPic.has(i) ? 1 : 0, gp: s.gp, w: s.w, d: s.d, l: s.l, pts: s.pts, g: s.g, a: s.a, rank: ptsAll.indexOf(s.pts) + 1, run: s.best,
      log: s.log.join(''), race: s.race, partner: max(s.mates), mate: max(s.together), top: s.top && { i: s.top.i, g: s.top.g, a: s.top.a, r: s.top.r }, monthly: monthly.get(id) }; }),
    awards: {
      player: award(y.awards.playerOfTheYear), boot: award(y.awards.goldenBoot), playmaker: award(y.awards.playmaker), iron: award(y.awards.ironMan),
      highlander: order.filter(id => stat.get(id).best === longest).map(id => ({ p: ix.get(id), v: longest })),
      defender: award(y.awards.topDefender), sportsman: award(y.awards.sportsman),
      duo: y.bestDuo.filter(e => e.value === y.bestDuo[0].value).map(combo),
      trio: y.bestTrio.filter(e => e.value === y.bestTrio[0].value && e.games === y.bestTrio[0].games).map(combo),
      stamina: award(y.awards.lackOfStamina), late: award(y.awards.fashionablyLate),
      own: [...own].sort((a, b) => b[1] - a[1]).map(([id, v]) => ({ p: ix.get(id), v })),
    },
  };
  fs.writeFileSync(path.join(OUT, 'data.js'), 'window.SEASON = {\n' + Object.entries(data).map(([k, v]) =>
    `${JSON.stringify(k)}: ${Array.isArray(v) ? '[\n' + v.map(r => JSON.stringify(r)).join(',\n') + '\n]' : JSON.stringify(v)}`).join(',\n') + '\n};\n');
  console.log(`${path.basename(src)}: ${games.length} games, ${order.length} players, ${pics.length} photos, through ${data.through}, season ${seasonOver ? 'over' : 'still open'}`);
  console.log('  months', months.map(x => x.ps.map(i => names[i]).join('+') + ' ' + x.v).join(' | '));
  const show = l => l.map(e => (e.ps || [e.p]).map(i => names[i]).join('+') + ' ' + e.v + (e.n ? '/' + e.n : '')).join(', ');
  for (const [k, v] of Object.entries(data.awards)) console.log(' ', k, '=', show(v));
  console.log('  extra', JSON.stringify(extra), JSON.stringify(data.totals));
})().catch(e => { console.error(e); process.exit(1); });
