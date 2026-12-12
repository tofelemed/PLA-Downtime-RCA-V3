import { Input } from '@/components/ui/input';
import { Field } from '../../components/field';
import { GATEWAY_TOPICS } from '../model/gateway-form';
import type { FormProps } from './form-props';

export interface MainFieldsProps extends FormProps {
  /** a password is stored already (edit): an empty field keeps it */
  hasSecret: boolean;
}

/** "Subscribes proact/marun/hdpe/pla and proact/marun/hdpe/downtime", or the shape while the prefix is blank. */
function prefixHint(prefix: string): string {
  if (!prefix) return 'proact/<site>/<plant>, lower case. Subscribes <prefix>/pla and <prefix>/downtime.';
  return `Subscribes ${GATEWAY_TOPICS.map((topic) => `${prefix}/${topic}`).join(' and ')}.`;
}

/**
 * The connection's own fields: name, broker URL, user, password (write-only: never pre-filled, never echoed; stored
 * encrypted) and topic prefix. Changing the broker or user of a stored connection asks for the password again
 * (422 SECRET_REQUIRED, shown on the password field).
 */
export function MainFields({ form, errors, hasSecret, onChange }: MainFieldsProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2" data-testid="mqtt-main-fields">
      <Field id="mqtt-name" label="Name" error={errors.displayName}>
        <Input id="mqtt-name" value={form.displayName} onChange={(event) => onChange({ displayName: event.target.value })} />
      </Field>
      <Field id="mqtt-broker" label="Broker URL" error={errors.brokerUrl} hint="mqtt://host[:port] or mqtts://host[:port]; the broker must be on the Traverse Forge egress allowlist.">
        <Input id="mqtt-broker" inputMode="url" placeholder="mqtts://broker.plant.local:8883" value={form.brokerUrl} onChange={(event) => onChange({ brokerUrl: event.target.value })} />
      </Field>
      <Field id="mqtt-user" label="User name" error={errors.username}>
        <Input id="mqtt-user" autoComplete="off" value={form.username} onChange={(event) => onChange({ username: event.target.value })} />
      </Field>
      <Field
        id="mqtt-secret"
        label={hasSecret ? 'Replace password' : 'Password'}
        error={errors.secret}
        hint={hasSecret ? 'A password is stored (write-only). Leave blank to keep it.' : 'Stored encrypted; never shown again.'}
      >
        <Input id="mqtt-secret" type="password" autoComplete="new-password" data-testid="mqtt-secret" value={form.secret} onChange={(event) => onChange({ secret: event.target.value })} />
      </Field>
      <Field id="gateway-topic-prefix" label="Topic prefix" error={errors.topicPrefix} hint={prefixHint(form.topicPrefix.trim())}>
        <Input id="gateway-topic-prefix" className="font-mono" placeholder="proact/marun/hdpe" value={form.topicPrefix} onChange={(event) => onChange({ topicPrefix: event.target.value })} />
      </Field>
    </div>
  );
}
