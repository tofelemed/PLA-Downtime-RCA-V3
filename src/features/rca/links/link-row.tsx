import { useId, useState } from 'react';
import type { RcaLinkView } from '@/api/v2/types/rca';
import { Button } from '@/features/ux-kit/controls/button';
import { TableCell, TableRow } from '@/components/ui/table';
import { StackedCell } from '@/features/ux-kit/data-table';
import { labelOf } from '@/features/ux-kit/labels';
import { RCA_LINK_SOURCE_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { CASE_CELL } from '../case/components/case-record-table';
import { useTraceFormat } from '../case/use-trace-format';
import { EvidenceView } from '../components/evidence-view';
import { linkTargetText } from '../model/case-trace';
import { LinkTarget } from './link-target';

export interface LinkRowProps {
  link: RcaLinkView;
  /** from 640 px one cell per column; below it one stacked cell (ruling 39) */
  wide: boolean;
  /** the table's column count: the open package spans the row */
  span: number;
  timezone: string;
}

function PackageButton({ open, controls, onToggle }: { open: boolean; controls: string; onToggle: () => void }) {
  return (
    <Button size="sm" variant="ghost" aria-expanded={open} aria-controls={controls} onClick={onToggle}>
      {open ? 'Hide package' : 'Show package'}
    </Button>
  );
}

/** The link's evidence package under its own heading ("Evidence package · Stop · 17 Oct 08:00"), frozen at link time. */
function PackagePanel({ link, timezone }: { link: RcaLinkView; timezone: string }) {
  const format = useTraceFormat();
  return (
    <div className="space-y-2">
      <div>
        <h3 className="text-sm font-semibold">Evidence package · {linkTargetText(link, format)}</h3>
        <p className="text-xs text-muted-foreground">Frozen when the link was made.</p>
      </div>
      <EvidenceView evidence={link.evidence} timezone={timezone} />
    </div>
  );
}

/**
 * One link of the investigation (page 19 ruling 39): target and its drill, when it was linked, by whom, why, and
 * "Show package" / "Hide package" for the evidence package frozen at link time. Below 640 px the facts stack in one cell.
 */
export function LinkRow({ link, wide, span, timezone }: LinkRowProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const { shortDateTime } = useTraceFormat();
  const linked = shortDateTime(link.linkedAt);
  const source = labelOf(RCA_LINK_SOURCE_LABELS, link.source);
  const toggle = <PackageButton open={open} controls={panelId} onToggle={() => setOpen(!open)} />;
  return (
    <>
      <TableRow data-testid="link-row" data-target-id={link.targetId}>
        {wide ? (
          <>
            <TableCell className={CASE_CELL}>
              <LinkTarget link={link} />
            </TableCell>
            <TableCell className={`${CASE_CELL} whitespace-nowrap`}>{linked}</TableCell>
            <TableCell className={`${CASE_CELL} whitespace-nowrap`}>{source}</TableCell>
            <TableCell className={`${CASE_CELL} text-muted-foreground`}>{link.reason || '—'}</TableCell>
            <TableCell className={`${CASE_CELL} text-right`}>{toggle}</TableCell>
          </>
        ) : (
          <TableCell className={CASE_CELL}>
            <StackedCell
              testId="link-stacked"
              lines={[{ parts: [<LinkTarget key="target" link={link} />] }, { parts: [linked, source], tone: 'muted' }, { parts: link.reason ? [link.reason] : [] }]}
              action={toggle}
            />
          </TableCell>
        )}
      </TableRow>
      {open && (
        <TableRow className="hover:bg-transparent">
          <TableCell id={panelId} colSpan={span} className={`${CASE_CELL} bg-muted/30`}>
            <PackagePanel link={link} timezone={timezone} />
          </TableCell>
        </TableRow>
      )}
    </>
  );
}
