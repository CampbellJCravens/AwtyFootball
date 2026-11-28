/**
 * Assertions for Top Defender ranking (services/defender.ts).
 * No database:  node scripts/defender-assertions.cjs
 */
require('ts-node').register({ transpileOnly: true, compilerOptions: { module: 'commonjs' } });
const assert = require('assert');
const { usesDefenderRate, usesDefenderRateForYear, defenderFloor, gaPerGame, rankDefenders, topDefenderIds } = require('../src/services/defender');

let n = 0;
const eq = (got, want, label) => { assert.deepStrictEqual(got, want, label); n++; };
const S = (games, goalsAllowed) => ({ games, goalsAllowed });

// November 2026, 3 games: the old rule crowned the two 4-in-3 players.
const nov = [
  ['mcc', S(3, 4)], ['ariyo', S(3, 4)], ['silva', S(3, 5)], ['suarez', S(3, 5)],
  ['halvorsen', S(2, 2)], ['ganix', S(2, 2)], ['shannon', S(2, 2)], ['rasch', S(2, 2)],
  ['oneGame', S(1, 0)],
];
eq(topDefenderIds(nov, 3).sort(), ['ganix', 'halvorsen', 'rasch', 'shannon'], 'Nov 2026 fixture: the four 2-in-2 players win');
eq(rankDefenders(nov, 3).map(([id]) => id).includes('oneGame'), false, 'a 1-game clean sheet does not qualify');
eq(defenderFloor(3), 2, 'half of 3 rounds up to 2');
eq(defenderFloor(5), 3, 'half of 5 rounds up to 3');
eq(defenderFloor(1), 2, 'floor never below 2');
eq(defenderFloor(43), 22, 'yearly floor is half the season');
eq(topDefenderIds([['a', S(3, 3)], ['b', S(2, 2)]], 4), ['a'], 'same rate: more games wins');
eq(topDefenderIds([['a', S(4, 3)], ['b', S(2, 1)]], 4), ['b'], 'lower rate beats more games');
eq(topDefenderIds([['a', S(2, 1)]], 5), [], 'nobody over the floor = no award');
eq(topDefenderIds([['a', S(3, 2.5)], ['b', S(3, 3)]], 3), ['a'], 'swap-weighted fractional goals compare correctly');
eq(gaPerGame(S(3, 4)), 1.33, 'rate rounded to 2 places');
eq(usesDefenderRate(2026, 11), false, 'Nov 2026 keeps the old rule');
eq(usesDefenderRate(2026, 12), true, 'Dec 2026 uses the rate');
eq(usesDefenderRate(2027, 1), true, '2027 uses the rate');
eq(usesDefenderRateForYear(2026), false, 'the 2026 season keeps the old rule');
eq(usesDefenderRateForYear(2027), true, 'the 2027 season uses the rate');

console.log(`defender assertions: ${n} passed`);
