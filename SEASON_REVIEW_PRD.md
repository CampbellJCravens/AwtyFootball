# 2026 Season Review (interactive page) PRD

Status: v1.0, signed off and built 2026-12-25 on `feat/season-review`. Private review copy published; not deployed.

## Problem
The yearly report is a static PNG: top-5 lists and award tiles. It cannot tell
the story of a season, and most of the 57 members who played never appear on it.

## Success criteria
- One link, dropped in the WhatsApp group, opens on a phone with no login.
- Any member finds their own season in two taps.
- Every award and total matches the app's yearly report exactly.
- Looks like the app: same greens, gold, Inter, crest.

## Scope: in
1. **Opening:** the animated crest (`afc-intro.mp4`, 5 s, muted, tap to skip),
   then the season in one line and four numbers. Reduced motion gets the still crest.
2. **Awards:** Player of the Year, Golden Boot, Playmaker, Iron Man, Highlander,
   Top Defender, Sportsman, Best Duo, Best Trio. Ties show everyone.
3. **Key games:** 6 to 8 games, tap for a goal-by-goal replay of the score.
4. **The season, week by week:** every game as a bar (goals, margin), filter by month.
5. **Find your season:** pick a name, get a personal card: games, record, goals,
   assists, best game, longest run, top partner, rank.
6. **Points race:** cumulative points through the year, top 8 plus the picked player.
7. **Banter corner:** Lack of Stamina, Fashionably Late, own goals (see Q2).

## Scope: out
Voting or comments, dues, phone numbers, RSVP and no-show data, guest names,
any app or database change, auto-posting to WhatsApp, 2025 comparison (3 games on record).

## Constraints
- Stats come from running the existing `/api/stats/yearly` code against the weekly
  backup. No second copy of the rules, no load on Neon.
- Two games (30 May, 6 June) have attendance but no scores or teams. Owner
  2026-12-25: disregard them entirely, with no note on the page.
- Deleted guest slots are still in old line-ups; join to Player, never count raw ids.
- Clock-based stats exist only for some games; kick-off times only since 15 August.
- Photos: 30 of the 57 have one. The rest get initials. Resize all of them (one is 9.7 MB).

## Plan
1. Build script: backup in, one trimmed data file out. Check it against `/yearly`.
2. Page, tested on the NUC at phone and desktop widths.
3. Publish privately. Owner reviews.
4. Re-run after the last 2026 game, republish to the same link, owner shares it.

## Decisions (owner, 2026-12-25)
1. Lives in the app at `/season-2026/`, a static page outside the password gate,
   since most members have no Claude account. First name plus last initial, photos kept.
   Two photos that include children are replaced by initials (`NO_PHOTO` in the script).
2. Banter awards are in.
3. Added on request: noindex tag, Players of the Month, and Share my card (canvas picture;
   share/save only on the live site, preview only in the review copy).
   December settles itself once no Saturday is left in the year.

## Refresh after a game
`cd backend && node scripts/season-review.cjs` reads the newest `~/afc-backups` export
(Saturdays 14:00). It stops if a total disagrees with `/yearly` or a key game's score
changed. Lines about Lammy, Manny and August in `index.html` are written by hand: reread them.
