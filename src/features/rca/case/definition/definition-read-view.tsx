import type { ReactNode } from 'react';
import { labelOf } from '@/features/ux-kit/labels';
import { RCA_CONSEQUENCE_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { cn } from '@/lib/utils';
import { priorityText } from '../../model/absence-words';
import type { RcaCaseForm } from '../../model/rca-form';
import { useRcaFormat } from '../../use-rca-format';
import { useUnitNames } from '../../use-unit-names';
import { useCaseWorkspace } from '../case-context';

interface ReadFieldProps {
  label: string;
  wide?: boolean;
  children: ReactNode;
}

/** A label above its value, in the place the editable field takes (switching modes does not move the layout). */
function ReadField({ label, wide = false, children }: ReadFieldProps) {
  const empty = children === null || children === undefined || children === '';
  return (
    <div className={cn('min-w-0 space-y-1', wide && 'sm:col-span-2')}>
      <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
      <dd className="max-w-[75ch] whitespace-pre-wrap break-words text-sm">{empty ? <span className="text-muted-foreground">Not recorded</span> : children}</dd>
    </div>
  );
}

/** A titled part of the read view, the counterpart of the editor's `FormPart` (same title, same rule above it). */
function ReadPart({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0 border-t pt-4 first:border-t-0 first:pt-0">
      <h3 className="mb-1 text-sm font-semibold">{title}</h3>
      <dl className="grid gap-3 pt-2 sm:grid-cols-2">{children}</dl>
    </section>
  );
}

/**
 * The definition as text for a closed investigation or a reader (no disabled inputs), in the editor's parts (page 19
 * ruling 16). The read view always shows the saved investigation, so the priority is read from it: a priority nobody set
 * reads "Not set" (Ask 4), never the form's "Medium".
 */
export function DefinitionReadView({ form }: { form: RcaCaseForm }) {
  const { rca } = useCaseWorkspace();
  const { shortDay } = useRcaFormat();
  const { unitName } = useUnitNames();
  return (
    <div className="min-w-0 space-y-4" data-testid="case-editor" data-mode="read">
      <ReadPart title="Investigation">
        <ReadField label="Title" wide>
          {form.title}
        </ReadField>
        <ReadField label="Consequence class">{form.consequenceClass ? labelOf(RCA_CONSEQUENCE_LABELS, form.consequenceClass) : 'Not classified'}</ReadField>
        <ReadField label="Priority">{priorityText(rca.priority)}</ReadField>
        <ReadField label="Target close date">{form.targetCloseDate ? shortDay(form.targetCloseDate) : null}</ReadField>
        <ReadField label="Unit">{unitName(form.unitId)}</ReadField>
      </ReadPart>
      <ReadPart title="Problem and charter">
        <ReadField label="Problem statement" wide>
          {form.description}
        </ReadField>
        <ReadField label="Team charter" wide>
          {form.teamCharter}
        </ReadField>
      </ReadPart>
      <ReadPart title="Root cause">
        <ReadField label="Root cause" wide>
          {form.rootCause}
        </ReadField>
      </ReadPart>
    </div>
  );
}
