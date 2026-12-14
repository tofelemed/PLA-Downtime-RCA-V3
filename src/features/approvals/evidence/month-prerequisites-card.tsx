import type { ComponentType } from 'react';
import type { MonthCloseView } from '@/api/v2/types/month-close';
import { MissingPeriodsNote } from '@/features/month-close/components/missing-periods-note';
import { closeHeadline, daysCaption, periodsCaption, proposalsCaption, uncoveredCountOf, uncoveredSentence } from '@/features/month-close/model/close-blockers';
import { KpiCard, KpiCardGrid } from '@/features/ux-kit/kpi-card';
import { NumberText } from '@/features/ux-kit/number-text';
import { Section } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { EntityIcon, StatusIcon } from '@/lib/icons';

type Icon = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

interface Count {
  key: string;
  label: string;
  value: number;
  caption: string;
  /** the Month close tab that lists the rows */
  section: string;
  icon: Icon;
}

/** The four blockers the server counts, in the order they are resolved; each opens its list on Month close. */
function countsOf(view: MonthCloseView): Count[] {
  const p = view.prerequisites;
  return [
    { key: 'periods', label: 'Periods not approved', value: p.pendingCount, caption: periodsCaption(view) || 'Periods of the month not approved yet', section: 'periods', icon: EntityIcon.periodAccounting },
    { key: 'days', label: 'Days not certified', value: p.uncertifiedDayCount, caption: daysCaption(view) || 'Production days not certified yet', section: 'days', icon: EntityIcon.calendar },
    { key: 'proposals', label: 'Open proposals', value: p.openProposalCount, caption: proposalsCaption(view) || 'Change proposals not decided yet', section: 'proposals', icon: EntityIcon.task },
    { key: 'missing', label: 'Missing periods', value: p.missingPeriodCount, caption: 'Scheduled shifts without a production period yet', section: 'periods', icon: StatusIcon.empty },
  ];
}

const monthCloseHref = (view: MonthCloseView, section: string) => `/month-close?month=${encodeURIComponent(view.monthKey)}&section=${section}`;

/** "Met" / "Not met" beside the title (the server's `met`), the headline on hover. */
function MetBadge({ view }: { view: MonthCloseView }) {
  const tone = view.prerequisites.met ? 'success' : 'warning';
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} title={closeHeadline(view)} data-testid="approval-month-prerequisites-met" data-met={String(view.prerequisites.met)}>
      {view.prerequisites.met ? 'Met' : 'Not met'}
    </StatusBadge>
  );
}

/** The days left out of the close as a "!" at the head's right end (owner 14 Dec 2026); none when every day is covered. */
function UncoveredGlyph({ view }: { view: MonthCloseView }) {
  const left = uncoveredCountOf(view);
  return left > 0 ? <WarnGlyph text={uncoveredSentence(left)} testId="approval-month-uncovered" /> : null;
}

/**
 * "Prerequisites" of the month on the approval page: the server's blocker counts as KPI cards (each opens its list on
 * Month close) and the expected periods that do not exist yet.
 */
export function MonthPrerequisitesCard({ view }: { view: MonthCloseView }) {
  return (
    <Section framed title="Prerequisites" headingLevel={3} titleAside={<MetBadge view={view} />} notices={<UncoveredGlyph view={view} />} attributes={{ 'data-testid': 'approval-month-prerequisites' }}>
      <div className="space-y-3">
        <KpiCardGrid columns={4}>
          {countsOf(view).map((count) => (
            <KpiCard
              key={count.key}
              label={count.label}
              value={<NumberText value={count.value} />}
              to={monthCloseHref(view, count.section)}
              icon={count.icon}
              iconTone={count.value > 0 ? 'warning' : 'neutral'}
              caption={count.caption}
              testId={`approval-month-count-${count.key}`}
            />
          ))}
        </KpiCardGrid>
        <MissingPeriodsNote view={view} />
      </div>
    </Section>
  );
}
