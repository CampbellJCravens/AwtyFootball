import { ReactNode, useMemo, useState } from 'react';
import type { Game } from '../api/games';

interface MonthGroup { key: string; label: string; games: Game[] }
interface YearGroup { year: number; months: MonthGroup[]; count: number }

function groupGames(games: Game[]): YearGroup[] {
  const sorted = [...games].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const years: YearGroup[] = [];
  for (const g of sorted) {
    const d = new Date(g.createdAt);
    const year = d.getFullYear();
    const key = `${year}-${d.getMonth()}`;
    let y = years[years.length - 1];
    if (!y || y.year !== year) {
      y = { year, months: [], count: 0 };
      years.push(y);
    }
    let m = y.months[y.months.length - 1];
    if (!m || m.key !== key) {
      m = { key, label: d.toLocaleDateString('en-US', { month: 'long' }), games: [] };
      y.months.push(m);
    }
    m.games.push(g);
    y.count++;
  }
  return years;
}

const plural = (n: number) => `${n} game${n === 1 ? '' : 's'}`;

function Chevron({ open }: { open: boolean }) {
  return (
    <svg className={`w-4 h-4 text-text-secondary transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
    </svg>
  );
}

export default function GamesFeedGroups({ games, renderGame }: { games: Game[]; renderGame: (g: Game) => ReactNode }) {
  const years = useMemo(() => groupGames(games), [games]);
  const [toggled, setToggled] = useState<Set<string>>(new Set());

  const defaultOpen = new Set<string>();
  if (years[0]) {
    defaultOpen.add(`y${years[0].year}`);
    defaultOpen.add(`m${years[0].months[0].key}`);
  }
  const isOpen = (id: string) => defaultOpen.has(id) !== toggled.has(id);
  const toggle = (id: string) =>
    setToggled((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  return (
    <>
      {years.map((y) => {
        const yOpen = isOpen(`y${y.year}`);
        return (
          <section key={y.year} className="mb-3">
            <button
              onClick={() => toggle(`y${y.year}`)}
              aria-expanded={yOpen}
              className="sticky top-0 z-10 w-full flex items-center justify-between px-3 py-2 mb-2 rounded-lg bg-surface-hover border-b border-gold/40"
            >
              <span className="text-text-primary font-bold">{y.year} season</span>
              <span className="flex items-center gap-2 text-text-tertiary text-xs">
                {plural(y.count)}
                <Chevron open={yOpen} />
              </span>
            </button>
            {yOpen && y.months.map((m) => {
              const mOpen = isOpen(`m${m.key}`);
              return (
                <div key={m.key} className="mb-1">
                  <button
                    onClick={() => toggle(`m${m.key}`)}
                    aria-expanded={mOpen}
                    className="w-full flex items-center justify-between px-3 py-2 mb-2 text-left"
                  >
                    <span className="text-text-secondary text-xs font-semibold tracking-widest uppercase">{m.label}</span>
                    <span className="flex items-center gap-2 text-text-tertiary text-xs">
                      {plural(m.games.length)}
                      <Chevron open={mOpen} />
                    </span>
                  </button>
                  {mOpen && m.games.map(renderGame)}
                </div>
              );
            })}
          </section>
        );
      })}
    </>
  );
}
