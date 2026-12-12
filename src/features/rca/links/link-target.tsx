import { Link } from 'react-router-dom';
import type { RcaLinkView } from '@/api/v2/types/rca';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';
import { useTraceFormat } from '../case/use-trace-format';
import { linkTargetText, lossLineCauseHref, lossLineTargetText, NO_CAUSE_STOP, occurrenceFirstStopHref } from '../model/case-trace';

const TARGET_CLASS = cn(LINK_CLASS, 'font-medium');
const DRILL_CLASS = cn(LINK_CLASS, 'block w-fit text-xs');

/** The drill under a loss line or an occurrence: a link to its stop, or why there is none (pla-sme D3). */
function Drill({ href, label, absent }: { href: string | null; label: string; absent?: string }) {
  if (href) {
    return (
      <Link className={DRILL_CLASS} to={href}>
        {label}
        <ExitGlyph />
      </Link>
    );
  }
  return absent ? <span className="block text-xs text-muted-foreground">{absent}</span> : null;
}

/**
 * What a link points at, in words, with its drill (page 19 ruling 39, Ask 5 A): a stop opens its event; a loss line is
 * named from its stored package and opens its cause stop or says it is a period line; an occurrence names its stops and
 * opens the first; a work order is its number. Spans only, so it fits a table cell and a stacked line alike.
 */
export function LinkTarget({ link }: { link: RcaLinkView }) {
  const format = useTraceFormat();
  const name = linkTargetText(link, format);
  if (link.linkType === 'event') {
    return (
      <Link className={TARGET_CLASS} to={`/events/${encodeURIComponent(link.targetId)}`}>
        {name}
        <ExitGlyph />
      </Link>
    );
  }
  const hasLine = link.linkType === 'loss_line' && lossLineTargetText(link.evidence, format) !== null;
  return (
    <span className="block">
      <span className="block font-medium">{name}</span>
      {hasLine && <Drill href={lossLineCauseHref(link.evidence)} label="Cause stop" absent={NO_CAUSE_STOP} />}
      {link.linkType === 'occurrence' && <Drill href={occurrenceFirstStopHref(link.evidence)} label="First stop" />}
    </span>
  );
}
