import { useId, useState, type ReactNode } from 'react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { UiIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { CardHelp, type CardHelpContent } from '../card-help';
import { ReportLookContext, type ReportLook } from '../report-look/use-report-look';

export interface SectionProps {
  title: string;
  description?: ReactNode;
  /** opt-in: a small element on the title's line, after the heading (e.g. an ⓘ, or a framed card's status badge) */
  titleAside?: ReactNode;
  actions?: ReactNode;
  /** opt-in: the block's one help button (owner D10) at the head's end, after the actions; it is named by the title */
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
   * inside it (a `text-base` title, its badge beside it, the actions, the one help button last) and the report look for
   * the tables and states inside (one header look, a table's own empty line). The body has no frame of its own.
   */
  framed?: boolean;
  /** opt-in: `data-*` attributes of the section element (e.g. the test id end-to-end tests read) */
  attributes?: Readonly<Record<`data-${string}`, string | undefined>>;
  /** opt-in: the title repeats what the page already names (a view row above the card): a heading for screen readers only */
  titleHidden?: boolean;
  /**
   * opt-in (UI review 53.5), with `help`: the actions stay beside the help on the title's line at every width and only the
   * title wraps; for a head with one or two short actions, which would otherwise drop to a line of their own on a phone
   */
  actionsBesideHelp?: boolean;
}

const HEADING_CLASS = 'text-lg font-semibold tracking-tight';
const FRAMED_HEADING_CLASS = 'text-base font-semibold text-heading';
const FRAMED_CLASS = 'min-w-0 space-y-3 rounded-lg border bg-card p-4';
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

/** The title (with its aside) and the description: the part of the head that shrinks and wraps. */
function TitleGroup({ props, headingId, open }: SectionHeadProps) {
  const { title, titleAside, description, headingLevel = 2, collapsible = false, framed = false, titleHidden = false } = props;
  const heading = <SectionTitle id={headingId} title={title} level={headingLevel} collapsible={collapsible} open={open} framed={framed} hidden={titleHidden} />;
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

/**
 * The head row. With a help button or a frame it has the card-header geometry (UI review X4, 10.13): the title and the
 * actions shrink and wrap, the help button never does, so it stays top right on the title's line at every width.
 * Without either, the head is as it always was.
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
      {props.help && <CardHelp cardTitle={props.title} content={props.help} />}
    </div>
  );
}

/** The opt-in head of `actionsBesideHelp` (UI review 53.5): the title wraps, the actions and the help never leave its line. */
function InlineActionsHead({ props, headingId, open }: SectionHeadProps) {
  return (
    <div className="flex items-start gap-x-3" data-testid="section-head">
      <div className="flex min-h-8 min-w-0 flex-1 items-center">
        <TitleGroup props={props} headingId={headingId} open={open} />
      </div>
      {props.actions && <div className="flex shrink-0 items-center gap-2">{props.actions}</div>}
      {props.help && <CardHelp cardTitle={props.title} content={props.help} />}
    </div>
  );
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
  const section = (
    <Collapsible open={isOpen} onOpenChange={setOpen} asChild>
      <section id={props.id} aria-labelledby={headingId} className={cn(framed ? FRAMED_CLASS : 'space-y-3', props.className)} {...props.attributes}>
        <SectionHead props={props} headingId={headingId} open={isOpen} />
        <CollapsibleContent>{children}</CollapsibleContent>
      </section>
    </Collapsible>
  );
  return framed ? <ReportLookContext.Provider value={FRAMED_LOOK}>{section}</ReportLookContext.Provider> : section;
}
