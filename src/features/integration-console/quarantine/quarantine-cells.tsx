import type { ExceptionState, IngestionExceptionView } from '@/api/v2/types/integrations';
import { EXCEPTION_STATE_LABELS, labelOf } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, type StatusTone } from '@/features/ux-kit/status-tone';
import { problemLabelOf } from '../model/exception-flow';

/** Open is warning, Resolved success, Cannot be recovered neutral (page 56 ruling 10). */
const STATE_TONES: Readonly<Record<ExceptionState, StatusTone>> = { open: 'warning', resolved: 'success', irrecoverable: 'neutral' };

export function ExceptionStateBadge({ state, testId }: { state: ExceptionState; testId?: string }) {
  const tone = STATE_TONES[state] ?? 'neutral';
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid={testId}>
      {labelOf(EXCEPTION_STATE_LABELS, state)}
    </StatusBadge>
  );
}

/** The problem, plain (the whole row opens the message); hovering it loads the message ahead of the click. */
export function ProblemText({ item, prefetch }: { item: IngestionExceptionView; prefetch: (id: string) => void }) {
  return (
    <span
      onMouseEnter={() => prefetch(item.id)}
      data-testid="exception-row"
      data-exception-id={item.id}
      data-source-id={item.sourceObjectId}
      data-code={item.errorCode}
    >
      {problemLabelOf(item)}
    </span>
  );
}

/** The source identifier as sent, shortened, in full on hover (copy it on the message's page). */
export function SourceObjectText({ value }: { value: string }) {
  return (
    <span className="block max-w-56 truncate font-mono text-xs" title={value}>
      {value}
    </span>
  );
}
