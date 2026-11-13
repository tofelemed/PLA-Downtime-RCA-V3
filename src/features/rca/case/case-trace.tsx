import { Fragment } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useRcaLinks, useRcaOutcome } from '@/api/v2/queries/rca-cases';
import type { ApprovedImpactView, RcaLinkView } from '@/api/v2/types/rca';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { currencyDigits, entriesInCurrency } from '@/features/display-currency/money-format';
import { useDisplayCurrency } from '@/features/display-currency/use-display-currency';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { plural } from '@/features/ux-kit/format/plural';
import { Quantity } from '@/features/ux-kit/quantity';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { triggerLinkOf, triggerText } from '../model/case-trace';
import { useCaseWorkspace } from './case-context';
import { useTraceFormat } from './use-trace-format';

const LINK_CLASS = 'font-medium text-primary underline underline-offset-4';

/** "Triggered by Stop · 17 Oct 08:00 ↗" (to the stop) and "+1 more event" (to Links), page 19 ruling 4. */
function TriggerText({ link, others }: { link: RcaLinkView; others: number }) {
  const format = useTraceFormat();
  const { basePath } = useCaseWorkspace();
  const { state } = useLocation();
  const { number } = useNumberFormat();
  return (
    <span data-testid="case-trigger">
      Triggered by{' '}
      <Link className={LINK_CLASS} to={`/events/${encodeURIComponent(link.targetId)}`}>
        {triggerText(link, format)}
        <ExitGlyph />
      </Link>
      {others > 0 && (
        <>
          {' '}
          <Link className={LINK_CLASS} to={`${basePath}/links`} state={state}>
            +{plural(others, 'more event', 'more events', number)}
          </Link>
        </>
      )}
    </span>
  );
}

/**
 * "Approved loss 28.00 t · 4,200.00 USD", the server's approved historical loss: quantities, then the display currency
 * (money roles only; the server leaves the values out too, QA re-test N1). It opens the Outcome card where its basis
 * stands (Ask 5 A).
 */
function ApprovedLossText({ impact }: { impact: ApprovedImpactView }) {
  const { currency } = useDisplayCurrency();
  const { canViewMoney } = useCapabilities();
  const { basePath } = useCaseWorkspace();
  const { state } = useLocation();
  if (impact.lines === 0) return <span data-testid="case-approved-loss">No approved loss yet</span>;
  const money = canViewMoney ? entriesInCurrency(impact.values ?? [], (row) => row.currency, currency) : [];
  return (
    <span data-testid="case-approved-loss">
      <Link className={LINK_CLASS} to={`${basePath}/links#outcome`} state={state}>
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
            {row.amount === null ? `${row.currency} not valued` : <Quantity value={row.amount} uom={row.currency} fractionDigits={currencyDigits(row.currency)} />}
          </Fragment>
        ))}
      </Link>
    </span>
  );
}

const Dot = () => (
  <span aria-hidden="true" className="text-muted-foreground">
    ·
  </span>
);

/**
 * The investigation's trace in the case strip (page 19 ruling 4; rca-sme invariant 5): the trigger stop (or "Not
 * linked to an event") and the approved loss (or "No approved loss yet"), from the Links tab's two queries. Each part
 * shows once its query has answered; a failed query shows nothing rather than an absence it cannot know.
 */
export function CaseTrace() {
  const { rca } = useCaseWorkspace();
  const links = useRcaLinks(rca.id);
  const outcome = useRcaOutcome(rca.id);
  const { trigger, others } = triggerLinkOf(links.data ?? []);
  const impact = outcome.data?.approvedHistoricalLoss;
  return (
    <span className="contents" data-testid="case-trace">
      {links.data && (
        <>
          <Dot />
          {trigger ? <TriggerText link={trigger} others={others} /> : <span>Not linked to an event</span>}
        </>
      )}
      {impact && (
        <>
          <Dot />
          <ApprovedLossText impact={impact} />
        </>
      )}
    </span>
  );
}
