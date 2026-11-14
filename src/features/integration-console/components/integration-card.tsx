import type { ReactNode } from 'react';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { Section } from '@/features/ux-kit/page-layout';

export interface IntegrationCardProps {
  title: string;
  /** the card's one help button (owner D10), last in its head; its eyebrow is the page name */
  help?: CardHelpContent;
  /** in the card head, before the help button (the card's one primary, Refresh, commands) */
  actions?: ReactNode;
  /** a status badge beside the title (page 56 ruling 8) */
  titleAside?: ReactNode;
  /** the title becomes a disclosure, closed unless `defaultOpen` (technical detail, a test card) */
  collapsible?: boolean;
  defaultOpen?: boolean;
  testId?: string;
  children: ReactNode;
}

/**
 * A card of the Integration pages: the report card (UI review X20, `Section framed`) with the title, its badge, the
 * actions and one help button in the head (page 56 rulings 8 and 9). Records, not period figures: no Provisional
 * marker, and each list keeps its own empty message (the framed card's report look).
 */
export function IntegrationCard({ title, help, actions, titleAside, collapsible, defaultOpen, testId, children }: IntegrationCardProps) {
  return (
    <Section
      framed
      title={title}
      help={help}
      actions={actions}
      titleAside={titleAside}
      collapsible={collapsible}
      defaultOpen={collapsible ? (defaultOpen ?? false) : undefined}
      attributes={testId ? { 'data-testid': testId } : undefined}
    >
      <div className="space-y-3">{children}</div>
    </Section>
  );
}
