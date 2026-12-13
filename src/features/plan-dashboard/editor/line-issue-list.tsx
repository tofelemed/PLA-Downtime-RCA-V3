import { Quantity } from '@/features/ux-kit/quantity';
import { KIND_LABELS } from '../model/display';
import { decisionProblems, manualProblems } from '../model/draft-lines';
import { LineIssues } from './line-issues';
import type { LossLineRow } from './loss-line-rows';

/** What is missing on the row before sending (decision fields, manual line fields); none on a read-only table. */
function problemsOf(row: LossLineRow, readOnly: boolean): string[] {
  if (readOnly) return [];
  if (row.type === 'manual') return manualProblems(row.line);
  return row.decision ? decisionProblems(row.decision) : [];
}

/** A removed decision: after saving the candidate counts again as proposed. */
const overrideRemoved = (row: LossLineRow, readOnly: boolean) => !readOnly && row.type === 'candidate' && row.saved !== null && row.decision === null;

/**
 * Under the Loss lines table (one value per cell, owner P02 D13): each row's refusals by the server and its missing
 * fields, named by the row's kind and quantity, and the preview of a removed decision. Nothing on a clean table.
 */
export function LineIssueList({ rows, readOnly }: { rows: LossLineRow[]; readOnly: boolean }) {
  const shown = rows.filter((row) => row.issues.length > 0 || problemsOf(row, readOnly).length > 0 || overrideRemoved(row, readOnly));
  if (shown.length === 0) return null;
  return (
    <div className="space-y-2 text-xs" data-testid="loss-line-issues">
      {shown.map((row) => {
        const kind = row.type === 'candidate' ? row.candidate.kind : row.line.kind;
        const quantity = row.type === 'candidate' ? row.candidate.quantity : row.line.quantity;
        return (
          <div key={row.key} data-row={row.key}>
            <p className="font-medium">
              {KIND_LABELS[kind] ?? kind} · <Quantity value={quantity} uom={row.uom} />
            </p>
            {overrideRemoved(row, readOnly) && row.type === 'candidate' && (
              <p className="text-warning" data-testid="override-preview">
                Decision removed: after saving, the candidate counts again as proposed (<Quantity value={row.candidate.quantity} uom={row.uom} />).
              </p>
            )}
            <LineIssues problems={problemsOf(row, readOnly)} issues={row.issues} uom={row.uom} />
          </div>
        );
      })}
    </div>
  );
}
