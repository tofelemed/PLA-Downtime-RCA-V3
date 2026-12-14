import { DataState } from '@/features/ux-kit/data-state';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';

export interface PendingRead {
  isError: boolean;
  error: unknown;
  refetch: () => Promise<unknown>;
}

/** A record page before its record arrives: loading, or the failed read with Retry; never an empty form. */
export function RecordPending({ query }: { query: PendingRead }) {
  if (query.isError) return <FriendlyErrorAlert error={query.error} onRetry={() => void query.refetch()} />;
  return <DataState state="loading" />;
}
