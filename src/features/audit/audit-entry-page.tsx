import { Link, useParams } from 'react-router-dom';
import { useAuditEntry } from '@/api/v2/queries/administration-audit';
import type { AuditEntryView } from '@/api/v2/types/administration';
import { PageGate } from '@/features/admin/shared/page-gate';
import { usePlantDates } from '@/features/admin/shared/use-plant-dates';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageBand } from '@/features/ux-kit/band';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { resolvedActorText } from '@/features/ux-kit/labels/actor-labels';
import { Page, PageHeader, Section } from '@/features/ux-kit/page-layout';
import { useCrumbReach } from '@/features/ux-kit/page-layout/crumb-reach';
import { useReturnTo } from '@/features/ux-kit/page-layout/return-to';
import { actionBadge, entityLabel, summaryOf } from './components/audit-columns';
import { entryHelp } from './model/audit-help';
import { auditRecordLink } from './model/audit-record-links';

const EYEBROW = 'Administration';
const TITLE = 'Audit entry';
/** The band's main exit: outlined, with ↗ (owner band pattern). */
const MAIN_EXIT = 'rounded-md border border-border-strong px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-hover';
const EXIT = 'text-sm font-medium text-action-primary hover:underline';

/** `/audit/:entryId`: one audit entry in plain terms (no record ids or raw payload, 25 Oct 2026; page 63 ruling 10). */
export function AuditEntryPage() {
  const { canViewAuditLogs } = useCapabilities();
  const { entryId } = useParams();
  const entry = useAuditEntry(entryId);
  const back = useReturnTo('/audit', ['/audit']);
  return (
    <PageGate title={TITLE} allowed={canViewAuditLogs} deniedText="Your roles in this plant do not include Audit log." eyebrow={EYEBROW}>
      {entry.data ? (
        <EntryDetail entry={entry.data} back={back} />
      ) : (
        <Page>
          <PageHeader eyebrow={EYEBROW} title={TITLE} breadcrumbs={false} />
          <DataState state={dataStateOf(entry)} error={entry.error} onRetry={() => void entry.refetch()} back={{ to: back, label: 'Audit log' }} />
        </Page>
      )}
    </PageGate>
  );
}

/**
 * The band names the entry, as page 42's band names its record (UI review 63.7): the action as its neutral badge and the
 * record type, linked with ↗ where it has a page (Ask 63.1), at the start; "Audit log ↗" back to the list as it was left
 * at the far end.
 */
function EntryBand({ entry, back }: { entry: AuditEntryView; back: string }) {
  const canReach = useCrumbReach();
  const record = auditRecordLink(entry.entityType, entry.entityId, canReach);
  const end = (
    <Link to={back} className={MAIN_EXIT}>
      Audit log
      <ExitGlyph />
    </Link>
  );
  return (
    <PageBand label="Audit entry" end={end} testId="audit-entry-band">
      <div className="flex min-h-9 flex-wrap items-center gap-3">
        {actionBadge(entry)}
        {record ? (
          <Link to={record.to} className={EXIT}>
            {record.label}
            <ExitGlyph />
          </Link>
        ) : (
          <span className="text-sm font-medium">{entityLabel(entry.entityType)}</span>
        )}
      </div>
    </PageBand>
  );
}

/** The entry's own facts; the action and the record type are in the band, so each fact shows once (63.7). */
function EntryDetail({ entry, back }: { entry: AuditEntryView; back: string }) {
  const dates = usePlantDates();
  const facts: Array<[string, string]> = [
    ['Time', dates.dateTime(entry.timestamp)],
    ['User', resolvedActorText(entry.actorId, entry.actorName)],
    ['Summary', summaryOf(entry)],
  ];
  return (
    <Page>
      <PageHeader eyebrow={EYEBROW} title={TITLE} breadcrumbs={false} />
      <EntryBand entry={entry} back={back} />
      <Section framed title="Entry" help={entryHelp()}>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
          {facts.map(([term, value]) => (
            <div key={term} className="contents">
              <dt className="text-muted-foreground">{term}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </Page>
  );
}
