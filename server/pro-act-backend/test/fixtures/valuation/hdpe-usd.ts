import { ValuationPolicySnapshot } from '../../../src/domain/valuation/valuation.types';

/** HDPE-TRAIN finance (guide lesson 21), USD only. HD5502 at 28 t/h; Day shift 06:00–18:00 Tehran = 02:30Z–14:30Z (F8). */
export const HD5502_MARGIN_USD_PER_T = '150';
export const HD5502_DOWNGRADE_USD_PER_T = '80';
/** Extruder1 unplanned stop in the Day shift of 3 Nov: 08:00–10:00 Tehran, 2 h × 28 t/h = 56 t. */
export const EXTRUDER1_STOP = {
  start: '2026-11-03T04:30:00Z',
  end: '2026-11-03T06:30:00Z',
  seconds: '7200',
  lostT: '56',
};
export const EXTRUDER1_STOP_MARGIN_USD = '8400'; // 56 t × 150 USD/t
/** The pre-USD twin at the seeded planning rate 600,000 IRR/USD — must never surface again. */
export const EXTRUDER1_STOP_MARGIN_IRR_LEGACY = '5040000000';
export const LEGACY_IRR_PER_USD = '600000';
export const HDPE_USD_POLICY: ValuationPolicySnapshot = {
  id: 'policy-hdpe-4',
  version: 4,
  approved: true,
  defaultBasis: 'contribution_margin',
  timeBasisRule: 'exclusive',
  currencies: ['USD'],
  fxPolicy: 'none',
  independentImpactCodeIds: [],
};
