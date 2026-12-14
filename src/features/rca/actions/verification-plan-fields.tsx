import { Input } from '@/features/ux-kit/controls/input';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { VERIFIER_IS_OWNER, verifierIsOwner } from '../model/action-form';
import { OwnerSelect } from './owner-select';

export interface VerificationPlanValue {
  ownerId: string;
  verifierId: string;
  verificationMethod: string;
}

export interface VerificationPlanFieldsProps {
  idPrefix: string;
  value: VerificationPlanValue;
  onChange: (patch: Partial<Pick<VerificationPlanValue, 'verifierId' | 'verificationMethod'>>) => void;
}

/**
 * CA4 verification plan of an action: how the completion is verified and the named verifier (a plant
 * member who is not the owner; when named, only they mark the action done — the server checks both). No hint under the
 * method (P03 §5): its placeholder names the kinds; a verifier who is the owner gets the danger border and the message.
 */
export function VerificationPlanFields({ idPrefix, value, onChange }: VerificationPlanFieldsProps) {
  const methodId = `${idPrefix}-verification-method`;
  return (
    <>
      <FormField id={methodId} label="Verification method">
        <Input id={methodId} value={value.verificationMethod} maxLength={2000} placeholder="Inspection, test, record review" onChange={(e) => onChange({ verificationMethod: e.target.value })} />
      </FormField>
      <OwnerSelect
        id={`${idPrefix}-verifier`}
        label="Verifier"
        noneLabel="Any RCA writer except the owner"
        selectClass={FORM_SELECT_CLASS}
        error={verifierIsOwner(value) ? VERIFIER_IS_OWNER : null}
        errorTestId="verifier-is-owner"
        value={value.verifierId}
        onChange={(verifierId) => onChange({ verifierId })}
      />
    </>
  );
}
