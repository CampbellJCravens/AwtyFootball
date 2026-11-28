/**
 * Minutes, goals for and goals against for one player in one game, for the
 * per-60 defensive stats. From 1 Dec 2026 only what happened while the player
 * was ON the pitch counts (join/leave rows); earlier games keep whole-game
 * charging so no past result moves. Swaps are time-aware throughout, as in
 * attribution.ts. See DEFENDER_RATE_PRD.md.
 */

import { teamAtMoment, type Side, type SwapLike, type TimedGoalLike } from './attribution';
import { goalValue } from './goals';

export const ON_PITCH_FROM = new Date(2026, 11, 1);
export const DEFAULT_MINUTES = 90;
const MIN_MINUTES = 60;
const MAX_MINUTES = 120;
const MAX_BREAK = 30;

export interface PitchGame {
  createdAt: Date;
  startedAt?: Date | null;
  teamAssignments: Record<string, Side>;
  teamChanges?: SwapLike[] | null;
  goals: TimedGoalLike[];
  gameEvents?: { type: string; timestamp?: string | Date | null }[] | null;
}

export interface PitchLine { minutes: number; ga: number; gf: number }

const ms = (v: string | Date) => new Date(v).getTime();
const eventAt = (g: PitchGame, type: string) => {
  const e = (g.gameEvents ?? []).find(x => x.type === type && x.timestamp);
  return e ? ms(e.timestamp!) : null;
};

/** Playing length in minutes, and the playing windows when the clock is usable. */
export function playingClock(g: PitchGame): { minutes: number; windows: [number, number][] | null } {
  const start = g.startedAt ? ms(g.startedAt) : null;
  const end = eventAt(g, 'gameOver');
  const ht = eventAt(g, 'halfTime');
  const sh = eventAt(g, 'secondHalfStart');
  const brk = ht !== null && sh !== null && sh > ht && sh - ht <= MAX_BREAK * 60_000 ? [ht, sh] as const : null;
  if (start === null) return { minutes: DEFAULT_MINUTES, windows: null };
  const breakMs = brk ? brk[1] - brk[0] : 0;
  const measured = end !== null ? (end - start - breakMs) / 60_000 : NaN;
  const minutes = measured >= MIN_MINUTES && measured <= MAX_MINUTES ? measured : DEFAULT_MINUTES;
  const stop = start + breakMs + minutes * 60_000;
  const windows: [number, number][] = brk && brk[0] > start && brk[1] < stop
    ? [[start, brk[0]], [brk[1], stop]]
    : [[start, stop]];
  return { minutes, windows };
}

/** On-pitch intervals from join/leave rows. No rows = there from kickoff to the end. */
function presence(changes: SwapLike[] | null | undefined, playerId: string, from: number, to: number): [number, number][] {
  const rows = (changes ?? [])
    .filter(c => c.playerId === playerId && (c.type === 'join' || c.type === 'leave') && c.timestamp)
    .map(c => ({ type: c.type, t: ms(c.timestamp!) }))
    .sort((a, b) => a.t - b.t);
  let on = rows.length === 0 || rows[0].type !== 'join';
  let since = from;
  const out: [number, number][] = [];
  for (const r of rows) {
    if (r.type === 'join' && !on) { on = true; since = Math.max(from, r.t); }
    else if (r.type === 'leave' && on) { on = false; if (r.t > since) out.push([since, Math.min(r.t, to)]); }
  }
  if (on && to > since) out.push([since, to]);
  return out.filter(([a, b]) => b > a);
}

const overlap = (a: [number, number][], b: [number, number][]) => {
  let total = 0;
  for (const [a0, a1] of a) for (const [b0, b1] of b) total += Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
  return total;
};

export function pitchLine(g: PitchGame, playerId: string): PitchLine | null {
  const finalTeam = g.teamAssignments[playerId];
  if (!finalTeam) return null;
  const clock = playingClock(g);
  const tracked = g.createdAt >= ON_PITCH_FROM && clock.windows !== null;

  let present: [number, number][] | null = null;
  let minutes = clock.minutes;
  if (tracked) {
    const w = clock.windows!;
    present = presence(g.teamChanges, playerId, w[0][0], w[w.length - 1][1]);
    minutes = overlap(present, w) / 60_000;
  }

  let ga = 0, gf = 0;
  for (const goal of g.goals) {
    if (!goal.team) continue;
    // An undated goal counts: absent data must never improve a record.
    if (present && goal.timestamp) {
      const t = ms(goal.timestamp);
      if (!present.some(([a, b]) => t >= a && t <= b)) continue;
    }
    const side = teamAtMoment(finalTeam, g.teamChanges, playerId, goal.timestamp);
    if (!side) continue;
    if (goal.team === side) gf += goalValue(goal); else ga += goalValue(goal);
  }
  return { minutes, ga, gf };
}
