import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { RcaGateIssue } from '@/api/v2/types/rca-workflow';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { StatusIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { gateMessage, type GateLinks } from '../../model/gate-messages';

/** How a row reads: a blocker of the next move, advice (never blocks), met, or a plain fact. */
export type RowKind = 'blocker' | 'advice' | 'met' | 'fact';

const ICONS = { blocker: StatusIcon.error, advice: StatusIcon.info, met: StatusIcon.success, fact: StatusIcon.pending } as const;

const ICON_CLASS: Readonly<Record<RowKind, string>> = {
  blocker: 'text-status-danger-fg',
  advice: 'text-status-info-fg',
  met: 'text-status-success-fg',
  fact: 'text-muted-foreground',
};

const KIND_WORDS: Readonly<Record<RowKind, string>> = { blocker: 'Blocks', advice: 'Advice', met: 'Met', fact: '' };

export interface NextStepRowProps {
  kind: RowKind;
  children: ReactNode;
  /** at the row's end: the fix link, a count, or where the text is asked for */
  value?: ReactNode;
  testId?: string;
  code?: string;
}

/** One line of Next step: glyph, words, and at its end the link that fixes it or the figure. */
export function NextStepRow({ kind, children, value, testId, code }: NextStepRowProps) {
  const Icon = ICONS[kind];
  return (
    <li className="grid grid-cols-[1rem_minmax(0,1fr)_auto] items-start gap-x-2 py-1 text-sm" data-testid={testId} data-kind={kind} data-code={code}>
      <Icon aria-hidden="true" className={cn('mt-0.5 h-4 w-4', ICON_CLASS[kind])} />
      <span>
        {KIND_WORDS[kind] && <span className="sr-only">{KIND_WORDS[kind]}: </span>}
        {children}
      </span>
      <span className="text-right text-muted-foreground">{value}</span>
    </li>
  );
}

/** The fix links of a gate issue in our words, at the row's end. */
export function IssueLinks({ links }: { links: ReturnType<typeof gateMessage>['links'] }) {
  return (
    <span className="inline-flex flex-wrap justify-end gap-x-3">
      {links.map((link) => (
        <Link key={link.to} to={link.to} className={LINK_CLASS} data-testid={link.testId}>
          {link.label}
        </Link>
      ))}
    </span>
  );
}

/** The residual risk of a closure request is written in its dialog, so its row names the dialog instead of a link. */
const isResidualRisk = (issue: RcaGateIssue) => issue.field === 'residualRisk';

/** A blocker or advice row of a gate issue: the message in our words and its fix links. */
export function IssueRow({ issue, kind, links, dialog }: { issue: RcaGateIssue; kind: 'blocker' | 'advice'; links: GateLinks; dialog?: string }) {
  const message = gateMessage(issue, links);
  const value = dialog && isResidualRisk(issue) ? `in the ${dialog} dialog` : <IssueLinks links={message.links} />;
  return (
    <NextStepRow kind={kind} value={value} code={issue.code} testId={kind === 'blocker' ? 'next-step-blocker' : 'next-step-advice'}>
      {kind === 'advice' ? `Advice · ${message.text}` : message.text}
    </NextStepRow>
  );
}
