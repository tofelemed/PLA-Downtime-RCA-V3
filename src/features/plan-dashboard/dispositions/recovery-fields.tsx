import { useLotDispositions } from '@/api/v2/queries/lot-dispositions';
import { RECOVERABLE_CLASSES } from '@/features/ux-kit/disposition-labels';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { FIELD_WIDTH } from '@/features/event-hub/components/field-width';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { recoveryOptionLabel } from '../model/disposition-form';
import { RecoverySourceState } from './recovery-source-state';
import type { DispositionFormState } from './use-disposition-form';

export interface RecoveryFieldsProps {
  unitId: string;
  /** dispositions produced before this instant can be recovered */
  before: string;
  form: DispositionFormState;
}

const STATE_ID = 'dispRecoveryOf-state';

/** The unit's approved dispositions produced before the period's end, and those of them that can be recovered. */
function useRecoverySources(unitId: string, before: string) {
  const sources = useLotDispositions({ unitId, to: before, state: 'approved' });
  const options = (sources.data?.items ?? []).filter((d) => RECOVERABLE_CLASSES.includes(d.dispositionClass));
  const status = sources.isLoading ? 'loading' : sources.isError ? 'error' : 'ready';
  return { sources, options, status, empty: status === 'ready' && options.length === 0, truncated: Boolean(sources.data?.nextCursor) } as const;
}

/**
 * SME E3 recovery movement: which approved downgrade, transition off-grade or rework the reprocessed material comes
 * from (ruling 10), with what the list holds under it; the choice quantity in plant digits.
 */
export function RecoveryFields({ unitId, before, form }: RecoveryFieldsProps) {
  const { sources, options, status, empty, truncated } = useRecoverySources(unitId, before);
  const { decimal } = useNumberFormat();
  // the select is described only while the line under it has something to say
  const says = status !== 'ready' || empty || truncated;
  return (
    <div className={`space-y-1 ${FIELD_WIDTH.wide}`}>
      <FormField id="dispRecoveryOf" label="Recovers" required error={form.errors.recoveryOfId}>
        <select id="dispRecoveryOf" required className={FORM_SELECT_CLASS} value={form.values.recoveryOfId} disabled={empty} aria-describedby={says ? STATE_ID : undefined} onChange={(e) => form.set('recoveryOfId', e.target.value)}>
          <option value="">— choose the original disposition —</option>
          {options.map((d) => (
            <option key={d.id} value={d.id}>
              {recoveryOptionLabel(d, (value) => decimal(value))}
            </option>
          ))}
        </select>
      </FormField>
      <RecoverySourceState id={STATE_ID} status={status} error={sources.error} empty={empty} truncated={truncated} onRetry={() => void sources.refetch()} />
    </div>
  );
}
