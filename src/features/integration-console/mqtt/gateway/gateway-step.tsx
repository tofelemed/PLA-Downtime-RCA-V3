import { Input } from '@/features/ux-kit/controls/input';
import { Field } from '../../components/field';
import type { GatewayConnectionForm } from '../model/gateway-form';
import type { StepProps } from '../steps/step-props';
import { PlaUnitsField } from './pla-units-field';

type DueField = 'plaDueMinutes' | 'confirmDueMinutes';

const DUE: ReadonlyArray<[DueField, string, string]> = [
  ['plaDueMinutes', 'PLA due after shift end (min)', 'A shift with no PLA declaration this long after it ends raises "PLA missing".'],
  ['confirmDueMinutes', 'Confirmation due after shift end (min)', 'A declaration still DETECTED this long after the shift ends raises "PLA not confirmed".'],
];

/**
 * Step 1 — the gateway of contract 1.0: where it publishes (`proact/<site>/<plant>`, subscribed as `<prefix>/#`),
 * the prefix every event id starts with, the units that declare PLA and when a missing declaration is alerted.
 */
export function GatewayStep({ form, errors, onChange }: StepProps) {
  const prefix = form.topicPrefix.trim();
  return (
    <div className="space-y-3">
      <Field
        id="gateway-topic-prefix"
        label="Topic prefix"
        error={errors.topicPrefix}
        hint={prefix ? `Subscribes ${prefix}/# (pla, downtime, measurement/<unit>, status).` : 'proact/<site>/<plant>, lower case.'}
      >
        <Input id="gateway-topic-prefix" className="font-mono" placeholder="proact/marun/hdpe" value={form.topicPrefix} onChange={(event) => onChange({ topicPrefix: event.target.value })} />
      </Field>
      <Field id="gateway-event-id-prefix" label="Event id prefix" error={errors.eventIdPrefix} hint="Every event id the gateway sends starts with it; another prefix is refused.">
        <Input id="gateway-event-id-prefix" className="font-mono" placeholder="MRN-HDPE-" value={form.eventIdPrefix} onChange={(event) => onChange({ eventIdPrefix: event.target.value })} />
      </Field>
      <PlaUnitsField value={form.plaUnits} error={errors.plaUnits} onChange={(plaUnits) => onChange({ plaUnits })} />
      <div className="grid gap-3 sm:grid-cols-2">
        {DUE.map(([field, label, hint]) => (
          <Field key={field} id={`gateway-${field}`} label={label} error={errors[field]} hint={hint}>
            <Input id={`gateway-${field}`} inputMode="numeric" value={form[field]} onChange={(event) => onChange({ [field]: event.target.value } as Partial<GatewayConnectionForm>)} />
          </Field>
        ))}
      </div>
    </div>
  );
}
