import type { To } from 'react-router-dom';
import type { LossStatementView } from '@/api/v2/types/loss-statement';
import { scopeToParams, type AnalyticsScope } from './analytics-scope';
import { dispositionsLink, lossEventsLink, reconciliationLink } from './links';

/** Where the statement's figures lead (pla-sme U D1: every KPI and bar opens its rows, with the same scope). */
export interface StatementDrills {
  /** Planned, Actual good, Production shortfall: the rows that hold them (per day, or the day's periods) */
  rows: To;
  /** Net accounted loss: the Loss breakdown of the same scope */
  net: To;
  /** Unaccounted loss: the periods with unaccounted or over-accounted loss */
  unaccounted: To;
  /** the loss kinds with a list of their own */
  kinds: Partial<Record<keyof LossStatementView, To>>;
}

/** Loss breakdown (its loss tree) with the same scope. */
function lossBreakdownLink(scope: AnalyticsScope): To {
  const params = scopeToParams(scope);
  params.delete('tab');
  return { pathname: '/pla-analytics/losses', search: `?${params.toString()}` };
}

/** The drills of a statement of `scope`; `rows` is where its planned and actual figures are listed. */
export function statementDrills(scope: AnalyticsScope, rows: To): StatementDrills {
  return {
    rows,
    net: lossBreakdownLink(scope),
    unaccounted: reconciliationLink(scope),
    kinds: {
      availability: lossEventsLink(scope, { eventOee: 'availability' }),
      performance: lossEventsLink(scope, { eventOee: 'performance' }),
      quality: dispositionsLink(scope),
    },
  };
}
