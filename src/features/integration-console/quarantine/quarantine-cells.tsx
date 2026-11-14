import { Link } from 'react-router-dom';
import type { ExceptionState, IngestionExceptionView } from '@/api/v2/types/integrations';
import { EXCEPTION_STATE_LABELS, labelOf } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, type StatusTone } from '@/features/ux-kit/status-tone';
import { problemLabelOf } from '../model/exception-flow';
import { exceptionPath } from '../paths';
import type { QuarantineColumnContext } from './quarantine-columns';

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

export function ProblemLink({ item, context }: { item: IngestionExceptionView; context: QuarantineColumnContext }) {
  return (
    <Link
      to={exceptionPath(item.id)}
      state={{ from: context.from }}
      onMouseEnter={() => context.prefetch(item.id)}
      onFocus={() => context.prefetch(item.id)}
      data-testid="exception-row"
      data-exception-id={item.id}
      data-source-id={item.sourceObjectId}
      data-code={item.errorCode}
      className="font-medium underline-offset-2 hover:underline"
    >
      {problemLabelOf(item)}
    </Link>
  );
}
