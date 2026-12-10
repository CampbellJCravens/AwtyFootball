import { Prisma } from '@prisma/client';
import prisma from '../prisma';

export interface DuesFootprint {
  years: { duesYear: number; amountOwed: string; left: boolean }[];
  payments: number;
  paidTotal: string;
}

export const duesFootprint = async (playerId: string): Promise<DuesFootprint | null> => {
  const [entries, payments] = await Promise.all([
    prisma.duesRosterEntry.findMany({ where: { playerId }, orderBy: { duesYear: 'asc' } }),
    prisma.duesPayment.findMany({ where: { playerId } }),
  ]);
  if (entries.length === 0 && payments.length === 0) return null;
  return {
    years: entries.map(e => ({ duesYear: e.duesYear, amountOwed: e.amountOwed.toFixed(2), left: e.leftAt !== null })),
    payments: payments.length,
    paidTotal: payments.reduce((s, p) => s.plus(p.amount), new Prisma.Decimal(0)).toFixed(2),
  };
};

// Deleting a player used to leave their dues rows pointing at nobody (no FK),
// stranding payments. Payments always follow the person; a year's billing row
// moves only if the target has none for that year, otherwise the target's own
// bill stands and the deleted one's is dropped.
export const deletePlayerMovingDues = async (id: string, moveDuesTo: string | null) => {
  return prisma.$transaction(async tx => {
    const player = await tx.player.findUnique({ where: { id } });
    if (!player) return { status: 'not_found' as const };

    const [entries, paymentCount] = await Promise.all([
      tx.duesRosterEntry.findMany({ where: { playerId: id } }),
      tx.duesPayment.count({ where: { playerId: id } }),
    ]);

    if (entries.length || paymentCount) {
      if (!moveDuesTo) return { status: 'needs_target' as const };
      if (moveDuesTo === id) return { status: 'bad_target' as const, reason: 'Pick a different player to receive the dues.' };
      const target = await tx.player.findUnique({ where: { id: moveDuesTo } });
      if (!target) return { status: 'bad_target' as const, reason: 'That player no longer exists.' };
      if (/^Guest\d+$/.test(target.name)) return { status: 'bad_target' as const, reason: 'Guest slots cannot hold dues.' };

      await tx.duesPayment.updateMany({ where: { playerId: id }, data: { playerId: moveDuesTo } });
      const targetYears = new Set(
        (await tx.duesRosterEntry.findMany({ where: { playerId: moveDuesTo }, select: { duesYear: true } })).map(e => e.duesYear),
      );
      for (const e of entries) {
        if (targetYears.has(e.duesYear)) await tx.duesRosterEntry.delete({ where: { id: e.id } });
        else await tx.duesRosterEntry.update({ where: { id: e.id }, data: { playerId: moveDuesTo } });
      }
    }

    await tx.player.delete({ where: { id } });
    return { status: 'deleted' as const, movedPayments: paymentCount, movedYears: entries.length };
  });
};
