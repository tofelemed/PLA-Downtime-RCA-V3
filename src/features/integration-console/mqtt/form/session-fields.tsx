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
 * The broker session of a connection. QoS 1, a persistent session and messages of at
 * most 64 KiB are fixed, so only the timings are settings.
 */
export function SessionFields({ form, errors, onChange }: FormProps) {
  return (
    <fieldset className="space-y-3 rounded-md border p-3" data-testid="mqtt-session">
      <legend className="px-1 text-sm font-medium">Session</legend>
      <p className="text-xs text-muted-foreground">QoS 1, persistent session, messages up to 64 KiB.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {SESSION.map(([field, label, hint]) => (
          <Field key={field} id={`mqtt-${field}`} label={label} error={errors[field]} hint={hint || undefined}>
            <Input id={`mqtt-${field}`} inputMode="numeric" value={form[field]} onChange={(event) => onChange({ [field]: event.target.value } as Partial<GatewayConnectionForm>)} />
          </Field>
        ))}
      </div>
    </fieldset>
  );
}
