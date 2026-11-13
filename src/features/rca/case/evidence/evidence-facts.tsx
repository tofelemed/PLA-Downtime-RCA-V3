import type { RcaEvidenceItem } from '@/api/v2/types/rca';
import { labelOf } from '@/features/ux-kit/labels';
import { RCA_SERIES_MODE_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { evidenceTypeText, verifiedText } from '../../model/absence-words';
import { EVIDENCE_REQUEST_LABELS as REQ } from '../../model/evidence-request-labels';
import { useRcaFormat } from '../../use-rca-format';
import { CaseFact, CaseFacts } from '../components/case-facts';
import { RequestStatus } from './request-status';
import { TaskOverdueBadge } from './task-overdue-badge';

type NameOf = (id: string | null) => string;

/** What the item is: type, description, source, when / where observed, classification and what it supports. */
export function EvidenceMainFacts({ item, assetName, supports }: { item: RcaEvidenceItem; assetName: NameOf; supports: string }) {
  const { shortDateTime } = useRcaFormat();
  return (
    <CaseFacts testId="evidence-detail">
      <CaseFact label="Type">{evidenceTypeText(item.type)}</CaseFact>
      <CaseFact label="Description">
        {item.description}
      </CaseFact>
      <CaseFact label="Source">{item.source}</CaseFact>
      <CaseFact label="Observed at">{item.occurredAt ? shortDateTime(item.occurredAt) : null}</CaseFact>
      <CaseFact label="Asset">{item.assetId ? assetName(item.assetId) : null}</CaseFact>
      <CaseFact label="5P">{item.fiveP}</CaseFact>
      <CaseFact label="Severity">{item.severity}</CaseFact>
      <CaseFact label="Category">{item.category}</CaseFact>
      <CaseFact label="Location">{item.location}</CaseFact>
      <CaseFact label="Tags">{item.tags.join(', ')}</CaseFact>
      <CaseFact label="Supports">{supports}</CaseFact>
    </CaseFacts>
  );
}

/** The evidence request: what, from whom, by when (Overdue badge) and its status badge, or "No request" (Ask 4). */
export function EvidenceRequestFacts({ item, userName }: { item: RcaEvidenceItem; userName: NameOf }) {
  const { shortDay } = useRcaFormat();
  return (
    <CaseFacts>
      <CaseFact label={REQ.request}>
        {item.task}
      </CaseFact>
      <CaseFact label={REQ.requestedFrom}>{item.taskAssigneeId && userName(item.taskAssigneeId)}</CaseFact>
      <CaseFact label={REQ.due}>
        {item.taskDueDate && (
          <span className="inline-flex flex-wrap items-center">
            {shortDay(item.taskDueDate)}
            <TaskOverdueBadge item={item} />
          </span>
        )}
      </CaseFact>
      <CaseFact label={REQ.status}>
        <RequestStatus item={item} />
      </CaseFact>
    </CaseFacts>
  );
}

/** Who collected the item and when, and who verified it when (recorded by the server): "Verified by Farid, 18 Oct 18:00". */
export function EvidenceRecordFacts({ item, userName }: { item: RcaEvidenceItem; userName: NameOf }) {
  const { shortDateTime } = useRcaFormat();
  const collected = [item.collectedBy ? userName(item.collectedBy) : null, item.collectedAt ? shortDateTime(item.collectedAt) : null].filter(Boolean).join(' · ');
  return (
    <CaseFacts>
      <CaseFact label="Verified">
        <span data-testid="evidence-verified">{verifiedText(item, userName, shortDateTime)}</span>
      </CaseFact>
      <CaseFact label="Collected">{collected}</CaseFact>
    </CaseFacts>
  );
}

/** The historian query of a "Time Series" item. */
export function SeriesFacts({ item }: { item: RcaEvidenceItem }) {
  const { shortDateTime } = useRcaFormat();
  const series = item.timeSeries;
  if (!series) return <p className="text-sm text-muted-foreground">No historian query recorded.</p>;
  return (
    <CaseFacts>
      <CaseFact label="Streams / tags">{series.streams}</CaseFact>
      <CaseFact label="Mode">{labelOf(RCA_SERIES_MODE_LABELS, series.mode)}</CaseFact>
      <CaseFact label="From">{series.start ? shortDateTime(series.start) : null}</CaseFact>
      <CaseFact label="To">{series.end ? shortDateTime(series.end) : null}</CaseFact>
      <CaseFact label="Interval">{series.interval ?? (series.intervals ? `${series.intervals} intervals` : null)}</CaseFact>
      <CaseFact label="Summary types">{series.summaryTypes}</CaseFact>
    </CaseFacts>
  );
}
