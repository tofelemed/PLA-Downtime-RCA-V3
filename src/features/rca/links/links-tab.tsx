import { useRcaLinks } from '@/api/v2/queries/rca-cases';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { CaseRecordTable, type CaseRecordColumn } from '../case/components/case-record-table';
import { LinkRow } from './link-row';

const COLUMNS: readonly CaseRecordColumn[] = [
  { id: 'link', header: 'Link' },
  { id: 'linked', header: 'Linked', width: '10rem' },
  { id: 'source', header: 'Source', width: '8rem' },
  { id: 'reason', header: 'Reason' },
  { id: 'evidence', header: 'Evidence package', width: '10rem', align: 'right' },
];

/** Below 640 px: one column, each link stacked in it (ruling 39). */
const STACKED: readonly CaseRecordColumn[] = [{ id: 'link', header: 'Link' }];

/**
 * RCA02 references of the case (page 19 ruling 39): each link names its target and opens it, with the evidence package it
 * stored when it was made. A closed case takes no new link (server 409 CASE_CLOSED, Marun G4): writers read why here;
 * the "Add a link" card is the page's (ruling 40).
 */
export function LinksTab({ rcaId, timezone, closed = false }: { rcaId: string; timezone: string; closed?: boolean }) {
  const { canWriteRca } = useCapabilities();
  const links = useRcaLinks(rcaId);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const items = links.data ?? [];
  const columns = wide ? COLUMNS : STACKED;
  return (
    <div className="space-y-4" data-testid="links-tab">
      <DataState state={dataStateOf(links, { isEmpty: items.length === 0 })} error={links.error} detail="No links yet: link events from the Event Hub or add a reference below.">
        <CaseRecordTable caption="Links of this investigation" columns={columns}>
          {items.map((link) => (
            <LinkRow key={link.id} link={link} wide={wide} span={columns.length} timezone={timezone} />
          ))}
        </CaseRecordTable>
      </DataState>
      {canWriteRca && closed && (
        <p className="text-xs text-muted-foreground" data-testid="links-closed">
          This investigation is closed: reopen it to add a link.
        </p>
      )}
    </div>
  );
}
