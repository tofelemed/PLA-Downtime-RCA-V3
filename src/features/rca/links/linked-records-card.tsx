import { useMemo, useState } from 'react';
import { useRcaLinks } from '@/api/v2/queries/rca-cases';
import { RCA_LINK_TYPES, type RcaLinkType, type RcaLinkView } from '@/api/v2/types/rca';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { useScrollToHash } from '@/features/ux-kit/use-scroll-to-hash';
import { useCaseWorkspace } from '../case/case-context';
import { useTraceFormat } from '../case/use-trace-format';
import { linkTargetText, type TraceFormat } from '../model/case-trace';
import { LINK_TYPE_LABELS } from '../model/rca-labels';
import { LinkPackageDialog } from './link-package-dialog';
import { linkReasonText, linkSourceText } from './link-reason';
import { LinkRecordDialog } from './link-record-dialog';

/** DOM id of the card: the old Links tab (`/links`) lands here (P03 D8). */
export const LINKED_RECORDS_ANCHOR = 'links';

/** Why a closed investigation takes no new link (server 409 CASE_CLOSED). */
export const LINK_CLOSED_REASON = 'Reopen the investigation to link a record.';

const ALL = 'all';
type TypeChoice = typeof ALL | RcaLinkType;
const TYPE_CHOICES: readonly TypeChoice[] = [ALL, ...RCA_LINK_TYPES];
const typeChoiceText = (choice: TypeChoice) => (choice === ALL ? 'All types' : LINK_TYPE_LABELS[choice]);

function columnsOf(format: TraceFormat): DataTableColumn<RcaLinkView>[] {
  return [
    { id: 'record', header: 'Record', cell: (link) => linkTargetText(link, format) },
    { id: 'linked', header: 'Linked', cell: (link) => format.shortDateTime(link.linkedAt), nowrap: true },
    { id: 'by', header: 'By', cell: (link) => linkSourceText(link.source), nowrap: true },
    { id: 'reason', header: 'Reason', cell: (link) => <span className="line-clamp-2">{linkReasonText(link.reason)}</span> },
  ];
}

/**
 * The records linked to the investigation (P03 §8 item 20, D8, D13): events, loss lines, occurrences and work orders,
 * filtered by type in the head; the reason in words; a row opens its evidence package. "Link a record…" (grey) for
 * RCA writers, disabled with its reason on a closed investigation.
 */
export function LinkedRecordsCard() {
  const { rca, closed } = useCaseWorkspace();
  const { canWriteRca } = useCapabilities();
  const links = useRcaLinks(rca.id);
  const format = useTraceFormat();
  const [type, setType] = useState<TypeChoice>(ALL);
  const [open, setOpen] = useState<RcaLinkView | null>(null);
  useScrollToHash(!links.isLoading);
  const rows = useMemo(() => (links.data ?? []).filter((link) => type === ALL || link.linkType === type), [links.data, type]);
  const columns = useMemo(() => columnsOf(format), [format]);
  const action = canWriteRca ? <LinkRecordDialog rcaId={rca.id} caseTitle={rca.title} blockedReason={closed ? LINK_CLOSED_REASON : null} /> : undefined;
  return (
    <Section
      framed
      id={LINKED_RECORDS_ANCHOR}
      className="scroll-mt-24"
      title="Linked records"
      filters={<BandSelect<TypeChoice> id="link-type-filter" label="Record type" value={type} options={TYPE_CHOICES} labelOf={typeChoiceText} onChange={setType} widthClass="w-auto" />}
      actions={action}
      attributes={{ 'data-testid': 'links-card' }}
    >
      <div data-testid="links-tab">
        <DataTable
          caption="Records linked to this investigation"
          columns={columns}
          rows={rows}
          getRowKey={(link) => link.id}
          status={{ isLoading: links.isLoading, isError: links.isError, error: links.error, onRetry: () => void links.refetch() }}
          empty={{ text: type === ALL ? 'Nothing linked yet.' : 'No record of this type.' }}
          onRowClick={(link: RcaLinkView) => setOpen(link)}
          rowLabel={(link) => `Open the evidence package of ${linkTargetText(link, format)}`}
        />
      </div>
      <LinkPackageDialog link={open} name={open ? linkTargetText(open, format) : ''} onClose={() => setOpen(null)} />
    </Section>
  );
}
