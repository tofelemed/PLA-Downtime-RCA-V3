import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { describeError, FieldMessageList, SupportReference } from '@/features/ux-kit/errors';
import { RCA_MESSAGES } from '@/features/ux-kit/errors/messages-rca';
import type { StepOutcome } from '@/features/ux-kit/step-form';
import type { StartDone } from './use-start-submit';

/** Where "Back to …" leads after a start: the event it came from, else the register. */
export interface StartExit {
  to: string;
  label: string;
}

/** The refusal in plain words, its refused fields and the support reference (never the server code on screen). */
function Refusal({ error, testId }: { error: unknown; testId: string }) {
  const friendly = describeError(error, RCA_MESSAGES);
  return (
    <div data-testid={testId} data-code={friendly.reference?.code ?? undefined}>
      <p>{friendly.message}</p>
      <FieldMessageList fieldMessages={friendly.fieldMessages} />
      <SupportReference reference={friendly.reference} className="mt-2" />
    </div>
  );
}

function OpenButton({ caseId }: { caseId: string }) {
  return (
    <Button asChild data-testid="start-open-case">
      <Link to={`/rca/${encodeURIComponent(caseId)}`} replace>
        Open investigation
      </Link>
    </Button>
  );
}

function exitButton(exit: StartExit): ReactNode {
  return (
    <Button asChild variant="secondary">
      <Link to={exit.to}>{exit.label}</Link>
    </Button>
  );
}

/**
 * The end of a saved start (owner P03 §10 item 2): "Investigation opened" (or the event added) with Open investigation and
 * the way back; when the loss line was then refused, the case is kept and the refusal is shown with Open investigation.
 */
export function savedOutcome(done: StartDone, exit: StartExit): StepOutcome {
  const actions = (
    <>
      <OpenButton caseId={done.caseId} />
      {exitButton(exit)}
    </>
  );
  if (done.lossLineRefusal) {
    return {
      kind: 'error',
      title: 'Investigation saved; the loss line was not linked',
      detail: <Refusal error={done.lossLineRefusal} testId="loss-line-link-failed" />,
      actions,
    };
  }
  return { kind: 'success', title: done.created ? 'Investigation opened' : 'Event added to the investigation', detail: done.title, actions };
}

/** The end of a refused start: the server's reason and Back to the step that holds the refused value. */
export function refusedOutcome(error: unknown, onBack: () => void): StepOutcome {
  const friendly = describeError(error, RCA_MESSAGES);
  return {
    kind: 'error',
    title: friendly.title,
    detail: <Refusal error={error} testId="start-refusal" />,
    actions: (
      <Button type="button" variant="secondary" onClick={onBack}>
        Back
      </Button>
    ),
  };
}
