import { Link } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout';

/** Why a read-only role cannot create a task (the server refuses it, page 28 ruling 15). */
export const NEW_TASK_REFUSED = 'Your role in this plant can view tasks but not create them.';
const REASON_ID = 'new-task-reason';

/**
 * "New task", the primary action at the far right of the Tasks header (as "New investigation", owner 15 Dec): it opens
 * the step form with this list in `back`; for read-only roles it is disabled with the reason on hover.
 */
export function NewTaskButton() {
  const { canWriteTasks } = useCapabilities();
  const here = useCurrentAddress();
  if (!canWriteTasks) {
    return (
      <>
        <Button type="button" disabled aria-describedby={REASON_ID} data-testid="new-task">
          New task
        </Button>
        <DisabledReason id={REASON_ID} reason={NEW_TASK_REFUSED} />
      </>
    );
  }
  return (
    <Button asChild data-testid="new-task">
      <Link to={withReturnTo('/tasks/new', here)}>New task</Link>
    </Button>
  );
}
