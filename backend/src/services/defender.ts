/**
 * Top Defender. Up to Nov 2026 it ranked `3 × games − goals allowed`, which
 * rewards turning up (the club concedes ~2.86 per player-game, so nearly every
 * game adds points). From Dec 2026 it ranks goals allowed PER GAME, lowest
 * wins, among players with at least half the period's games (min 2); ties go
 * to more games played, then co-winners. Past months keep the old rule so
 * nobody's trophy moves. See DEFENDER_RATE_PRD.md.
 */

export interface DefenderStat { games: number; goalsAllowed: number }

export const usesDefenderRate = (year: number, month: number) => year > 2026 || (year === 2026 && month >= 12);
// A season switches whole: 2026 has eleven months under the old rule.
export const usesDefenderRateForYear = (year: number) => year > 2026;

export const defenderFloor = (periodGames: number) => Math.max(2, Math.ceil(periodGames / 2));

export const gaPerGame = (s: DefenderStat) => Math.round((s.goalsAllowed / s.games) * 100) / 100;

export const legacyDefensiveRating = (s: DefenderStat) => (s.games * 3) - s.goalsAllowed;

// Cross-multiplied so 2/2 and 3/3 compare equal without float noise.
const compare = (a: DefenderStat, b: DefenderStat) =>
  (a.goalsAllowed * b.games - b.goalsAllowed * a.games) || (b.games - a.games);

export function rankDefenders<T extends DefenderStat>(entries: [string, T][], periodGames: number): [string, T][] {
  const floor = defenderFloor(periodGames);
  return entries.filter(([, s]) => s.games >= floor).sort((a, b) => compare(a[1], b[1]));
}

export function topDefenderIds<T extends DefenderStat>(entries: [string, T][], periodGames: number): string[] {
  const ranked = rankDefenders(entries, periodGames);
  if (ranked.length === 0) return [];
  return ranked.filter(([, s]) => compare(s, ranked[0][1]) === 0).map(([id]) => id);
}
