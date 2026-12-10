import { useMemo, useState } from 'react';
import type { Player, DuesFootprint } from '../api/players';

interface Props {
  player: Player;
  players: Player[];
  dues: DuesFootprint;
  onConfirm: (moveDuesTo: string) => Promise<void>;
  onCancel: () => void;
}

const money = (s: string) => `$${Number(s).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export default function MovePlayerDuesModal({ player, players, dues, onConfirm, onCancel }: Props) {
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const options = useMemo(() => {
    const others = players.filter(p => p.id !== player.id && !/^Guest\d+$/.test(p.name));
    const byName = (a: Player, b: Player) => a.name.localeCompare(b.name);
    const exact = others.filter(p => p.name.trim().toLowerCase() === player.name.trim().toLowerCase());
    return {
      exact,
      current: others.filter(p => p.onRoster && !exact.includes(p)).sort(byName),
      prior: others.filter(p => !p.onRoster && !exact.includes(p)).sort(byName),
    };
  }, [players, player]);

  const confirm = async () => {
    if (!target) return;
    setBusy(true);
    setError(null);
    try {
      await onConfirm(target);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete player');
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
      <div className="bg-surface rounded-xl shadow-modal max-w-sm w-full p-6 border border-border">
        <h3 className="text-lg font-semibold text-text-primary mb-2">{player.name} has dues on file</h3>
        <ul className="text-sm text-text-secondary mb-3 space-y-0.5">
          {dues.years.map(y => (
            <li key={y.duesYear}>
              {y.duesYear} dues: billed {money(y.amountOwed)}{y.left ? ' (left)' : ''}
            </li>
          ))}
          {dues.payments > 0 && (
            <li>
              {dues.payments} payment{dues.payments === 1 ? '' : 's'} totalling {money(dues.paidTotal)}
            </li>
          )}
        </ul>
        <p className="text-sm text-text-tertiary mb-2">
          Move them to another player before deleting. Payments always move. If that player already has a bill for the
          same year, theirs is kept.
        </p>
        <select
          value={target}
          onChange={e => setTarget(e.target.value)}
          className="w-full mb-3 px-3 py-2 rounded-lg bg-surface-hover border border-border text-text-primary"
        >
          <option value="">Move dues to…</option>
          {options.exact.length > 0 && (
            <optgroup label="Same name">
              {options.exact.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </optgroup>
          )}
          <optgroup label="Current roster">
            {options.current.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </optgroup>
          <optgroup label="Prior members">
            {options.prior.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </optgroup>
        </select>
        {error && <p className="text-sm text-error mb-3">{error}</p>}
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            disabled={busy}
            className="flex-1 px-4 py-2 border border-border-emphasis text-text-secondary rounded-xl font-medium hover:bg-surface-hover transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={confirm}
            disabled={!target || busy}
            className="flex-1 bg-red-600 text-white px-4 py-2 rounded-xl font-medium hover:bg-red-700 active:bg-red-800 transition-colors disabled:opacity-40"
          >
            {busy ? 'Deleting…' : 'Move and delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
