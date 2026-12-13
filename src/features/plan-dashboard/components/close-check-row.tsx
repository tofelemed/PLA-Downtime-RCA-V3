import type { ReactNode } from 'react';
import { TONE_TEXT_CLASS, toneIcon, type StatusTone } from '@/features/ux-kit/status-tone';
import { cn } from '@/lib/utils';

const TONE_WORD: Readonly<Record<StatusTone, string>> = {
  success: 'Passes',
  danger: 'Blocks',
  warning: 'Needs a look',
  info: 'Information',
  neutral: 'Information',
};

export interface CloseCheckRowProps {
  tone: StatusTone;
  label: ReactNode;
  /** the server's figure or verdict, right-aligned */
  value?: ReactNode;
  /** the row's command (Verify, Certify) or link, after the value */
  action?: ReactNode;
  /** what fails, under the label (links to the stops, the hold, the return) */
  children?: ReactNode;
  testId: string;
}

/**
 * One Close checks row (owner P02): the tone's glyph (✓ passes, ✕ blocks, ⚠ needs a look, – informs) with its word for
 * screen readers, the check, its value and its action on one line; what fails under it.
 */
export function CloseCheckRow({ tone, label, value, action, children, testId }: CloseCheckRowProps) {
  const Icon = toneIcon(tone);
  return (
    <li className="grid grid-cols-[1rem_minmax(0,1fr)_auto] items-start gap-x-2 border-t py-2 first:border-t-0 first:pt-0 last:pb-0" data-testid={testId} data-tone={tone}>
      <span className={cn('mt-0.5 flex h-4 w-4 items-center justify-center', TONE_TEXT_CLASS[tone])}>
        {Icon ? <Icon className="h-4 w-4" aria-hidden /> : <span aria-hidden>–</span>}
        <span className="sr-only">{TONE_WORD[tone]}:</span>
      </span>
      <div className="min-w-0 space-y-1">
        <p>{label}</p>
        {children ? <div className="text-xs text-muted-foreground">{children}</div> : null}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 text-right">
        {value !== undefined && <span className={cn('tabular-nums', tone === 'danger' || tone === 'warning' ? TONE_TEXT_CLASS[tone] : 'text-muted-foreground')}>{value}</span>}
        {action}
      </div>
    </li>
  );
}
