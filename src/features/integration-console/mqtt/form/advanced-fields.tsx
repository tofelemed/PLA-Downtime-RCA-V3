import { Input } from '@/components/ui/input';
import { Field } from '../../components/field';
import { isSecureBrokerUrl } from '../model/mqtt-validation';
import type { FormProps } from './form-props';
import { SessionFields } from './session-fields';
import { TlsFields } from './tls-fields';

export interface AdvancedFieldsProps extends FormProps {
  open: boolean;
  onToggle: (open: boolean) => void;
}

/**
 * "Advanced", closed by default: the TLS trust block (only for mqtts://), the client id and the session timings, all
 * with today's defaults. It opens by itself when one of its fields has an error.
 */
export function AdvancedFields({ form, errors, onChange, open, onToggle }: AdvancedFieldsProps) {
  const secure = isSecureBrokerUrl(form.brokerUrl);
  return (
    <details className="min-w-0 border-t pt-3 text-sm" open={open} onToggle={(event) => onToggle(event.currentTarget.open)} data-testid="mqtt-advanced">
      <summary className="cursor-pointer rounded-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Advanced</summary>
      <div className="mt-3 space-y-3">
        {secure ? (
          <TlsFields form={form} errors={errors} onChange={onChange} />
        ) : (
          <p className="text-xs text-muted-foreground" data-testid="mqtt-tls-off">
            Plain mqtt:// broker: no TLS trust settings. Use mqtts:// for a plant broker.
          </p>
        )}
        <Field id="mqtt-client-id" label="Client id (blank = derived)" error={errors.clientId} hint="Stable and unique per connection: proact-<connection id> when blank. A debugging tool reusing it evicts the subscriber.">
          <Input id="mqtt-client-id" autoComplete="off" value={form.clientId} onChange={(event) => onChange({ clientId: event.target.value })} />
        </Field>
        <SessionFields form={form} errors={errors} onChange={onChange} />
      </div>
    </details>
  );
}
