import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { plural } from '@/features/ux-kit/format/plural';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { cn } from '@/lib/utils';
import { withPeriodList } from '../model/period-list';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

export interface CountItem {
  key: string;
  label: string;
  count: number;
}

/** One neutral chip look for every count (page 6 ruling 7, design system §13 rules 4 and 6): no count takes a status colour. */
const CHIP = 'inline-flex items-center whitespace-nowrap rounded-md border bg-surface-raised px-2.5 py-0.5 text-xs tabular-nums';

/**
 * One count as "Draft: 37". With `linked` a non-zero count is a link that looks like one (action colour, semibold) and opens the periods behind it (`?periods=<state>`, UX D-6); a zero count is muted, other counts plain.
 */
export function CountChip({ item, testId, linked }: { item: CountItem; testId: string; linked: boolean }) {
  const { number, text } = useNumberFormat();
  const [search] = useLatestSearchParams();
  const words = `${text(item.label)}: ${number(item.count)}`;
  const data = { 'data-key': item.key, 'data-count': item.count };
  if (!linked || item.count === 0) {
    return (
      <span className={cn(CHIP, item.count === 0 && 'bg-transparent text-muted-foreground')} data-testid={testId} {...data}>
        {words}
      </span>
    );
  }
  return (
    <Link
      to={withPeriodList(search, item.key)}
      aria-label={`List the ${plural(item.count, 'period', 'periods', number)}: ${text(item.label)}`}
      // semibold, so the link is not told by colour alone; tall enough to tap on a phone (UI review 6.4)
      className={cn(LINK_CLASS, CHIP, 'min-h-8 font-semibold sm:min-h-0')}
      data-testid={`${testId}-link`}
      data-key={item.key}
    >
      <span data-testid={testId} {...data}>
        {words}
      </span>
    </Link>
  );
}

/** A labelled row of the status and quality cards: the label column, then its figure (the two cards share this look). */
export function FigureRow({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid items-center gap-x-3 gap-y-1.5 text-sm sm:grid-cols-[11rem_minmax(0,1fr)]">
      <span className="text-muted-foreground">{title}</span>
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">{children}</div>
    </div>
  );
}

/** A labelled row of count chips; `linked` makes its non-zero counts open their period list. */
export function CountRow({ title, items, testId, linked = false }: { title: string; testId: string; items: readonly CountItem[]; linked?: boolean }) {
  return (
    <FigureRow title={title}>
      {items.map((item) => (
        <CountChip key={item.key} item={item} testId={testId} linked={linked} />
      ))}
    </FigureRow>
  );
}
