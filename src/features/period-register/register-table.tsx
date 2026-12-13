import { useState } from 'react';
import type { PeriodSummaryListResult } from '@/api/v2/queries/period-summaries';
import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import { withYearOutside } from '@/features/event-hub/model/list-date';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import { sharedUom } from '@/features/plan-dashboard/model/period-grid-units';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { DataTable } from '@/features/ux-kit/data-table';
import { periodName } from '@/features/ux-kit/labels';
import { ReportLookContext } from '@/features/ux-kit/report-look';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';
import { registerColumns, registerStackedColumns, type RegisterColumnOptions } from './register-columns';
import { registerRegime, type RegisterRegime } from './model/register-regime';

/** The register's own empty texts; the one Provisional marker is the card head's (the totals include drafts). */
const REGISTER_LOOK = { provisional: true, ownEmpty: true } as const;

/** The "?" (owner D4: the formula and the essential rule only). */
const REGISTER_HELP: CardHelpContent = {
  sections: [
    {
      heading: 'How the figures fit together',
      lines: ['Shortfall = Planned − Actual good', 'Shortfall = Net accounted + Tolerance adjustment + Unaccounted', 'Above tolerance = Unaccounted, Over-accounted or Conflict'],
    },
  ],
};

export interface RegisterTableProps {
  list: PeriodSummaryListResult;
  timezone: string;
  /** the Plan column's text of a row, or null when no listed period has a plan */
  planName: ((row: PeriodSummaryView) => string) | null;
  /** periods left out of the totals, units that cannot be added: one "!" (owner: one per card) */
  notices: readonly string[];
  /** the totals include drafts (current revisions): Provisional */
  provisional: boolean;
  filtered: boolean;
  onOpen: (row: PeriodSummaryView) => void;
}

/** Grain and basis every listed row shares, as labels after the title; nothing when they differ (then columns say it). */
function RegimeLabels({ regime }: { regime: RegisterRegime }) {
  const words = [regime.grain === 'Day' ? 'Per day' : regime.grain === 'Shift' ? 'Per shift' : null, regime.basis || null].filter((word): word is string => Boolean(word));
  if (words.length === 0) return null;
  return (
    <span className="inline-flex gap-1.5" data-testid="register-regime">
      {words.map((word) => (
        <StatusBadge key={word} tone="neutral">
          {word}
        </StatusBadge>
      ))}
    </span>
  );
}

function useColumnOptions(rows: readonly PeriodSummaryView[], timezone: string, planName: RegisterTableProps['planName']): RegisterColumnOptions {
  const pref = useCalendarPreference();
  const [now] = useState(() => new Date().toISOString());
  const dateOpts = { timeZone: timezone, ...pref };
  const withYear = withYearOutside(dateOpts, now);
  const shortDay = (day: string) => formatShortDate(day, pref, withYear(day));
  return {
    dateOpts,
    digits: pref.digits,
    withYear,
    uom: sharedUom(rows),
    regime: registerRegime(rows),
    planName,
    nameOf: (row) => periodName(row, shortDay),
  };
}

/**
 * The "Production periods" card (owner P02 D8): one row per period of the units and window, newest first, keyset pages
 * filled across short residual-filtered pages ("Show more"); the whole row opens the period. Its head: the formula "?",
 * one "!" for what the totals leave out, Provisional while they include drafts, and the shared grain and basis.
 */
export function RegisterTable({ list, timezone, planName, notices, provisional, filtered, onOpen }: RegisterTableProps) {
  const wide = useMediaQuery('(min-width: 640px)', true);
  const opts = useColumnOptions(list.rows, timezone, planName);
  const glyph = notices.length > 0 ? <WarnGlyph text={notices} testId="register-notices" /> : undefined;
  return (
    <ReportLookContext.Provider value={REGISTER_LOOK}>
      <ReportCard title="Production periods" testId="period-register-card" help={REGISTER_HELP} titleAside={glyph} provisional={provisional} badge={<RegimeLabels regime={opts.regime} />}>
        <DataTable
          caption="Production periods"
          columns={wide ? registerColumns(opts) : registerStackedColumns(opts)}
          rows={list.rows}
          getRowKey={(row) => row.periodId}
          pager={list.pager}
          status={list.status}
          density="compact"
          empty={{ title: 'No periods', text: filtered ? 'No production periods match these filters.' : 'No production periods in this window.' }}
          onRowClick={onOpen}
          rowLabel={(row) => `Open the period ${opts.nameOf(row)}`}
        />
      </ReportCard>
    </ReportLookContext.Provider>
  );
}
