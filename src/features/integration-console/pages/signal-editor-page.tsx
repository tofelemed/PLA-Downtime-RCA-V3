import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useConnection } from '@/api/v2/queries/integration-connections';
import { useCreateSignal } from '@/api/v2/queries/signals';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { ConsoleRefusal } from '../components/console-refusal';
import { ObjectReadBand } from '../components/object-read-band';
import { SIGNAL_WRITE_REFUSAL } from '../model/role-words';
import { emptySignalForm, signalBody, signalFormErrors, type SignalForm, type SignalFormErrors } from '../model/signal-form';
import { sourceTypeLabel } from '../model/source-types';
import { connectionPath } from '../paths';
import { SignalFormFields } from '../signals/signal-form-fields';

/** The source stream hint of an MQTT gateway connection: the PI point of the measurement message (06 §3.3). */
function sourceKeyHintOf(connection: ConnectionView | undefined): string | undefined {
  if (connection?.sourceType !== 'mqtt') return undefined;
  return 'Enter the point of the gateway measurement message (samples[].point), not its topic. Example: MRN.HDPE.EXT1.FQ1001.TOT.';
}

/**
 * `/connectivity/connections/:connectionId/signals/new` (page 56 rulings 1, 19–21): "New signal", a read-only band with
 * the connection and "Signals ↗", the form in titled parts; leaving with unsaved changes asks first. A source key that
 * already has a signal gets its next version.
 */
export function SignalEditorPage() {
  const { connectionId = '' } = useParams();
  const navigate = useNavigate();
  const { timezone } = usePlantTimezone();
  const { canWriteIntegration } = useCapabilities();
  const connection = useConnection(connectionId);
  const create = useCreateSignal();
  const [initial] = useState<SignalForm>(emptySignalForm);
  const [form, setForm] = useState<SignalForm>(initial);
  const [errors, setErrors] = useState<SignalFormErrors>({});
  const [saved, setSaved] = useState(false);
  const { confirmLeave } = useUnsavedChangesGuard(hasUnsavedChanges(form, initial, [create.isPending, saved]));
  const back = connectionPath(connectionId, 'signals');
  const save = async () => {
    const problems = signalFormErrors(form);
    setErrors(problems);
    if (Object.keys(problems).length > 0) return;
    const created = await create.submit(signalBody(form, connectionId)).catch(() => null);
    if (!created) return;
    setSaved(true);
    navigate(back);
  };
  const cancel = async () => {
    if (await confirmLeave()) navigate(back);
  };
  const name = connection.data?.displayName ?? 'Connection';
  return (
    <Page>
      <PageHeader eyebrow="Integration" title="New signal" breadcrumbs={false} />
      <div className="space-y-4">
        <ObjectReadBand label="Connection" object={name} facts={connection.data ? sourceTypeLabel(connection.data.sourceType) : undefined} exit={{ to: back, label: 'Signals' }} testId="signal-band" />
        {!canWriteIntegration ? (
          <DataState state="no-permission" detail={SIGNAL_WRITE_REFUSAL} />
        ) : (
          <div className="space-y-4 rounded-lg border bg-card p-4" data-testid="signal-editor">
            <SignalFormFields sourceKeyHint={sourceKeyHintOf(connection.data)} form={form} errors={errors} timezone={timezone} onChange={(patch) => setForm((current) => ({ ...current, ...patch }))} />
            <ConsoleRefusal error={create.error} />
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void save()} disabled={create.isPending} data-testid="signal-save">
                Save signal
              </Button>
              <Button variant="outline" onClick={() => void cancel()}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </div>
    </Page>
  );
}
