import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/features/ux-kit/controls/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS, FormPart } from '@/features/ux-kit/form-part';
import { labelOf } from '@/features/ux-kit/labels';
import { RCA_CONSEQUENCE_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { MethodGroupsField } from './method-groups-field';
import { CONSEQUENCE_CLASSES, tierUnset, type ConsequenceClass, type RcaRulesDraft, type RulesErrors } from './rca-policy-rules-draft';

type SetRule = <K extends keyof RcaRulesDraft>(key: K, value: RcaRulesDraft[K]) => void;

interface Props {
  draft: RcaRulesDraft;
  set: SetRule;
  /** a message per field (ruling 13); none by default */
  errors?: RulesErrors;
}

interface NumberInputProps {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

function NumberInput({ id, label, hint, value, onChange, error }: NumberInputProps) {
  return (
    <FormField id={id} label={label} hint={hint} error={error}>
      <Input id={id} inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value)} />
    </FormField>
  );
}

function Check({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div className="flex items-center gap-2">
      <Checkbox id={id} checked={checked} onCheckedChange={(value) => onChange(value === true)} />
      <Label htmlFor={id}>{label}</Label>
    </div>
  );
}

/** CA2 / CA3: how an action's effectiveness is judged (frozen into each action when its verification is planned). */
function EffectivenessFields({ draft, set, errors = {} }: Props) {
  const toggle = (cls: ConsequenceClass, on: boolean) =>
    set('zeroRepeatClasses', on ? [...draft.zeroRepeatClasses, cls] : draft.zeroRepeatClasses.filter((value) => value !== cls));
  return (
    <FormPart title="Effectiveness" testId="rca-policy-effectiveness">
      <NumberInput id="rca-min-exposure" label="Minimum run hours after the action" hint="Fewer known run hours in the verification window = not enough evidence." value={draft.minExposureHours} error={errors.minExposureHours} onChange={(v) => set('minExposureHours', v)} />
      <NumberInput id="rca-baseline-days" label="Baseline lookback (days)" hint="History before the verification window the baseline is counted from." value={draft.baselineLookbackDays} error={errors.baselineLookbackDays} onChange={(v) => set('baselineLookbackDays', v)} />
      <NumberInput id="rca-reduction" label="Required reduction (%)" hint="The same-mode rate must fall by at least this much." value={draft.requiredReductionPercent} error={errors.requiredReductionPercent} onChange={(v) => set('requiredReductionPercent', v)} />
      <NumberInput id="rca-min-coverage" label="Minimum state-data coverage for a verdict (%)" hint="Below this share of known unit state in the window after the action, the verdict is insufficient evidence." value={draft.minimumCoveragePercent} error={errors.minimumCoveragePercent} onChange={(v) => set('minimumCoveragePercent', v)} />
      <NumberInput id="rca-review-days" label="Review checkpoint (days)" hint="Proposed review after the action." value={draft.reviewDays} error={errors.reviewDays} onChange={(v) => set('reviewDays', v)} />
      <div className="space-y-2 sm:col-span-2">
        <p className="text-sm font-medium">Any repeat is not effective for</p>
        {CONSEQUENCE_CLASSES.map((cls) => (
          <Check key={cls} id={`rca-zero-${cls}`} label={`${labelOf(RCA_CONSEQUENCE_LABELS, cls)} consequence`} checked={draft.zeroRepeatClasses.includes(cls)} onChange={(on) => toggle(cls, on)} />
        ))}
      </div>
    </FormPart>
  );
}

/** CA5 FMEA and CA6 5-Why rules. */
function AnalysisRuleFields({ draft, set, errors = {} }: Props) {
  return (
    <FormPart title="FMEA and 5-Why" testId="rca-policy-analysis-rules">
      <FormField id="rca-fmea-method" label="FMEA method" hint="RPN, or action priority from the priority table of this policy.">
        <select id="rca-fmea-method" className={FORM_SELECT_CLASS} value={draft.fmeaMethod} onChange={(e) => set('fmeaMethod', e.target.value === 'action_priority' ? 'action_priority' : 'rpn')}>
          <option value="rpn">RPN</option>
          <option value="action_priority">Action priority</option>
        </select>
      </FormField>
      <NumberInput id="rca-rpn" label="RPN needing action" hint="An RPN at or above this needs an action." value={draft.rpnThreshold} error={errors.rpnThreshold} onChange={(v) => set('rpnThreshold', v)} />
      <NumberInput id="rca-severity-review" label="Severity needing review (1–10)" hint="Reviewed whatever the RPN." value={draft.severityReview} error={errors.severityReview} onChange={(v) => set('severityReview', v)} />
      <NumberInput id="rca-why-guideline" label="5-Why guideline levels" hint="Guidance, not a rule." value={draft.guidelineLevels} error={errors.guidelineLevels} onChange={(v) => set('guidelineLevels', v)} />
      <NumberInput id="rca-why-min" label="5-Why minimum levels" hint="Fewer levels block acceptance." value={draft.minLevels} error={errors.minLevels} onChange={(v) => set('minLevels', v)} />
      <Check id="rca-why-evidence" label="Evidence on every 5-Why level" checked={draft.evidencePerLevel} onChange={(on) => set('evidencePerLevel', on)} />
      <FormField id="rca-why-refused" label="Root causes refused on their own" hint="One phrase per line, e.g. operator error." className="sm:col-span-2">
        <Textarea id="rca-why-refused" value={draft.unsupportedRootCauses} onChange={(e) => set('unsupportedRootCauses', e.target.value)} />
      </FormField>
    </FormPart>
  );
}

/** One class's method groups and team size; an optional tier left empty reads "not set — the default applies". */
function TierFields({ cls, draft, set, errors = {} }: Props & { cls: ConsequenceClass }) {
  const label = labelOf(RCA_CONSEQUENCE_LABELS, cls);
  return (
    <div className="space-y-2 border-t border-dashed pt-3 first:border-t-0 first:pt-0 sm:col-span-2" data-testid={`rca-tier-${cls}`}>
      <p className="text-sm font-semibold">{label}: method groups</p>
      {tierUnset(draft, cls) && <p className="text-xs text-muted-foreground">not set — the default applies</p>}
      <MethodGroupsField cls={cls} groups={draft.methodGroups[cls]} onChange={(groups) => set('methodGroups', { ...draft.methodGroups, [cls]: groups })} />
      <div className="sm:w-64">
        <NumberInput id={`rca-team-${cls}`} label="Minimum team members" value={draft.minTeamMembers[cls]} error={errors[`team-${cls}`]} onChange={(v) => set('minTeamMembers', { ...draft.minTeamMembers, [cls]: v })} />
      </div>
    </div>
  );
}

const METHODS_HINT = 'Each group needs at least one of its methods. Accepting an investigation needs at least this many members; leave Critical’s fields empty to use the default.';

/** CA7 methods and team size per consequence class (Ask 4: picked by name; ruling 11: the team hint once). */
function InvestigationFields(props: Props) {
  return (
    <FormPart title="Methods per consequence class" hint={METHODS_HINT} testId="rca-policy-methods">
      {CONSEQUENCE_CLASSES.map((cls) => (
        <TierFields key={cls} cls={cls} {...props} />
      ))}
    </FormPart>
  );
}

/** The workflow rules of the RCA policy (SME CA2–CA7) as three titled parts of the form; the server validates them. */
export function RcaPolicyRulesFields(props: Props) {
  return (
    <>
      <EffectivenessFields {...props} />
      <AnalysisRuleFields {...props} />
      <InvestigationFields {...props} />
    </>
  );
}
