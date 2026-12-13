import type { KpiAggregateView } from '@/api/v2/types/reports';
import type { KpiDrill } from '@/features/pla-analytics/dashboard/kpi-tile';
import { unavailableReason } from '@/features/pla-analytics/dashboard/kpi-unavailable';
import { KpiCard } from '@/features/ux-kit/kpi-card';
import { cn } from '@/lib/utils';
import { findMetric, tileInfo, type TileSpec } from '../model/kpi-display';
import { kpiLookOf } from '../model/kpi-look';
import { FigureValue } from './figure-value';

export interface FigureCardsProps {
  tiles: readonly TileSpec[];
  views: readonly KpiAggregateView[] | undefined;
  /** the rows behind a figure with a value (null: no list holds only its stops) */
  drillOf: (metric: string) => KpiDrill | null;
  testId?: string;
  /** the cards' id prefix (default `kpi-`): the calendar-basis row uses `kpi-calendar-` so no id repeats on the card */
  idPrefix?: string;
  /** opt-in: the grid's column classes instead of the row's own count (e.g. two by two inside a half-width column) */
  gridClass?: string;
}

/** Cards a row from 1024 px: the row's own count (five or six), three from 640 px, two on phones. */
const COLUMNS: Readonly<Record<number, string>> = {
  4: 'sm:grid-cols-4',
  5: 'sm:grid-cols-3 lg:grid-cols-5',
  6: 'sm:grid-cols-3 lg:grid-cols-6',
};

/** The hover line: for a "—" the server's reason first, then the definition; an exception's word is the card's alert. */
function captionOf(spec: TileSpec, view: KpiAggregateView | undefined): string {
  if (!view || view.value === null) return `Not available: ${unavailableReason(view) ?? 'no data'}. ${spec.note}.`;
  return view.quality === 'exception' ? spec.note : tileInfo(spec, view);
}

function FigureCard({ spec, view, drill, idPrefix }: { spec: TileSpec; view: KpiAggregateView | undefined; drill: KpiDrill | null; idPrefix: string }) {
  const value = view?.value ?? null;
  const look = kpiLookOf(spec.metric);
  return (
    <div className="grid min-w-0" data-testid={`${idPrefix}${spec.metric}`} data-value={value ?? ''}>
      <KpiCard
        label={spec.title}
        value={value === null ? null : <FigureValue spec={spec} value={value} />}
        to={value === null || !drill ? undefined : drill.to}
        icon={look.icon}
        iconTone={look.tone}
        caption={captionOf(spec, view)}
        alert={view?.quality === 'exception' ? 'Above 100 %' : undefined}
        testId={`${idPrefix}${spec.metric}-card`}
      />
    </div>
  );
}

/**
 * One row of period figures as KPI cards (owner P01, 13 Dec 2026): label, icon and the server's value only; the meaning —
 * and for a "—" the server's reason — on hover; the whole card opens the stops behind the figure, a figure no list holds
 * (micro-stops, equivalent downtime, maintenance overrun, calendar MTBF) is a static card. Nothing is added up here.
 */
export function FigureCards({ tiles, views, drillOf, testId, idPrefix = 'kpi-', gridClass }: FigureCardsProps) {
  return (
    <div className={cn('grid grid-cols-2 gap-3', gridClass ?? COLUMNS[tiles.length])} data-testid={testId}>
      {tiles.map((spec) => (
        <FigureCard key={spec.metric} spec={spec} view={findMetric(views, spec.metric)} drill={drillOf(spec.metric)} idPrefix={idPrefix} />
      ))}
    </div>
  );
}
