import { useId, type HTMLAttributes, type ReactNode } from 'react';
import { CardHelp, type CardHelpContent } from '@/features/ux-kit/card-help';
import { ControlPlaceProvider } from '@/features/ux-kit/controls/control-place';
import { ProvisionalMark } from '@/features/ux-kit/report-look';
import { KpiInfo } from '../dashboard/kpi-info';

/** `data-*` attributes of the card element (e.g. what end-to-end tests read). */
export type CardDataAttributes = Record<`data-${string}`, string | undefined>;

export interface ReportCardProps extends Pick<HTMLAttributes<HTMLElement>, 'aria-busy'> {
  title: string;
  testId?: string;
  /** an anchor others link to (e.g. `per-day`) */
  id?: string;
  /** what an operator needs to read the figures, behind a "?" at the head's end (cards not yet on card help) */
  info?: ReactNode;
  /** all of the card's help, behind one "?" at the end of the head (owner D10, 14 Dec 2026); replaces `info` */
  help?: CardHelpContent;
  /** the title repeats the band's choices: a heading for screen readers only (owner page rules) */
  titleHidden?: boolean;
  /** a badge beside the title (e.g. the month's close state) */
  badge?: ReactNode;
  /** the card's one basis line on its header line, by the figures (e.g. "Approved rates in force at …", UI review 8.4) */
  basis?: ReactNode;
  /** the card's "!" glyphs (owner P01 D4): at the end of the head, after its "?", 8 px apart */
  titleAside?: ReactNode;
  /** the response is provisional and its rows carry no quality: one marker beside the title (Revision = Provisional only) */
  provisional?: boolean;
  /** the card's own filters (selects, toggles): left-aligned after the title and its badges (owner 14 Dec 2026), card-head size */
  filters?: ReactNode;
  /** the card's own action buttons (export, load more, edit): at the right end, after the "?" and the "!"; card-head size (28 px) */
  actions?: ReactNode;
  /** @deprecated every card has the slim head since 14 Dec 2026; accepted and ignored */
  splitHead?: boolean;
  attributes?: CardDataAttributes;
  children: ReactNode;
}

/** One card look across the app (owner P01): the framed `Section`'s frame and its 15 px bold title. */
const FRAME_CLASS = 'relative min-w-0 rounded-xl border bg-card p-4';

/**
 * One card of the app's reports (owner 14 Dec 2026, the Loss valuation head everywhere): one slim head row — the title
 * (or its screen-reader heading), its badges and the card's filters at the start; the "?", the "!" and the card's own
 * action buttons at the right end — then the content. A hidden title with nothing else draws no row at all.
 */
export function ReportCard({ title, testId, id, info, help, titleHidden, badge, basis, titleAside, provisional, filters, actions, attributes, children, ...rest }: ReportCardProps) {
  const headingId = useId();
  const marks = badge || provisional ? (
    <>
      {badge}
      <ProvisionalMark when={provisional} />
    </>
  ) : null;
  const tail = headTail(help ? <CardHelp cardTitle={title} content={help} /> : info ? <KpiInfo label={title} text={info} /> : null, titleAside);
  return (
    <section id={id} aria-labelledby={headingId} data-testid={testId} className={FRAME_CLASS} {...attributes} {...rest}>
      <CardHead title={title} headingId={headingId} titleHidden={titleHidden} start={headStart(marks, basis, filters)} tail={tail} actions={actions} />
      <div className="space-y-3">{children}</div>
    </section>
  );
}

/**
 * The head's end: its "?" then its "!" glyphs, 8 px apart (owner P01 D4); null when it has neither. Always one fragment
 * with the "?" first, so a "!" arriving with the data does not remount the "?" (and close its open popover).
 */
function headTail(help: ReactNode, aside: ReactNode): ReactNode {
  if (!help && !aside) return null;
  return (
    <>
      {help}
      {aside ? (
        <span className="inline-flex items-center gap-2 empty:hidden" data-testid="card-title-aside">
          {aside}
        </span>
      ) : null}
    </>
  );
}

/** What follows the title at the start edge: its badges, its basis line, then its filters; null when it has none. */
function headStart(marks: ReactNode, basis: ReactNode, filters: ReactNode): ReactNode {
  if (!marks && !basis && !filters) return null;
  return (
    <>
      {marks}
      {basis && (
        <p className="text-sm text-muted-foreground" data-testid="card-basis">
          {basis}
        </p>
      )}
      {filters && (
        <div className="flex flex-wrap items-center gap-2" data-testid="card-filters">
          <ControlPlaceProvider place="card">{filters}</ControlPlaceProvider>
        </div>
      )}
    </>
  );
}

interface CardHeadProps extends Pick<ReportCardProps, 'title' | 'titleHidden' | 'actions'> {
  headingId: string;
  /** after the title: the badges, the basis and the filters */
  start: ReactNode;
  /** the card's one "?" (its help popover, else its toggletip) and its "!" glyphs */
  tail: ReactNode;
}

/**
 * The slim head (owner 13–14 Dec 2026): the title, badges and filters at the start; the "?", the "!" and the actions at
 * the end, so nothing sits where moved controls were and no glyph trails the title; a bare hidden title is no row.
 */
function CardHead({ title, headingId, titleHidden, start, tail, actions }: CardHeadProps) {
  const heading = (
    <h2 id={headingId} className={titleHidden ? 'sr-only' : 'text-[15px] font-bold text-heading'}>
      {title}
    </h2>
  );
  if (titleHidden && !start && !tail && !actions) return heading;
  return (
    <div className="mb-2 flex min-h-6 flex-wrap items-center justify-between gap-x-3 gap-y-1" data-testid="card-head">
      <div className="flex min-w-0 flex-wrap items-center gap-2" data-testid="card-head-start">
        {heading}
        {start}
      </div>
      {(tail || actions) && (
        <div className="ms-auto flex flex-wrap items-center gap-2" data-testid="card-head-end">
          {tail}
          {actions && (
            <div className="flex flex-wrap items-center gap-2" data-testid="card-actions">
              <ControlPlaceProvider place="card">{actions}</ControlPlaceProvider>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
