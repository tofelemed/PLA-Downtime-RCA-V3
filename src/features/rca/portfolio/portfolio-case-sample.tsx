import { Link } from 'react-router-dom';
import type { RcaPortfolioRowView } from '@/api/v2/types/rca-portfolio';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { plural } from '@/features/ux-kit/format/plural';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { caseHref } from './portfolio-model';

const LINK = 'text-primary underline-offset-2 hover:underline';

/** The newest investigations of a row (up to five): each its title (opens it), "Actions" and "Loss lines" with today's accessible names. */
export function CaseSample({ row }: { row: RcaPortfolioRowView }) {
  return (
    <ul className="space-y-2" data-testid="portfolio-sample">
      {row.cases.sample.map((c) => (
        <li key={c.id} className="flex flex-wrap gap-x-3 gap-y-0.5">
          <Link to={caseHref(c.id)} className={LINK} data-testid="portfolio-case-link">
            {c.title}
            <ExitGlyph className="h-3 w-3" />
          </Link>
          <Link to={caseHref(c.id, 'actions')} className={LINK} aria-label={`Actions of ${c.title}`}>
            Actions
          </Link>
          <Link to={caseHref(c.id, 'links')} className={LINK} aria-label={`Loss lines and events of ${c.title}`}>
            Loss lines
          </Link>
        </li>
      ))}
    </ul>
  );
}

export interface CaseSampleDialogProps {
  /** the no-code row whose newest investigations are shown; null = closed */
  row: RcaPortfolioRowView | null;
  /** the row's name, "No root-cause code" */
  title: string;
  onClose: () => void;
}

/**
 * The drill of the no-code row (ruling 23.5; owner 16 Dec 2026: no disclosure inside a cell): the investigation list
 * cannot filter for "no code", so the row opens its newest investigations here, with the same links the cell held.
 */
export function CaseSampleDialog({ row, title, onClose }: CaseSampleDialogProps) {
  const { number } = useNumberFormat();
  return (
    <DialogShell
      open={row !== null}
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={title}
      subtitle={row ? `Newest ${number(row.cases.sample.length)} of ${plural(row.cases.total, 'investigation', 'investigations')}` : undefined}
      testId="portfolio-sample-dialog"
    >
      {row && <CaseSample row={row} />}
    </DialogShell>
  );
}
