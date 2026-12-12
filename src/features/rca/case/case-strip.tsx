import { PRIORITY_TONES } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { priorityBadgeText } from '../model/absence-words';
import { caseDatesText } from '../model/case-sections';
import { caseStatusTone, statusLabel } from '../model/rca-labels';
import { useRcaFormat } from '../use-rca-format';
import { useUnitNames } from '../use-unit-names';
import { useCaseWorkspace } from './case-context';
import { CaseLockChip } from './closed-case-notice';
import { CaseTrace } from './case-trace';

/**
 * The case strip under the band (page 19 ruling 4; rca-sme O2 "the header states the case once"): the status in tone,
 * glyph and word, the priority as one neutral classification badge ("High priority" / "Priority not set", Asks 2 and
 * 4), the unit, the trigger stop and the approved loss, the set dates ("Opened 18 Oct · target 30 Nov · closed 18 Oct"),
 * and the lock chip at the far end. Pinned under the band from 640 px (page 10 ruling 8); on a phone it scrolls with
 * the page. Every tab shows it.
 */
export function CaseStrip() {
  const { rca } = useCaseWorkspace();
  const { unitName } = useUnitNames();
  const { shortDay } = useRcaFormat();
  const tone = caseStatusTone(rca.status);
  return (
    <div
      role="region"
      aria-label="Investigation state"
      data-testid="case-strip"
      className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-md border bg-card px-3 py-2 text-sm sm:sticky sm:top-16 sm:z-20"
    >
      <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="case-status">
        {statusLabel(rca.status)}
      </StatusBadge>
      <StatusBadge tone={toneOf(PRIORITY_TONES, rca.priority)} data-testid="case-priority">
        {priorityBadgeText(rca.priority)}
      </StatusBadge>
      <span>{unitName(rca.unitId)}</span>
      <CaseTrace />
      <span className="text-muted-foreground" data-testid="case-dates">
        {caseDatesText(rca, shortDay)}
      </span>
      <CaseLockChip />
    </div>
  );
}
