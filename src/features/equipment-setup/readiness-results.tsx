import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { EquipmentReadinessView, ReadinessCheckView, ReadinessStatus } from '@/api/v2/types/equipment-readiness';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { listDateTime } from '@/features/event-hub/model/list-date';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { useNumberFormat, type NumberFormat } from '@/features/ux-kit/use-number-format';
import { useSiteWords } from '@/features/ux-kit/use-shows-sites';
import { useCalendarPreference } from '@/lib/dates';
import { canOpenStep, SETUP_STEPS } from './setup-steps';
import { STATUS_LABELS } from './readiness-model';
import { ReadinessBadge } from './readiness-status';
import { StepRecord } from './step-record';

/** Today's order of severity: missing first, optional last. */
const PRIORITY: readonly ReadinessStatus[] = ['missing', 'needs_attention', 'not_checked', 'ready', 'optional'];

/** "As of 14 Nov 10:42": the short plant form, the year only outside the current plant year. */
function useAsOf(asOf: string, timeZone: string): string {
  const preference = useCalendarPreference();
  return useMemo(() => listDateTime({}, { ...preference, timeZone }, new Date().toISOString())(asOf), [asOf, preference, timeZone]);
}

/** "Missing 2 · Needs attention 1 · Passed 17": only the non-zero parts, in the table's order, and the data time. */
function StatusLine({ snapshot, timezone }: { snapshot: EquipmentReadinessView; timezone: string }) {
  const numbers = useNumberFormat();
  const asOf = useAsOf(snapshot.asOf, timezone);
  const parts = PRIORITY.map((status) => [status, snapshot.checks.filter((check) => check.status === status).length] as const).filter(([, count]) => count > 0);
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
      <span data-testid="readiness-line">{parts.map(([status, count]) => `${STATUS_LABELS[status]} ${numbers.number(count)}`).join(' · ')}</span>
      <span className="text-xs text-muted-foreground">As of {asOf}</span>
    </p>
  );
}

/** The check's step page as a small grey button; none for a step the guide no longer lists or the role cannot open. */
function CheckPage({ check, unitId }: { check: ReadinessCheckView; unitId: string }) {
  const capabilities = useCapabilities();
  // a check of a step the guide no longer lists (signals, unit state, source priority, telemetry: owner 12 Dec 2026) has no page
  const step = SETUP_STEPS.find((candidate) => candidate.id === check.stepId);
  if (!step || !canOpenStep(step, capabilities)) return null;
  return (
    <StepRecord step={step} unitId={unitId} enabled>
      {(selection) => (
        <Button asChild size="sm" variant="secondary">
          <Link to={step.to(selection)} aria-label={`Go to ${step.page}`}>
            {step.page}
          </Link>
        </Button>
      )}
    </StepRecord>
  );
}

interface ColumnInput {
  unitId: string;
  numbers: NumberFormat;
  words: (text: string) => string;
  withCoverage: boolean;
}

function columnsOf({ unitId, numbers, words, withCoverage }: ColumnInput): Array<DataTableColumn<ReadinessCheckView>> {
  const coverage: DataTableColumn<ReadinessCheckView> = { id: 'coverage', header: 'Coverage', align: 'right', nowrap: true, cell: (check) => (check.coverage === null ? '' : numbers.percent(check.coverage * 100, 1)) };
  return [
    { id: 'check', header: 'Check', cell: (check) => check.label },
    { id: 'status', header: 'Status', nowrap: true, cell: (check) => <ReadinessBadge status={check.status} /> },
    { id: 'detail', header: 'Detail', cell: (check) => numbers.text(words(check.detail)) },
    ...(withCoverage ? [coverage] : []),
    { id: 'page', header: <span className="sr-only">Page</span>, headerLabel: 'Page', align: 'right', nowrap: true, cell: (check) => <CheckPage check={check} unitId={unitId} /> },
  ];
}

/**
 * The readiness result (owner 14 Dec 2026, the shared table): the non-zero parts and "As of" on one line, then every
 * check by severity — check, status, detail, coverage (when any check has one) and its step page, a small button.
 */
export function ReadinessResults({ snapshot, timezone }: { snapshot: EquipmentReadinessView; timezone: string }) {
  const numbers = useNumberFormat();
  const words = useSiteWords();
  const checks = [...snapshot.checks].sort((a, b) => PRIORITY.indexOf(a.status) - PRIORITY.indexOf(b.status));
  const withCoverage = checks.some((check) => check.coverage !== null);
  return (
    <div className="space-y-3">
      <StatusLine snapshot={snapshot} timezone={timezone} />
      <DataTable
        caption="Equipment readiness checks"
        columns={columnsOf({ unitId: snapshot.unitId, numbers, words, withCoverage })}
        rows={checks}
        getRowKey={(check) => check.id}
        pager="none"
        empty={{ title: 'No checks', text: 'The server returned no checks for this scope.' }}
      />
    </div>
  );
}
