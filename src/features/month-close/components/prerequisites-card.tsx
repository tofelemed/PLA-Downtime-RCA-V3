import type { MonthCloseView } from '@/api/v2/types/month-close';
import { KpiTile, KpiTileRow } from '@/features/pla-analytics/dashboard/kpi-tile';
import { Section } from '@/features/ux-kit/page-layout/section';
import { closeHeadline, daysCaption, periodsCaption, proposalsCaption } from '../model/close-blockers';
import { prerequisitesHelp } from '../model/close-help';
import { sectionSearch, type CloseSection } from '../model/close-section';
import { MissingPeriodsNote } from './missing-periods-note';
import { UncoveredNote } from './uncovered-note';

interface CountSpec {
  section: CloseSection;
  title: string;
  value: number;
  caption: string;
  drill: string;
}

/** The three counts, every one the server's except "Days not certified" (days − certified days, flagged). */
function countsOf(view: MonthCloseView): CountSpec[] {
  const p = view.prerequisites;
  return [
    { section: 'periods', title: 'Periods not approved', value: p.pendingCount, caption: periodsCaption(view), drill: 'Periods' },
    { section: 'days', title: 'Days not certified', value: p.days - p.certifiedDays, caption: daysCaption(view), drill: 'Days' },
    { section: 'proposals', title: 'Open proposals', value: p.openProposalCount, caption: proposalsCaption(view), drill: 'Proposals' },
  ];
}

/**
 * "Prerequisites" (page 37 rulings 8–10, 27): the headline, three counts that open their tabs, the expected periods
 * that do not exist yet and the days the close leaves out — for every reader.
 */
export function PrerequisitesCard({ view, params }: { view: MonthCloseView; params: URLSearchParams }) {
  return (
    <Section framed title="Prerequisites" help={prerequisitesHelp()} attributes={{ 'data-testid': 'close-prerequisites', 'data-met': String(view.prerequisites.met) }}>
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          <span data-testid="close-headline">{closeHeadline(view)}</span>
        </p>
        <KpiTileRow className="grid-cols-1 sm:grid-cols-3 xl:grid-cols-3">
          {countsOf(view).map((count) => (
            <KpiTile
              key={count.section}
              spec={{ title: count.title }}
              value={<span data-testid={`close-count-${count.section}-value`}>{count.value}</span>}
              testId={`close-count-${count.section}`}
              caption={count.caption || undefined}
              drill={{ to: { search: sectionSearch(params, count.section) }, label: count.drill }}
              stacked
            />
          ))}
        </KpiTileRow>
        <MissingPeriodsNote view={view} />
        <UncoveredNote view={view} params={params} />
      </div>
    </Section>
  );
}
