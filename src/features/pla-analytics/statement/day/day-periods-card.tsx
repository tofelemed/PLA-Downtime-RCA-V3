import { Link } from 'react-router-dom';
import type { LossStatementRowView } from '@/api/v2/types/loss-statement';
import { periodPath } from '@/features/plan-dashboard/model/period-navigation';
import { buttonVariants } from '@/features/ux-kit/controls/button-variants';
import { HEAD_CELL, OverflowRegion, STICKY_FIRST_CELL } from '@/features/ux-kit/data-table';
import { cn } from '@/lib/utils';
import { ReportCard } from '../../components/report-card';
import { periodMatrixRows, RULED_KEYS, type PeriodMatrixRow } from '../../model/statement-day';
import { RevisionBadge } from '../revision-badge';
import { shiftText } from '../statement-day-columns';
import { StatementFigure } from '../statement-figure';
import { unitGroups } from './unit-groups';

type Period = LossStatementRowView;

export interface DayPeriodsCardProps {
  periods: readonly Period[];
  /** one unit is chosen, or every period is of one unit: no unit heading row */
  oneUnit: boolean;
  /** the periods report in different units of measure: each figure carries its own */
  mixedUnits: boolean;
  uom: string | null;
}

const CELL = 'whitespace-nowrap px-3 py-1.5';

function UnitHeadRow({ periods }: { periods: readonly Period[] }) {
  return (
    <tr>
      <th scope="col" className={cn(HEAD_CELL, CELL, STICKY_FIRST_CELL, 'text-left')}>
        Unit
      </th>
      {unitGroups(periods).map((group) => (
        <th key={group.unitId} scope="colgroup" colSpan={group.count} className={cn(HEAD_CELL, CELL, 'text-right normal-case')}>
          {group.name}
        </th>
      ))}
    </tr>
  );
}

function ShiftHeadRow({ periods }: { periods: readonly Period[] }) {
  return (
    <tr>
      <th scope="col" className={cn(HEAD_CELL, CELL, STICKY_FIRST_CELL, 'text-left')}>
        Shift
      </th>
      {periods.map((period) => (
        <th key={period.periodId} scope="col" className={cn(HEAD_CELL, CELL, 'text-right')}>
          {shiftText(period)}
        </th>
      ))}
    </tr>
  );
}

function FigureRow({ row, periods, mixedUnits }: { row: PeriodMatrixRow; periods: readonly Period[]; mixedUnits: boolean }) {
  return (
    <tr className={cn('border-b', RULED_KEYS.has(row.key) && 'border-t border-t-border-strong', row.total && 'font-semibold')} data-testid="day-period-row" data-key={row.key}>
      <th scope="row" className={cn(CELL, STICKY_FIRST_CELL, 'text-left', row.total ? 'font-semibold' : 'font-normal')}>
        {row.label}
      </th>
      {periods.map((period) => {
        const value = period.statement ? (period.statement[row.key] as string | null) : null;
        return (
          <td key={period.periodId} className={cn(CELL, 'text-right')} data-value={value ?? ''}>
            <StatementFigure value={value} negative={row.negative} uom={mixedUnits ? period.statement?.uom : null} />
          </td>
        );
      })}
    </tr>
  );
}

function RevisionRow({ periods }: { periods: readonly Period[] }) {
  return (
    <tr className="border-b">
      <th scope="row" className={cn(CELL, STICKY_FIRST_CELL, 'text-left font-normal')}>
        Revision
      </th>
      {periods.map((period) => (
        <td key={period.periodId} className={cn(CELL, 'text-right')}>
          <RevisionBadge state={period.revisionState} />
        </td>
      ))}
    </tr>
  );
}

function OpenRow({ periods }: { periods: readonly Period[] }) {
  return (
    <tr>
      <th scope="row" className={cn(CELL, STICKY_FIRST_CELL, 'text-left font-normal')}>
        <span className="sr-only">Period page</span>
      </th>
      {periods.map((period) => (
        <td key={period.periodId} className={cn(CELL, 'text-right')}>
          <Link to={periodPath(period.planId, period.periodId)} className={buttonVariants({ variant: 'secondary', size: 'sm' })} data-testid="day-period-open" aria-label={`Open the period ${shiftText(period)}${period.unitName ? ` of ${period.unitName}` : ''}`}>
            Open period
          </Link>
        </td>
      ))}
    </tr>
  );
}

/**
 * The day's statement by period (owner 13 Dec 2026, the day sub page): one column per period — the unit over its
 * shifts — and the statement's rows in the owner's order, each period's figures as sent; its revision as a badge and a
 * button to its period page. Columns scroll sideways under the sticky row names.
 */
export function DayPeriodsCard({ periods, oneUnit, mixedUnits, uom }: DayPeriodsCardProps) {
  return (
    <ReportCard title={uom ? `By period · ${uom}` : 'By period'} id="periods" testId="day-periods">
      <OverflowRegion label="By period">
        <table className="w-full text-[13px]" data-testid="day-periods-table">
          <thead className="shadow-[inset_0_-1px_0_var(--border)]">
            {!oneUnit && <UnitHeadRow periods={periods} />}
            <ShiftHeadRow periods={periods} />
          </thead>
          <tbody>
            <RevisionRow periods={periods} />
            {periodMatrixRows(periods).map((row) => (
              <FigureRow key={row.key} row={row} periods={periods} mixedUnits={mixedUnits} />
            ))}
            <OpenRow periods={periods} />
          </tbody>
        </table>
      </OverflowRegion>
    </ReportCard>
  );
}
