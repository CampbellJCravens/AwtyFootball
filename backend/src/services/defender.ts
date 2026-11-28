/**
 * Top Defender and Two-Way Player. Up to Nov 2026 Top Defender ranked
 * `3 × games − goals allowed` for the month, which mostly rewarded turning up.
 * From Dec 2026 both awards rank a ROLLING THREE-MONTH window (the month shown
 * plus the two before it), per 60 minutes on the pitch:
 *   Top Defender     — goals allowed per 60, lowest wins
 *   Two-Way Player   — (goals for − goals against) per 60, highest wins, only if positive
 * Eligible: at least half the window's games (min 2). Ties go to more minutes,
 * then co-winners. A month is far too noisy on its own (GA per game has
 * reliability ~0.05 over 3–4 games). Seasons from 2027 use the same rates
 * over the season. See DEFENDER_RATE_PRD.md.
 */

import { pitchLine, type PitchGame } from './onPitch';

export interface WindowStat { games: number; minutes: number; ga: number; gf: number }

export const usesDefenderRate = (year: number, month: number) => year > 2026 || (year === 2026 && month >= 12);
// A season switches whole: 2026 has eleven months under the old rule.
export const usesDefenderRateForYear = (year: number) => year > 2026;

export const WINDOW_MONTHS = 3;
/** [from, to) of the rolling window ending with `month` (1-based), in server-local time like the month routes. */
export const defenderWindow = (year: number, month: number) => ({
  from: new Date(year, month - WINDOW_MONTHS, 1),
  to: new Date(year, month, 1),
});

export const defenderFloor = (periodGames: number) => Math.max(2, Math.ceil(periodGames / 2));

export const legacyDefensiveRating = (s: { games: number; goalsAllowed: number }) => (s.games * 3) - s.goalsAllowed;

const round2 = (x: number) => Math.round(x * 100) / 100;
export const gaPer60 = (s: WindowStat) => round2((s.ga * 60) / s.minutes);
export const plusMinusPer60 = (s: WindowStat) => round2(((s.gf - s.ga) * 60) / s.minutes);

export function windowStats<G extends PitchGame>(games: G[], eligible: (playerId: string) => boolean): Map<string, WindowStat> {
  const out = new Map<string, WindowStat>();
  for (const g of games) {
    for (const pid of Object.keys(g.teamAssignments)) {
      if (!eligible(pid)) continue;
      const line = pitchLine(g, pid);
      if (!line || line.minutes <= 0) continue;
      const s = out.get(pid) ?? { games: 0, minutes: 0, ga: 0, gf: 0 };
      s.games++; s.minutes += line.minutes; s.ga += line.ga; s.gf += line.gf;
      out.set(pid, s);
    }
  }
  return out;
}

// Cross-multiplied so equal rates compare equal without float noise.
const defenderOrder = (a: WindowStat, b: WindowStat) =>
  (a.ga * b.minutes - b.ga * a.minutes) || (b.minutes - a.minutes);
const twoWayOrder = (a: WindowStat, b: WindowStat) =>
  ((b.gf - b.ga) * a.minutes - (a.gf - a.ga) * b.minutes) || (b.minutes - a.minutes);

const rank = (order: (a: WindowStat, b: WindowStat) => number) =>
  (entries: [string, WindowStat][], periodGames: number): [string, WindowStat][] => {
    const floor = defenderFloor(periodGames);
    return entries.filter(([, s]) => s.games >= floor).sort((a, b) => order(a[1], b[1]));
  };
const top = (order: (a: WindowStat, b: WindowStat) => number, ok: (s: WindowStat) => boolean = () => true) =>
  (entries: [string, WindowStat][], periodGames: number): string[] => {
    const ranked = rank(order)(entries, periodGames);
    if (ranked.length === 0 || !ok(ranked[0][1])) return [];
    return ranked.filter(([, s]) => order(s, ranked[0][1]) === 0).map(([id]) => id);
  };

export const rankDefenders = rank(defenderOrder);
export const topDefenderIds = top(defenderOrder);
export const rankTwoWay = rank(twoWayOrder);
export const topTwoWayIds = top(twoWayOrder, s => s.gf - s.ga > 0);
