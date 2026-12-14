import { Input } from '@/features/ux-kit/controls/input';
import { Field } from '../../components/field';
import { isSecureBrokerUrl } from '../model/mqtt-validation';
import type { FormProps } from './form-props';
import { SessionFields } from './session-fields';
import { TlsFields } from './tls-fields';

const CLIENT_ID_RULE = 'Blank = proact-<connection id>. Stable and unique per connection: a debugging tool reusing it evicts the subscriber.';

/**
 * Step "Advanced", every field with today's defaults: the TLS trust block (only for mqtts://), the client id and the
 * session timings. Rules on hover (owner 14 Dec 2026: no hint text under fields).
 */
export function AdvancedFields({ form, errors, onChange }: FormProps) {
  const secure = isSecureBrokerUrl(form.brokerUrl);
  return (
    <div className="flex flex-col gap-4" data-testid="mqtt-advanced">
      {secure ? (
        <TlsFields form={form} errors={errors} onChange={onChange} />
      ) : (
        <p className="text-[13px]" data-testid="mqtt-tls-off" title="Use mqtts:// for a plant broker.">
          <span className="text-muted-foreground">TLS </span>None (mqtt://)
        </p>
      )}
      <Field id="mqtt-client-id" label="Client id" error={errors.clientId}>
        <Input id="mqtt-client-id" autoComplete="off" className="w-72 max-w-full font-mono" title={CLIENT_ID_RULE} placeholder="Derived" value={form.clientId} onChange={(event) => onChange({ clientId: event.target.value })} />
      </Field>
      <SessionFields form={form} errors={errors} onChange={onChange} />
    </div>
  );
}
