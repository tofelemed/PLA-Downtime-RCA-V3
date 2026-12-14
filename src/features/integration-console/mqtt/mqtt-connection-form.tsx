import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { Button } from '@/features/ux-kit/controls/button';
import { StepForm, useSteps, type FormStep, type StepOutcome } from '@/features/ux-kit/step-form';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { ConsoleRefusal } from '../components/console-refusal';
import { connectionPath, consolePath } from '../paths';
import { AdvancedFields } from './form/advanced-fields';
import { BrokerFields, TopicFields } from './form/main-fields';
import { ReviewStep } from './form/review-step';
import { useConnectionForm, type ConnectionFormState } from './hooks/use-connection-form';
import { stepBlockedReason, stepOfErrors } from './model/form-steps';
import { isGatewayConnection } from './model/gateway-form';

export interface MqttConnectionFormProps {
  /** null = create */
  connection: ConnectionView | null;
  onClose: () => void;
  /** opt-in: told after a save (the success screen shows either way) */
  onSaved?: (connection: ConnectionView) => void;
}

function formSteps(state: ConnectionFormState, connection: ConnectionView | null): FormStep[] {
  const fields = { form: state.form, errors: state.errors, onChange: state.change };
  const removedProfile = connection !== null && !isGatewayConnection(connection);
  const hasSecret = connection?.hasSecret ?? false;
  return [
    { key: 'broker', label: 'Broker', content: <BrokerFields {...fields} hasSecret={hasSecret} />, blockedReason: stepBlockedReason(state.form, 'broker') },
    { key: 'topics', label: 'Topics', content: <TopicFields {...fields} removedProfile={removedProfile} />, blockedReason: stepBlockedReason(state.form, 'topics') },
    { key: 'advanced', label: 'Advanced', content: <AdvancedFields {...fields} />, blockedReason: stepBlockedReason(state.form, 'advanced') },
    { key: 'review', label: 'Review', content: <ReviewStep form={state.form} hasSecret={hasSecret} editing={connection !== null} /> },
  ];
}

function savedOutcome(saved: ConnectionView, editing: boolean): StepOutcome {
  return {
    kind: 'success',
    title: editing ? 'Connection saved' : 'Connection created',
    detail: saved.displayName,
    actions: (
      <>
        <Button asChild>
          <Link to={connectionPath(saved.id)} data-testid="connection-saved-open">
            Open connection
          </Link>
        </Button>
        <Button asChild variant="secondary">
          <Link to={consolePath()}>Connectivity</Link>
        </Button>
      </>
    ),
  };
}

interface OutcomeInput {
  saved: ConnectionView | null;
  failed: unknown;
  editing: boolean;
  backToForm: () => void;
}

/** Saved: where to go next. Refused: the reason and the way back to the step of the refused field. */
function outcomeOf({ saved, failed, editing, backToForm }: OutcomeInput): StepOutcome | null {
  if (saved) return savedOutcome(saved, editing);
  if (!failed) return null;
  return {
    kind: 'error',
    title: 'The connection was not saved',
    detail: <ConsoleRefusal error={failed} />,
    actions: (
      <Button onClick={backToForm} data-testid="connection-refused-back">
        Back to the form
      </Button>
    ),
  };
}

/**
 * The OT connection as a step form (owner 14 Dec 2026): Broker → Topics → Advanced → Review, each Next waiting for the
 * same client-side rules the save checks; then the success screen, or the failure screen with the way back to the step
 * of the refused field (a server 422 lands on its field). The same create and change calls as before; the form, and with
 * it the typed password, lives in memory only. Leaving with unsaved changes asks first.
 */
export function MqttConnectionForm({ connection, onClose, onSaved }: MqttConnectionFormProps) {
  const [saved, setSaved] = useState<ConnectionView | null>(null);
  const [dismissed, setDismissed] = useState<unknown>(null);
  const state = useConnectionForm(connection, (result) => {
    setSaved(result);
    onSaved?.(result);
  });
  const steps = formSteps(state, connection);
  const position = useSteps(steps.length);
  const { confirmLeave } = useUnsavedChangesGuard(state.dirty);
  const cancel = async () => {
    if (await confirmLeave()) onClose();
  };
  const failed = state.failed && state.failed !== dismissed ? state.failed : null;
  const backToForm = () => {
    setDismissed(state.failed);
    position.goTo(stepOfErrors(state.errors));
  };
  const outcome = outcomeOf({ saved, failed, editing: connection !== null, backToForm });
  return (
    <div data-testid="mqtt-connection-form">
      <StepForm
        testId="connection-form"
        steps={steps}
        state={position}
        submitLabel={connection ? 'Save changes' : 'Create connection'}
        onSubmit={() => void state.save()}
        submitting={state.isPending}
        onCancel={() => void cancel()}
        outcome={outcome}
      />
    </div>
  );
}
