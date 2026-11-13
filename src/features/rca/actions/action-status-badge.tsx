import type { HTMLAttributes } from 'react';
import { labelOf, RCA_ACTION_STATUS_TONES } from '@/features/ux-kit/labels';
import { RCA_ACTION_STATUS_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';

export interface ActionStatusBadgeProps extends Pick<HTMLAttributes<HTMLDivElement>, 'className'> {
  status: string;
  testId?: string;
}

/**
 * An action's status in words with the tone and glyph of the one action tone map (page 18 ruling 15, page 19 ruling 10):
 * open neutral, in progress info, done success, cancelled neutral. Shared by the action queue, My work, the
 * recommendations' implementing actions and the read-only action rows of the investigation.
 */
export function ActionStatusBadge({ status, testId, className }: ActionStatusBadgeProps) {
  const tone = toneOf(RCA_ACTION_STATUS_TONES, status);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid={testId} className={className}>
      {labelOf(RCA_ACTION_STATUS_LABELS, status)}
    </StatusBadge>
  );
}
