import { occurrenceStarts } from '../../src/domain/accounting/occurrence-starts';
import { computePeriodAccounting } from '../../src/domain/accounting/period-accounting';
import { Dec } from '../../src/domain/actuals/decimal';
import { allocateDowntime } from '../../src/domain/kpi/downtime-allocation';
import {
  LossEvent,
  PeriodAccounting,
} from '../../src/domain/accounting/accounting.types';
import {
  AS_OF,
  DAY_WIN,
  eightDp,
  hdpeShift,
  stop,
} from './support/hdpe-engine';

function secondsByOccurrence(
  events: readonly LossEvent[],
  parts: ReadonlyArray<{ event: LossEvent; seconds: Dec }>,
): Record<string, number> {
  const totals: Record<string, number> = Object.fromEntries(
    events.map((e) => [e.occurrenceId, 0]),
  );
  for (const part of parts)
    totals[part.event.occurrenceId] += part.seconds.toNumber();
  return totals;
}

function lineQuantityByOccurrence(
  result: PeriodAccounting,
  ledger: 'plan' | 'capacity',
  kind: string,
): Record<string, string> {
  const totals = new Map<string, Dec>();
  for (const line of result.lines) {
    if (line.ledger !== ledger || line.kind !== kind || !line.cause) continue;
    const id = line.cause.occurrenceId;
    totals.set(id, (totals.get(id) ?? new Dec(0)).plus(line.quantity));
  }
  return Object.fromEntries([...totals].map(([id, q]) => [id, eightDp(q)]));
}

/** P5 5.11 (D01): first-out ranks occurrences by the occurrence's start, not the active piece's. */
describe('first-out by occurrence start (5.11, D01)', () => {
  const events = [
    stop('A1', '08:40', '09:00', { occurrenceId: 'oA' }),
    stop('A2', '09:00', '09:40', { occurrenceId: 'oA' }),
    stop('B', '08:50', '09:20'),
  ];
  const input = hdpeShift({
    events,
    policy: { overlapAllocation: 'first_out' },
  });

  it('the split stop keeps its allocation: oA 3600 s / 28 t, oB 0 (before: 2400 s / 1200 s)', () => {
    const parts = allocateDowntime(events, DAY_WIN, AS_OF, {
      rule: 'first_out',
      starts: occurrenceStarts(input),
    });
    expect(secondsByOccurrence(events, parts)).toEqual({ oA: 3600, B: 0 });
    expect(
      lineQuantityByOccurrence(
        computePeriodAccounting(input),
        'plan',
        'availability',
      ),
    ).toEqual({ oA: '28.00000000' });
  });
});
