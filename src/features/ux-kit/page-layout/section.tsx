import { useId, useState, type ReactNode } from 'react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { UiIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { CardHelp, type CardHelpContent } from '../card-help';
import { ControlPlaceProvider } from '../controls/control-place';
import { ReportLookContext, type ReportLook } from '../report-look/use-report-look';

export interface SectionProps {
  title: string;
  description?: ReactNode;
  /** opt-in: the badges on the title's line, after the heading (e.g. a framed card's status badge); a "!" goes in `notices` */
  titleAside?: ReactNode;
  /** opt-in (owner 14 Dec 2026): the block's own filters (selects, toggles), left-aligned after the title and its badges */
  filters?: ReactNode;
  /** the block's own action buttons, at the right end of the head after its "?" and "!" */
  actions?: ReactNode;
  /** opt-in: the block's one help button (owner D10), at the right end of the head before the "!" and the actions (owner 14 Dec 2026) */
  help?: CardHelpContent;
  /** opt-in (owner 14 Dec 2026): the block's "!" glyphs (`WarnGlyph`), at the right end of the head after its "?" */
  notices?: ReactNode;
  children: ReactNode;
  id?: string;
  /** default 2 (directly under the page's h1) */
  headingLevel?: 2 | 3;
  /** the title becomes a disclosure button (`aria-expanded`) */
  collapsible?: boolean;
  /** collapsible sections only; default true */
  defaultOpen?: boolean;
  className?: string;
  /**
   * opt-in (UI review X20): the PLA report card of pages 1–9 — a `rounded-lg border bg-card p-4` frame with the head
   * inside it (a `text-base` title with its help, its badge beside it, the actions) and the report look for the tables
   * and states inside (one header look, a table's own empty line). The body has no frame of its own.
   */
  framed?: boolean;
  /** opt-in: `data-*` attributes of the section element (e.g. the test id end-to-end tests read) */
  attributes?: Readonly<Record<`data-${string}`, string | undefined>>;
  /** opt-in: the title repeats what the page already names (a view row above the card): a heading for screen readers only */
  titleHidden?: boolean;
  /**
   * opt-in (UI review 53.5): the "?", the "!" and the actions stay on the title's line at every width and only the title
   * and its badges wrap; for a head with one or two short actions, which would otherwise drop to a line of their own in a
   * narrow card (with or without a "?", owner 14 Dec 2026)
   */
  actionsBesideHelp?: boolean;
}

const HEADING_CLASS = 'text-lg font-semibold tracking-tight';
const FRAMED_HEADING_CLASS = 'text-[15px] font-bold text-heading';
const FRAMED_CLASS = 'min-w-0 space-y-3 rounded-xl border bg-card p-4';
/** a framed card's "?" without a head row: in the frame's top-right corner, inside the padding (24 px on top for it) */
const CORNER_FRAME_CLASS = 'relative pt-6';
const CORNER_HELP_CLASS = 'absolute right-1 top-1 flex items-center gap-2';
/** a framed card's tables and states: their own empty messages, never the Reports page's generic one */
const FRAMED_LOOK: ReportLook = { provisional: false, ownEmpty: true };

interface SectionTitleProps {
  id: string;
  title: string;
  level: 2 | 3;
  collapsible: boolean;
  open: boolean;
  framed: boolean;
  hidden: boolean;
}

function SectionTitle({ id, title, level, collapsible, open, framed, hidden }: SectionTitleProps) {
  const Heading = level === 2 ? 'h2' : 'h3';
  const className = hidden ? 'sr-only' : framed ? FRAMED_HEADING_CLASS : HEADING_CLASS;
  if (!collapsible) {
    return (
      <Heading id={id} className={className}>
        {title}
      </Heading>
    );
  }
  return (
    <Heading id={id} className={className}>
      <CollapsibleTrigger className="inline-flex items-center gap-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <UiIcon.expand aria-hidden="true" className={cn('h-4 w-4 transition-transform', !open && '-rotate-90')} />
        {title}
      </CollapsibleTrigger>
    </Heading>
  );
}

interface SectionHeadProps {
  props: SectionProps;
  headingId: string;
  open: boolean;
}

/** A hidden title leaves nothing visible in the head: no head row, the "?" and "!" go to the corner (see `CornerHead`). */
function isBareHead({ titleHidden, actions, titleAside, filters, description, collapsible }: SectionProps): boolean {
  return Boolean(titleHidden) && !actions && !titleAside && !filters && !description && !collapsible;
}

/** The card-header geometry (UI review X4, 10.13): a head with a "?", a "!" or a frame centres its two ends on a 32 px line. */
function hasCardHead({ help, framed, notices }: SectionProps): boolean {
  return Boolean(help || framed || notices);
}

/** The block's heading from its props (h2 by default; a disclosure when collapsible). */
function SectionHeading({ props, headingId, open }: SectionHeadProps) {
  const { title, headingLevel = 2, collapsible = false, framed = false, titleHidden = false } = props;
  return <SectionTitle id={headingId} title={title} level={headingLevel} collapsible={collapsible} open={open} framed={framed} hidden={titleHidden} />;
}

