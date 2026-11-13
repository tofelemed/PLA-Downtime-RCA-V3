import type { ReactNode } from 'react';
import type { RcaCaseView } from '@/api/v2/types/rca';
import type { RcaCaseReadinessView } from '@/api/v2/types/rca-workflow';
import { labelOf, RCA_VERDICT_TONES, useUserNames } from '@/features/ux-kit/labels';
import { RCA_VERDICT_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { useRcaFormat } from '../../use-rca-format';
import { CaseFact as Fact, CaseFacts } from '../components/case-facts';
import { RunHourPolicyNote } from './run-hour-policy-note';

/** The record facts of the workflow, in the order the card's state asks for (page 19 ruling 13). */
export type RecordFactKey = 'approved' | 'requested' | 'verdict' | 'risk' | 'note';

interface FactsProps {
  rca: RcaCaseView;
  readiness: RcaCaseReadinessView;
}

/** The effectiveness verdict as a status badge with when it was read; "Not verified yet" while there is none (ruling 13). */
function Verdict({ rca, readiness }: FactsProps) {
  const verdict = rca.effectivenessVerdict ?? readiness.closure.effectiveness;
  if (!verdict) return <>Not verified yet</>;
  const tone = toneOf(RCA_VERDICT_TONES, verdict);
  return (
    <>
      <StatusBadge tone={tone} icon={toneIcon(tone)}>
        {labelOf(RCA_VERDICT_LABELS, verdict)}
      </StatusBadge>{' '}
      <span className="text-muted-foreground">{rca.effectivenessVerdict ? '(frozen when closure was requested)' : '(so far, from the verified actions)'}</span>
    </>
  );
}

/** One record fact, or nothing when the investigation does not hold it. */
function RecordFact({ fact, rca, readiness }: FactsProps & { fact: RecordFactKey }) {
  const users = useUserNames();
  const { shortDateTime } = useRcaFormat();
  const who = (id: string | null, at: string | null) => (id ? `${users.nameOf(id)}${at ? ` · ${shortDateTime(at)}` : ''}` : null);
  const facts: Record<RecordFactKey, ReactNode> = {
    approved: rca.closureApprovedBy && (
      <Fact label="Closure approved by" testId="workflow-closure-approved">
        {who(rca.closureApprovedBy, rca.closureApprovedAt)} <SelfDecisionBadge selfDecided={rca.selfDecided} />
      </Fact>
    ),
    requested: rca.closureRequestedBy && <Fact label="Closure requested by">{who(rca.closureRequestedBy, rca.closureRequestedAt)}</Fact>,
    verdict: (
      <Fact label="Effectiveness" testId="workflow-verdict">
        <Verdict rca={rca} readiness={readiness} />
      </Fact>
    ),
    risk: rca.residualRisk && (
      <Fact label="Residual risk">
        {rca.residualRisk}
        <RunHourPolicyNote rca={rca} />
      </Fact>
    ),
    note: rca.closureNote && <Fact label="Last workflow note">{rca.closureNote}</Fact>,
  };
  return <>{facts[fact] || null}</>;
}

const HELD: Readonly<Record<RecordFactKey, (rca: RcaCaseView) => boolean>> = {
  approved: (rca) => Boolean(rca.closureApprovedBy),
  requested: (rca) => Boolean(rca.closureRequestedBy),
  verdict: () => true,
  risk: (rca) => Boolean(rca.residualRisk),
  note: (rca) => Boolean(rca.closureNote),
};

/**
 * The workflow's record of the investigation — closure approval and request with who and when in the short plant form,
 * the effectiveness verdict, the residual risk with its run-hour note, the last workflow note — in the order `facts`
 * gives (page 19 ruling 13). A fact the investigation does not hold is left out, and nothing renders without one.
 */
export function ClosureRecordFacts({ rca, readiness, facts, testId }: FactsProps & { facts: readonly RecordFactKey[]; testId: string }) {
  const held = facts.filter((fact) => HELD[fact](rca));
  if (held.length === 0) return null;
  return (
    <CaseFacts layout="stacked" testId={testId}>
      {held.map((fact) => (
        <RecordFact key={fact} fact={fact} rca={rca} readiness={readiness} />
      ))}
    </CaseFacts>
  );
}

/** The root-cause rule and the same-problem events, which close the Workflow card under a rule (ruling 13). */
export function RuleFacts({ readiness }: { readiness: RcaCaseReadinessView }) {
  const rule = readiness.closure.rootCauseRule;
  return (
    <CaseFacts layout="stacked" testId="workflow-rules" className="border-t pt-3">
      {rule?.coded && (
        <Fact label="Root cause rule" testId="workflow-coded-root-causes">
          {`Coded root causes: ${rule.codedRootCauses}`}
        </Fact>
      )}
      <Fact label="Same-problem events" testId="workflow-recurrences">
        {readiness.linkedRecurrences === 0 ? 'None linked by the triggers' : `${readiness.linkedRecurrences} linked to this investigation by the triggers since it opened`}
      </Fact>
    </CaseFacts>
  );
}
