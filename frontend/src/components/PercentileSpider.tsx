import { useState } from 'react';
import { PercentileMetric, PlayerPercentiles } from '../api/stats';
import { ordinal, formatMetric } from '../utils/percentiles';

// Fixed so every player's shape is comparable: attack top right, defence top left.
const ORDER = ['scoring', 'creating', 'winning', 'availability', 'sportsmanship', 'defence'];
const CX = 194;
const CY = 152;
const R = 94;

const at = (axis: number, axes: number, radius: number) => {
  const angle = -Math.PI / 2 + (axis * 2 * Math.PI) / axes;
  return { x: CX + radius * Math.cos(angle), y: CY + radius * Math.sin(angle) };
};

const toPoints = (pts: { x: number; y: number }[]) => pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

export default function PercentileSpider({ data }: { data: PlayerPercentiles }) {
  const metrics = ORDER.map(id => data.metrics.find(m => m.id === id)).filter((m): m is PercentileMetric => !!m);
  const best = metrics.reduce((b, m, i) => ((m.percentile ?? -1) > (metrics[b].percentile ?? -1) ? i : b), 0);
  const [selected, setSelected] = useState(best);

  const n = metrics.length;
  const ring = (radius: number) => toPoints(metrics.map((_, i) => at(i, n, radius)));
  // An unranked metric has no point, so it can never read as a zero.
  const vertices = metrics.flatMap((m, i) => (m.qualified ? [at(i, n, (m.percentile! / 100) * R)] : []));
  const current = metrics[selected];

  return (
    <div>
      <svg viewBox="0 0 350 306" className="block w-full max-w-md mx-auto" role="group" aria-label="Percentile on each measure">
        {[0.25, 0.75, 1].map(f => (
          <polygon key={f} points={ring(R * f)} fill="none" stroke="var(--color-border-emphasis)" />
        ))}
        {metrics.map((m, i) => {
          const end = at(i, n, R);
          return <line key={m.id} x1={CX} y1={CY} x2={end.x} y2={end.y} stroke="var(--color-border-default)" />;
        })}
        <polygon points={toPoints(vertices)} fill="var(--color-gold)" fillOpacity={0.3} stroke="var(--color-gold)" strokeWidth={2.5} strokeLinejoin="round" />
        <polygon points={ring(R / 2)} fill="none" stroke="var(--color-text-primary)" strokeOpacity={0.75} strokeWidth={1.5} strokeDasharray="4 4" />
        {vertices.map((v, i) => (
          <circle key={i} cx={v.x} cy={v.y} r={4.5} fill="var(--color-gold)" stroke="var(--color-bg-surface)" strokeWidth={2} />
        ))}
        {metrics.map((m, i) => {
          const p = at(i, n, R + 14);
          const middle = i === 0 || i === n / 2;
          const right = i < n / 2;
          const anchor = middle ? 'middle' : right ? 'start' : 'end';
          const y = i === 0 ? p.y - 18 : middle ? p.y + 12 : p.y - 2;
          const dot = m.qualified ? at(i, n, (m.percentile! / 100) * R) : null;
          return (
            <g
              key={m.id}
              role="button"
              tabIndex={0}
              aria-pressed={i === selected}
              aria-label={`${m.label}, ${m.qualified ? `${ordinal(m.percentile!)} percentile` : 'not ranked yet'}`}
              className="cursor-pointer focus:outline-none focus-visible:underline"
              onClick={() => setSelected(i)}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelected(i);
                }
              }}
            >
              {i === selected && dot && <circle cx={dot.x} cy={dot.y} r={9} fill="none" stroke="var(--color-text-primary)" strokeWidth={2} />}
              <rect x={middle ? p.x - 60 : right ? p.x - 6 : p.x - 104} y={y - 18} width={middle ? 120 : right ? 70 : 110} height={44} fill="transparent" />
              <text x={p.x} y={y} textAnchor={anchor} fontSize={13} fontWeight={600} fill="var(--color-text-primary)">{m.label}</text>
              <text x={p.x} y={y + 17} textAnchor={anchor} fontSize={m.qualified ? 15 : 12} fontWeight={m.qualified ? 800 : 500} fill={m.qualified ? 'var(--color-gold)' : 'var(--color-text-tertiary)'}>
                {m.qualified ? ordinal(m.percentile!) : 'Not yet'}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="bg-surface rounded-lg px-3 py-2.5 text-xs text-text-secondary leading-relaxed" aria-live="polite">
        {current.qualified ? (
          <>
            <span className="font-bold text-text-primary">{current.label}, {ordinal(current.percentile!)} percentile.</span>{' '}
            {formatMetric(current, current.value!)} {current.unit}.
            {current.cohortMedian !== null && <> Club median {formatMetric(current, current.cohortMedian)}</>}, out of {current.cohortSize} player{current.cohortSize === 1 ? '' : 's'}.
          </>
        ) : (
          <>
            <span className="font-bold text-text-primary">{current.label}.</span> {current.games} of {data.minGames} games so far, not enough to rank yet.
          </>
        )}
      </p>
      <p className="text-[11px] text-text-tertiary mt-2">Further out is better. The dashed ring is the club median. Tap a label for its numbers.</p>
    </div>
  );
}
