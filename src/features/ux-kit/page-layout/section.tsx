import { useId, useState, type ReactNode } from 'react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { UiIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { CardHelp, HelpAfterTitle, type CardHelpContent } from '../card-help';
import { ReportLookContext, type ReportLook } from '../report-look/use-report-look';

export interface SectionProps {
  title: string;
  description?: ReactNode;
  /** opt-in: a small element on the title's line, after the heading (e.g. an ⓘ, or a framed card's status badge) */
  titleAside?: ReactNode;
  actions?: ReactNode;
  /** opt-in: the block's one help button (owner D10), right after the title (after the actions when the title is hidden) */
  help?: CardHelpContent;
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
   * opt-in (UI review 53.5), with `help`: the actions stay on the title's line at every width and only the title wraps;
   * for a head with one or two short actions, which would otherwise drop to a line of their own on a phone
   */
  actionsBesideHelp?: boolean;
}

const HEADING_CLASS = 'text-lg font-semibold tracking-tight';
const FRAMED_HEADING_CLASS = 'text-base font-semibold text-heading';
const FRAMED_CLASS = 'min-w-0 space-y-3 rounded-lg border bg-card p-4';
/** a framed card's "?" without a head row: in the frame's top-right corner, inside the padding (24 px on top for it) */
const CORNER_FRAME_CLASS = 'relative pt-6';
const CORNER_HELP_CLASS = 'absolute right-1 top-1 flex';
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
  /** the "?" follows the title on its line */
  inline?: boolean;
}

function SectionTitle({ id, title, level, collapsible, open, framed, hidden, inline = false }: SectionTitleProps) {
  const Heading = level === 2 ? 'h2' : 'h3';
  const className = hidden ? 'sr-only' : cn(framed ? FRAMED_HEADING_CLASS : HEADING_CLASS, inline && 'inline');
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

/** A hidden title leaves nothing visible in the head: no head row, the "?" goes to the corner (see `CornerHead`). */
function isBareHead({ titleHidden, actions, titleAside, description, collapsible }: SectionProps): boolean {
  return Boolean(titleHidden) && !actions && !titleAside && !description && !collapsible;
}

/** The heading; with help and a visible title, the "?" right after its last word. */
function TitleWithHelp({ props, headingId, open }: SectionHeadProps) {
  const { title, help, headingLevel = 2, collapsible = false, framed = false, titleHidden = false } = props;
  const withHelp = Boolean(help) && !titleHidden;
  const heading = <SectionTitle id={headingId} title={title} level={headingLevel} collapsible={collapsible} open={open} framed={framed} hidden={titleHidden} inline={withHelp} />;
  return withHelp && help ? <HelpAfterTitle title={heading} help={<CardHelp cardTitle={title} content={help} />} /> : heading;
}

/** The title (with its "?" and aside) and the description: the part of the head that shrinks and wraps. */
function TitleGroup({ props, headingId, open }: SectionHeadProps) {
  const { titleAside, description, framed = false } = props;
  const heading = <TitleWithHelp props={props} headingId={headingId} open={open} />;
  return (
    <div className="min-w-0 space-y-1">
      {titleAside ? (
        <div className={framed ? 'flex min-w-0 flex-wrap items-center gap-2' : 'flex items-center gap-1.5'}>
          {heading}
          {titleAside}
        </div>
      ) : (
        heading
      )}
      {description && <div className="text-sm text-muted-foreground">{description}</div>}
    </div>
  );
}

/** With the title hidden there is no title to follow: the "?" closes the head row, centred on its first line. */
function TrailingHelp({ props }: { props: SectionProps }) {
  if (!props.titleHidden || !props.help) return null;
  return (
    <div className="flex h-8 shrink-0 items-center">
      <CardHelp cardTitle={props.title} content={props.help} />
    </div>
  );
}

/**
 * The head row. With a help button or a frame it has the card-header geometry (UI review X4, 10.13): the title (with its
 * "?") and the actions shrink and wrap. Without either, the head is as it always was.
 */
function SectionHead({ props, headingId, open }: SectionHeadProps) {
  if (props.actionsBesideHelp && props.help) return <InlineActionsHead props={props} headingId={headingId} open={open} />;
  const actions = props.actions && <div className="flex flex-wrap items-center gap-2">{props.actions}</div>;
  if (!props.help && !props.framed) {
    return (
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <TitleGroup props={props} headingId={headingId} open={open} />
        {actions}
      </div>
    );
  }
  return (
    <div className="flex items-start gap-x-3" data-testid="section-head">
      <div className="flex min-h-8 min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <TitleGroup props={props} headingId={headingId} open={open} />
        {actions}
      </div>
      <TrailingHelp props={props} />
    </div>
  );
}

/** The opt-in head of `actionsBesideHelp` (UI review 53.5): the title wraps, the actions never leave its line. */
function InlineActionsHead({ props, headingId, open }: SectionHeadProps) {
  return (
    <div className="flex items-start gap-x-3" data-testid="section-head">
      <div className="flex min-h-8 min-w-0 flex-1 items-center">
        <TitleGroup props={props} headingId={headingId} open={open} />
      </div>
      {props.actions && <div className="flex shrink-0 items-center gap-2">{props.actions}</div>}
      <TrailingHelp props={props} />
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
      {props.help && (
        <div className={props.framed ? CORNER_HELP_CLASS : 'mb-1 flex justify-end'} data-testid="corner-help">
          <CardHelp cardTitle={props.title} content={props.help} />
        </div>
      )}
    </>
  );
}

/** The frame, with room on top for a corner "?" when the head row is dropped; unframed sections only space their parts. */
function sectionClass({ framed, help }: SectionProps, bare: boolean): string {
  if (!framed) return 'space-y-3';
  return cn(FRAMED_CLASS, bare && help && CORNER_FRAME_CLASS);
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
