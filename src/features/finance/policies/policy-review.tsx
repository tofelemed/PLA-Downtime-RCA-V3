import { useCodeList } from '@/api/v2/queries/codes-admin';
import { FactList, type Fact } from '@/features/settings/fact-list';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { DEFAULT_BASIS_LABELS, DEMAND_RULE_LABELS, labelOf, QUALITY_DISPOSITION_LABELS, TIME_BASIS_RULE_LABELS } from '@/features/ux-kit/labels';
import { useFinanceDates } from '../hooks/use-finance-dates';
import type { PolicyFormValues } from '../model/policy-form';

/** "Q-SCR · Off-spec scrap, …" for the chosen cost codes, "None" without one. */
function useCodeNames(): (ids: readonly string[]) => string {
  const codes = useCodeList('impact-codes');
  return (ids) => (ids.length === 0 ? 'None' : ids.map((id) => codes.items.find((code) => code.id === id)).map((code) => (code ? codeNameLabel(code) : 'Unknown cost code')).join(', '));
}

function economicFacts(values: PolicyFormValues, codeNames: (ids: readonly string[]) => string): Fact[] {
  const economic = values.economic;
  if (economic.demandRule === 'none') return [['Lost sales', 'No economic view']];
  const disposition = economic.defaultQualityDisposition === 'none' ? 'None: stays unvalued' : labelOf(QUALITY_DISPOSITION_LABELS, economic.defaultQualityDisposition);
  const mapped = Object.keys(economic.qualityDispositions);
  return [
    ['Lost sales', labelOf(DEMAND_RULE_LABELS, economic.demandRule)],
    ['Quality loss without a mapped code', disposition],
    ['Quality cost codes', codeNames(mapped)],
    ['Manual downtime lines', economic.manualLineHours ? 'Get an hourly cost' : 'No hourly cost'],
  ];
}

/**
 * The Review step of a new policy version (owner 14 Dec 2026): what will be saved, in the words of the version page —
 * views, the economic view, the start and the note. Nothing is worked out here.
 */
export function PolicyReview({ values }: { values: PolicyFormValues }) {
  const dates = useFinanceDates();
  const codeNames = useCodeNames();
  const start = values.backdate.effectiveFrom ?? values.effectiveFrom;
  const facts: Fact[] = [
    ['Default valuation view', labelOf(DEFAULT_BASIS_LABELS, values.defaultBasis)],
    ['Reporting currency', REPORTING_CURRENCY],
    ['Time-based costs', labelOf(TIME_BASIS_RULE_LABELS, values.timeBasisRule)],
    ...(values.timeBasisRule === 'independent_components' ? [['Independent cost components', codeNames(values.independentImpactCodeIds)] as const] : []),
    ...economicFacts(values, codeNames),
    ['Starts', start ? `${dates.recordDateTime(start)}${values.backdate.effectiveFrom ? ' (commissioning)' : ''}` : 'Not set'],
  ];
  if (values.backdate.effectiveFrom) facts.push(['Reason for backdating', values.backdate.reason.trim()]);
  if (values.notes.trim()) facts.push(['Notes', values.notes.trim()]);
  return <FactList facts={facts} testId="policy-review" />;
}