/** The heading, then its badges (`titleAside`) and the block's filters on its line, left-aligned. */
function TitleRow({ props, headingId, open }: SectionHeadProps) {
  const { titleAside, filters } = props;
  const heading = <SectionHeading props={props} headingId={headingId} open={open} />;
  if (!titleAside && !filters) return hasCardHead(props) ? <div className="flex min-h-8 items-center">{heading}</div> : heading;
  return (
    <div className={cn('flex min-w-0 flex-wrap items-center', props.framed || filters ? 'gap-2' : 'gap-1.5', hasCardHead(props) && 'min-h-8')}>
      {heading}
      {/* a card still passing its filters with its badges gets card-head controls too */}
      <ControlPlaceProvider place="card">{titleAside}</ControlPlaceProvider>
      {filters && (
        <div className="flex flex-wrap items-center gap-2" data-testid="section-filters">
          <ControlPlaceProvider place="card">{filters}</ControlPlaceProvider>
        </div>
      )}
    </div>
  );
}

/** The title row, then the description: the part of the head that shrinks and wraps. */
function TitleGroup({ props, headingId, open }: SectionHeadProps) {
  return (
    <div className={cn('min-w-0 space-y-1', props.actionsBesideHelp && 'flex-1')}>
      <TitleRow props={props} headingId={headingId} open={open} />
      {props.description && <div className="text-sm text-muted-foreground">{props.description}</div>}
    </div>
  );
}

/** The head's right end (owner 14 Dec 2026): the "?", then the "!" glyphs, then the actions; null when it has none. */
function HeadEnd({ props }: { props: SectionProps }) {
  const { title, help, notices, actions, actionsBesideHelp } = props;
  if (!help && !notices && !actions) return null;
  const keepLine = Boolean(actionsBesideHelp);
  return (
    <div className={cn('flex items-center gap-2', keepLine ? 'shrink-0' : 'ms-auto flex-wrap', hasCardHead(props) && 'min-h-8')} data-testid="section-head-end">
      {help && <CardHelp cardTitle={title} content={help} />}
      {notices && (
        <span className="inline-flex items-center gap-2 empty:hidden" data-testid="section-notices">
          {notices}
        </span>
      )}
      <ControlPlaceProvider place="card">{actions}</ControlPlaceProvider>
    </div>
  );
}

/**
 * The head row (owner 14 Dec 2026, every card head alike): the title, its badges and the filters at the start; the "?",
 * the "!" and the actions at the right end, so no glyph trails the title. `actionsBesideHelp` keeps the end on the
 * title's line at every width (UI review 53.5): only the title wraps.
 */
function SectionHead({ props, headingId, open }: SectionHeadProps) {
  const keepLine = Boolean(props.actionsBesideHelp);
  return (
    <div
      className={keepLine ? 'flex items-start gap-x-3' : 'flex flex-wrap items-start justify-between gap-x-4 gap-y-2'}
      data-testid={hasCardHead(props) ? 'section-head' : undefined}
    >
      <TitleGroup props={props} headingId={headingId} open={open} />
      <HeadEnd props={props} />
    </div>
  );
}

/**
 * A hidden title with nothing else in its head (UI review cross-app 4): no head row. The heading is for screen readers;
 * a framed card's "?" sits in its top-right corner inside the padding, clear of the content below. An unframed section
 * has no padding to hold it, so its "?" takes a 16 px line of its own at the right.
 */
function CornerHead({ props, headingId }: Omit<SectionHeadProps, 'open'>) {
  return (
    <>
      <SectionTitle id={headingId} title={props.title} level={props.headingLevel ?? 2} collapsible={false} open framed={Boolean(props.framed)} hidden />
      {(props.help || props.notices) && (
        <div className={props.framed ? CORNER_HELP_CLASS : 'mb-1 flex justify-end gap-2'} data-testid="corner-help">
          {props.help && <CardHelp cardTitle={props.title} content={props.help} />}
          {props.notices}
        </div>
      )}
    </>
  );
}

/** The frame, with room on top for a corner "?" when the head row is dropped; unframed sections only space their parts. */
function sectionClass({ framed, help, notices }: SectionProps, bare: boolean): string {
  if (!framed) return 'space-y-3';
  return cn(FRAMED_CLASS, bare && Boolean(help || notices) && CORNER_FRAME_CLASS);
}

/**
 * A titled block of a page (use instead of stacking cards): heading (h2 by default), optional
 * description and actions on the title row, 12 px to the content; `Page` puts 24 px between sections.
 * `collapsible` turns the title into a disclosure for secondary content (details, provenance); `framed` makes it the
 * PLA report card (UI review X20).
 *
 * @example <Section title="Shift templates" actions={<Button size="sm">Add</Button>}>…</Section>
 */
export function Section(props: SectionProps) {
  const { children, collapsible = false, framed = false } = props;
  const [open, setOpen] = useState(props.defaultOpen ?? true);
  const headingId = useId();
  const isOpen = !collapsible || open;
  const bare = isBareHead(props);
  const section = (
    <Collapsible open={isOpen} onOpenChange={setOpen} asChild>
      <section id={props.id} aria-labelledby={headingId} className={cn(sectionClass(props, bare), props.className)} {...props.attributes}>
        {!bare && <SectionHead props={props} headingId={headingId} open={isOpen} />}
        <CollapsibleContent>
          {bare && <CornerHead props={props} headingId={headingId} />}
          {children}
        </CollapsibleContent>
      </section>
    </Collapsible>
  );
  return framed ? <ReportLookContext.Provider value={FRAMED_LOOK}>{section}</ReportLookContext.Provider> : section;
}
