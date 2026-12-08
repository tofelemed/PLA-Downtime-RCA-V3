import { computePeriodAccounting } from '../../src/domain/accounting/period-accounting';
import { flagsOf, hdpeShift } from './support/hdpe-engine';
import {
  DRY1,
  flowInput,
  hdpeRoutes,
  POLY1,
  quantityByCause,
  upstream,
} from './support/hdpe-flow';

/**
 * P7 review I1: a buffer drains once over a continuous upstream outage, whatever its reason split or cause mix. The
 * cover is computed on the combined outage and each cause keeps only its pieces inside the starved part. DRY1 →
 * Extruder1 holds 140 t drawn at 28 t/h (5 h of cover); Extruder1 Day shift, 28 t/h, first-out. Both buffer paths:
 * no refill rate (stored routes, `buffer_refill_unknown`) and a refill rate (the simulation).
 */
const FIRST_OUT = { overlapAllocation: 'first_out' as const };

const routes = (refill: string | null) =>
  hdpeRoutes({
    dry1Ext1: {
      usableInventory: '140',
      drawRatePerHour: '28',
      refillRatePerHour: refill,
    },
  });

describe.each([null, '28'])(
  'buffer cover over a continuous outage (P7 review I1, refill %s)',
  (refill) => {
    it('a DRY1 stop 08:00–15:00 split at 09:00 into two reasons starves 13:00–15:00: 56 t, as unsplit', () => {
      const occurrenceId = 'OCC-DRY1';
      const split = computePeriodAccounting(
        hdpeShift({
          policy: FIRST_OUT,
          flow: flowInput({
            routes: routes(refill),
            stops: [
              upstream(DRY1, 'A1', '08:00', '09:00', { occurrenceId }),
              upstream(DRY1, 'A2', '09:00', '15:00', { occurrenceId }),
            ],
          }),
        }),
      );
      expect(quantityByCause(split, 'capacity')).toEqual({ A2: '56.00000000' });
      const whole = computePeriodAccounting(
        hdpeShift({
          policy: FIRST_OUT,
          flow: flowInput({
            routes: routes(refill),
            stops: [upstream(DRY1, 'A', '08:00', '15:00')],
          }),
        }),
      );
      expect(quantityByCause(whole, 'capacity')).toEqual({ A: '56.00000000' });
      expect(flagsOf(split, 'capacity').includes('buffer_refill_unknown')).toBe(
        refill === null,
      );
    });

    it('chain: POLY1 06:00–13:00 starves DRY1, DRY1 stops 09:00–15:00 → Extruder1 starves 11:00–15:00: 112 t', () => {
      const r = computePeriodAccounting(
        hdpeShift({
          policy: FIRST_OUT,
          flow: flowInput({
            routes: routes(refill),
            stops: [
              upstream(POLY1, 'Q', '06:00', '13:00'),
              upstream(DRY1, 'R', '09:00', '15:00'),
            ],
          }),
        }),
      );
      // both reach Extruder1 at 11:00 (tie: occurrence id); Q until 13:00, then R until 15:00
      expect(quantityByCause(r, 'capacity')).toEqual({
        Q: '56.00000000',
        R: '56.00000000',
      });
    });
  },
);
