import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { Section } from '@/features/ux-kit/page-layout';
import { readinessHelp } from './readiness-help';
import { ReadinessResults } from './readiness-results';
import type { GuideReadiness } from './use-guide-readiness';

const REFRESH_REASON_ID = 'readiness-refresh-reason';

/** "Refresh checks" (outline; "Checking…" while it runs), disabled with its reason beside it while the window is invalid. */
function RefreshChecks({ guide }: { guide: GuideReadiness }) {
  const { readiness, validWindow } = guide;
  const reason = guide.invalidWindow ? 'Choose a valid window first.' : null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <DisabledReason id={REFRESH_REASON_ID} reason={reason} />
      <Button size="sm" variant="outline" disabled={!validWindow || readiness.isFetching} aria-describedby={reason ? REFRESH_REASON_ID : undefined} onClick={() => void readiness.refetch()}>
        {readiness.isFetching ? 'Checking…' : 'Refresh checks'}
      </Button>
    </div>
  );
}

/**
 * The readiness checks of the unit chosen in the band (page 43 rulings 10–12): a framed report card with Refresh checks
 * and its help; the loading line, or the error with Retry instead of the results (the step badges are then cleared).
 */
export function ReadinessCard({ guide }: { guide: GuideReadiness }) {
  const { readiness, snapshot } = guide;
  return (
    <Section framed title="Readiness checks" actions={<RefreshChecks guide={guide} />} help={readinessHelp(guide.dayStart)}>
      <div className="space-y-3">
        {guide.clockError ? <FriendlyErrorAlert error={guide.clockError} onRetry={guide.retryClock} /> : null}
        {readiness.isError && <FriendlyErrorAlert error={readiness.error} onRetry={() => void readiness.refetch()} />}
        {readiness.isFetching && <p role="status" className="text-sm text-muted-foreground">Reading saved configuration and telemetry…</p>}
        {snapshot && <ReadinessResults snapshot={snapshot} timezone={guide.timezone} />}
      </div>
    </Section>
  );
}
