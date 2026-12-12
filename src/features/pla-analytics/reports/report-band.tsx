import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { BandSelect } from '../components/band-select';
import { LedgerApprovedToggles } from '../components/ledger-approved-toggles';
import type { AnalyticsScope } from '../model/analytics-scope';
import { reportLabelOf, type ReportType } from './report-catalog';
import { ReportOwnControls } from './report-own-controls';
import { ReportRangeControl } from './report-range-control';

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
  /** the page's own range is in force, and how to drop it */
  custom: boolean;
  onClearCustom: () => void;
}

/**
 * The filter row of a report type page (owner 13 Dec 2026): units, the report, approved only, the dates (header window
 * or the page's own range, picked from a calendar) and the report's own controls, one compact line at the P01 control
 * size. The window presets live in the header; the export sits in the page header.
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
      {!NO_WINDOW.has(view) && <ReportRangeControl scope={scope} custom={custom} timeZone={env.timezone} dayStart={dayStart} onChange={onChange} onClear={onClearCustom} />}
      <ReportOwnControls view={view} scope={scope} dayStart={dayStart} />
    </section>
  );
}
