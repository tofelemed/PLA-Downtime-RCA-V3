import { ReportExportSlot } from '@/features/ops-reports/components/report-export-slot';
import { AnalyticsFilters } from '../components/analytics-filters';
import { BandSelect } from '../components/band-select';
import type { AnalyticsScope } from '../model/analytics-scope';
import { reportLabelOf, type ReportType } from './report-catalog';

/** Reports that read one shift or one month, not the band's dates: line 1 drops the window (page 40 ruling 4). */
const NO_WINDOW: ReadonlySet<string> = new Set(['shift', 'monthly']);

export interface ReportBandProps {
  scope: AnalyticsScope;
  onChange: (patch: Partial<AnalyticsScope>) => void;
  /** the shown report (`?view=`) */
  view: string;
  /** the report types this reader may open (operators: the Shift handover alone, owner D22 Ask 3) */
  types: readonly ReportType[];
  onView: (view: string) => void;
}

/**
 * The Reports band (page 40 rulings 2, 4, 17): the PLA band, ledger hidden — units, the window in whole production days
 * and the revision on line 1; the report type and the report on line 2 (choosing a type opens its first report), and
 * the report's export at the line's far end. Below 640 px one summary button.
 */
export function ReportBand({ scope, onChange, view, types, onView }: ReportBandProps) {
  const type = types.find((entry) => entry.views.includes(view)) ?? types[0];
  const typeLabel = (key: string) => types.find((entry) => entry.key === key)?.label ?? key;
  const firstOf = (key: string) => types.find((entry) => entry.key === key)?.views[0] ?? view;
  const content = (
    <>
      <BandSelect id="report-type" label="Report type" value={type.key} options={types.map((entry) => entry.key)} labelOf={typeLabel} onChange={(key) => onView(firstOf(key))} widthClass="sm:w-56" />
      <BandSelect id="report-view" label="Report" value={view} options={type.views} labelOf={reportLabelOf} onChange={onView} widthClass="sm:w-56" />
      <div className="ms-auto">
        <ReportExportSlot />
      </div>
    </>
  );
  return (
    <AnalyticsFilters
      scope={scope}
      onChange={onChange}
      showLedger={false}
      label="Report scope"
      hideWindow={NO_WINDOW.has(view)}
      testIds={{ units: 'report-units', revision: 'report-revision' }}
      second={{ label: 'Report', summary: reportLabelOf(view), content }}
    />
  );
}
