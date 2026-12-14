import type { ReactNode } from 'react';
import type { EvidenceForm } from '../../model/evidence-form';
import { evidenceTypeText } from '../../model/absence-words';
import { EVIDENCE_REQUEST_LABELS as REQ } from '../../model/evidence-request-labels';
import { plural } from '@/features/ux-kit/format/plural';
import { useAssetNames, useUserNames } from '@/features/ux-kit/labels';
import { useRcaFormat } from '../../use-rca-format';
import { NOT_RECORDED } from './evidence-fields';

const REQUEST_WORDS: Readonly<Record<string, string>> = { pending: 'Pending', completed: 'Done' };

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </>
  );
}

/** Step "Review": what is about to be saved, one label and value per row; an empty value reads as absent. */
export function EvidenceReview({ form }: { form: EvidenceForm }) {
  const { shortDateTime, shortDay } = useRcaFormat();
  const assets = useAssetNames();
  const users = useUserNames([form.taskAssigneeId || null]);
  const or = (value: string, absent = '—') => value.trim() || absent;
  return (
    <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[10rem_minmax(0,1fr)]" data-testid="evidence-review">
      <Row label="Title">{or(form.title)}</Row>
      <Row label="Type">{form.type ? evidenceTypeText(form.type) : NOT_RECORDED}</Row>
      <Row label="Source">{or(form.source)}</Row>
      <Row label="Observed at">{form.occurredAt ? shortDateTime(form.occurredAt) : '—'}</Row>
      <Row label="Asset">{form.assetId ? assets.nameOf(form.assetId) : '—'}</Row>
      <Row label="5P category">{or(form.fiveP, NOT_RECORDED)}</Row>
      <Row label="Severity">{or(form.severity, NOT_RECORDED)}</Row>
      <Row label="Category">{or(form.category)}</Row>
      <Row label="Location">{or(form.location)}</Row>
      <Row label="Tags">{or(form.tags)}</Row>
      <Row label="Verified">{form.verified ? 'Verified' : 'Not verified'}</Row>
      <Row label={REQ.request}>{or(form.task, 'No request')}</Row>
      <Row label={REQ.requestedFrom}>{form.taskAssigneeId ? users.nameOf(form.taskAssigneeId) : 'Not assigned'}</Row>
      <Row label={REQ.due}>{form.taskDueDate ? shortDay(form.taskDueDate) : '—'}</Row>
      <Row label={REQ.status}>{REQUEST_WORDS[form.taskStatus] ?? 'Not set'}</Row>
      <Row label="Files">{plural(form.attachments.length, 'file', 'files')}</Row>
    </dl>
  );
}
