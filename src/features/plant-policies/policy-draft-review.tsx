import type { PlantPolicyKind } from '@/api/v2/types/plant-policies';
import type { BackdateDraft } from '@/features/policy-backdate/backdate-model';
import { useBackdateText } from '@/features/policy-backdate/use-backdate-text';
import { FactList, type Fact } from '@/features/settings/fact-list';
import { policyCreateBody, type PolicyForm } from './model/policy-form';
import { usePolicyFacts } from './use-policy-facts';

/** A value the draft changes, with the one it replaces after it ("Working day 4 · was working day 3"). */
function ChangedValue({ value, was }: { value: string; was: string }) {
  return (
    <span data-changed="true">
      {value}
      <span className="text-muted-foreground"> · was {was}</span>
    </span>
  );
}

export interface PolicyDraftReviewProps {
  kind: PlantPolicyKind;
  form: PolicyForm;
  backdate: BackdateDraft;
}

/**
 * The Review step of a rule proposal: the draft's facts in the card's words, each change with the value it replaces, the
 * note and when it starts. Nothing is worked out here; the facts are read from the body that is sent.
 */
export function PolicyDraftReview({ kind, form, backdate }: PolicyDraftReviewProps) {
  const factsOf = usePolicyFacts(kind);
  const backdateText = useBackdateText();
  const before = new Map(factsOf(form.base));
  const draft = factsOf({ ...form.base, ...policyCreateBody(kind, form) });
  const facts: Fact[] = draft.map(([term, value]) => {
    const was = before.get(term);
    return [term, was !== undefined && was !== value ? <ChangedValue value={value} was={was} /> : value];
  });
  const note = form.notes.trim();
  return <FactList facts={[...facts, ...(note ? ([['Note', note]] as const) : []), ['Effective from', backdateText(backdate)]]} testId="policy-review" />;
}
