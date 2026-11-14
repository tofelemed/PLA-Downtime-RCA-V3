import type { FxRateView, WithRevaluation } from '@/api/v2/types/valuation';
import { InForceBadge } from '@/features/ux-kit/in-force-badge';
import { FX_RATE_TYPE_LABELS, labelOf } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import { Fact } from '../components/fact';
import { PolicyPerson } from '../components/policy-person';
import { ProvisionalRateBadge } from '../components/provisional-rate-badge';
import { RevaluationQueued } from '../components/revaluation-queued';
import { useFinanceDates } from '../hooks/use-finance-dates';
import { fxRateHelp } from '../model/finance-help';
import { fxRateText } from '../model/fx-rate-text';
import { FxApproveAction, FxRetireAction } from './fx-version-actions';

/** The state, "Provisional" (warning) and "In force", beside the card title. */
function RateBadges({ rate }: { rate: FxRateView }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <VersionStateBadge state={rate.state} />
      <ProvisionalRateBadge provisional={rate.provisional} />
      {rate.inForce === true && <InForceBadge />}
    </span>
  );
}

/** Rate · Valid · Rate table · Source · Drafted by · Approved; an approved record keeps the year (ruling 17). */
function RateFacts({ rate }: { rate: FxRateView }) {
  const dates = useFinanceDates();
  const { digits } = useNumberFormat();
  return (
    <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Fact label="Rate">
        <span className="tabular-nums" data-testid="fx-rate">
          {fxRateText(rate, digits)}
        </span>
      </Fact>
      <Fact label="Valid">{dates.recordValidity(rate.effectiveFrom, rate.effectiveTo)}</Fact>
      <Fact label="Rate table">{labelOf(FX_RATE_TYPE_LABELS, rate.rateType)}</Fact>
      <Fact label="Source">{rate.source ?? 'Not stated'}</Fact>
      {rate.createdBy && (
        <Fact label="Drafted by">
          <PolicyPerson id={rate.createdBy} />
        </Fact>
      )}
      {rate.approvedAt && (
        <Fact label="Approved">
          {dates.recordDateTime(rate.approvedAt)}
          {rate.approvedBy && (
            <>
              {' · '}
              <PolicyPerson id={rate.approvedBy} />
            </>
          )}{' '}
          <SelfDecisionBadge selfDecided={rate.selfDecided} />
        </Fact>
      )}
    </dl>
  );
}

/**
 * One exchange-rate version as a framed card "Version n" (page 55 ruling 13, F20): its badges beside the title,
 * "Approve…" with the help in its head, the revaluation an approval queued under the head, the facts, and "Retire…"
 * apart at its foot.
 */
export function FxRateCard({ rate }: { rate: FxRateView & WithRevaluation }) {
  return (
    <Section
      framed
      title={`Version ${rate.version}`}
      titleAside={<RateBadges rate={rate} />}
      actions={<FxApproveAction rate={rate} />}
      help={fxRateHelp()}
      attributes={{ 'data-testid': 'fx-detail', 'data-state': rate.state, 'data-version': String(rate.version) }}
    >
      <div className="space-y-4">
        <RevaluationQueued revaluation={rate.revaluation} />
        <RateFacts rate={rate} />
        <FxRetireAction rate={rate} />
      </div>
    </Section>
  );
}
