import type { RcaEvidenceItem } from '@/api/v2/types/rca';
import { labelOf } from '@/features/ux-kit/labels';
import { RCA_EVIDENCE_TASK_LABELS } from '@/features/ux-kit/labels/rca-labels';

/**
 * Absence words of the investigation workspace (page 19 Ask 4 A; rca-sme invariant 16): a value nobody recorded reads
 * as absent, never as a value ("Medium", "Note", "Pending", "No", "—"). Display only; nothing stored changes.
 */

/** An investigation's priority, or "Not set" (the same word as the RCA list, page 18 ruling 11). */
export { priorityLabel as priorityText } from './rca-labels';

/** The strip's neutral priority badge (ruling 4): "High priority", or "Priority not set". */
export const priorityBadgeText = (priority: string | null | undefined): string => (priority ? `${priority} priority` : 'Priority not set');

/** Stored evidence types in sentence case ("Time Series" is stored, "Time series" is read, ruling 18). */
const EVIDENCE_TYPE_WORDS: Readonly<Record<string, string>> = { 'Time Series': 'Time series' };

/** An evidence item's type, or "Not recorded" (never "Note"). */
export const evidenceTypeText = (type: string | null | undefined): string => (type ? (EVIDENCE_TYPE_WORDS[type] ?? type) : 'Not recorded');

/** An evidence request's status, or "No request" when nothing was requested (never "Pending"). */
export function requestStatusText(item: Pick<RcaEvidenceItem, 'task' | 'taskStatus'>): string {
  if (!item.task?.trim()) return 'No request';
  return labelOf(RCA_EVIDENCE_TASK_LABELS, item.taskStatus, RCA_EVIDENCE_TASK_LABELS.pending);
}

/**
 * Whether an evidence item was checked: "Verified by Farid, 18 Oct 18:00" with the server's stamp, "Verified" without
 * it, "Not verified" otherwise (never "No"). The only copy: the evidence screens read it since page 19 phase C.
 */
export function verifiedText(item: Pick<RcaEvidenceItem, 'verified' | 'verifiedBy' | 'verifiedAt'>, nameOf: (id: string) => string, dateTime: (iso: string) => string): string {
  if (!item.verified) return 'Not verified';
  return item.verifiedBy && item.verifiedAt ? `Verified by ${nameOf(item.verifiedBy)}, ${dateTime(item.verifiedAt)}` : 'Verified';
}

/** An action's verifier, or "Not named". */
export const verifierText = (verifierId: string | null | undefined, nameOf: (id: string) => string): string => (verifierId ? nameOf(verifierId) : 'Not named');

/** An action's verification method, or "Not stated". */
export const methodText = (method: string | null | undefined): string => method?.trim() || 'Not stated';
