/** The accounting grain of a production period (P4): one period per shift, or one per production day. */
export const PERIOD_GRAINS = ['shift', 'day'] as const;
export type PeriodGrain = (typeof PERIOD_GRAINS)[number];
