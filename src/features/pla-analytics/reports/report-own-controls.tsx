import { useMonthClose } from '@/api/v2/queries/month-close';
import { MonthNav } from '@/features/month-close/components/month-nav';
import { DateInput } from '@/features/ux-kit/date-inputs/date-input';
import { BandSelect } from '../components/band-select';
import type { AnalyticsScope } from '../model/analytics-scope';
import { CHRONIC_GROUP_LABELS, useChronicGroup, useHandoverChoice, useStatementMonth, type ChronicGroup } from './use-report-own-params';

export interface ReportOwnControlsProps {
  /** the shown report (`?view=`) */
  view: string;
  scope: AnalyticsScope;
  dayStart: string;
}

const GROUPS: readonly ChronicGroup[] = ['reason', 'asset'];

function ChronicControls() {
  const { groupBy, setGroupBy } = useChronicGroup();
  return <BandSelect id="chronic-group" label="Group by" value={groupBy} options={GROUPS} labelOf={(group) => CHRONIC_GROUP_LABELS[group]} onChange={setGroupBy} widthClass="sm:w-36" />;
}

/** The handover's plant date (the shared plant-format date field) and its shift; formerly the report's own picker. */
function HandoverControls({ scope, dayStart }: Omit<ReportOwnControlsProps, 'view'>) {
  const { localDate, shiftName, shifts, setDate, setShift } = useHandoverChoice(scope, dayStart);
  return (
    <>
      <div className="w-full sm:w-44">
        <DateInput id="handover-date" label="Plant date" hideLabel compact value={localDate} onChange={setDate} />
      </div>
      <BandSelect id="handover-shift" label="Shift" value={shiftName} options={shifts.map((shift) => shift.value)} labelOf={(value) => shifts.find((shift) => shift.value === value)?.label ?? value} onChange={setShift} widthClass="sm:w-36" />
    </>
  );
}

/** The statement's month: page 37's month field in the close calendar with ‹ newer and › older. */
function MonthControls() {
  const { month, setMonth } = useStatementMonth();
  const view = useMonthClose(month).data;
  return view ? <MonthNav view={view} onSelect={setMonth} /> : null;
}

/**
 * A report's own controls on the band's second line (page 40 ruling 4), unlabelled and in the URL: Chronic vs sporadic
 * its grouping, the Shift handover its plant date and shift, the Monthly statement its month. Other reports have none.
 */
export function ReportOwnControls({ view, scope, dayStart }: ReportOwnControlsProps) {
  if (view === 'chronic') return <ChronicControls />;
  if (view === 'shift') return <HandoverControls scope={scope} dayStart={dayStart} />;
  if (view === 'monthly') return <MonthControls />;
  return null;
}
