import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useUnitStateCoverage } from '@/api/v2/queries/reliability-unit-state';
import { useSourceAuthorityInForce } from '@/api/v2/queries/source-authority';
import { DAY_MS, rollingWindow } from '@/api/v2/queries/time-window';
import { flattenPages, useV2InfiniteList } from '@/api/v2/queries/use-v2-list';
import type { SignalView } from '@/api/v2/types/integration-mappings';
import type { UnitStateCoverageView } from '@/api/v2/types/reliability';
import { DerivedStopPreview } from '@/features/master-data/reliability/policy/derived-stop-preview';
import { ACTUALS_SOURCE_LABELS } from '@/features/plan-dashboard/model/actuals-labels';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { DateRangeInput, type InstantRange } from '@/features/ux-kit/date-inputs';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { formatDuration } from '@/features/ux-kit/format/duration';
import { plural } from '@/features/ux-kit/format/plural';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { labelOf, SIGNAL_TYPE_LABELS } from '@/features/ux-kit/labels';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { FLAT_EXIT } from '../components/band-links';
import { IntegrationCard } from '../components/integration-card';
import { APPROVED_SOURCE_HELP, COVERAGE_HELP, DERIVED_STOPS_HELP, REMAINING_SETUP_HELP, UNIT_SIGNALS_HELP } from './model/setup-help';

interface ReadinessProps {
  unitId: string;
  connectionId: string;
  timezone: string;
}

function UnitSignals({ unitId, connectionId }: Omit<ReadinessProps, 'timezone'>) {
  const numbers = useNumberFormat();
  const signals = useV2InfiniteList<SignalView>({ resource: 'signals', path: '/signals', query: { unitId, connectionId, limit: 200 }, key: { scope: { unitIds: [unitId] }, filters: { connectionId, setup: true } } });
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = signals;
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);
  const now = Date.now();
  const current = flattenPages(signals.data?.pages).filter((row) => Date.parse(row.effectiveFrom) <= now && (!row.effectiveTo || Date.parse(row.effectiveTo) > now));
  return (
    <IntegrationCard title="Signals of this unit" help={UNIT_SIGNALS_HELP}>
      <DataState state={dataStateOf(signals)} error={signals.error} onRetry={() => void signals.refetch()}>
        <p className="text-sm">{hasNextPage ? 'Loading remaining signal definitions…' : `${plural(current.length, 'current signal', 'current signals', numbers.number)} on this connection and unit.`}</p>
        {!hasNextPage && (
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {current.map((row) => (
              <li key={row.id}>
                {row.name}: {labelOf(SIGNAL_TYPE_LABELS, row.semanticType)}, source key <code className="break-all">{row.sourceKey}</code>
              </li>
            ))}
          </ul>
        )}
      </DataState>
    </IntegrationCard>
  );
}

function ApprovedSource({ unitId }: { unitId: string }) {
  const authority = useSourceAuthorityInForce(unitId);
  const exit = (
    <Link className={FLAT_EXIT} to={`/connectivity/source-authority?unitId=${unitId}`}>
      Source priority
      <ExitGlyph />
    </Link>
  );
  return (
    <IntegrationCard title="Approved output source" actions={exit} help={APPROVED_SOURCE_HELP}>
      <DataState state={dataStateOf(authority)} error={authority.error} onRetry={() => void authority.refetch()}>
        {authority.data && (
          <p className="text-sm">
            Approved primary output source: <strong>{ACTUALS_SOURCE_LABELS[authority.data.policy.primarySource] ?? authority.data.policy.primarySource}</strong> (version {authority.data.version}).
          </p>
        )}
      </DataState>
    </IntegrationCard>
  );
}

/** One line of stored state coverage: durations as the screens show them (QA M6) and where coverage starts (QA M3). */
function coverageSummaryText(view: UnitStateCoverageView, duration: (seconds: number) => string, dateTime: (iso: string) => string): string {
  const c = view.coverage;
  if (!c) return 'No state mapping in this window.';
  const start = view.coverageStartsAt ? `From ${dateTime(view.coverageStartsAt)}, when the first state mapping came into force: ` : '';
  const text = `${start}scheduled ${duration(c.scheduledSeconds)}; running ${duration(c.runningSeconds)}; stopped ${duration(c.knownStoppedSeconds)}; unknown ${duration(c.unknownSeconds)}.`;
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}${view.truncated ? ' Timeline display is truncated.' : ''}`;
}

function StoredCoverage({ unitId, timezone }: Omit<ReadinessProps, 'connectionId'>) {
  const numbers = useNumberFormat();
  const { shortDateTime } = useShortForms(timezone);
  const [range, setRange] = useState<InstantRange>(() => rollingWindow(DAY_MS));
  const coverage = useUnitStateCoverage(range.from && range.to ? { unitId, from: range.from, to: range.to } : null);
  const exit = (
    <Link className={FLAT_EXIT} to={`/master-data/unit-state?unitId=${unitId}`}>
      Unit state
      <ExitGlyph />
    </Link>
  );
  return (
    <IntegrationCard title="Stored state coverage" actions={exit} help={COVERAGE_HELP}>
      <DateRangeInput label="Coverage period" timeZone={timezone} value={range} onChange={setRange} textEntry toLabel="To" calendarPicker toolbar />
      <DataState state={dataStateOf(coverage)} error={coverage.error} onRetry={() => void coverage.refetch()}>
        {coverage.data && <p className="text-sm">{coverageSummaryText(coverage.data, (seconds) => formatDuration(seconds, 'long', numbers.digits), shortDateTime)}</p>}
      </DataState>
    </IntegrationCard>
  );
}

const REMAINING: ReadonlyArray<{ label: string; to: (unitId: string) => string }> = [
  // the card's name on Stop and plan policy (page 51 fix round 4, 51.2); the link opens that page for the unit
  { label: 'Stop detection', to: (unitId) => `/master-data/stop-policy?unitId=${unitId}` },
  { label: 'Profiles and approved rates', to: () => '/setup/profiles' },
  { label: 'Published calendars', to: () => '/setup/calendars' },
  { label: 'Plans and period accounting', to: () => '/planning' },
  { label: 'Valuation', to: () => '/finance' },
];

function RemainingSetup({ unitId }: { unitId: string }) {
  return (
    <IntegrationCard title="Remaining setup" help={REMAINING_SETUP_HELP}>
      <nav aria-label="Remaining extruder setup" className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {REMAINING.map((link) => (
          <Link key={link.label} className={FLAT_EXIT} to={link.to(unitId)}>
            {link.label}
            <ExitGlyph />
          </Link>
        ))}
      </nav>
    </IntegrationCard>
  );
}

/** The chosen unit's readiness (page 56 C21): one framed card each, one help each, every link of today kept. */
export function UnitReadiness({ unitId, connectionId, timezone }: ReadinessProps) {
  return (
    <div className="space-y-4">
      <UnitSignals unitId={unitId} connectionId={connectionId} />
      <ApprovedSource unitId={unitId} />
      <StoredCoverage unitId={unitId} timezone={timezone} />
      <IntegrationCard title="Derived stops and slowdowns" help={DERIVED_STOPS_HELP}>
        <DerivedStopPreview key={unitId} unitId={unitId} timezone={timezone} />
      </IntegrationCard>
      <RemainingSetup unitId={unitId} />
    </div>
  );
}
