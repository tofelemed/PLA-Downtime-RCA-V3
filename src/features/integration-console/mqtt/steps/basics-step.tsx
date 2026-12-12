import { Input } from '@/features/ux-kit/controls/input';
import { Field } from '../../components/field';
import type { StepProps } from './step-props';

/** Step 2 — name and broker URL (the egress allowlist applies when the connection is saved). */
export function BasicsStep({ form, errors, onChange }: StepProps) {
  return (
    <div className="space-y-3">
      <Field id="mqtt-name" label="Name" error={errors.displayName}>
        <Input id="mqtt-name" value={form.displayName} onChange={(event) => onChange({ displayName: event.target.value })} />
      </Field>
      <Field id="mqtt-broker" label="Broker URL" error={errors.brokerUrl} hint="mqtt://host[:port] or mqtts://host[:port]; the broker must be on the Traverse Forge egress allowlist.">
        <Input id="mqtt-broker" inputMode="url" placeholder="mqtts://broker.plant.local:8883" value={form.brokerUrl} onChange={(event) => onChange({ brokerUrl: event.target.value })} />
      </Field>
    </div>
  );
}
