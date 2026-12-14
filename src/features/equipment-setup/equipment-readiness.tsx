import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { Section } from '@/features/ux-kit/page-layout';
import { ReadinessFilterFields } from './readiness-filter-fields';
import { WINDOW_ERROR } from './readiness-model';
import { ReadinessResults } from './readiness-results';
import type { SetupPhaseId } from './setup-steps';
import type { GuideReadiness } from './use-guide-readiness';

const REFRESH_REASON_ID = 'readiness-refresh-reason';

/** "Refresh checks" (grey, small; "Checking…" while it runs), disabled with its reason on hover while the window is invalid. */
export function RefreshChecks({ guide }: { guide: GuideReadiness }) {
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

/** The checks' product, mode and window (remounted per plant, user and unit), on the left of the head. */
export function ReadinessFilters({ guide }: { guide: GuideReadiness }) {
  return (
    <ReadinessFilterFields
      key={guide.storageKey}
      filters={guide.filters}
      onChange={guide.setFilters}
      timezone={guide.timezone}
      windowError={guide.invalidWindow ? WINDOW_ERROR : null}
    />
  );
}

export interface ReadinessBodyProps {
  guide: GuideReadiness;
  /** only this phase's checks; every check by phase when left out */
  phase?: SetupPhaseId;
}

/** The loading line, or the error with Retry instead of the results (the step badges are then cleared), then the results. */
export function ReadinessBody({ guide, phase }: ReadinessBodyProps) {
  const { readiness, snapshot } = guide;
  return (
    <div className="space-y-3">
      {guide.clockError ? <FriendlyErrorAlert error={guide.clockError} onRetry={guide.retryClock} /> : null}
      {readiness.isError && <FriendlyErrorAlert error={readiness.error} onRetry={() => void readiness.refetch()} />}
      {readiness.isFetching && <p role="status" className="text-sm text-muted-foreground">Reading saved configuration and messages…</p>}
      {snapshot && <ReadinessResults snapshot={snapshot} timezone={guide.timezone} phase={phase} />}
    </div>
  );
}

/**
 * A phase's readiness checks for the unit chosen in the header (owner 14 Dec 2026): one framed card "Readiness", its
 * filters on the left of its head after the title and "Refresh checks" at the right end, no help.
 */
export function ReadinessCard({ guide, phase }: { guide: GuideReadiness; phase: SetupPhaseId }) {
  return (
    <Section framed title="Readiness" titleAside={<ReadinessFilters guide={guide} />} actions={<RefreshChecks guide={guide} />} attributes={{ 'data-testid': 'readiness-card' }}>
      <ReadinessBody guide={guide} phase={phase} />
    </Section>
  );
}
