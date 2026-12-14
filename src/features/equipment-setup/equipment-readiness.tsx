import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { Section } from '@/features/ux-kit/page-layout';
import { ReadinessFilterFields } from './readiness-filter-fields';
import { WINDOW_ERROR } from './readiness-model';
import { ReadinessResults } from './readiness-results';
import type { GuideReadiness } from './use-guide-readiness';

const REFRESH_REASON_ID = 'readiness-refresh-reason';

/** "Refresh checks" (grey, small; "Checking…" while it runs), disabled with its reason on hover while the window is invalid. */
function RefreshChecks({ guide }: { guide: GuideReadiness }) {
  const { readiness, validWindow } = guide;
  const reason = guide.invalidWindow ? 'Choose a valid window first.' : null;
  return (
    <>
      <DisabledReason id={REFRESH_REASON_ID} reason={reason} />
      <Button size="sm" variant="secondary" disabled={!validWindow || readiness.isFetching} aria-describedby={reason ? REFRESH_REASON_ID : undefined} onClick={() => void readiness.refetch()}>
        {readiness.isFetching ? 'Checking…' : 'Refresh checks'}
      </Button>
    </>
  );
}

/** The card head's right end: the checks' product, mode and window (remounted per plant, user and unit), then Refresh. */
function ReadinessActions({ guide }: { guide: GuideReadiness }) {
  return (
    <>
      <ReadinessFilterFields
        key={guide.storageKey}
        filters={guide.filters}
        onChange={guide.setFilters}
        timezone={guide.timezone}
        windowError={guide.invalidWindow ? WINDOW_ERROR : null}
      />
      <RefreshChecks guide={guide} />
    </>
  );
}

/**
 * The readiness checks of the unit chosen in the header (owner 14 Dec 2026): one framed card, its filters and Refresh
 * checks at the right of its head, no help; the loading line, or the error with Retry instead of the results (the step
 * badges are then cleared).
 */
export function ReadinessCard({ guide }: { guide: GuideReadiness }) {
  const { readiness, snapshot } = guide;
  return (
    <Section framed title="Readiness checks" actions={<ReadinessActions guide={guide} />}>
      <div className="space-y-3">
        {guide.clockError ? <FriendlyErrorAlert error={guide.clockError} onRetry={guide.retryClock} /> : null}
        {readiness.isError && <FriendlyErrorAlert error={readiness.error} onRetry={() => void readiness.refetch()} />}
        {readiness.isFetching && <p role="status" className="text-sm text-muted-foreground">Reading saved configuration and messages…</p>}
        {snapshot && <ReadinessResults snapshot={snapshot} timezone={guide.timezone} />}
      </div>
    </Section>
  );
}
