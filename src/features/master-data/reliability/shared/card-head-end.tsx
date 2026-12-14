import type { ReactNode } from 'react';
import { CardHelp, type CardHelpContent } from '@/features/ux-kit/card-help';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';

export interface CardHeadEndProps {
  /** the card's title: names the "?" */
  title: string;
  /** opt-in: the "?" (a formula or a hard rule only) */
  help?: CardHelpContent;
  /** opt-in: the card's one "!" (several notices → one line each on hover) */
  warn?: string | readonly string[] | null;
  /** the card's own action buttons, last */
  children?: ReactNode;
}

/**
 * The right end of a card head (owner 14 Dec 2026): "?" then "!" then the card's own action button(s). The card's
 * filters sit on the left after the title (`Section titleAside`); pass this as the `Section`'s `actions`.
 */
export function CardHeadEnd({ title, help, warn, children }: CardHeadEndProps) {
  const hasWarn = Array.isArray(warn) ? warn.length > 0 : Boolean(warn);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {help && <CardHelp cardTitle={title} content={help} />}
      {hasWarn && warn && <WarnGlyph text={warn} />}
      {children}
    </div>
  );
}
