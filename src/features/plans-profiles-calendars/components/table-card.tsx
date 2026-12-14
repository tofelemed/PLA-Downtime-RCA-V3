import type { ReactNode } from 'react';
import { CardHelp, type CardHelpContent } from '@/features/ux-kit/card-help';
import { Section } from '@/features/ux-kit/page-layout';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';

export interface TableCardProps {
  title: string;
  /** opt-in: state badges right after the title */
  badges?: ReactNode;
  /** opt-in: the card's own filters, left-aligned after the title */
  filters?: ReactNode;
  /** opt-in: the "?" (a formula or a hard rule only) */
  help?: CardHelpContent;
  /** opt-in: the card's one "!", each notice one line of its hover */
  warn?: string | readonly string[];
  /** opt-in: the buttons that act on this card's rows, at the right end of the head */
  actions?: ReactNode;
  id?: string;
  testId?: string;
  children: ReactNode;
}

/**
 * A framed card of Shifts & rates (owner 14 Dec 2026): the head reads [title][badges][filters] ……… [?][!][actions], the
 * filters left after the title, the "?", the "!" and the card's own buttons at the right end.
 */
export function TableCard({ title, badges, filters, help, warn, actions, id, testId, children }: TableCardProps) {
  const warnings = typeof warn === 'string' ? [warn] : (warn ?? []);
  const aside =
    badges || filters ? (
      <>
        {badges}
        {filters && <div className="flex flex-wrap items-center gap-2">{filters}</div>}
      </>
    ) : undefined;
  const end =
    help || warnings.length > 0 || actions ? (
      <>
        {help && <CardHelp cardTitle={title} content={help} />}
        {warnings.length > 0 && <WarnGlyph text={warnings} />}
        {actions}
      </>
    ) : undefined;
  return (
    <Section framed id={id} title={title} titleAside={aside} actions={end} attributes={testId ? { 'data-testid': testId } : undefined}>
      {children}
    </Section>
  );
}
