import type { ReactNode } from 'react';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useRcaOutcome } from '@/api/v2/queries/rca-cases';
import type { RcaOutcomeView } from '@/api/v2/types/rca';
import { USD_DIGITS } from '@/features/ux-kit/format/money-format';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Quantity } from '@/features/ux-kit/quantity';
import { plural } from '@/features/ux-kit/format/plural';
import { cn } from '@/lib/utils';
import { CaseCard } from './case/components/case-card';
import { outcomeHelp } from './case/overview/outcome-help';
import { useCoverageReasons } from './case/overview/use-coverage-reasons';
import { ApprovedImpact } from './components/approved-impact';
import { OutcomeRealized } from './components/outcome-realized';

/** One figure of the outcome: a column, divided from the next by a rule (no inner box); stacked with its own height on phones. */
function Figure({ title, testId, children }: { title: string; testId?: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-1.5 py-3 first:pt-0 last:pb-0 md:px-4 md:py-0 md:first:ps-0 md:last:pe-0" data-testid={testId}>
      <h3 className="text-sm font-medium">{title}</h3>
      {children}
    </section>
  );
}

function Claimed({ data }: { data: RcaOutcomeView }) {
  const claims = data.claimedAvoided ?? [];
  if (claims.length === 0) return <p className="text-sm text-muted-foreground">No claims</p>;
  return (
    <ul className="text-sm">
      {claims.map((claim) => (
        <li key={claim.currency}>
          <Quantity value={claim.amount} uom={claim.currency} fractionDigits={USD_DIGITS} /> ({plural(claim.actions, 'action', 'actions')})
        </li>
      ))}
    </ul>
  );
}

/**
 * RCA03 outcome card (page 19 ruling 41): approved historical loss (ledger), claimed avoided loss (money roles) and
 * realized difference (verification against the baseline) as columns divided by rules — three figures with different
 * bases, never added up (its "?"). Moved to Overview (owner P03 D8); the realized difference reads "Not verifiable yet"
 * while the verdict is "Not enough evidence yet" (D14). `id` is the deep-link anchor the "Approved loss" label opens.
 */
export function OutcomePanel({ rcaId, id }: { rcaId: string; id?: string }) {
  const outcome = useRcaOutcome(rcaId);
  const data = outcome.data;
  // QA re-test N1: claimed avoided loss is money, not shown (nor sent by the server) without the capability
  const { canViewMoney } = useCapabilities();
  const reasonOf = useCoverageReasons(rcaId);
  return (
    <CaseCard title="Outcome" id={id} help={outcomeHelp(data)} testId="outcome-card">
      <DataState state={dataStateOf(outcome)} error={outcome.error}>
        {data && (
          <div className={cn('grid divide-y md:divide-x md:divide-y-0', canViewMoney ? 'md:grid-cols-3' : 'md:grid-cols-2')} data-testid="outcome-panel">
            <Figure title="Approved historical loss">
              <ApprovedImpact impact={data.approvedHistoricalLoss} basisInHelp />
            </Figure>
            {canViewMoney && (
              <Figure title="Claimed avoided loss" testId="outcome-claimed">
                <Claimed data={data} />
              </Figure>
            )}
            <Figure title="Realized difference" testId="outcome-realized">
              <OutcomeRealized data={data} reasonOf={reasonOf} />
            </Figure>
          </div>
        )}
      </DataState>
    </CaseCard>
  );
}
