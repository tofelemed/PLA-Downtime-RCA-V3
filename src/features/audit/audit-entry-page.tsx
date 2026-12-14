import { Link, useParams } from 'react-router-dom';
import { useAuditEntry } from '@/api/v2/queries/administration-audit';
import type { AuditEntryView } from '@/api/v2/types/administration';
import { PageGate } from '@/features/admin/shared/page-gate';
import { usePlantDates } from '@/features/admin/shared/use-plant-dates';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { RecordFacts } from '@/features/master-data/plant-equipment/record-facts';
import { Button } from '@/features/ux-kit/controls/button';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { resolvedActorText } from '@/features/ux-kit/labels/actor-labels';
import { Page, PageHeader, Section } from '@/features/ux-kit/page-layout';
import { useCrumbReach } from '@/features/ux-kit/page-layout/crumb-reach';
import { useReturnTo } from '@/features/ux-kit/page-layout/return-to';
import { actionLabel, entityLabel, summaryOf } from './components/audit-columns';
import { ChangeCard, recordedFacts } from './components/entry-change-cards';
import { entryDetailsOf } from './model/audit-details';
import { auditRecordLink } from './model/audit-record-links';

const PARENT = 'Audit log';
const TITLE = 'Audit entry';

/** "Created · Task": what was done to which kind of record, the entry's title. */
const entryTitle = (entry: AuditEntryView) => `${actionLabel(entry.action)} · ${entityLabel(entry.entityType)}`;

/** `/audit/:entryId`: one audit entry, read-only (no record ids; page 63 ruling 10, owner 14 Dec 2026). */
export function AuditEntryPage() {
  const { canViewAuditLogs } = useCapabilities();
  const { entryId } = useParams();
  const entry = useAuditEntry(entryId);
  const back = useReturnTo('/audit', ['/audit']);
  return (
    <PageGate title={TITLE} allowed={canViewAuditLogs} deniedText="Your roles in this plant do not include Audit log." eyebrow="Administration">
      {entry.data ? (
        <EntryDetail entry={entry.data} back={back} />
      ) : (
        <Page>
          <PageHeader parent={{ to: back, label: PARENT }} title={TITLE} />
          <DataState state={dataStateOf(entry)} error={entry.error} onRetry={() => void entry.refetch()} back={{ to: back, label: PARENT }} />
        </Page>
      )}
    </PageGate>
  );
}

/** "Open task" (grey) top right: the record's own page where it has one the reader may open (Ask 63.1). */
function OpenRecord({ entry }: { entry: AuditEntryView }) {
  const canReach = useCrumbReach();
  const record = auditRecordLink(entry.entityType, entry.entityId, canReach);
  if (!record) return null;
  return (
    <Button asChild variant="secondary">
      <Link to={record.to} data-testid="audit-entry-record">{`Open ${record.label.toLowerCase()}`}</Link>
    </Button>
  );
}

/**
 * "Audit log › Created · Task" (owner 14 Dec 2026), the list as it was left clickable; the entry's facts and every other
 * recorded fact as label + value rows in one card, the recorded change as a Field · Before · After table under it.
 * Every recorded field shows; the record's id never does.
 */
function EntryDetail({ entry, back }: { entry: AuditEntryView; back: string }) {
  const dates = usePlantDates();
  const details = entryDetailsOf(entry.details, entry.actorName);
  const facts = [
    { label: 'Time', value: dates.dateTime(entry.timestamp) },
    { label: 'User', value: resolvedActorText(entry.actorId, entry.actorName) },
    { label: 'Record', value: entry.recordName ?? '' },
    ...recordedFacts(details),
    { label: 'Summary', value: summaryOf(entry), wide: true },
  ];
  return (
    <Page>
      <PageHeader parent={{ to: back, label: PARENT }} title={entryTitle(entry)} actions={<OpenRecord entry={entry} />} />
      <Section framed title="Entry" attributes={{ 'data-testid': 'audit-entry-facts' }}>
        <RecordFacts facts={facts} />
      </Section>
      {details.changes.length > 0 && <ChangeCard changes={details.changes} />}
    </Page>
  );
}
