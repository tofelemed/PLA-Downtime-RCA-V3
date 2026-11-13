import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { pageNameOf } from '@/features/auth/navigation-items';
import { PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { listExitOf } from '../model/case-sections';
import { CaseSelect } from './case-select';

/** The main exit outlined with ↗ (owner band pattern, as the plan, period and knowledge entry bands). */
const MAIN_EXIT = 'rounded-md border border-border-strong px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-hover';

export interface CaseBandProps {
  caseId: string;
  /** the open investigation's title; null while it loads or when it fails (the band stays, with its way back) */
  title: string | null;
  /** the exports of a loaded investigation (Export PDF, Export), before the exit */
  exports?: ReactNode;
}

/** "RCA analysis ↗": back to the list, with the query the investigation was opened from (ruling 3). */
function ListExit() {
  const { state } = useLocation();
  return (
    <Link to={listExitOf(state)} className={MAIN_EXIT}>
      {pageNameOf('/rca')}
      <ExitGlyph />
    </Link>
  );
}

/**
 * The workspace band (page 19 rulings 2, 3, 45): the investigation selector first; at the far end the exports and the
 * main exit to the list. Below 640 px it is one button reading the title, opening the same controls in a sheet. It
 * renders while the investigation loads and when it fails, so another one can be chosen.
 */
export function CaseBand({ caseId, title, exports }: CaseBandProps) {
  return (
    <PageBand
      label="Investigation"
      summary={title ?? 'Investigation'}
      testId="case-band"
      end={
        <>
          {exports}
          <ListExit />
        </>
      }
    >
      <CaseSelect caseId={caseId} title={title} />
    </PageBand>
  );
}
