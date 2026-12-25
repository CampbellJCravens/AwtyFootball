import { useState } from 'react';
import { PlayerPercentiles } from '../api/stats';
import PercentileSpider from './PercentileSpider';
import { ordinal, formatMetric } from '../utils/percentiles';

/**
 * Where this player sits against everyone with enough games.
 *
 * Spider by default, bars one tap away. Shown on every profile since 2026-12-25;
 * `name` is set when the reader is looking at someone else's.
 *
 * Design notes worth keeping:
 * - ONE accent for every bar, never red-for-low. Position already encodes
 *   magnitude; colouring someone's own stats red adds a value judgement the
 *   data does not support, on the one page they cannot avoid looking at.
 * - The value is printed, not hovered. This is a phone-first app and a tooltip
 *   you have to press for is a tooltip nobody reads.
 * - Cohort size is shown per bar. Sportsmanship is currently ranked against
 *   seven players, and a percentile out of seven should say so.
 * - The 50% tick is the cohort median by construction — on a percentile scale
 *   the median IS the 50th — so it is an honest reference line, not decoration.
 */

function Bar({ percentile }: { percentile: number }) {
  return (
    <div className="relative h-2 rounded-full bg-surface-raised overflow-hidden" aria-hidden>
      <div
        className="absolute inset-y-0 left-0 rounded-full bg-gold"
        style={{ width: `${Math.max(percentile, 2)}%` }}
      />
      {/* Cohort median. On a percentile scale this is exactly the 50th. */}
      <div className="absolute inset-y-0 w-px bg-text-tertiary/60" style={{ left: '50%' }} />
    </div>
  );
}

export default function PercentileBars({ data, name }: { data: PlayerPercentiles; name?: string }) {
  const [open, setOpen] = useState(true);
  const [view, setView] = useState<'spider' | 'bars'>('spider');
  if (!data) return null;
  const title = name ? `How ${name} compares` : 'How you compare';

  if (!data.qualified) {
    const most = Math.max(0, ...data.metrics.map(m => m.games));
    return (
      <div className="border border-border rounded-xl bg-surface/40 p-3">
        <h3 className="text-sm font-bold text-text-primary">{title}</h3>
        <p className="text-[11px] text-text-tertiary mt-1 leading-relaxed">
          Unlocks at {data.minGames} games — enough for the numbers to mean something.
          {most > 0 && ` ${name ? `${name} is` : "You're"} at ${most}.`}
        </p>
      </div>
    );
  }

  const ranked = data.metrics.filter(m => m.qualified).length;
  // Two points make a line, not a shape.
  const canSpider = ranked >= 3;
  const showSpider = canSpider && view === 'spider';

  return (
    <div className="border border-border rounded-xl bg-surface/40 overflow-hidden">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left"
        aria-expanded={open}
      >
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-text-primary">{title}</h3>
          <p className="text-[11px] text-text-tertiary mt-0.5">
            {ranked} of {data.metrics.length} ranked · against everyone with {data.minGames}+ games
          </p>
        </div>
        <svg
          className={`w-4 h-4 text-text-tertiary shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
      <div className="px-3 pb-3">
      {canSpider && (
        <div className="flex justify-end mb-2">
          <div className="inline-flex rounded-lg border border-border overflow-hidden text-xs">
            {(['spider', 'bars'] as const).map(v => (
              <button
                key={v}
                className={`px-4 py-2 font-semibold transition-colors ${view === v ? 'bg-gold text-text-on-accent' : 'bg-surface text-text-secondary hover:bg-surface-hover'}`}
                aria-pressed={view === v}
                onClick={() => setView(v)}
              >
                {v === 'spider' ? 'Spider' : 'Bars'}
              </button>
            ))}
          </div>
        </div>
      )}
      {showSpider ? <PercentileSpider key={data.playerId} data={data} /> : (
      <>
      <p className="text-[11px] text-text-tertiary mb-3">The line on each bar is the club median.</p>
      <div className="space-y-3">
        {data.metrics.map(m => (
          <div key={m.id}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-text-primary">{m.label}</span>
              {m.qualified ? (
                <span className="text-xs font-bold text-gold tabular-nums">{ordinal(m.percentile!)}</span>
              ) : (
                <span className="text-[10px] text-text-tertiary">
                  {m.games} of {data.minGames} games
                </span>
              )}
            </div>

            <div className="mt-1">
              {m.qualified
                ? <Bar percentile={m.percentile!} />
                : <div className="h-2 rounded-full bg-surface-raised" aria-hidden />}
            </div>

            <p className="text-[10px] text-text-tertiary mt-1">
              {m.qualified ? (
                <>
                  {formatMetric(m, m.value!)} {m.unit}
                  {m.cohortMedian !== null && <> · median {formatMetric(m, m.cohortMedian)}</>}
                  {' · vs '}{m.cohortSize} player{m.cohortSize === 1 ? '' : 's'}
                </>
              ) : (
                'Not enough games on record for this one yet.'
              )}
            </p>
          </div>
        ))}
      </div>
      </>
      )}
      </div>
      )}
    </div>
  );
}
