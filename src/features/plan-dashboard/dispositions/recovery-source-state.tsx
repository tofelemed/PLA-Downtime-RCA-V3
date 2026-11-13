import { InlineError } from '@/features/ux-kit/errors';

export interface RecoverySourceStateProps {
  /** the line's id: the Recovers select is described by it */
  id: string;
  status: 'loading' | 'error' | 'ready';
  error: unknown;
  /** no approved downgrade, transition off-grade or rework of this unit to choose */
  empty: boolean;
  /** the server holds more approved dispositions than the 200 newest listed */
  truncated: boolean;
  onRetry: () => void;
}

const HINT = 'text-xs text-muted-foreground';

/**
 * What the Recovers list holds (page 12 ruling 10; skill §13 rules 12 and 15): loading, failed with Retry, empty with
 * its reason, or cut at the 200 newest approved dispositions. Nothing when the full list is there.
 */
export function RecoverySourceState({ id, status, error, empty, truncated, onRetry }: RecoverySourceStateProps) {
  if (status === 'loading') return <p id={id} className={HINT}>Loading approved dispositions…</p>;
  if (status === 'error') {
    return (
      <div id={id}>
        <InlineError error={error} title="Approved dispositions could not be loaded." onRetry={onRetry} />
      </div>
    );
  }
  if (!empty && !truncated) return null;
  return (
    <div id={id} className="space-y-1">
      {empty && <p className={HINT}>No approved downgrade, transition off-grade or rework of this unit to recover.</p>}
      {truncated && <p className={HINT}>Only the 200 newest approved dispositions are listed.</p>}
    </div>
  );
}
