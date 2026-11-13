import type { RevisionWorkflowView } from '@/api/v2/types/reconciliation';
import { labelOf, REVISION_LIFECYCLE_LABELS, REVISION_LIFECYCLE_TONES } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';

export interface RevisionBadgeProps {
  revision: Pick<RevisionWorkflowView, 'revision' | 'lifecycle' | 'isStale'>;
  testId?: string;
}

/**
 * "Revision 2 · Approved" with the lifecycle's tone and glyph (page 10 ruling 8; shared `REVISION_LIFECYCLE_TONES`);
 * a submission whose inputs changed is a warning and says " · inputs changed".
 */
export function RevisionBadge({ revision, testId }: RevisionBadgeProps) {
  const tone = revision.isStale ? 'warning' : toneOf(REVISION_LIFECYCLE_TONES, revision.lifecycle);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid={testId} data-lifecycle={revision.lifecycle}>
      Revision {revision.revision} · {labelOf(REVISION_LIFECYCLE_LABELS, revision.lifecycle)}
      {revision.isStale ? ' · inputs changed' : ''}
    </StatusBadge>
  );
}
