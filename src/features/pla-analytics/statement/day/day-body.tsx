import { useLocation } from 'react-router-dom';
import type { LossStatementPage } from '@/api/v2/queries/loss-statement';
import type { LossStatementRowView } from '@/api/v2/types/loss-statement';
import { periodPath } from '@/features/plan-dashboard/model/period-navigation';
import { sharedValueOf } from '@/features/ux-kit/data-table';
import { useScrollToHash } from '@/features/ux-kit/use-scroll-to-hash';
import type { AnalyticsScope } from '../../model/analytics-scope';
import { isMixedUnits, sharedUom } from '../../model/statement-day';
import { statementDrills } from '../../model/statement-drills';
import { StatementNotes } from '../statement-notes';
import { StatementSummary } from '../statement-summary';
import { DayPeriodsCard } from './day-periods-card';
import { orderByUnit } from './unit-groups';

export interface DayBodyProps {
  first: LossStatementPage;
  periods: LossStatementRowView[];
  /** the statement's scope narrowed to this day's window */
  scope: AnalyticsScope;
  /** the day is one period with a statement: the day's statement is that period's, so no by-period card */
  single: LossStatementRowView | null;
}

/**
 * The day's accounting (owner 13 Dec 2026, round 2: a bento with no empty area): the KPI strip, then the day's statement
 * and its losses by kind stacked left with — when the day has more than one period — the statement of each period
 * right; a one-period day keeps statement | losses by kind and opens its period from the header.
 */
export function DayBody({ first, periods, scope, single }: DayBodyProps) {
  const location = useLocation();
  useScrollToHash(true);
  const rowsTo = single ? periodPath(single.planId, single.periodId) : { pathname: location.pathname, search: location.search, hash: '#periods' };
  const oneUnit = scope.unitIds.length === 1 || sharedValueOf(periods, (period) => period.unitId) !== undefined;
  const byPeriod = !single && periods.length > 0;
  return (
    <div className="space-y-4" data-testid="statement-day-page">
      <StatementSummary
        statement={first.data.total}
        drills={statementDrills(scope, rowsTo)}
        notes={<StatementNotes first={first} />}
        emptyText="No complete period to state on this day."
        extra={byPeriod ? { card: <DayPeriodsCard periods={orderByUnit(periods)} oneUnit={oneUnit} mixedUnits={isMixedUnits(first)} uom={sharedUom(first, periods)} />, place: 'beside' } : undefined}
      />
      {periods.length === 0 && <p className="text-[13px] text-muted-foreground">No production period starts on this day.</p>}
    </div>
  );
}
