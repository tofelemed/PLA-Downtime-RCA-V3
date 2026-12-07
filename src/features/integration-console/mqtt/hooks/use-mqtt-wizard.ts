import { useState } from 'react';
import { useCreateConnection, useUpdateConnection } from '@/api/v2/queries/integration-connections';
import { V2ApiError } from '@/api/v2/errors';
import { hasUnsavedChanges } from '@/features/ux-kit/use-unsaved-changes-guard';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { emptyGatewayForm, gatewayCreateBody, gatewayFormFromConnection, gatewayUpdateBody, type GatewayConnectionForm, type GatewayFormErrors } from '../model/gateway-form';
import { mqttFormErrors } from '../model/mqtt-validation';
import { errorsFromServer, errorsOfStep, firstStepWithErrors, WIZARD_STEPS, type WizardStep } from '../model/mqtt-steps';

export interface MqttWizard {
  step: WizardStep;
  form: GatewayConnectionForm;
  /** every known error (client rules first, then the server's field errors) */
  errors: GatewayFormErrors;
  /** the refused command, when the server said no (role, duplicate feed, secret required ...) */
  failed: unknown;
  isPending: boolean;
  /** the form differs from what it opened with (the unsaved-changes guard, page 56 ruling 21) */
  dirty: boolean;
  goTo: (step: WizardStep) => void;
  next: () => void;
  back: () => void;
  change: (patch: Partial<GatewayConnectionForm>) => void;
  save: () => Promise<void>;
}

const stepIndex = (step: WizardStep) => WIZARD_STEPS.findIndex((entry) => entry.key === step);

/**
 * Three-step gateway wizard state (gateway → basics → connection). `next` checks the current step's rules; `save`
 * checks everything, sends the create / change, and maps the server's 422 field errors back onto the owning step.
 * The form (and the typed password) lives only in memory.
 */
export function useMqttWizard(
  connection: ConnectionView | null,
  onSaved: (connection: ConnectionView) => void,
  stepState?: readonly [WizardStep, (step: WizardStep) => void],
): MqttWizard {
  const [localStep, setLocalStep] = useState<WizardStep>('gateway');
  const [step, setStep] = stepState ?? [localStep, setLocalStep];
  const [initial] = useState<GatewayConnectionForm>(() => (connection ? gatewayFormFromConnection(connection) : emptyGatewayForm()));
  const [form, setForm] = useState<GatewayConnectionForm>(initial);
  const [done, setDone] = useState(false);
  const [errors, setErrors] = useState<GatewayFormErrors>({});
  const create = useCreateConnection();
  const update = useUpdateConnection();

  const change = (patch: Partial<GatewayConnectionForm>) => {
    setForm((current) => ({ ...current, ...patch }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !(field in patch))) as GatewayFormErrors);
  };
  const next = () => {
    const stepErrors = errorsOfStep(mqttFormErrors(form), step);
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length > 0) return;
    const index = stepIndex(step);
    if (index < WIZARD_STEPS.length - 1) setStep(WIZARD_STEPS[index + 1].key);
  };
  const back = () => {
    const index = stepIndex(step);
    if (index > 0) setStep(WIZARD_STEPS[index - 1].key);
  };
  const failWith = (problems: GatewayFormErrors) => {
    setErrors(problems);
    const owner = firstStepWithErrors(problems);
    if (owner) setStep(owner);
  };
  const submit = async (): Promise<ConnectionView | null> => {
    if (!connection) return create.submit(gatewayCreateBody(form));
    const body = gatewayUpdateBody(form, connection);
    return body ? update.submit({ connection, body }) : connection;
  };
  const save = async () => {
    const problems = mqttFormErrors(form);
    if (Object.keys(problems).length > 0) return failWith(problems);
    try {
      const saved = await submit();
      if (!saved) return;
      setDone(true);
      setForm(emptyGatewayForm());
      create.reset();
      update.reset();
      onSaved(saved);
    } catch (error) {
      if (error instanceof V2ApiError && error.fieldErrors.length > 0) failWith(errorsFromServer(error.fieldErrors));
    }
  };
  const isPending = create.isPending || update.isPending;
  const dirty = hasUnsavedChanges(form, initial, [isPending, done]);
  return { step, form, errors, failed: create.error ?? update.error, isPending, dirty, goTo: setStep, next, back, change, save };
}
