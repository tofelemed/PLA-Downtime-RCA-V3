import { Input } from '@/features/ux-kit/controls/input';
import { Field } from '../../components/field';
import type { GatewayConnectionForm } from '../model/gateway-form';
import type { FormProps } from './form-props';

type SessionField = 'sessionExpirySeconds' | 'keepaliveSeconds' | 'connectTimeoutSeconds' | 'reconnectMinSeconds' | 'reconnectMaxSeconds';

const SESSION: ReadonlyArray<[SessionField, string, string]> = [
  ['sessionExpirySeconds', 'Session expiry (s)', 'How long the broker keeps messages while Traverse Forge is away: at least 86400 (one day).'],
  ['keepaliveSeconds', 'Keep-alive (s)', ''],
  ['connectTimeoutSeconds', 'Connect timeout (s)', ''],
  ['reconnectMinSeconds', 'Reconnect backoff min (s)', ''],
  ['reconnectMaxSeconds', 'Reconnect backoff max (s)', 'Exponential between min and max.'],
];

/**
 * The broker session of a connection. QoS 1, a persistent session and messages of at most 64 KiB are fixed (on the
 * legend's hover), so only the timings are settings; each rule on its field's hover.
 */
export function SessionFields({ form, errors, onChange }: FormProps) {
  return (
    <fieldset className="space-y-3 rounded-md border p-3" data-testid="mqtt-session">
      <legend className="px-1 text-sm font-medium" title="QoS 1, persistent session, messages up to 64 KiB.">
        Session
      </legend>
      <div className="flex flex-wrap gap-4">
        {SESSION.map(([field, label, rule]) => (
          <Field key={field} id={`mqtt-${field}`} label={label} error={errors[field]}>
            <Input
              id={`mqtt-${field}`}
              inputMode="numeric"
              className="w-32"
              title={rule || undefined}
              value={form[field]}
              onChange={(event) => onChange({ [field]: event.target.value } as Partial<GatewayConnectionForm>)}
            />
          </Field>
        ))}
      </div>
    </fieldset>
  );
}
