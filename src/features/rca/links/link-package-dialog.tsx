import { Link } from 'react-router-dom';
import type { RcaLinkView } from '@/api/v2/types/rca';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { EvidenceView } from '../components/evidence-view';
import { lossLineCauseHref, lossLineTargetText, NO_CAUSE_STOP, occurrenceFirstStopHref } from '../model/case-trace';
import { useTraceFormat } from '../case/use-trace-format';

/** Where the record opens, with its words: the event, a loss line's cause stop, an occurrence's first stop. */
function drillOf(link: RcaLinkView, hasLine: boolean): { href: string | null; label: string } | null {
  if (link.linkType === 'event') return { href: `/events/${encodeURIComponent(link.targetId)}`, label: 'Open the event' };
  if (link.linkType === 'loss_line' && hasLine) return { href: lossLineCauseHref(link.evidence), label: 'Open the cause stop' };
  if (link.linkType === 'occurrence') return { href: occurrenceFirstStopHref(link.evidence), label: 'Open the first stop' };
  return null;
}

export interface LinkPackageDialogProps {
  link: RcaLinkView | null;
  /** the record's name, as its row reads it */
  name: string;
  onClose: () => void;
}

/**
 * A linked record's evidence package (P03 §8 item 20; I11), frozen when the link was made: revisions, cause, trend
 * window, recurrence and approved impact, with the way to the record itself in the foot.
 */
export function LinkPackageDialog({ link, name, onClose }: LinkPackageDialogProps) {
  const format = useTraceFormat();
  const hasLine = link?.linkType === 'loss_line' && lossLineTargetText(link.evidence, format) !== null;
  const drill = link ? drillOf(link, hasLine) : null;
  const footer = (
    <>
      <Button type="button" variant="secondary" onClick={onClose}>
        Close
      </Button>
      {drill?.href && (
        <Button asChild>
          <Link to={drill.href}>{drill.label}</Link>
        </Button>
      )}
    </>
  );
  return (
    <DialogShell open={link !== null} onOpenChange={(open) => !open && onClose()} size="md" title="Evidence package" subtitle={name} footer={footer} testId="link-package-dialog">
      {link && (
        <div className="space-y-2">
          <EvidenceView evidence={link.evidence} />
          {hasLine && !drill?.href && <p className="text-sm text-muted-foreground">{NO_CAUSE_STOP}</p>}
        </div>
      )}
    </DialogShell>
  );
}
