import { useState } from 'react';
import type { LossStatementRowView } from '@/api/v2/types/loss-statement';
import { Button } from '@/features/ux-kit/controls/button';
import { HEAD_CELL, OverflowRegion, STICKY_FIRST_CELL } from '@/features/ux-kit/data-table';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { groupByDay, rowLabel, STATEMENT_COLUMNS } from '../model/statement-page';
import { StatementRow, type RevisionPlace } from './statement-row';

export interface StatementTableProps {
  rows: LossStatementRowView[];
  /** period to expand and scroll to (`focus=` in the URL) */
  focus: string | null;
  hasMore: boolean;
  loadingMore: boolean;
  onMore: () => void;
  /** the whole window reads the same revision (server counts): the column is dropped, the card badge says it */
  showRevision: boolean;
  /** one unit chosen in the band: rows name the shift (or "Day") only */
  oneUnit: boolean;
  /** the units report in different units of measure: each figure carries its own */
  mixedUnits: boolean;
}

/** Below 1280 px the Revision badge moves under the period label and frees its column (UI review 2.1, 2.2). */
const WIDE = '(min-width: 1280px)';

/** Where each row shows its revision: its own column from 1280 px, under the period label below, nowhere when the window is uniform. */
function useRevisionPlace(showRevision: boolean): RevisionPlace {
  const wide = useMediaQuery(WIDE, true);
  if (!showRevision) return 'none';
  return wide ? 'column' : 'cell';
}

function StatementHead({ revision }: { revision: RevisionPlace }) {
  const head = cn(HEAD_CELL, 'px-2 py-1');
  return (
    // the shared header band (skill §13 rule 1, UI review 2.3), at the top of the scroll box while the rows scroll (2.4)
    <thead className="sticky top-0 z-10 bg-card shadow-[inset_0_-1px_0_var(--border)]">
      <tr>
        <th scope="col" className={cn(head, 'text-left', STICKY_FIRST_CELL)}>Period</th>
        {revision === 'column' && <th scope="col" className={cn(head, 'text-left')}>Revision</th>}
        {STATEMENT_COLUMNS.map((column) => (
          <th key={column.key} scope="col" className={cn(head, 'whitespace-nowrap text-right')}>
            {column.header}
          </th>
        ))}
      </tr>
    </thead>
  );
}

/**
 * The statement per period of the window: one row per day (per shift on shift grain, grouped under the
 * day) with the ten figures as columns; a row expands to the full statement. Keyset pages: "Show more".
 * The period column stays at the start edge while the figures scroll sideways, and the box fades at its end
 * edge while columns are out of view (UI review X5).
 */
export function StatementTable({ rows, focus, hasMore, loadingMore, onMore, showRevision, oneUnit, mixedUnits }: StatementTableProps) {
  const pref = useCalendarPreference();
  const revision = useRevisionPlace(showRevision);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set(focus ? [focus] : []));
  const toggle = (id: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const span = STATEMENT_COLUMNS.length + (revision === 'column' ? 2 : 1);
  return (
    <div className="space-y-2">
      {/* below the 56 px app header the whole box fits the screen, so its header stays in view while the rows scroll */}
      <OverflowRegion label="Per day" className="max-h-[calc(100dvh-7rem)]" testId="statement-scroll">
        <table className="w-full text-sm" data-testid="statement-table">
          <StatementHead revision={revision} />
          {groupByDay(rows).map((day) => (
            <tbody key={day.localDate} data-testid="statement-day" data-local-date={day.localDate}>
              <tr className="border-b bg-muted/40">
                <th scope="rowgroup" colSpan={span} className="px-2 py-1 text-left text-xs font-semibold">
                  <span className="sticky start-2 inline-block">{formatShortDate(day.localDate, pref)}</span>
                </th>
              </tr>
              {day.rows.map((row) => (
                <StatementRow key={row.periodId} row={row} label={rowLabel(row, oneUnit)} expanded={expanded.has(row.periodId)} focused={row.periodId === focus} onToggle={() => toggle(row.periodId)} revision={revision} mixedUnits={mixedUnits} />
              ))}
            </tbody>
          ))}
        </table>
      </OverflowRegion>
      {rows.length === 0 && <p className="text-sm text-muted-foreground">No production period starts in this window.</p>}
      {hasMore && (
        <Button type="button" variant="outline" size="sm" disabled={loadingMore} onClick={onMore} data-testid="statement-more">
          Show more
        </Button>
      )}
    </div>
  );
}
