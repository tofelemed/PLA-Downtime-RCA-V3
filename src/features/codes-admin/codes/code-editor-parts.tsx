import { useCodeList } from '@/api/v2/queries/codes-admin';
import { Input } from '@/components/ui/input';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { Field } from '@/features/integration-console/components/field';
import { NativeSelect } from '@/features/integration-console/components/native-select';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { FormPart } from '@/features/ux-kit/form-part';
import { OEE_COMPONENT_LABELS, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels/event-labels';
import { type CodeForm, LIBRARIES, OEE_COMPONENTS, SCHEDULE_CLASSES } from '../model/code-fields';
import { usePositionText } from '../hooks/use-position-text';
import { CodeMoveForm } from './code-move-form';
import { ValuationLink } from './valuation-link';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

/** Which default wins, on the classification defaults' hover (owner 14 Dec 2026: no hint text under fields). */
export const DEFAULTS_NOTE = 'A default mapping in force replaces a value set here: see Default mappings.';

const NOT_SET = 'Not set';
const OEE_OPTIONS = OEE_COMPONENTS.map((value) => ({ value, label: OEE_COMPONENT_LABELS[value] }));
const SCHEDULE_OPTIONS = SCHEDULE_CLASSES.map((value) => ({ value, label: SCHEDULE_CLASS_LABELS[value] }));

export interface PartProps {
  form: CodeForm;
  set: (key: keyof CodeForm) => (value: string | null) => void;
  /** prefix of the inputs' ids: the create dialog can open over a code page whose editor uses the default */
  idPrefix?: string;
}

/** Description and (where the library has it) category: the editor's Code part and the create dialog (B2). */
export function DescriptionFields({ form, set, idPrefix = 'code', withCategory }: PartProps & { withCategory: boolean }) {
  return (
    <>
      <Field id={`${idPrefix}-description`} label="Description">
        <Input id={`${idPrefix}-description`} value={form.description} onChange={(event) => set('description')(event.target.value)} />
      </Field>
      {withCategory && (
        <Field id={`${idPrefix}-category`} label="Category">
          <Input id={`${idPrefix}-category`} value={form.category} onChange={(event) => set('category')(event.target.value)} />
        </Field>
      )}
    </>
  );
}

/** Classification defaults of a reason code: OEE component, schedule class and cost code ("Not set" when empty). */
export function DefaultsPart({ form, set, idPrefix = 'code' }: PartProps) {
  const impacts = useCodeList('impact-codes', {});
  const impactOptions = impacts.items.filter((entry) => entry.active).map((entry) => ({ value: entry.id, label: codeNameLabel(entry) }));
  return (
    <div title={DEFAULTS_NOTE} className="min-w-0 border-t pt-4 first:border-t-0 first:pt-0">
      <FormPart title="Classification defaults" testId="code-part-defaults">
        <Field id={`${idPrefix}-oee`} label="Default OEE component">
          <NativeSelect size="form" id={`${idPrefix}-oee`} testId={`${idPrefix}-oee`} value={form.oeeComponent} onChange={set('oeeComponent')} placeholder={NOT_SET} options={OEE_OPTIONS} />
        </Field>
        <Field id={`${idPrefix}-schedule`} label="Default schedule class">
          <NativeSelect size="form" id={`${idPrefix}-schedule`} testId={`${idPrefix}-schedule`} value={form.scheduleClass} onChange={set('scheduleClass')} placeholder={NOT_SET} options={SCHEDULE_OPTIONS} />
        </Field>
        <Field id={`${idPrefix}-impact`} label="Default cost code">
          <NativeSelect size="form" id={`${idPrefix}-impact`} value={form.impactCodeId} onChange={set('impactCodeId')} placeholder={NOT_SET} options={impactOptions} disabled={impacts.isLoading} />
        </Field>
      </FormPart>
    </div>
  );
}

/** The cost code's valuation status (ruling 20; decision 23: cost per hour is a valuation rate only); money roles only. */
export function ValuationPart({ code }: { code: CodeDetailView }) {
  return (
    <FormPart title="Valuation" testId="code-part-valuation">
      <div className="sm:col-span-2">
        <ValuationLink impactCodeId={code.id} />
      </div>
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
