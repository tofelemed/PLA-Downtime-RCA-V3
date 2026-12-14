import { useState } from 'react';
import { useJobCommand } from '@/api/v2/queries/ingestion-jobs';
import type { IngestionJobView, JobAction } from '@/api/v2/types/integrations';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { ConsoleRefusal } from '../components/console-refusal';
import { Field } from '../components/field';
import { ACTION_TEXT } from '../model/job-states';

export interface JobCommandDialogProps {
  job: IngestionJobView;
  /** null = closed */
  action: JobAction | null;
  /** what each command does for this job kind (default: the PI pull-job wording) */
  texts?: typeof ACTION_TEXT;
  onClose: () => void;
}

/** Confirmation of a job command on the shared dialog shell, with the reason kept in the audit trail (ING02). */
export function JobCommandDialog({ job, action, texts = ACTION_TEXT, onClose }: JobCommandDialogProps) {
  const [reason, setReason] = useState('');
  const command = useJobCommand();
  const close = () => {
    setReason('');
    command.reset();
    onClose();
  };
  const confirm = async () => {
    if (!action) return;
    const done = await command.submit({ jobId: job.id, action, reason: reason.trim() || `${action} from the integration console` }).catch(() => null);
    if (done) close();
  };
  const text = action ? texts[action] : null;
  const footer = (
    <>
      <Button variant="secondary" onClick={close}>
        Cancel
      </Button>
      <Button variant={text?.destructive ? 'destructive' : 'default'} disabled={command.isPending} onClick={() => void confirm()} data-testid="job-command-confirm">
        {text?.label}
      </Button>
    </>
  );
  return (
    <DialogShell open={action !== null} onOpenChange={(next) => !next && close()} title={`${text?.label ?? ''} subscription`} footer={footer} testId="job-command-dialog">
      <p className="mb-3 text-[13px]">{text?.confirm}</p>
      <Field id="job-reason" label="Reason (audited)">
        <Textarea id="job-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} />
      </Field>
      <ConsoleRefusal error={command.error} />
    </DialogShell>
  );
}
