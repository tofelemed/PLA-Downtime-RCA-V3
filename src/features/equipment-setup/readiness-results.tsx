import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { EquipmentReadinessView, ReadinessCheckView, ReadinessStatus } from '@/api/v2/types/equipment-readiness';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { listDateTime } from '@/features/event-hub/model/list-date';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useSiteWords } from '@/features/ux-kit/use-shows-sites';
import { useCalendarPreference } from '@/lib/dates';
import { canOpenStep, SETUP_STEPS } from './setup-steps';
import { STATUS_LABELS } from './readiness-model';
import { ReadinessBadge } from './readiness-status';
import { StepRecord } from './step-record';

/** Today's order of severity: missing first, optional last. */
const PRIORITY: readonly ReadinessStatus[] = ['missing', 'needs_attention', 'not_checked', 'ready', 'optional'];

/** "As of 14 Nov 10:42": the short plant form, the year only outside the current plant year (the zone named by the shell). */
function useAsOf(asOf: string, timeZone: string): string {
  const preference = useCalendarPreference();
  return useMemo(() => listDateTime({}, { ...preference, timeZone }, new Date().toISOString())(asOf), [asOf, preference, timeZone]);
}

/** "Missing 2 · Needs attention 1 · Passed 17": only the non-zero parts, in the list's order. */
function StatusLine({ snapshot, timezone }: { snapshot: EquipmentReadinessView; timezone: string }) {
  const numbers = useNumberFormat();
  const asOf = useAsOf(snapshot.asOf, timezone);
  const parts = PRIORITY.map((status) => [status, snapshot.checks.filter((check) => check.status === status).length] as const).filter(([, count]) => count > 0);
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
      <span data-testid="readiness-line">{parts.map(([status, count]) => `${STATUS_LABELS[status]} ${numbers.number(count)}`).join(' · ')}</span>
      <span className="text-xs text-muted-foreground">As of {asOf}</span>
    </p>
  );
}

function CheckItem({ check, unitId }: { check: ReadinessCheckView; unitId: string }) {
  const capabilities = useCapabilities();
  const numbers = useNumberFormat();
  const words = useSiteWords();
  // a check of a step the guide no longer lists (signals, unit state, source priority, telemetry: owner 12 Dec 2026) has no link
  const step = SETUP_STEPS.find((candidate) => candidate.id === check.stepId);
  return (
    <li className="grid content-start gap-1 border-t py-2.5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{check.label}</h3>
        <ReadinessBadge status={check.status} />
      </div>
      <span className="text-muted-foreground">{numbers.text(words(check.detail))}</span>
      {check.coverage !== null && <span className="text-xs">Coverage {numbers.percent(check.coverage * 100, 1)}</span>}
      {step && canOpenStep(step, capabilities) && (
        <StepRecord step={step} unitId={unitId} enabled>
          {(selection) => (
            <Link to={step.to(selection)} aria-label={`Go to ${step.page}`} className="justify-self-start font-medium text-primary hover:underline">
              {step.page}
              <ExitGlyph />
            </Link>
          )}
        </StepRecord>
      )}
    </li>
  );
}

/**
 * The readiness result (page 43 ruling 11): one line of the non-zero parts and "As of", then every check, always open,
 * two columns from 1024 px, each with its step's page link for the roles that may open it.
 */
export function ReadinessResults({ snapshot, timezone }: { snapshot: EquipmentReadinessView; timezone: string }) {
  const checks = [...snapshot.checks].sort((a, b) => PRIORITY.indexOf(a.status) - PRIORITY.indexOf(b.status));
  return (
    <div className="space-y-3">
      <StatusLine snapshot={snapshot} timezone={timezone} />
      <ul aria-label="Equipment readiness checks" className="grid gap-x-6 lg:grid-cols-2">
        {checks.map((check) => <CheckItem key={check.id} check={check} unitId={snapshot.unitId} />)}
      </ul>
    </div>
  );
}
