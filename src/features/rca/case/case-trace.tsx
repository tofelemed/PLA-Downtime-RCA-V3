import { Fragment, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useRcaLinks, useRcaOutcome } from '@/api/v2/queries/rca-cases';
import type { ApprovedImpactView, RcaLinkView } from '@/api/v2/types/rca';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { USD_DIGITS, usdEntries } from '@/features/ux-kit/format/money-format';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { plural } from '@/features/ux-kit/format/plural';
import { Quantity } from '@/features/ux-kit/quantity';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { cn } from '@/lib/utils';
import { triggerLinkOf, triggerText } from '../model/case-trace';
import { useCaseWorkspace } from './case-context';
import { useTraceFormat } from './use-trace-format';

const TRACE_LINK_CLASS = cn(LINK_CLASS, 'font-medium');

/** One neutral label of the row; a link inside keeps its own look. */
function Label({ testId, title, children }: { testId: string; title?: string; children: ReactNode }) {
  return (
    <StatusBadge tone="neutral" title={title} data-testid={testId}>
      {children}
    </StatusBadge>
  );
}

/**
 * "Triggered by Stop · 17 Oct 08:00" (to the stop) and "(+1)" to Evidence › Linked records, the rest on hover (P03 D5,
 * sample 10).
 */
function TriggerLabel({ link, others }: { link: RcaLinkView; others: number }) {
  const format = useTraceFormat();
  const { basePath } = useCaseWorkspace();
  const { search, state } = useLocation();
  const { number } = useNumberFormat();
  const more = others > 0 ? `First linked event · ${plural(others, 'more event', 'more events', number)} on Evidence › Linked records` : undefined;
  return (
    <Label testId="case-trigger" title={more}>
      Triggered by&nbsp;
      <Link className={TRACE_LINK_CLASS} to={`/events/${encodeURIComponent(link.targetId)}`}>
        {triggerText(link, format)}
      </Link>
      {others > 0 && (
        <Link className={cn(TRACE_LINK_CLASS, 'ms-1')} to={`${basePath}/evidence${search}#links`} state={state} aria-label={plural(others, 'more linked event', 'more linked events', number)}>
          (+{number(others)})
        </Link>
      )}
    </Label>
  );
}

/**
 * "Approved loss 28 t · 4,200 USD", the server's approved historical loss: quantities, then US dollars (money roles only;
 * the server leaves the values out too, QA re-test N1). It opens Overview › Outcome, where its basis stands.
 */
function ApprovedLossLabel({ impact }: { impact: ApprovedImpactView }) {
  const { canViewMoney } = useCapabilities();
  const { basePath } = useCaseWorkspace();
  const { search, state } = useLocation();
  if (impact.lines === 0) return <Label testId="case-approved-loss">No approved loss yet</Label>;
  const money = canViewMoney ? usdEntries(impact.values ?? [], (row) => row.currency) : [];
  return (
    <Label testId="case-approved-loss">
      <Link className={TRACE_LINK_CLASS} to={`${basePath}${search}#outcome`} state={state}>
        Approved loss{' '}
        {/* the separators stay text of the link itself, so its name keeps their spaces */}
        {impact.quantities.map((row, index) => (
          <Fragment key={`${row.kind}:${row.uom ?? '-'}`}>
            {index > 0 ? ' · ' : ''}
            <Quantity value={row.quantity} uom={row.uom} />
          </Fragment>
        ))}
        {money.map((row) => (
          <Fragment key={row.currency}>
            {' · '}
            {row.amount === null ? `${row.currency} not valued` : <Quantity value={row.amount} uom={row.currency} fractionDigits={USD_DIGITS} />}
          </Fragment>
        ))}
      </Link>
    </Label>
  );
}

/**
 * The investigation's trace in the label row (rca-sme invariant 5): the trigger event (or "Not linked to an event") and
 * the approved loss (or "No approved loss yet"). Each label shows once its query has answered; a failed query shows
 * nothing rather than an absence it cannot know.
 */
export function CaseTrace() {
  const { rca } = useCaseWorkspace();
  const links = useRcaLinks(rca.id);
  const outcome = useRcaOutcome(rca.id);
  const { trigger, others } = triggerLinkOf(links.data ?? []);
  const impact = outcome.data?.approvedHistoricalLoss;
  return (
    <>
      {links.data && (trigger ? <TriggerLabel link={trigger} others={others} /> : <Label testId="case-trigger">Not linked to an event</Label>)}
      {impact && <ApprovedLossLabel impact={impact} />}
    </>
  );
}
