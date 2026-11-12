import type { GridWorkflowState } from '@/api/v2/types/period-overview';
import { GRID_WORKFLOW_LABELS, GRID_WORKFLOW_TONES } from './labels';
import { StatusBadge, type StatusBadgeProps } from './status-badge';
import { toneIcon, toneOf } from './status-tone';

export type WorkflowBadgeProps = Omit<StatusBadgeProps, 'tone' | 'icon' | 'children'> & { state: GridWorkflowState };

/** A period's workflow state (current revision) as tone, glyph and word, from the period grid's tone map (page 6 ruling 8). */
export function WorkflowBadge({ state, ...rest }: WorkflowBadgeProps) {
  const tone = toneOf(GRID_WORKFLOW_TONES, state);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} {...rest}>
      {GRID_WORKFLOW_LABELS[state]}
    </StatusBadge>
  );
}
