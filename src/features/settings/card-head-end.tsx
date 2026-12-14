import type { ReactNode } from 'react';
import { CardHelp, type CardHelpContent } from '@/features/ux-kit/card-help';

export interface CardHeadEndProps {
  /** the card's title, naming its "?" */
  title: string;
  /** a formula or hard rule only (owner 14 Dec 2026) */
  help?: CardHelpContent;
  /** the card's one "!" */
  notice?: ReactNode;
  /** the card's own action, last */
  children?: ReactNode;
}

/** The right end of a setting card's head (owner 14 Dec 2026): "?", "!", then the card's action button. */
export function CardHeadEnd({ title, help, notice, children }: CardHeadEndProps) {
  return (
    <>
      {help && <CardHelp cardTitle={title} content={help} />}
      {notice}
      {children}
    </>
  );
}
