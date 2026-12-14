import { Field } from '@/features/integration-console/components/field';
import { backdateErrors, type BackdateDraft } from '@/features/policy-backdate/backdate-model';
import { CommissioningBackdateFields } from '@/features/policy-backdate/commissioning-backdate-fields';
import { Input } from '@/features/ux-kit/controls/input';

export interface VersionNotesStepProps {
  /** prefix of the field ids and the commissioning test id ("stop-engine", "micro") */
  idPrefix: string;
  notes: string;
  setNotes: (notes: string) => void;
  backdate: BackdateDraft;
  setBackdate: (backdate: BackdateDraft) => void;
  disabled?: boolean;
}

/** The step of a new version's note and its optional commissioning backdate (the server has the final word). */
export function VersionNotesStep({ idPrefix, notes, setNotes, backdate, setBackdate, disabled }: VersionNotesStepProps) {
  const id = `${idPrefix}-notes`;
  return (
    <div className="space-y-3">
      <Field id={id} label="Notes">
        <Input id={id} className="w-full max-w-md" maxLength={1000} value={notes} disabled={disabled} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <CommissioningBackdateFields idPrefix={idPrefix} value={backdate} onChange={setBackdate} errors={backdateErrors(backdate)} takesEffect="approval" disabled={disabled} />
    </div>
  );
}
