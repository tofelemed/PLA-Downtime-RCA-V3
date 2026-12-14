import { useReevaluateRecommendations } from '@/api/v2/queries/rca-reevaluations';
import { labelOf, useUserNames } from '@/features/ux-kit/labels';
import { RCA_CONSEQUENCE_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { priorityBadgeText } from '../model/absence-words';
import { caseDatesText } from '../model/case-sections';
import { caseStatusTone, statusLabel } from '../model/rca-labels';
import { useRcaFormat } from '../use-rca-format';
import { useUnitNames } from '../use-unit-names';
import { useCaseWorkspace } from './case-context';
import { CaseTrace } from './case-trace';
import { CaseLockChip } from './closed-case-notice';

const plain = (testId: string, text: string, title?: string) => (
  <StatusBadge tone="neutral" title={title} data-testid={testId}>
    {text}
  </StatusBadge>
);

/** The status in tone, glyph and word; a closed investigation whose failure mode recurs carries one "!" (P03 D5, F5). */
function StatusLabel() {
  const { rca } = useCaseWorkspace();
  const { shortDay } = useRcaFormat();
  const recurred = useReevaluateRecommendations(rca.id, rca.status === 'Closed').data ?? [];
  const tone = caseStatusTone(rca.status);
  const first = rca.status === 'Closed' ? recurred[0] : undefined;
  return (
    <span className="inline-flex items-center gap-1">
      <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="case-status">
        {statusLabel(rca.status)}
      </StatusBadge>
      {first && <WarnGlyph text={`Recurred after closure since ${shortDay(first.firedAt)}: reopen it, or dismiss the re-evaluation (More)`} testId="case-recurred" />}
    </span>
  );
}

/** "Target 30 Nov" with the opening (and closing) day on hover; "No target date" when none was set. */
function TargetLabel() {
  const { rca } = useCaseWorkspace();
  const { shortDay } = useRcaFormat();
  const dates = caseDatesText({ ...rca, targetCloseDate: null }, shortDay);
  return plain('case-dates', rca.targetCloseDate ? `Target ${shortDay(rca.targetCloseDate)}` : 'No target date', dates);
}

/**
 * The one label row under the title (owner P03 D5; rca-sme O2 "the header states the case once"): status · priority ·
 * consequence class · unit · lead · trigger · approved loss · target, then the lock label. Every tab and sub page shows it.
 */
export function CaseLabels() {
  const { rca } = useCaseWorkspace();
  const { unitName } = useUnitNames();
  const users = useUserNames();
  const consequence = rca.consequenceClass ? labelOf(RCA_CONSEQUENCE_LABELS, rca.consequenceClass) : 'Not classified';
  return (
    <div role="region" aria-label="Investigation state" className="flex min-w-0 flex-wrap items-center gap-1.5" data-testid="case-labels">
      <StatusLabel />
      {plain('case-priority', priorityBadgeText(rca.priority))}
      {plain('case-class', consequence, 'Consequence class')}
      {plain('case-unit', unitName(rca.unitId))}
      {plain('case-lead', rca.teamLeadId ? `Lead ${users.nameOf(rca.teamLeadId)}` : 'No team lead')}
      <CaseTrace />
      <TargetLabel />
      <CaseLockChip />
    </div>
  );
}
