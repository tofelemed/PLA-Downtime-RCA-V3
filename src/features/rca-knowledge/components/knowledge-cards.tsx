import type { ReactNode } from 'react';
import { Section } from '@/features/ux-kit/page-layout';
import { entriesHelp, sharedHelp } from '../model/knowledge-help';
import { SharedLessons } from './shared-lessons';

/**
 * The Entries view's card (page 24 ruling 7): one framed card whose title is read by screen readers only (the views row
 * names the view), with one help button, "About knowledge entries".
 */
export function EntriesCard({ children }: { children: ReactNode }) {
  return (
    <Section framed titleHidden title="Knowledge entries" help={entriesHelp()}>
      {children}
    </Section>
  );
}

/** The From other plants view's card: the shared lessons, read-only, with "About lessons from other plants". */
export function SharedCard() {
  return (
    <Section framed titleHidden title="Lessons from other plants" help={sharedHelp()}>
      <SharedLessons />
    </Section>
  );
}
