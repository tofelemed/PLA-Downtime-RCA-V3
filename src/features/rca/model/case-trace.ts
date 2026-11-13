import type { RcaLinkView } from '@/api/v2/types/rca';
import { labelOf } from '@/features/ux-kit/labels';
import { OEE_COMPONENT_LABELS } from '@/features/ux-kit/labels/event-labels';
import { plural } from '@/features/ux-kit/format/plural';
import { LINK_TYPE_LABELS, linkedEventKind } from './rca-labels';

/** The event that started the case: the first event linked (the server lists links in link order). */
export function triggerLinkOf(links: readonly RcaLinkView[]): { trigger: RcaLinkView | null; others: number } {
  const events = links.filter((link) => link.linkType === 'event');
  const sorted = [...events].sort((a, b) => a.linkedAt.localeCompare(b.linkedAt));
  return { trigger: sorted[0] ?? null, others: Math.max(0, sorted.length - 1) };
}

/** How the trace texts write figures and plant times (the workspace passes the plant's formatters, `useTraceFormat`). */
export interface TraceFormat {
  /** "28.00 t" */
  quantity: (value: string, uom: string | null) => string;
  /** "17 Oct 08:00" */
  shortDateTime: (iso: string) => string;
  /** "17 Oct 08:00–09:00" (the end's time only on the same plant day) */
  shortSpan: (start: string, end: string) => string;
  /** a count in the plant's digits */
  number: (value: number) => string;
}

type Evidence = Record<string, unknown> | null | undefined;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const text = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

/** "Stop · 17 Oct 08:00": the linked event's kind and start from its stored package ("Stop" alone without a start). */
export function triggerText(link: Pick<RcaLinkView, 'evidence'>, format: Pick<TraceFormat, 'shortDateTime'>): string {
  const event = isRecord(link.evidence?.event) ? link.evidence.event : {};
  const kind = linkedEventKind(event.physicalType);
  const start = text(event.start);
  return start ? `${kind} · ${format.shortDateTime(start)}` : kind;
}

const lineOf = (evidence: Evidence): Record<string, unknown> | null => (isRecord(evidence?.line) ? evidence.line : null);

/**
 * "Availability loss · 28.00 t · 17 Oct 08:00–09:00": the approved loss line a link names, read from its stored
 * package (Ask 5 A); null when the package holds no line.
 */
export function lossLineTargetText(evidence: Evidence, format: TraceFormat): string | null {
  const line = lineOf(evidence);
  if (!line) return null;
  const parts = [`${labelOf(OEE_COMPONENT_LABELS, text(line.kind), 'Approved')} loss`];
  const quantity = text(line.quantity);
  if (quantity) parts.push(format.quantity(quantity, text(line.uom)));
  const start = text(line.segmentStart);
  const end = text(line.segmentEnd);
  if (start && end) parts.push(format.shortSpan(start, end));
  return parts.join(' · ');
}

/** What a loss line without a cause stop says instead of a link (pla-sme D3: a figure without a target says why). */
export const NO_CAUSE_STOP = 'No cause stop: a period line';

const eventHref = (id: string | null) => (id ? `/events/${encodeURIComponent(id)}` : null);

/** The loss line's cause stop (`/events/<id>`), or null for a period line (say `NO_CAUSE_STOP`). */
export function lossLineCauseHref(evidence: Evidence): string | null {
  return eventHref(text(lineOf(evidence)?.causeEventId));
}

const eventIdsOf = (evidence: Evidence): string[] =>
  Array.isArray(evidence?.eventIds) ? evidence.eventIds.filter((id): id is string => typeof id === 'string') : [];

/** "Occurrence · 3 stops": an occurrence link names its stops from the stored package (Ask 5 A). */
export function occurrenceTargetText(evidence: Evidence, format: Pick<TraceFormat, 'number'>): string {
  const ids = eventIdsOf(evidence);
  return ids.length > 0 ? `Occurrence · ${plural(ids.length, 'stop', 'stops', format.number)}` : 'Occurrence';
}

/** The occurrence's first stop, opened from its row; null without stops. */
export function occurrenceFirstStopHref(evidence: Evidence): string | null {
  return eventHref(eventIdsOf(evidence)[0] ?? null);
}

/**
 * A link's target in words (page 19 ruling 39, Ask 5 A): "Stop · 17 Oct 08:00", "Availability loss · 28.00 t ·
 * 17 Oct 08:00–09:00", "Occurrence · 3 stops" or "Work order WO-12"; a loss line whose package holds no line reads
 * "Approved loss line".
 */
export function linkTargetText(link: Pick<RcaLinkView, 'linkType' | 'targetId' | 'evidence'>, format: TraceFormat): string {
  if (link.linkType === 'event') return triggerText(link, format);
  if (link.linkType === 'loss_line') return lossLineTargetText(link.evidence, format) ?? LINK_TYPE_LABELS.loss_line;
  if (link.linkType === 'occurrence') return occurrenceTargetText(link.evidence, format);
  return `${LINK_TYPE_LABELS.work_order} ${link.targetId}`;
}
