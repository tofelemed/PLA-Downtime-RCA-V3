import { useId, type HTMLAttributes, type ReactNode } from 'react';
import { CardHelp, HelpAfterTitle, type CardHelpContent } from '@/features/ux-kit/card-help';
import { ProvisionalMark } from '@/features/ux-kit/report-look';
import { cn } from '@/lib/utils';
import { KpiInfo } from '../dashboard/kpi-info';

/** `data-*` attributes of the card element (e.g. what end-to-end tests read). */
export type CardDataAttributes = Record<`data-${string}`, string | undefined>;

export interface ReportCardProps extends Pick<HTMLAttributes<HTMLElement>, 'aria-busy'> {
  title: string;
  testId?: string;
  /** an anchor others link to (e.g. `per-day`) */
  id?: string;
  /** what an operator needs to read the figures, behind a "?" after the title (cards not yet on card help) */
  info?: ReactNode;
  /** all of the card's help, behind one "?" right after the title (owner D10); replaces `info` */
  help?: CardHelpContent;
  /** the title repeats the band's choices: a heading for screen readers only (owner page rules) */
  titleHidden?: boolean;
  /** a badge beside the title (e.g. the month's close state) */
  badge?: ReactNode;
  /** the card's one basis line on its header line, by the figures (e.g. "Approved rates in force at …", UI review 8.4) */
  basis?: ReactNode;
  /** the card's "!" glyphs (owner P01 D4): right after the title and its "?", 8 px apart */
  titleAside?: ReactNode;
  /** the response is provisional and its rows carry no quality: one marker beside the title (Revision = Provisional only) */
  provisional?: boolean;
  /** buttons, selects or export on the right */
  actions?: ReactNode;
  /**
   * opt-in (owner 13 Dec 2026, Loss breakdown): one slim head row, the title (or its screen-reader heading) and the badges
   * at the start edge, the actions then the "?" and the "!" at the end; no row at all when a hidden title has nothing else
   */
  splitHead?: boolean;
  attributes?: CardDataAttributes;
  children: ReactNode;
}

/** One card look across the app (owner P01): the framed `Section`'s frame and its 15 px bold title. */
const FRAME_CLASS = 'relative min-w-0 rounded-xl border bg-card p-4';

/**
 * One card of the Reports page, in the dashboard's card look (`KpiSection`): a titled section, the title with its "?"
 * right after it and its markers on the left, actions and export on the right, then the content. A title for screen
 * readers only leaves the badges no title to sit by: they open the right-hand cluster instead (UI review 6.3); with no
 * actions either there is no head row at all, the badges and the "?" sit in the card's top-right corner (cross-app 4).
 */
export function ReportCard({ title, testId, id, info, help, titleHidden, badge, basis, titleAside, provisional, actions, splitHead, attributes, children, ...rest }: ReportCardProps) {
  const headingId = useId();
  const marks = badge || provisional ? (
    <>
      {badge}
      <ProvisionalMark when={provisional} />
    </>
  ) : null;
  const tail = titleTail(help ? <CardHelp cardTitle={title} content={help} /> : info ? <KpiInfo label={title} text={info} /> : null, titleAside);
  if (splitHead) {
    return (
      <section id={id} aria-labelledby={headingId} data-testid={testId} className={FRAME_CLASS} {...attributes} {...rest}>
        <SplitHead title={title} headingId={headingId} titleHidden={titleHidden} marks={marks} tail={tail} actions={actions} />
        <div className="space-y-3">{children}</div>
      </section>
    );
  }
  const corner = Boolean(titleHidden) && !actions && !basis;
  if (corner) {
    return (
      <section id={id} aria-labelledby={headingId} data-testid={testId} className={cn(FRAME_CLASS, cornerPadding(marks, tail))} {...attributes} {...rest}>
        <CornerHead title={title} headingId={headingId} marks={marks} tail={tail} />
        <div className="space-y-3">{children}</div>
      </section>
    );
  }
  return (
    <section id={id} aria-labelledby={headingId} data-testid={testId} className={cn(FRAME_CLASS, 'space-y-3')} {...attributes} {...rest}>
      <CardHeader title={title} headingId={headingId} titleHidden={titleHidden} tail={tail} marks={marks} actions={actions} basis={basis} />
      {children}
    </section>
  );
}

/**
 * The title's tail: its "?" then its "!" glyphs, 8 px apart (owner P01 D4); null when it has neither. Always one fragment
 * with the "?" first, so a "!" arriving with the data does not remount the "?" (and close its open popover).
 */
