/**
 * Assertions for Top Defender / Two-Way Player (services/defender.ts, services/onPitch.ts).
 * No database:  node scripts/defender-assertions.cjs
 */
require('ts-node').register({ transpileOnly: true, compilerOptions: { module: 'commonjs' } });
const assert = require('assert');
const D = require('../src/services/defender');
const { pitchLine, playingClock, DEFAULT_MINUTES } = require('../src/services/onPitch');

let n = 0;
const eq = (got, want, label) => { assert.deepStrictEqual(got, want, label); n++; };
const W = (games, minutes, ga, gf = 0) => ({ games, minutes, ga, gf });

// Gates and window
eq(D.usesDefenderRate(2026, 11), false, 'Nov 2026 keeps the old rule');
eq(D.usesDefenderRate(2026, 12), true, 'Dec 2026 uses the rolling rule');
eq(D.usesDefenderRateForYear(2026), false, 'the 2026 season keeps the old rule');
eq(D.usesDefenderRateForYear(2027), true, 'the 2027 season uses per-60');
const w = D.defenderWindow(2026, 12);
eq([w.from.getFullYear(), w.from.getMonth() + 1, w.to.getFullYear(), w.to.getMonth() + 1], [2026, 10, 2027, 1], 'Dec 2026 window = Oct..Dec');
const w2 = D.defenderWindow(2027, 2);
eq([w2.from.getFullYear(), w2.from.getMonth() + 1], [2026, 12], 'Feb 2027 window starts in Dec 2026');
eq(D.defenderFloor(12), 6, 'floor = half the window');
eq(D.defenderFloor(1), 2, 'floor never below 2');

// Ranking
eq(D.topDefenderIds([['a', W(6, 540, 9)], ['b', W(6, 450, 9)]], 12), ['a'], 'same goals, more minutes = lower rate');
eq(D.topDefenderIds([['a', W(6, 540, 9)], ['b', W(4, 360, 6)]], 12), ['a'], 'equal rate: more minutes wins');
eq(D.topDefenderIds([['a', W(6, 540, 9)], ['b', W(5, 360, 1)]], 12), ['a'], 'below the floor never wins, however good');
eq(D.topDefenderIds([['a', W(6, 540, 9)], ['b', W(6, 540, 9)]], 12).sort(), ['a', 'b'], 'exact tie = co-winners');
eq(D.gaPer60(W(6, 540, 9)), 1, 'GA per 60');
eq(D.topTwoWayIds([['a', W(6, 540, 9, 12)], ['b', W(6, 540, 5, 6)]], 12), ['a'], 'two-way: +3 beats +1');
eq(D.topTwoWayIds([['a', W(6, 540, 9, 9)], ['b', W(6, 540, 9, 8)]], 12), [], 'two-way needs a positive leader');
eq(D.plusMinusPer60(W(6, 540, 9, 12)), 0.33, '+/- per 60');

// Clock
const t = m => new Date(Date.UTC(2026, 11, 5, 15, m)).toISOString();
const base = (extra = {}) => ({
  createdAt: new Date(2026, 11, 5), startedAt: new Date(t(0)),
  gameEvents: [{ type: 'halfTime', timestamp: t(45) }, { type: 'secondHalfStart', timestamp: t(55) }, { type: 'gameOver', timestamp: t(105) }],
  teamAssignments: { p: 'color', q: 'white' }, teamChanges: [], goals: [], ...extra,
});
eq(playingClock(base()).minutes, 95, 'length = end - start - break');
eq(playingClock(base({ gameEvents: [{ type: 'gameOver', timestamp: t(300) }] })).minutes, DEFAULT_MINUTES, 'an impossible length falls back to 90');
eq(playingClock(base({ startedAt: null })).minutes, DEFAULT_MINUTES, 'no kickoff time falls back to 90');

// On-pitch attribution (Dec 2026 on)
const goal = (m, team) => ({ scorerId: 'x', team, timestamp: t(m) });
const g = base({ goals: [goal(10, 'white'), goal(30, 'color'), goal(80, 'white')], teamChanges: [{ playerId: 'p', type: 'leave', timestamp: t(60) }] });
eq(pitchLine(g, 'p'), { minutes: 50, ga: 1, gf: 1 }, 'leaving at 60: 45 + 5 minutes, the goal at 80 is not charged');
eq(pitchLine(g, 'q'), { minutes: 95, ga: 1, gf: 2 }, 'full-game player sees everything');
const late = base({ goals: [goal(10, 'white'), goal(80, 'white')], teamChanges: [{ playerId: 'p', type: 'join', timestamp: t(20) }] });
eq(pitchLine(late, 'p'), { minutes: 75, ga: 1, gf: 0 }, 'arriving at 20: the goal at 10 is not charged');
const back = base({ goals: [goal(70, 'white'), goal(100, 'white')], teamChanges: [{ playerId: 'p', type: 'leave', timestamp: t(60) }, { playerId: 'p', type: 'join', timestamp: t(90) }] });
eq(pitchLine(back, 'p'), { minutes: 65, ga: 1, gf: 0 }, 'leave and rejoin: only the goal after the rejoin');
const old = { ...g, createdAt: new Date(2026, 10, 28) };
eq(pitchLine(old, 'p'), { minutes: 95, ga: 2, gf: 1 }, 'before Dec 2026: whole-game charging, full length');
const gold = base({ goals: [{ scorerId: 'x', team: 'white', timestamp: t(100), value: 3, goldenGoal: true }] });
eq(pitchLine(gold, 'p').ga, 3, 'a golden goal carries its scoreline weight');
eq(pitchLine(base(), 'nobody'), null, 'not in the game');

console.log(`defender assertions: ${n} passed`);
