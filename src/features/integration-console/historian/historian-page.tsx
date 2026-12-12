import { lazy, Suspense, useMemo, useState } from 'react';
import { useSignalCatalog, useSignalSamples } from '@/api/v2/queries/signals';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import type { SignalView } from '@/api/v2/types/integration-mappings';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { IntegrationCard } from '../components/integration-card';
import { HistorianBand } from './historian-band';
import { samplesHelp, trendHelp } from './historian-help';
import { MAX_TREND_DAYS, samplesCsv, tooLong, trendSegments, unplottedReason, unplottedText } from './historian-model';
import { SamplesOfSelect, SamplesTable, type SampleSeries } from './samples-table';
import { useHistorianParams } from './use-historian-params';

const TrendChart = lazy(() => import('./trend-chart').then((module) => ({ default: module.TrendChart })));

const NO_SIGNALS = 'No signals are defined yet. A SuperAdmin defines them on a connection under Connectivity.';

function download(csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'signal-samples.csv';
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Enhanced Historian (page 59): trends of the plant's typed signals (stored samples, plant time, the plant calendar), up
 * to five signals over at most 31 days, with the samples table and a CSV export (UTC). The trend is in the URL, so it
 * can be bookmarked. Read-only: signals are defined under Connectivity. Who opens it is decided by the route gate
 * (SuperAdmin only, owner 18 Oct 2026, Ask 59.1 (a)); the page keeps its own analysis gate as a second line.
 */
export function HistorianPage() {
  const { canViewAnalysis } = useCapabilities();
  if (!canViewAnalysis) {
    return (
      <Page width="wide">
        <PageHeader eyebrow="Integration" title="Enhanced historian" breadcrumbs={false} />
        <DataState state="no-permission" />
      </Page>
    );
  }
  return <HistorianContent />;
}

interface Loaded extends SampleSeries {
  maxGapSeconds: number;
}

/** The trended series: loaded ones, the failed ones with their retry, and whether any is still loading. */
function useTrendSeries(signalIds: readonly string[], range: { from: string | null; to: string | null }, catalog: readonly SignalView[]) {
  const invalid = tooLong(range.from, range.to);
  const windows = useMemo(
    () => (invalid || !range.from || !range.to ? [] : signalIds.map((signalId) => ({ signalId, from: range.from as string, to: range.to as string }))),
    [invalid, range.from, range.to, signalIds],
  );
  const results = useSignalSamples(windows);
  const signalOf = (id: string) => catalog.find((signal) => signal.id === id);
  const loaded: Loaded[] = windows.flatMap((window, index) => {
    const data = results[index]?.data;
    const signal = signalOf(window.signalId);
    return data ? [{ id: window.signalId, name: signal?.name ?? 'Unknown signal', uom: signal?.canonicalUom ?? null, maxGapSeconds: signal?.maxGapSeconds ?? 0, samples: data.samples }] : [];
  });
  const failed = results.filter((result) => result.isError);
  return { invalid, loaded, failed, loading: results.some((result) => result.isLoading) };
}

/** The plant clock and the period the trend is drawn on. */
interface TrendView {
  timezone: string;
  multiDay: boolean;
  span: { from: number; to: number } | null;
}

/** The period as instants (none until both ends are set); over two days the gap words carry the date. */
function trendViewOf(range: { from: string | null; to: string | null }, timezone: string): TrendView {
  const span = range.from && range.to ? { from: Date.parse(range.from), to: Date.parse(range.to) } : null;
  return { timezone, multiDay: Boolean(span && span.to - span.from > 2 * 86_400_000), span };
}

interface TrendNote {
  id: string;
  text: string;
}

/** The loaded signals the trend draws, and a line for each one it does not (UI review 59.4–59.5). */
function splitTrend(loaded: readonly Loaded[]): { drawn: Loaded[]; notes: TrendNote[] } {
  const drawn: Loaded[] = [];
  const notes: TrendNote[] = [];
  for (const entry of loaded) {
    const reason = unplottedReason(entry.samples);
    if (reason) notes.push({ id: entry.id, text: unplottedText(entry.name, reason) });
    else drawn.push(entry);
  }
  return { drawn, notes };
}

/** Under the trend (or in its place when nothing is drawn): why each of those signals has no line, never an empty frame. */
function UnplottedNotes({ notes }: { notes: readonly TrendNote[] }) {
  if (notes.length === 0) return null;
  return (
    <ul className="space-y-1 text-sm text-muted-foreground" data-testid="trend-unplotted">
      {notes.map((note) => (
        <li key={note.id}>{note.text}</li>
      ))}
    </ul>
  );
}

function TrendBody({ signalIds, catalogEmpty, trend, view }: { signalIds: readonly string[]; catalogEmpty: boolean; trend: ReturnType<typeof useTrendSeries>; view: TrendView }) {
  const failures = trend.failed.map((result, index) => (
    <div key={index} className="flex flex-wrap items-start gap-2">
      <div className="min-w-0 flex-1">
        <FriendlyErrorAlert error={result.error} />
      </div>
      <Button variant="outline" onClick={() => void result.refetch()}>
        Retry
      </Button>
    </div>
  ));
  if (signalIds.length === 0) return <DataState state="empty" detail={catalogEmpty ? NO_SIGNALS : 'Choose one or more signals to trend.'} />;
  if (trend.loading) return <DataState state="loading" />;
  const { drawn, notes } = splitTrend(trend.loaded);
  return (
    <>
      {failures}
      {drawn.length > 0 && view.span && (
        <Suspense fallback={<DataState state="loading" />}>
          <TrendChart series={drawn.map((entry) => ({ id: entry.id, name: entry.name, ...trendSegments(entry.samples, entry.maxGapSeconds) }))} timezone={view.timezone} multiDay={view.multiDay} span={view.span} />
        </Suspense>
      )}
      <UnplottedNotes notes={notes} />
    </>
  );
}

function HistorianContent() {
  const tenantId = useV2TenantId();
  const { timezone } = usePlantTimezone();
  const { signalIds, range, setSignalIds, setRange } = useHistorianParams(timezone);
  const catalog = useSignalCatalog();
  const trend = useTrendSeries(signalIds, range, catalog.items);
  const [samplesOf, setSamplesOf] = useState('');
  const shownId = trend.loaded.some((entry) => entry.id === samplesOf) ? samplesOf : (trend.loaded[0]?.id ?? '');
  const view = trendViewOf(range, timezone);
  const onExport = trend.loaded.length > 0 ? () => download(samplesCsv(trend.loaded)) : null;
  return (
    <Page width="wide">
      <PageHeader eyebrow="Integration" title="Enhanced historian" breadcrumbs={false} />
      {!tenantId ? (
        <DataState state="no-permission" detail="Choose a plant to see its signals." />
      ) : (
        <div className="min-w-0 space-y-4">
          <HistorianBand catalog={catalog.items} signalIds={signalIds} range={range} timezone={timezone} invalid={trend.invalid} onSignals={setSignalIds} onRange={setRange} onExport={onExport} />
          {trend.invalid && <p role="alert" className="text-sm text-danger">Choose a period of at most {MAX_TREND_DAYS} days.</p>}
          <IntegrationCard title="Trend" help={trendHelp()}>
            <div className="min-w-0 space-y-4" data-testid="historian">
              <TrendBody signalIds={signalIds} catalogEmpty={catalog.items.length === 0 && !catalog.isLoading} trend={trend} view={view} />
            </div>
          </IntegrationCard>
          {trend.loaded.length > 0 && (
            <IntegrationCard title="Samples" help={samplesHelp()} actions={<SamplesOfSelect series={trend.loaded} shownId={shownId} onChange={setSamplesOf} />}>
              <SamplesTable series={trend.loaded} timezone={timezone} shownId={shownId} />
            </IntegrationCard>
          )}
        </div>
      )}
    </Page>
  );
}
