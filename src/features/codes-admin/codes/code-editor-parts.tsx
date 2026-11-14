import { useCodeList } from '@/api/v2/queries/codes-admin';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { Input } from '@/components/ui/input';
import { Field } from '@/features/integration-console/components/field';
import { NativeSelect } from '@/features/integration-console/components/native-select';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { FormPart } from '@/features/ux-kit/form-part';
import { OEE_COMPONENT_LABELS, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels/event-labels';
import { type CodeForm, LIBRARIES, OEE_COMPONENTS, SCHEDULE_CLASSES } from '../model/code-fields';
import { usePositionText } from '../hooks/use-position-text';
import { CodeMoveForm } from './code-move-form';
import { ValuationLink } from './valuation-link';

/** Under the classification defaults (page 50 ruling 18): which default wins, said where the values are set. */
export const DEFAULTS_NOTE = 'A default mapping in force replaces a value set here: see Default mappings.';

const NOT_SET = 'Not set';
const OEE_OPTIONS = OEE_COMPONENTS.map((value) => ({ value, label: OEE_COMPONENT_LABELS[value] }));
const SCHEDULE_OPTIONS = SCHEDULE_CLASSES.map((value) => ({ value, label: SCHEDULE_CLASS_LABELS[value] }));

export interface PartProps {
  form: CodeForm;
  set: (key: keyof CodeForm) => (value: string | null) => void;
}

/** Classification defaults of a reason code: OEE component, schedule class and impact code ("Not set" when empty). */
export function DefaultsPart({ form, set }: PartProps) {
  const impacts = useCodeList('impact-codes', {});
  const impactOptions = impacts.items.filter((entry) => entry.active).map((entry) => ({ value: entry.id, label: `${entry.code} — ${entry.name}` }));
  return (
    <FormPart title="Classification defaults" hint={DEFAULTS_NOTE} testId="code-part-defaults">
      <Field id="code-oee" label="Default OEE component">
        <NativeSelect size="form" id="code-oee" testId="code-oee" value={form.oeeComponent} onChange={set('oeeComponent')} placeholder={NOT_SET} options={OEE_OPTIONS} />
      </Field>
      <Field id="code-schedule" label="Default schedule class">
        <NativeSelect size="form" id="code-schedule" testId="code-schedule" value={form.scheduleClass} onChange={set('scheduleClass')} placeholder={NOT_SET} options={SCHEDULE_OPTIONS} />
      </Field>
      <Field id="code-impact" label="Default impact code">
        <NativeSelect size="form" id="code-impact" value={form.impactCodeId} onChange={set('impactCodeId')} placeholder={NOT_SET} options={impactOptions} disabled={impacts.isLoading} />
      </Field>
    </FormPart>
  );
}

/** The impact code's cost per hour and its valuation status (ruling 20); money roles only. */
export function ValuationPart({ code, form, onCost }: { code: CodeDetailView; form: CodeForm; onCost: (value: string | null) => void }) {
  return (
    <FormPart title="Valuation" testId="code-part-valuation">
      <Field id="code-cost" label="Cost per hour (plant currency)" hint="Used only where no approved valuation rate exists">
        <DecimalInput id="code-cost" value={form.costPerHour} onChange={onCost} scale={4} />
      </Field>
      <div className="flex items-end pb-2">
        <ValuationLink impactCodeId={code.id} costPerHour={code.costPerHour ?? null} />
      </div>
    </FormPart>
  );
}

/** Order in reports of a loss category. */
export function ReportsPart({ form, set }: PartProps) {
  return (
    <FormPart title="Reports" testId="code-part-reports">
      <Field id="code-order" label="Order in reports">
        <Input id="code-order" type="number" min={0} value={form.reportOrder} onChange={(event) => set('reportOrder')(event.target.value)} />
      </Field>
    </FormPart>
  );
}

/** The code's place in the tree for everyone; "Move under" and "Move" for code writers on an active code (defect 1). */
export function PositionPart({ library, code }: { library: CodeLibraryPath; code: CodeDetailView }) {
  const { canWriteCodes } = useCapabilities();
  const position = usePositionText(library, code);
  if (!LIBRARIES[library].hierarchical) return null;
  return (
    <FormPart title="Position in the tree" testId="code-part-position">
      <p className="text-sm sm:col-span-2" data-testid="code-position">
        {position}
      </p>
      {canWriteCodes && code.active && (
        <div className="sm:col-span-2">
          <CodeMoveForm key={`${code.id}:${code.rowVersion}`} library={library} code={code} />
        </div>
      )}
    </FormPart>
  );
}
