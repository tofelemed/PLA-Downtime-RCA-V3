import { Link } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Button } from '@/features/ux-kit/controls/button';
import { describeError } from '@/features/ux-kit/errors';
import type { StepOutcome } from '@/features/ux-kit/step-form';
import type { RecordResource } from '../api/record-resource';
import { createdRecordResult, nounOf, type RecordListLink } from '../hooks/record-save-result';

export interface CreatedOutcomeInput {
  source: RecordResource;
  /** "Unit", "Asset", "Product" */
  kind: string;
  created: { id: string } | null;
  detailPath: (id: string) => string;
  /** where "Back to …" leads: the tab as it was left, or the page the form was opened from */
  list: RecordListLink;
  onAddAnother: () => void;
}

/**
 * The success screen of a create (owner 14 Dec 2026), with the actions of the former result dialog: View <record>
 * (primary), the next setup page, Add another and the way back. Null until the record is created.
 */
export function useCreatedOutcome({ source, kind, created, detailPath, list, onAddAnother }: CreatedOutcomeInput): StepOutcome | null {
  const capabilities = useCapabilities();
  if (!created) return null;
  const result = createdRecordResult({ source, kind, created, detailPath, list, capabilities, onAddAnother, onDismiss: () => undefined });
  return {
    kind: 'success',
    title: result.title,
    detail: result.recordLabel,
    actions: (
      <>
        <Button asChild data-testid="created-view"><Link to={detailPath(created.id)}>{result.viewLabel}</Link></Button>
        {result.next && <Button asChild variant="secondary"><Link to={result.next.path}>{`Next: ${result.next.label}`}</Link></Button>}
        <Button type="button" variant="secondary" onClick={onAddAnother}>Add another</Button>
        <Button asChild variant="secondary"><Link to={list.to}>{`Back to ${list.label}`}</Link></Button>
      </>
    ),
  };
}

/** The failure screen: the server's reason in plain words and the way back to the step holding the refused field. */
export function refusedOutcome(failure: unknown, kind: string, onBack: () => void): StepOutcome | null {
  if (!failure) return null;
  return {
    kind: 'error',
    title: `The ${nounOf(kind)} was not created`,
    detail: describeError(failure).message,
    actions: (
      <Button type="button" onClick={onBack} data-testid="create-refused-back">
        Back to the form
      </Button>
    ),
  };
}

/** The step a refused save returns to: the first holding a marked field, else the first. */
export function stepOfFields(fieldsByStep: Readonly<Record<string, readonly string[]>>, keys: readonly string[], errors: Readonly<Record<string, string | undefined>>): number {
  const index = keys.findIndex((key) => fieldsByStep[key]?.some((field) => errors[field]));
  return Math.max(index, 0);
}

/** The step's first failing check (its Next stays closed with it); null when the step is complete. */
export function blockedOf(fields: readonly string[] | undefined, checks: Readonly<Record<string, string | undefined>>): string | null {
  const field = fields?.find((key) => checks[key]);
  return field ? (checks[field] ?? null) : null;
}
