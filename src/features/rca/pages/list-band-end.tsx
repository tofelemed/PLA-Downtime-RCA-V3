import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import { ActionIcon } from '@/lib/icons';

/**
 * The far end of every RCA list band (page 18 ruling 6): "New investigation" for investigation writers; the "Read-only"
 * hint for viewer roles; nothing for the other readers (the Investigations help says who opens one).
 */
export function ListBandEnd() {
  const { canWriteRca } = useCapabilities();
  if (!canWriteRca) return <ReadOnlyHint />;
  return (
    <Button asChild data-testid="new-case">
      <Link to="/rca/new">
        <ActionIcon.add aria-hidden="true" className="mr-1 h-4 w-4" />
        New investigation
      </Link>
    </Button>
  );
}
