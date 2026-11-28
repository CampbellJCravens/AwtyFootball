# Top Defender: measure defending, not attendance — PRD v1.0 (2026-11-28)

Status: BUILT. Owner decisions 2026-11-28: (1) Dec 2026 onward, past months
untouched; (2) floor = half the period's games, min 2; (3) no advance notice to
Campbell. Seasons switch whole: 2026 yearly keeps the old rule, 2027 uses the rate.

Verified: `npm test` (16 defender assertions); local backend vs live API
byte-identical for Mar/Oct/Nov 2026 monthly, 2026 yearly and an award history;
with the gate temporarily moved to Nov 2026 the route returned Halvorsen, Ganix,
Shannon, Rasch (1.00 GA/g) and 2026 yearly Tojuola (2.22) — matching rule C.
Rate-mode UI not browser-smoked: no December data yet.

## Problem

Top Defender ranks `3 × games − goals allowed` (min 2 games). Each game adds 3,
and the club averages 2.86 goals allowed per player-game (2026), so the score
is mostly *how many games you played*, lightly adjusted by how many your team
conceded. November 2026: McCright and Ariyo (4 GA in 3 games, 1.33/game) beat
four players who conceded 2 in 2 (1.00/game) purely by playing one more game.

## What the data says (simulated on live `/api/games`, swap-weighted GA)

The simulator reproduces the live winner for all 12 months (Dec 2025 – Nov 2026),
so the numbers below are what the site would show.

| Rule | Months whose winner changes |
|---|---|
| A. Current `3G − GA` | — |
| B. GA/game, min 2 games | 6 / 12 |
| C. GA/game, min = half the month's games (≥ 2) | 6 / 12 |
| D. Shrunk GA/game (2 phantom average games) | 6 / 12, same winners as B |
| E. Goals allowed *below the month's average* `G × avg − GA` | 2 / 12 — almost identical to A |

E is the "obvious fix the constant" idea; because 3 ≈ the average, it changes
nothing material. The real choice is **volume (total) vs rate (per game)**.
Only a rate rule measures defending.

Months that change under C: Feb (Ramos, Suarez → Fahim, Arizpe), Mar (Aldo,
Garcia, McCright → Aldo), Jun (Cravens → Silva), Sep (Suarez → Peresich, Casar),
Oct (Lammers → Shannon), Nov (McCright, Ariyo → Halvorsen, Ganix, Shannon, Rasch).

Yearly 2026 (43 games): current → Suarez / Tojuola tie (2.57 and 2.22 GA/g).
Rate with floor = half the year's games (22) → Tojuola 2.22/g. Floor 4 (the
PPG/Win% floor) → Mbaezue-Daniel / Hebert / Deno at 2.00 on 4–12 games.

## Honest limits (not fixed by any formula here)

- Goals allowed is a **team** number shared by ~8 players, with no positions.
  The award measures "your side conceded least", not individual defending.
  Random team draws make it fairer over a year, but over 3–5 games a month it
  is mostly teammate luck. A rate rule is *more* sensitive to that than today's.
- Real individual defending needs per-player defensive events (tackles,
  blocks, saves) or positions captured during games. Out of scope.

## Success criteria

1. Monthly and yearly Top Defender rank by goals allowed per game (lower wins).
2. Eligibility floor: at least half the period's games (min 2). Ties → more
   games played; still tied → co-winners, as today.
3. All four computation sites agree (monthly award, monthly leaderboard,
   yearly leaderboard/marquee, player award history), so a profile trophy and
   the Home tab never disagree.
4. Home tab copy and formula modal show `GA per game` (e.g. "1.00 GA/game · 2 GP").
5. `npm test` gains assertions: Nov 2026 fixture → the four 2/2 players;
   floor excludes a 1-game player; games tiebreak.

## Scope

In: `backend/src/routes/stats.ts` (lines ~562, 747, 837, 1054 + `getTopIds`
needs a lower-is-better path), `frontend/src/components/HomeTab.tsx`
(statLabel, leaderboard unit, formula modal), `frontend/src/api/stats.ts`
(value becomes a decimal), one assertions script.

Out: positions or defensive events; changing GA attribution (swap weighting
stays as in SWAP_ATTRIBUTION_PRD); any other award.

## Constraints

- AFC is shared with Campbell — this changes his June 2026 award and others'.
- Deploy on Render; NEVER deploy while a game is being scored.
- `value` is currently an integer everywhere; a 2-decimal float must not
  break PlayerProfile trophy rendering.

## Plan (after sign-off)

1. Shared helper `defenderRank(stats, periodGames)` used at all four sites.
2. Frontend copy + modal.
3. Assertions; re-run the simulator to confirm C's table above.
4. Branch, PR, owner merges; deploy outside game time.

## Open questions (owner) — answered, see Status

1. **Retroactive or from December 2026 forward?** Retroactive strips 9 people's
   past trophies (incl. Campbell's, Manny's two, and two of the owner's) and
   hands them to others. Forward-only is a date gate like `hasSportsmanshipData`.
2. **Floor:** half the period's games (recommended) or a flat 2?
3. **Tell Campbell first?** He co-owns the club app and loses a trophy.
