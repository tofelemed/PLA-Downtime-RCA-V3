import type { RcaActionView } from '@/api/v2/types/rca';
import { RCA_ACTION_TYPES } from '@/api/v2/types/rca-workflow';
import { Label } from '@/components/ui/label';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { DateInput } from '@/features/ux-kit/date-inputs';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { useUserNames } from '@/features/ux-kit/labels';
import { RCA_ACTION_TYPE_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { Section } from '@/features/ux-kit/page-layout';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { CompletionFiles } from '../../actions/completion-files';
import type { CompletionFormState } from '../../actions/use-completion-form';
import type { ActionAccess } from '../../model/action-access';
import { asActionType } from '../../model/action-form';
import { RcaErrorAlert } from '../../components/rca-error-alert';
import { useRcaFormat } from '../../use-rca-format';
import { Absent, FactRows, type Fact } from './fact-rows';

interface CardProps {
  action: RcaActionView;
  access: ActionAccess;
  completion: CompletionFormState;
}

/** "18 Oct, evidence checked by Farid" once done (the server's record), with the SuperAdmin self-decision badge. */
function DoneFact({ action }: { action: RcaActionView }) {
  const users = useUserNames([action.completionVerifiedBy]);
  const { shortDay } = useRcaFormat();
  const parts = [action.completedAt ? shortDay(action.completedAt) : null, action.completionVerifiedBy ? `evidence checked by ${users.nameOf(action.completionVerifiedBy)}` : null];
  return (
    <span className="inline-flex flex-wrap items-center gap-2" data-testid="action-completed">
      {parts.filter(Boolean).join(', ') || 'Done'}
      <SelfDecisionBadge selfDecided={action.selfDecided} />
    </span>
  );
}

/** The editable rows: type and completion day for RCA writers, the evidence reference and files for anyone working it. */
function fieldFacts({ action, access, completion }: CardProps): Fact[] {
  const { form, set } = completion;
  const prefix = `action-${action.id}`;
  const writer: Fact[] = access.ownerOnly
    ? []
    : [
        {
          key: 'type',
          label: <Label htmlFor={`${prefix}-type`}>Type of action</Label>,
          value: (
            <select id={`${prefix}-type`} className={FORM_SELECT_CLASS} value={form.actionType} onChange={(e) => set({ actionType: asActionType(e.target.value) })}>
              <option value="">Not chosen yet</option>
              {RCA_ACTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {RCA_ACTION_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          ),
        },
        { key: 'completed', label: 'Completed on', value: <DateInput id={`${prefix}-completed`} label="Completed on" hideLabel value={form.completedAt} onChange={(completedAt) => set({ completedAt })} /> },
      ];
  return [
    ...writer,
    {
      key: 'evidence',
      label: <Label htmlFor={`${prefix}-evidence`}>Evidence reference</Label>,
      value: <Input id={`${prefix}-evidence`} value={form.evidenceRef} maxLength={500} placeholder="Work order, document or record number" onChange={(e) => set({ evidenceRef: e.target.value })} />,
    },
    { key: 'files', label: 'Files', value: <CompletionFiles rcaId={action.rcaId} value={form.attachments} onChange={(attachments) => set({ attachments })} /> },
  ];
}

/** The recorded evidence for readers: reference and files, absence in words. */
function readFacts(action: RcaActionView): Fact[] {
  return [
    { label: 'Evidence reference', value: action.completionEvidenceRef ?? <Absent>Not recorded</Absent> },
    { label: 'Files', value: action.completionAttachments.length > 0 ? <CompletionFiles rcaId={action.rcaId} value={action.completionAttachments} onChange={null} /> : <Absent>None</Absent> },
  ];
}

/**
 * CA4 completion of one action (P03 D9): what evidence the type needs (server text), the done record, and the evidence
 * fields with "Save evidence" in the card head for those working the action; "Mark done" sits in the page header and
 * sends these fields.
 */
export function ActionCompletionCard(props: CardProps) {
  const { action, access, completion } = props;
  const facts: Fact[] = [
    { label: 'Needs', value: action.evidenceExpected, testId: 'evidence-expected' },
    ...(action.status === 'done' ? [{ label: 'Done', value: <DoneFact action={action} /> }] : []),
    ...(access.canWork ? fieldFacts(props) : readFacts(action)),
  ];
  const save = access.canWork ? (
    <Button type="button" variant="secondary" disabled={completion.pending} onClick={() => completion.save(false)} data-testid="save-evidence">
      Save evidence
    </Button>
  ) : undefined;
  return (
    <Section framed title="Completion" headingLevel={2} actions={save} actionsBesideHelp attributes={{ 'data-testid': 'action-completion' }}>
      <fieldset className="min-w-0" disabled={completion.pending}>
        <FactRows facts={facts} />
      </fieldset>
      {completion.error ? <RcaErrorAlert error={completion.error} /> : null}
    </Section>
  );
}
