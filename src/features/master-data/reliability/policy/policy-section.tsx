import { useId, type ReactNode } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { Section } from '@/features/ux-kit/page-layout';
import { CardHeadEnd } from '../shared/card-head-end';

/** Why a reader's "Propose" is closed (on hover, owner 13 Dec 2026). */
export const READERS_REASON = 'Manager approvers record new versions.';

export interface PolicySectionProps {
  title: string;
  /** the card's "?" (its rules only) */
  help: CardHelpContent;
  /** manager approvers propose; others see "Propose" closed with the reason on hover */
  canWrite: boolean;
  /** the version in force is loaded: "Propose" starts from it (hidden until then) */
  ready: boolean;
  onPropose: () => void;
  /** opt-in: actions before "Propose" (the derived-stop preview, ruling 11) */
  actions?: ReactNode;
  /** the read-only summary of the version in force */
  children: ReactNode;
  /** opt-in: the open "Propose" dialog */
  dialog?: ReactNode;
}

function ProposeButton({ title, canWrite, onPropose }: Pick<PolicySectionProps, 'title' | 'canWrite' | 'onPropose'>) {
  const reasonId = useId();
  return (
    <>
      <DisabledReason id={reasonId} reason={canWrite ? null : READERS_REASON} />
      <Button type="button" size="sm" variant="secondary" disabled={!canWrite} aria-describedby={canWrite ? undefined : reasonId} aria-label={`Propose new version of ${title}`} onClick={onPropose}>
        Propose
      </Button>
    </>
  );
}

/**
 * One setting card of Stop and plan policy (owner 14 Dec 2026): the version in force as label/value rows; the head ends
 * with "?" and "Propose" (small, grey), which opens the step dialog of a new version.
 */
export function PolicySection({ title, help, canWrite, ready, onPropose, actions, children, dialog }: PolicySectionProps) {
  const head = (
    <CardHeadEnd title={title} help={help}>
      {actions}
      {ready && <ProposeButton title={title} canWrite={canWrite} onPropose={onPropose} />}
    </CardHeadEnd>
  );
  return (
    <Section framed title={title} actions={head}>
      {children}
      {dialog}
    </Section>
  );
}
