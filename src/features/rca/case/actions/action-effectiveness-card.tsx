import type { RcaActionView } from '@/api/v2/types/rca';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { Section } from '@/features/ux-kit/page-layout';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { BaselineCounted, ResultsBaseline } from '../../actions/action-baseline';
import { BaselineCorrection } from '../../actions/baseline-correction';
import { verificationShortLabel } from '../../model/action-verification';
import { Absent, FactRows, type Fact } from './fact-rows';
import { coverageBelowMinimum, coverageText, CriteriaText, RealizedText, VerdictText } from './effectiveness-facts';

/** The card's one "?" (P03 §6): the verdict rule only. */
const EFFECTIVENESS_RULE: CardHelpContent = {
  title: 'Effectiveness',
  sections: [
    {
      heading: 'Rule',
      text:
        'Effective when the same-mode rate per 1,000 run hours falls by at least the required share over at least the minimum run hours; ' +
        'with a high consequence any repeat counts as not effective. Not enough evidence yet while the run hours or the state-data coverage ' +
        '(after the action) fall short of the minimum. Run time is known state time; time without state data never counts.',
    },
  ],
};

function verdictFacts(action: RcaActionView, coverage: string | null): Fact[] {
  const reasons = action.postAction?.effectiveness?.reasons ?? [];
  const facts: Fact[] = [{ label: 'Verdict', value: <VerdictText action={action} /> }];
  if (coverage) facts.push({ label: 'Coverage', value: coverage, testId: 'verdict-coverage' });
  if (reasons.length > 0) {
    facts.push({
      label: 'Reasons',
      value: (
        <ul className="list-disc space-y-0.5 pl-4">
          {reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      ),
    });
  }
  if (action.verdict || action.postAction?.realized) facts.push({ label: 'Realized', value: <RealizedText action={action} />, testId: 'action-realized' });
  return facts;
}

/**
 * Effectiveness of one action (P03 D9, D14): the verification state, the counted baseline, the frozen criteria, the
 * verdict with its coverage and reasons as sent, the realized difference ("Not verifiable yet" while the evidence is too
 * thin) and the baseline correction (propose, decide). The rule is the card's "?"; coverage below the minimum its "!".
 */
export function ActionEffectivenessCard({ action }: { action: RcaActionView }) {
  const { percent } = useNumberFormat();
  const baseline = action.baseline;
  const coverageData = action.postAction?.effectiveness?.coverage;
  const coverage = coverageText(coverageData, percent);
  const facts: Fact[] = [
    { label: 'Verification', value: verificationShortLabel(action.verificationStatus), testId: 'verification-status' },
    { label: 'Baseline', value: baseline ? <BaselineCounted baseline={baseline} /> : <Absent>Not planned</Absent>, testId: 'action-baseline' },
    ...(baseline ? [{ label: 'Criteria', value: <CriteriaText baseline={baseline} policyVersion={action.baselinePolicyVersion} /> }] : []),
    ...verdictFacts(action, coverage),
  ];
  const notice = coverageBelowMinimum(coverageData) && coverage ? <WarnGlyph text={`State data below the minimum: ${coverage}.`} testId="coverage-warning" /> : undefined;
  return (
    <Section framed title="Effectiveness" headingLevel={2} help={EFFECTIVENESS_RULE} notices={notice} attributes={{ 'data-testid': 'action-effectiveness' }}>
      <FactRows facts={facts} />
      {baseline && <BaselineCorrection action={action} baseline={baseline} />}
      {baseline && <ResultsBaseline action={action} baseline={baseline} />}
    </Section>
  );
}
