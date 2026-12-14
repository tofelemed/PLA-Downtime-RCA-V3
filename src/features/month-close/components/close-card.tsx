import { useId, type ReactNode } from 'react';
import { KpiInfo } from '@/features/pla-analytics/dashboard/kpi-info';
import { cn } from '@/lib/utils';

export interface CloseCardProps {
  title: string;
  /** shown in brackets after the title */
  count?: string;
  /** what the card means; shown in the info tooltip at the head's right end, before the actions (owner 14 Dec 2026) */
  info?: ReactNode;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** A page block of the month close: card with an h2 title and optional count; the info tooltip then the actions on the right. */
export function CloseCard({ title, count, info, actions, className, children }: CloseCardProps) {
  const id = useId();
  const heading = (
    <h2 id={id} className="text-base font-semibold text-heading">
      {title}
      {count !== undefined && <span className="ml-1.5 font-normal text-muted-foreground">({count})</span>}
    </h2>
  );
  return (
    <section aria-labelledby={id} className={cn('min-w-0 rounded-lg border bg-card p-4', className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {heading}
        {(info || actions) && (
          <div className="ms-auto flex flex-wrap items-center gap-2">
            {info && <KpiInfo label={title} text={info} />}
            {actions}
          </div>
        )}
      </div>
      {children}
    </section>
  );
}
