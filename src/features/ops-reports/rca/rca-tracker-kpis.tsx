import type { RcaActionTrackerView } from '@/api/v2/types/ops-reports';
import { RCA_LIST_LINKS } from '@/features/pla-analytics/dashboard/dashboard-links';
import { shareText } from '@/features/pla-analytics/model/display';
import { KpiCard, KpiCardGrid } from '@/features/ux-kit/kpi-card';
import { LocalizedNumber } from '@/features/ux-kit/localized-number';
import { NumberText } from '@/features/ux-kit/number-text';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { EntityIcon, StatusIcon } from '@/lib/icons';

/**
 * The tracker's figures as KPI cards (owner P01: label, icon and value; the rest on hover): what is open now, whatever the
 * dates, then what closed on the chosen dates. Open and overdue investigations open their RCA lists (page 40 ruling 15);
 * the other figures have no list of their own, so their cards are static.
 */
export function RcaTrackerKpis({ data }: { data: RcaActionTrackerView }) {
  const { number } = useNumberFormat();
  const { openCases, openActions, closedActions, closedCases } = data;
  const noneClosed = closedCases.closed === 0;
  return (
    <KpiCardGrid testId="rca-tracker-kpis">
      <KpiCard label="Open investigations" value={<NumberText value={openCases.total} />} to={RCA_LIST_LINKS.open} icon={EntityIcon.rcaCase} caption="Open now, whatever the dates: any status but Closed" testId="rca-open-cases" />
      <KpiCard
        label="Investigations past target date"
        value={<NumberText value={openCases.overdue} />}
        to={RCA_LIST_LINKS.overdue}
        icon={EntityIcon.rcaCase}
        iconTone="warning"
        caption="Open investigations past their target date, as of now"
        testId="rca-overdue-cases"
      />
      <KpiCard label="Open actions" value={<NumberText value={openActions.total} />} icon={EntityIcon.task} caption="Open or in-progress actions, as of now" testId="rca-open-actions" />
      <KpiCard label="Actions done" value={<NumberText value={closedActions.done} />} icon={StatusIcon.success} iconTone="action" caption="Actions done on these dates" testId="rca-actions-done" />
      <KpiCard
        label="Done on time"
        value={<LocalizedNumber text={shareText(closedActions.onTimeRate)} />}
        icon={StatusIcon.time}
        iconTone="info"
        caption={`Done by the end of their due date's day ÷ done with a due date · late: ${number(closedActions.late)} of ${number(closedActions.withDueDate)}`}
        testId="rca-on-time"
      />
      <KpiCard label="Investigations closed" value={<NumberText value={closedCases.closed} />} icon={EntityIcon.rcaCase} iconTone="action" caption="Investigations closed on these dates" testId="rca-cases-closed" />
      <KpiCard
        label="Mean days to close"
        value={noneClosed ? null : <NumberText value={closedCases.meanDaysToClose} fractionDigits={1} />}
        icon={StatusIcon.time}
        caption={noneClosed ? 'No investigation closed on these dates' : 'Mean days from opening to closure, of the investigations closed on these dates'}
        testId="rca-days-to-close"
      />
    </KpiCardGrid>
  );
}
