import type { ConnectionView } from '@/api/v2/types/integrations';
import { Button } from '@/features/ux-kit/controls/button';
import { tabLinkClass } from '@/features/ux-kit/page-layout/tab-link-class';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { cn } from '@/lib/utils';
import { ConsoleRefusal } from '../components/console-refusal';
import { useUrlParam } from '../hooks/use-url-param';
import { useMqttWizard } from './hooks/use-mqtt-wizard';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { GatewayStep } from './gateway/gateway-step';
import { isGatewayConnection } from './model/gateway-form';
import { PARKED_LABELS } from './model/mqtt-health';
import { errorsOfStep, WIZARD_STEPS, type WizardStep } from './model/mqtt-steps';
import { BasicsStep } from './steps/basics-step';
import { ConnectionStep } from './steps/connection-step';

const STEP_KEYS: readonly WizardStep[] = WIZARD_STEPS.map((step) => step.key);

export interface MqttWizardBodyProps {
  /** null = create */
  connection: ConnectionView | null;
  onClose: () => void;
  onSaved: (connection: ConnectionView) => void;
}

/** A connection stored with a profile kind removed in P8 8.1c (parked): saving the gateway form replaces its profile. */
function RemovedProfileNotice({ connection }: { connection: ConnectionView | null }) {
  if (!connection || isGatewayConnection(connection)) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm" data-testid="mqtt-removed-profile">
      <StatusBadge tone="warning">{PARKED_LABELS.profile_kind_removed}</StatusBadge>
      <span className="text-muted-foreground">Re-save the connection as a gateway connection: it reads no data until then.</span>
    </div>
  );
}

/**
 * MQTT gateway wizard (plan 1.8 step 5, P3 3.10; page 56 rulings 18, 19, 21): gateway → basics → connection,
 * producing exactly the adapter's `endpoint_config` (`mqtt` + gateway `payloadProfile`). The steps in the shared step
 * look, Back hidden on the first, Next outline, one primary; leaving with unsaved changes asks first. Client-side rules
 * mirror the server's for instant feedback; a 422 lands on the step that owns the field.
 */
export function MqttWizardBody({ connection, onClose, onSaved }: MqttWizardBodyProps) {
  const { number } = useNumberFormat();
  const stepState = useUrlParam<WizardStep>('step', STEP_KEYS, 'gateway');
  const wizard = useMqttWizard(connection, onSaved, stepState);
  const last = wizard.step === WIZARD_STEPS[WIZARD_STEPS.length - 1].key;
  const stepProps = { form: wizard.form, errors: wizard.errors, onChange: wizard.change };
  const stepHasErrors = (step: WizardStep) => Object.keys(errorsOfStep(wizard.errors, step)).length > 0;
  const { confirmLeave } = useUnsavedChangesGuard(wizard.dirty);
  const cancel = async () => {
    if (await confirmLeave()) onClose();
  };
  return (
    <div className="space-y-4" data-testid="mqtt-wizard" data-step={wizard.step}>
      <RemovedProfileNotice connection={connection} />
      <ol className="flex flex-wrap gap-1 border-b pb-2" aria-label="Wizard steps">
        {WIZARD_STEPS.map((step, index) => (
          <li key={step.key}>
            <button
              type="button"
              aria-current={wizard.step === step.key ? 'step' : undefined}
              data-testid={`mqtt-step-${step.key}`}
              data-has-errors={stepHasErrors(step.key)}
              onClick={() => wizard.goTo(step.key)}
              className={cn(tabLinkClass(wizard.step === step.key), stepHasErrors(step.key) && 'text-danger')}
            >
              {number(index + 1)}. {step.label}
              {stepHasErrors(step.key) ? ' !' : ''}
            </button>
          </li>
        ))}
      </ol>
      {wizard.step === 'gateway' && <GatewayStep {...stepProps} />}
      {wizard.step === 'basics' && <BasicsStep {...stepProps} />}
      {wizard.step === 'connection' && <ConnectionStep {...stepProps} hasSecret={connection?.hasSecret ?? false} />}
      <ConsoleRefusal error={wizard.failed} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={() => void cancel()}>
          Cancel
        </Button>
        {wizard.step !== 'gateway' && (
          <Button variant="outline" onClick={wizard.back} data-testid="mqtt-back">
            Back
          </Button>
        )}
        {!last && (
          <Button variant="outline" onClick={wizard.next} data-testid="mqtt-next">
            Next
          </Button>
        )}
        <Button onClick={() => void wizard.save()} disabled={wizard.isPending} data-testid="connection-save">
          {connection ? 'Save changes' : 'Create connection'}
        </Button>
      </div>
    </div>
  );
}
