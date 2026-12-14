import { Input } from '@/features/ux-kit/controls/input';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { Field } from '../../components/field';
import { gatewayTopicsOf } from '../model/gateway-form';
import { PARKED_LABELS } from '../model/mqtt-health';
import type { FormProps } from './form-props';

export interface BrokerFieldsProps extends FormProps {
  /** a password is stored already (edit): an empty field keeps it */
  hasSecret: boolean;
}

const BROKER_RULE = 'mqtt://host[:port] or mqtts://host[:port]; the broker must be on the Traverse Forge egress allowlist.';
const PREFIX_RULE = 'proact/<site>/<plant>, lower case letters, digits, - and _.';

/**
 * Step "Broker": name, broker URL, user and password. The password is write-only: never pre-filled, never echoed,
 * stored encrypted; on edit an empty field keeps the stored one. Changing the broker or user of a stored connection asks
 * for the password again (422 SECRET_REQUIRED, shown on the password field). Rules on hover (owner 14 Dec 2026).
 */
export function BrokerFields({ form, errors, hasSecret, onChange }: BrokerFieldsProps) {
  return (
    <div className="flex flex-col gap-4" data-testid="mqtt-main-fields">
      <Field id="mqtt-name" label="Name" error={errors.displayName}>
        <Input id="mqtt-name" className="w-80 max-w-full" value={form.displayName} onChange={(event) => onChange({ displayName: event.target.value })} />
      </Field>
      <Field id="mqtt-broker" label="Broker URL" error={errors.brokerUrl}>
        <Input id="mqtt-broker" inputMode="url" className="w-96 max-w-full" title={BROKER_RULE} placeholder="mqtts://broker.plant.local:8883" value={form.brokerUrl} onChange={(event) => onChange({ brokerUrl: event.target.value })} />
      </Field>
      <Field id="mqtt-user" label="User name" error={errors.username}>
        <Input id="mqtt-user" autoComplete="off" className="w-64 max-w-full" value={form.username} onChange={(event) => onChange({ username: event.target.value })} />
      </Field>
      <Field id="mqtt-secret" label={hasSecret ? 'Replace password' : 'Password'} error={errors.secret}>
        <Input
          id="mqtt-secret"
          type="password"
          autoComplete="new-password"
          className="w-64 max-w-full"
          title={hasSecret ? 'A password is stored. Leave blank to keep it.' : 'Stored encrypted; never shown again.'}
          data-testid="mqtt-secret"
          value={form.secret}
          onChange={(event) => onChange({ secret: event.target.value })}
        />
      </Field>
    </div>
  );
}

/** A connection stored with a profile kind removed in P8 8.1c (parked): saving it with a topic prefix replaces its profile. */
function RemovedProfileNotice() {
  return (
    <div className="flex items-center gap-2" data-testid="mqtt-removed-profile">
      <StatusBadge tone="warning">{PARKED_LABELS.profile_kind_removed}</StatusBadge>
      <WarnGlyph text="Save the connection with a topic prefix: it reads no data until then." />
    </div>
  );
}

/** Step "Topics": the topic prefix and the two topics it subscribes (`<prefix>/pla`, `<prefix>/downtime`). */
export function TopicFields({ form, errors, onChange, removedProfile }: FormProps & { removedProfile: boolean }) {
  const prefix = form.topicPrefix.trim();
  return (
    <div className="flex flex-col gap-4">
      {removedProfile && <RemovedProfileNotice />}
      <Field id="gateway-topic-prefix" label="Topic prefix" error={errors.topicPrefix}>
        <Input id="gateway-topic-prefix" className="w-80 max-w-full font-mono" title={PREFIX_RULE} placeholder="proact/marun/hdpe" value={form.topicPrefix} onChange={(event) => onChange({ topicPrefix: event.target.value })} />
      </Field>
      {prefix && (
        <p className="text-[13px]" data-testid="mqtt-subscribes">
          <span className="text-muted-foreground">Subscribes </span>
          <span className="font-mono">{gatewayTopicsOf(prefix).join(' and ')}</span>
        </p>
      )}
    </div>
  );
}
