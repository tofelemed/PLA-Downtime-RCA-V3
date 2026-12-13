import type { MonthCloseView } from '@/api/v2/types/month-close';
import { displayCount } from '@/features/ux-kit/format/plural';
import { KpiCard, KpiCardGrid, type KpiCardProps } from '@/features/ux-kit/kpi-card';
import { Section } from '@/features/ux-kit/page-layout/section';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { EntityIcon, StatusIcon } from '@/lib/icons';
import { daysCaption, periodsCaption, proposalsCaption, uncoveredCountOf, uncoveredSentence } from '../model/close-blockers';
import { prerequisitesHelp } from '../model/close-help';
import { sectionSearch, type CloseSection } from '../model/close-section';

interface BlockerSpec {
  id: 'periods' | 'days' | 'proposals' | 'missing';
  section: CloseSection;
  label: string;
  value: number;
  caption: string;
  icon: KpiCardProps['icon'];
  /** the prerequisite holds the close under this policy */
  blocks: boolean;
}

/**
 * The blockers that apply under the policy; a count that does not block is still shown while it is above zero, its
 * hover saying it does not block (the captions are the server-policy words of `close-blockers`).
 */
function blockersOf(view: MonthCloseView): BlockerSpec[] {
  const { prerequisites: p, policy } = view;
  const all: BlockerSpec[] = [
    { id: 'periods', section: 'periods', label: 'Periods not approved', value: p.pendingCount, caption: periodsCaption(view) || 'Every counted period is approved', icon: EntityIcon.periodAccounting, blocks: true },
    { id: 'days', section: 'days', label: 'Days not certified', value: p.uncertifiedDayCount, caption: daysCaption(view) || 'Production days a manager has not certified', icon: EntityIcon.shiftCalendar, blocks: policy.requireCertifiedDays },
    { id: 'proposals', section: 'proposals', label: 'Open proposals', value: p.openProposalCount, caption: proposalsCaption(view) || 'Change proposals still open on the month’s periods', icon: EntityIcon.approvals, blocks: policy.blockOnOpenProposals },
    { id: 'missing', section: 'periods', label: 'Missing periods', value: p.missingPeriodCount, caption: 'Scheduled shifts with no production period yet', icon: StatusIcon.pending, blocks: true },
  ];
  return all.filter((b) => b.blocks || b.value > 0);
}

/** The days the close leaves out, as a "!" after the title (owner D21, Ask 1); nothing when none is left out. */
function UncoveredGlyph({ view }: { view: MonthCloseView }) {
  const count = uncoveredCountOf(view);
  if (count === 0) return null;
  return <WarnGlyph text={uncoveredSentence(count)} testId="close-uncovered-note" />;
}

/**
 * "Prerequisites" (owner decision 1, 13 Dec 2026): what holds the close as KPI cards (label, icon, value; the meaning
 * on hover), each opening its tab; only the prerequisites the policy applies, or a count above zero that does not block.
 */
export function PrerequisitesCard({ view, params }: { view: MonthCloseView; params: URLSearchParams }) {
  const blockers = blockersOf(view);
  return (
    <Section framed title="Prerequisites" titleAside={<UncoveredGlyph view={view} />} help={prerequisitesHelp()} attributes={{ 'data-testid': 'close-prerequisites', 'data-met': String(view.prerequisites.met) }}>
      <KpiCardGrid columns={blockers.length > 3 ? 4 : 3}>
        {blockers.map((b) => (
          <KpiCard
            key={b.id}
            label={b.label}
            value={<span data-testid={`close-count-${b.id}-value`}>{displayCount(b.value)}</span>}
            icon={b.icon}
            iconTone={b.blocks && b.value > 0 ? 'warning' : 'neutral'}
            caption={b.caption}
            to={{ search: sectionSearch(params, b.section) }}
            testId={`close-count-${b.id}`}
          />
        ))}
      </KpiCardGrid>
    </Section>
  );
}