function titleTail(help: ReactNode, aside: ReactNode): ReactNode {
  if (!help && !aside) return null;
  return (
    <>
      {help}
      {aside ? (
        <span className={cn('inline-flex items-center gap-2 align-[-3px] empty:hidden', Boolean(help) && 'ms-2')} data-testid="card-title-aside">
          {aside}
        </span>
      ) : null}
    </>
  );
}

/** The top padding that holds the corner: 24 px for the "?" alone, 28 px with a badge. */
function cornerPadding(marks: ReactNode, tail: ReactNode): string | false {
  if (marks) return 'pt-7';
  return Boolean(tail) && 'pt-6';
}

interface CardHeaderProps extends Pick<ReportCardProps, 'title' | 'titleHidden' | 'actions' | 'basis'> {
  headingId: string;
  /** the card's badges (its own badge, then Provisional) */
  marks: ReactNode;
  /** the card's one "?" (its help popover, else its toggletip) and its "!" glyphs */
  tail: ReactNode;
}

interface HeadSlots {
  /** after the title (or, hidden, at the row's start) */
  start: ReactNode;
  /** before the actions on the right */
  cluster: ReactNode;
  /** closing the row */
  end: ReactNode;
}

/**
 * Where the badges and the "?" / "!" sit: after a visible title (its "?" is the title's own); with the title hidden at the
 * right, the badges before the actions and the "?" closing the row (UI review 6.3).
 */
function headSlots({ titleHidden, marks, tail }: Pick<CardHeaderProps, 'titleHidden' | 'marks' | 'tail'>): HeadSlots {
  if (!titleHidden) return { start: marks, cluster: null, end: null };
  return { start: null, cluster: marks, end: tail };
}

/** The title area (title with its "?", markers, actions; shrinks and wraps); with the title hidden the "?" closes the row. */
function CardHeader({ title, headingId, titleHidden, tail, marks, actions, basis }: CardHeaderProps) {
  const slots = headSlots({ titleHidden, marks, tail });
  return (
    <div className="flex items-start gap-x-3">
      <div className="flex min-h-8 min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <CardTitle title={title} headingId={headingId} titleHidden={titleHidden} tail={tail} />
          {slots.start}
          {basis && (
            <p className="text-sm text-muted-foreground" data-testid="card-basis">
              {basis}
            </p>
          )}
        </div>
        {(slots.cluster || actions) && (
          <div className="flex flex-wrap items-center gap-3" data-testid="card-actions">
            {slots.cluster}
            {actions}
          </div>
        )}
      </div>
      {slots.end && <div className="flex h-8 shrink-0 items-center">{slots.end}</div>}
    </div>
  );
}

/** The h2; a visible title has its "?" right after it. */
function CardTitle({ title, headingId, titleHidden, tail }: Pick<CardHeaderProps, 'title' | 'headingId' | 'titleHidden' | 'tail'>) {
  const visibleTail = titleHidden ? null : tail;
  const heading = (
    <h2 id={headingId} className={titleHidden ? 'sr-only' : cn('text-[15px] font-bold text-heading', visibleTail && 'inline')}>
      {title}
    </h2>
  );
  return visibleTail ? <HelpAfterTitle title={heading} help={visibleTail} /> : heading;
}

/** No head row: the heading for screen readers, the badges and the "?" in the top-right corner, inside the padding. */
function CornerHead({ title, headingId, marks, tail }: Pick<CardHeaderProps, 'title' | 'headingId' | 'marks' | 'tail'>) {
  return (
    <>
      <h2 id={headingId} className="sr-only">
        {title}
      </h2>
      {(marks || tail) && (
        <div className="absolute right-1 top-1 flex items-center gap-3" data-testid="corner-help">
          {marks}
          {tail}
        </div>
      )}
    </>
  );
}

/**
 * The slim head (`splitHead`, owner 13 Dec 2026): the title and its badges (Provisional) at the start, the actions then the
 * "?" and the one "!" at the end, so nothing sits where moved controls were; a hidden title with nothing else is no row.
 */
function SplitHead({ title, headingId, titleHidden, marks, tail, actions }: Omit<CardHeaderProps, 'basis'>) {
  const heading = (
    <h2 id={headingId} className={titleHidden ? 'sr-only' : 'text-[15px] font-bold text-heading'}>
      {title}
    </h2>
  );
  if (titleHidden && !marks && !tail && !actions) return heading;
  return (
    <div className="mb-2 flex min-h-6 flex-wrap items-center justify-between gap-x-3 gap-y-1" data-testid="card-head">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {heading}
        {marks}
      </div>
      {(actions || tail) && (
        <div className="ms-auto flex flex-wrap items-center gap-2" data-testid="card-head-end">
          {actions}
          {tail}
        </div>
      )}
    </div>
  );
}
