import type { RcaCaseView } from '@/api/v2/types/rca';
import type { RcaCaseReadinessView } from '@/api/v2/types/rca-workflow';
import type { GateLinks } from '../../model/gate-messages';
import { CaseFact as Fact, CaseFacts } from '../components/case-facts';
import { IssueList } from './gate-list';
import { RecordFact, RuleFactItems, type RecordFactKey } from './workflow-facts';

export interface DecisionFactsProps {
  rca: RcaCaseView;
  readiness: RcaCaseReadinessView;
  /** the record facts still to show here (the approval page states the others elsewhere) */
  facts: readonly RecordFactKey[];
  links: GateLinks;
  /** the closure is offered: its blockers belong to what the decision rests on */
  closing: boolean;
}

/**
 * What a closure decision rests on, before the reason and the buttons (UI review 42.12): the record facts left, the
 * root-cause rule, the same-problem events, the advice and any closure blockers, as one list of labels and values in
 * aligned columns.
 */
export function DecisionFacts({ rca, readiness, facts, links, closing }: DecisionFactsProps) {
  const advice = readiness.investigation.advice;
  const blockers = closing ? readiness.closure.blockers : [];
  return (
    <CaseFacts testId="workflow-decision-facts">
      {/* a record fact the investigation does not hold renders nothing */}
      {facts.map((fact) => (
        <RecordFact key={fact} fact={fact} rca={rca} readiness={readiness} />
      ))}
      <RuleFactItems readiness={readiness} />
      {blockers.length > 0 && (
        <Fact label="Needed for closure" testId="closure-blockers">
          <IssueList issues={blockers} tone="blocker" links={links} />
        </Fact>
      )}
      {advice.length > 0 && (
        <Fact label="Advice (does not block)" testId="investigation-advice">
          <IssueList issues={advice} tone="advice" links={links} />
        </Fact>
      )}
    </CaseFacts>
  );
}
