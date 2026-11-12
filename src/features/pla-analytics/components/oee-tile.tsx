import { Link } from 'react-router-dom';
import type { KpiAggregateView } from '@/api/v2/types/reports';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useCalendarPreference } from '@/lib/dates';
import { StatusIcon } from '@/lib/icons';
import { unavailableReason } from '../dashboard/kpi-unavailable';
import { kpiText, QUALITY_STATE_LABELS } from '../model/display';
import type { TileDrill } from '../model/oee-card';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';

export interface OeeTileProps {
  title: string;
  view: KpiAggregateView | undefined;
  testId: string;
  /** default true; false when the card says the shared reason once under the tiles (`sharedUnavailableReason`) */
  showReason?: boolean;
  /** the rows behind the figure (owner rule: every KPI drills down), a flat "<label> ↗" link as on `KpiTile` */
  drill?: TileDrill;
}

/** "Above 100 %": the one flag a shown value can carry (provisional is said once per card, ok needs none). */
function AboveHundred({ view }: { view: KpiAggregateView | undefined }) {
  if (!view || view.value === null || view.quality !== 'exception') return null;
  return (
    <StatusBadge tone="danger" icon={StatusIcon.error} className="mt-1">
      {QUALITY_STATE_LABELS.exception}
    </StatusBadge>
  );
}

/** The value (or "—" when missing) and its drill; the value stays on one line, on a narrow tile the link wraps below it. */
function ValueRow({ text, drill }: { text: string | null; drill?: TileDrill }) {
  return (
    <div className="mt-2 flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
      <span className="whitespace-nowrap text-2xl font-semibold tabular-nums" data-testid="oee-tile-value">
        {text ?? <span aria-hidden="true">—</span>}
      </span>
      {drill && (
        <Link to={drill.to} className="shrink-0 text-sm text-primary hover:underline">
          {drill.label}
          <ExitGlyph />
        </Link>
      )}
    </div>
  );
}

/**
 * One OEE figure in the dashboard's tile look: small uppercase label, the value (or "—") with its drill, and without
 * a value "Not available" with the server's reason in the `kpiText` wording — unless the card says one shared reason
 * once (page 5 ruling 7). Never a default 87 % or 100 %. The meaning of the figure is in the card's help (owner D10).
 */
export function OeeTile({ title, view, testId, showReason = true, drill }: OeeTileProps) {
  const { digits } = useCalendarPreference();
  const reason = unavailableReason(view);
  const missing = reason !== null;
  return (
    <div className="min-w-0 rounded-md border bg-canvas p-3" data-testid={testId} data-value={view?.value ?? ''} data-reason={view?.reason ?? ''} data-reason-text={reason ?? ''}>
      <span className="line-clamp-2 min-w-0 text-xs font-medium uppercase tracking-wider text-muted-foreground">{title}</span>
      <ValueRow text={missing ? null : kpiText(view, digits)} drill={drill} />
      {missing && <p className="text-xs font-medium text-muted-foreground">{showReason ? kpiText(view, digits) : 'Not available'}</p>}
      <AboveHundred view={view} />
    </div>
  );
}
