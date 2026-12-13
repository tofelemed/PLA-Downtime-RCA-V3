import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { PageDatesChip } from '@/features/ux-kit/global-window';
import { BandSelect } from '../components/band-select';
import { LedgerApprovedToggles } from '../components/ledger-approved-toggles';
import type { AnalyticsScope } from '../model/analytics-scope';
import { reportLabelOf, type ReportType } from './report-catalog';
import { ReportOwnControls } from './report-own-controls';

/** Reports that read one shift or one month, not a date range (page 40 ruling 4). */
const NO_WINDOW: ReadonlySet<string> = new Set(['shift', 'monthly']);

export interface ReportBandProps {
  scope: AnalyticsScope;
  onChange: (patch: Partial<AnalyticsScope>) => void;
  /** the shown report (`?view=`) */
  view: string;
  /** the report type of this sub-page: its reports fill the Report select */
  type: ReportType;
  onView: (view: string) => void;
  /** the plant's production-day start */
  dayStart: string;
  /** a link's dates are in force, and how to drop them */
  custom: boolean;
  onClearCustom: () => void;
}

/**
 * The filter row of a report type page (owner 13 Dec 2026): units, the report, approved only and the report's own
 * controls, one compact line at the P01 control size. The window — a preset or a custom range — lives in the header
 * (round 3); "Clear dates ×" only while a link's dates override it. The export sits in the page header.
 */
export function ReportBand({ scope, onChange, view, type, onView, dayStart, custom, onClearCustom }: ReportBandProps) {
  const env = useEventHubEnv();
  return (
    <section role="group" aria-label="Report filters" data-testid="report-filters" className="flex flex-wrap items-center gap-2">
      <ObjectSearchSelect
        label="Units"
        allLabel="All units"
        manyLabel={(count) => `${count} units`}
        testId="report-units"
        options={env.units.map((unit) => ({ value: unit.id, label: unit.name }))}
        selected={scope.unitIds}
        onChange={(unitIds) => onChange({ unitIds: [...unitIds].sort() })}
      />
      {type.views.length > 1 && <BandSelect id="report-view" label="Report" value={view} options={type.views} labelOf={reportLabelOf} onChange={onView} widthClass="sm:w-52" />}
      <LedgerApprovedToggles ledger={scope.ledger} approvedOnly={scope.approvedOnly} showLedger={false} showApproved onChange={onChange} revisionTestId="report-revision" />
      {custom && !NO_WINDOW.has(view) && <PageDatesChip onClear={onClearCustom} testId="report-custom-clear" />}
      <ReportOwnControls view={view} scope={scope} dayStart={dayStart} />
    </section>
  );
}
