import { useState } from 'react';
import { useCreateConnection, useUpdateConnection } from '@/api/v2/queries/integration-connections';
import { V2ApiError } from '@/api/v2/errors';
import { hasUnsavedChanges } from '@/features/ux-kit/use-unsaved-changes-guard';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { emptyGatewayForm, gatewayCreateBody, gatewayFormFromConnection, gatewayUpdateBody, type GatewayConnectionForm, type GatewayFormErrors } from '../model/gateway-form';
import { mqttFormErrors } from '../model/mqtt-validation';
import { errorsFromServer } from '../model/server-field-errors';

export interface ConnectionFormState {
  form: GatewayConnectionForm;
  /** every known error (client rules first, then the server's field errors) */
  errors: GatewayFormErrors;
  /** the refused command, when the server said no (role, duplicate feed, secret required ...) */
  failed: unknown;
  isPending: boolean;
  /** the form differs from what it opened with (the unsaved-changes guard, page 56 ruling 21) */
  dirty: boolean;
  change: (patch: Partial<GatewayConnectionForm>) => void;
  save: () => Promise<void>;
}

/**
 * State of the one-page connection form: `save` checks every rule, sends the create or the change, and maps the
 * server's 422 field errors onto the fields. The form (and the typed password) lives only in memory.
 */
export function useConnectionForm(connection: ConnectionView | null, onSaved: (connection: ConnectionView) => void): ConnectionFormState {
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
  const submit = async (): Promise<ConnectionView | null> => {
    if (!connection) return create.submit(gatewayCreateBody(form));
    const body = gatewayUpdateBody(form, connection);
    return body ? update.submit({ connection, body }) : connection;
  };
  const save = async () => {
    const problems = mqttFormErrors(form);
    if (Object.keys(problems).length > 0) return setErrors(problems);
    try {
      const saved = await submit();
      if (!saved) return;
      setDone(true);
      setForm(emptyGatewayForm());
      create.reset();
      update.reset();
      onSaved(saved);
    } catch (error) {
      if (error instanceof V2ApiError && error.fieldErrors.length > 0) setErrors(errorsFromServer(error.fieldErrors));
    }
  };
  const isPending = create.isPending || update.isPending;
  const dirty = hasUnsavedChanges(form, initial, [isPending, done]);
  return { form, errors, failed: create.error ?? update.error, isPending, dirty, change, save };
}
