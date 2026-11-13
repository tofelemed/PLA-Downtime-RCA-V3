import type { ReactNode } from 'react';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { Section } from '@/features/ux-kit/page-layout';
import { cn } from '@/lib/utils';

export interface CaseCardProps {
  title: string;
  /** opt-in: the card's status badge beside the title (e.g. "Guide", a save state, "Locked") */
  status?: ReactNode;
  /** the card's one help button (owner D10), its parts named per card (page 19 ruling 8) */
  help?: CardHelpContent;
  /**
   * until a tab's phase gives the card its `help`: the old ⓘ text, shown as the help's one part "What it shows".
   * `help` wins when both are given.
   */
  info?: ReactNode;
  /** until a tab's phase drops it (each fact once, rulings 18, 32, 34): a count after the title, muted */
  count?: ReactNode;
  /** at the right of the title row, before the help button */
  actions?: ReactNode;
  /** DOM id (deep links such as `#rca-workflow`) */
  id?: string;
  testId?: string;
  className?: string;
  children: ReactNode;
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** Every card help of the workspace sits under the page's own name (page 19 close), as page 25's under "Knowledge entry". */
const CASE_HELP_EYEBROW = 'Investigation';

/** The help of a card that still carries its old ⓘ text: one part, titled "About <card>" in lower case (owner word rule). */
function helpOf({ title, help, info }: Pick<CaseCardProps, 'title' | 'help' | 'info'>): CardHelpContent | undefined {
  if (help) return { ...help, eyebrow: CASE_HELP_EYEBROW };
  if (!info) return undefined;
  return { eyebrow: CASE_HELP_EYEBROW, title: `About ${lowerFirst(title)}`, sections: [{ heading: 'What it shows', text: info }] };
}

/**
 * A card of the investigation workspace (page 19 ruling 8): the framed report card (`Section framed`, X20) — a
 * `text-base` title with its status badge beside it, the actions, one help button last — and the compact report look
 * for the tables and states inside (their own empty lines, no Provisional marker). Every RCA case card uses it.
 */
export function CaseCard({ title, status, help, info, count, actions, id, testId, className, children }: CaseCardProps) {
  const counted = count !== undefined && (
    <span className="whitespace-nowrap text-sm text-muted-foreground" data-testid="card-count">
      {count}
    </span>
  );
  const aside = status || counted ? <>{status}{counted}</> : undefined;
  return (
    <Section framed title={title} titleAside={aside} actions={actions} help={helpOf({ title, help, info })} id={id} className={cn('scroll-mt-24', className)} attributes={{ 'data-testid': testId }}>
      {/* the card's parts keep their 12 px rhythm inside the section's one content box */}
      <div className="space-y-3">{children}</div>
    </Section>
  );
}
