import { useId, type ComponentType, type ReactNode } from 'react';
import { Link, type To } from 'react-router-dom';
import { StatusIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';

/** What the icon tile measures (never the value's verdict): neutral, a mode/rate, a watch item, a loss, the action. */
export type KpiIconTone = 'neutral' | 'info' | 'warning' | 'danger' | 'action';

export interface KpiCardProps {
  label: string;
  /** null renders "—"; why it is missing goes in `caption` */
  value: ReactNode | null;
  /** the rows behind the figure (every KPI drills down): the whole card is the link */
  to: To;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  iconTone?: KpiIconTone;
  /** the one hover line: the figure's meaning and its supporting figures (owner 12 Dec: no text on the card) */
  caption: string;
  /** a server-flagged problem ("Above target"): danger edge, a glyph after the label, the word in the caption */
  alert?: string;
  testId?: string;
}

const ICON_TONE: Readonly<Record<KpiIconTone, string>> = {
  neutral: 'bg-status-unknown-bg text-status-unknown-fg',
  info: 'bg-status-info-bg text-status-info-fg',
  warning: 'bg-status-warning-bg text-status-warning-fg',
  danger: 'bg-status-danger-bg text-status-danger-fg',
  action: 'bg-surface-selected text-action-primary',
};

const CARD_CLASS =
  'group relative flex min-w-0 flex-col gap-1 rounded-xl border bg-card px-3.5 py-3 text-foreground no-underline transition-[border-color,box-shadow] hover:border-primary hover:shadow-[0_1px_0_var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
const CAPTION_CLASS =
  'pointer-events-none absolute inset-x-3 top-[calc(100%+6px)] z-20 rounded-md border border-border-strong bg-popover px-2.5 py-1.5 text-xs font-normal text-popover-foreground opacity-0 shadow-md transition-opacity delay-300 group-hover:opacity-100 group-focus-visible:opacity-100';

/**
 * The KPI card (CPA headed card; owner P01 12 Dec 2026): label top-left, an icon tile top-right tinted by what it
 * measures, the value — nothing else on the card. The meaning and supporting figures are the hover line, and the whole
 * card opens the rows behind the figure.
 */
export function KpiCard({ label, value, to, icon: Icon, iconTone = 'neutral', caption, alert, testId }: KpiCardProps) {
  const captionId = useId();
  const hover = alert ? `${alert} · ${caption}` : caption;
  return (
    <Link to={to} data-testid={testId} aria-describedby={captionId} className={cn(CARD_CLASS, alert && 'shadow-[inset_3px_0_0_var(--traverse-status-danger-fg)]')}>
      <span className="flex min-h-7 items-start justify-between gap-2">
        <span className="text-[13px] font-semibold leading-snug">
          {label}
          {alert && <StatusIcon.error className="ms-1 inline h-3.5 w-3.5 align-[-2px] text-status-danger-fg" aria-hidden data-testid="kpi-card-alert" />}
        </span>
        <span className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-lg', ICON_TONE[iconTone])}>
          <Icon className="h-4 w-4" aria-hidden />
        </span>
      </span>
      <span className="whitespace-nowrap text-[22px] font-semibold leading-tight tabular-nums" data-testid="kpi-card-value">
        {value ?? '—'}
      </span>
      <span id={captionId} role="tooltip" className={CAPTION_CLASS}>
        {hover}
      </span>
    </Link>
  );
}

/** The KPI strip: five cards a row from 1280 px, two below 960 px (CPA Overview grid). */
export function KpiCardGrid({ children, testId }: { children: ReactNode; testId?: string }) {
  return (
    <div data-testid={testId} className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      {children}
    </div>
  );
}
