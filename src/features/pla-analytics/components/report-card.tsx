import { useId, type HTMLAttributes, type ReactNode } from 'react';
import { CardHelp, type CardHelpContent } from '@/features/ux-kit/card-help';
import { ProvisionalMark } from '@/features/ux-kit/report-look';
import { KpiInfo } from '../dashboard/kpi-info';

/** `data-*` attributes of the card element (e.g. what end-to-end tests read). */
export type CardDataAttributes = Record<`data-${string}`, string | undefined>;

export interface ReportCardProps extends Pick<HTMLAttributes<HTMLElement>, 'aria-busy'> {
  title: string;
  testId?: string;
  /** an anchor others link to (e.g. `per-day`) */
  id?: string;
  /** what an operator needs to read the figures, behind an ⓘ beside the title (cards not yet on card help) */
  info?: ReactNode;
  /** all of the card's help, behind one button at the end of the header (owner D10); replaces `info` */
  help?: CardHelpContent;
  /** the title repeats the band's choices: a heading for screen readers only (owner page rules) */
  titleHidden?: boolean;
  /** a badge beside the title (e.g. the month's close state) */
  badge?: ReactNode;
  /** the card's one basis line on its header line, by the figures (e.g. "Approved rates in force at …", UI review 8.4) */
  basis?: ReactNode;
  /** the response is provisional and its rows carry no quality: one marker beside the title (Revision = Provisional only) */
  provisional?: boolean;
  /** buttons, selects or export on the right */
  actions?: ReactNode;
  attributes?: CardDataAttributes;
  children: ReactNode;
}

/**
 * One card of the Reports page, in the dashboard's card look (`KpiSection`): a titled section, the title with
 * its markers on the left, actions and export on the right, the card's help button last, then the content. The
 * title and the actions shrink and wrap; the help button never does, so it stays at the card's top right on the
 * title's line at every width (UI review X4). A title for screen readers only leaves the badges no title to sit
 * by: they open the right-hand cluster instead (UI review 6.3).
 */
export function ReportCard({ title, testId, id, info, help, titleHidden, badge, basis, provisional, actions, attributes, children, ...rest }: ReportCardProps) {
  const headingId = useId();
  const marks = badge || provisional ? (
    <>
      {badge}
      <ProvisionalMark when={provisional} />
    </>
  ) : null;
  return (
    <section id={id} aria-labelledby={headingId} data-testid={testId} className="relative min-w-0 space-y-3 rounded-lg border bg-card p-4" {...attributes} {...rest}>
      <CardHeader title={title} headingId={headingId} titleHidden={titleHidden} info={info} marks={marks} actions={actions} help={help} basis={basis} />
      {children}
    </section>
  );
}

interface CardHeaderProps extends Pick<ReportCardProps, 'title' | 'titleHidden' | 'info' | 'actions' | 'help' | 'basis'> {
  headingId: string;
  /** the card's badges (its own badge, then Provisional) */
  marks: ReactNode;
}

/** The title area (title, markers, actions; shrinks and wraps) and, last, the help button, which never wraps (UI review X4). */
function CardHeader({ title, headingId, titleHidden, info, marks, actions, help, basis }: CardHeaderProps) {
  const cluster = titleHidden ? marks || actions : actions;
  return (
    <div className="flex items-start gap-x-3">
      <div className="flex min-h-8 min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h2 id={headingId} className={titleHidden ? 'sr-only' : 'text-base font-semibold text-heading'}>
            {title}
          </h2>
          {info && <KpiInfo label={title} text={info} />}
          {!titleHidden && marks}
          {basis && (
            <p className="text-sm text-muted-foreground" data-testid="card-basis">
              {basis}
            </p>
          )}
        </div>
        {cluster && (
          <div className="flex flex-wrap items-center gap-3" data-testid="card-actions">
            {titleHidden && marks}
            {actions}
          </div>
        )}
      </div>
      {help && <CardHelp cardTitle={title} content={help} />}
    </div>
  );
}
