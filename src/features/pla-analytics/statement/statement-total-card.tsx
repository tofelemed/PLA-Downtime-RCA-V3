import { useLocation } from 'react-router-dom';
import type { LossStatementPage } from '@/api/v2/queries/loss-statement';
import type { LossStatementReportView } from '@/api/v2/types/loss-statement';
import { StatementMarker } from '@/features/plan-dashboard/components/loss-accounting-statement';
import { WarningNote } from '@/features/ux-kit/report-look';
import { plural } from '@/features/ux-kit/format/plural';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { formatShortDateTime, useCalendarPreference } from '@/lib/dates';
import { ReportCard } from '../components/report-card';
import { ScopePlantTotalNote } from '../components/scope-plant-total-note';
import type { AnalyticsScope } from '../model/analytics-scope';
import { dispositionsLink, lossEventsLink, reconciliationLink } from '../model/links';
import { statementTotalHelp } from '../model/statement-help';
import { basisSection, DECLARED_SECTION, TOTAL_LEADS } from '../model/statement-page-help';
import { StatementTotal, type TotalDrills } from './statement-total';

/** Where the Total's figures lead (owner D11-1), with the page's own scope; "Per day ↓" is the card below (UI review 2.7). */
function useTotalDrills(scope: AnalyticsScope): TotalDrills {
  const location = useLocation();
  const perDay = { to: { pathname: location.pathname, search: location.search, hash: '#per-day' }, label: 'Per day', inPage: true };
  return {
    planned: perDay,
    actual: perDay,
    shortfall: perDay,
    availability: { to: lossEventsLink(scope, { eventOee: 'availability' }), label: 'Loss events of equipment downtime' },
    performance: { to: lossEventsLink(scope, { eventOee: 'performance' }), label: 'Loss events of reduced throughput' },
    quality: { to: dispositionsLink(scope), label: 'Periods with their lot dispositions' },
    unaccounted: { to: reconciliationLink(scope), label: 'Reconciliation' },
  };
}

function TotalNotes({ first }: { first: LossStatementPage }) {
  const { incomplete } = first.data;
  const mixed = first.dataQuality.notes?.includes('uom_mixed') ?? false;
  return (
    <>
      {incomplete !== null && incomplete > 0 && (
        <WarningNote lead="Totals are incomplete:" testId="statement-incomplete">
          {plural(incomplete, 'period', 'periods')} not in the total (no approved revision in this selection, or no calculation, target or actuals yet).
        </WarningNote>
      )}
      {mixed && (
        <WarningNote lead="No total:" testId="statement-mixed-units">
          the selected units report in different units of measure; see each period below.
        </WarningNote>
      )}
    </>
  );
}

export interface StatementTotalCardProps {
  scope: AnalyticsScope;
  first: LossStatementPage;
  /** every period of the window is declared (pla-sme §3.2) */
  declared: boolean;
  timeZone: string;
}

/**
 * The statement's Total card (owner D8 Option A, D10, D11): one Approved / Provisional badge from the server's
 * total, one help button, the incomplete or mixed-unit note under the header, then the tiles, the losses by kind
 * and gross − recovery = net, each figure leading to its rows.
 */
export function StatementTotalCard({ scope, first, declared, timeZone }: StatementTotalCardProps) {
  const numbers = useNumberFormat();
  const pref = useCalendarPreference();
  const drills = useTotalDrills(scope);
  const total: LossStatementReportView['total'] = first.data.total;
  const text = (value: string | null) => (value === null ? '—' : `${numbers.decimal(value, QUANTITY_DIGITS)} ${total?.uom ?? ''}`.trim());
  const asOf = first.asOf ? formatShortDateTime(first.asOf, { timeZone, ...pref }) : null;
  const extra = [TOTAL_LEADS, ...(declared ? [DECLARED_SECTION] : []), basisSection({ approvedOnly: scope.approvedOnly, policyVersion: first.policyVersion, asOf })];
  return (
    <ReportCard title="Total" testId="statement-total" badge={total ? <StatementMarker statement={total} /> : undefined} help={total ? statementTotalHelp(total, text, extra) : undefined}>
      <TotalNotes first={first} />
      <ScopePlantTotalNote plantTotal={total?.plantTotal} />
      {total ? <StatementTotal statement={total} drills={drills} /> : <p className="text-sm text-muted-foreground">No complete period to state in this selection.</p>}
    </ReportCard>
  );
}
