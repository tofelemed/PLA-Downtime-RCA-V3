import { Link } from 'react-router-dom';
import type { MonthCloseView } from '@/api/v2/types/month-close';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { displayCount } from '@/features/ux-kit/format/plural';
import { WarningNote } from '@/features/ux-kit/report-look/warning-note';
import { uncoveredCountOf } from '../model/close-blockers';
import { sectionSearch } from '../model/close-section';
import { NoPlanLink } from './no-plan-notice';
import { LINK_CLASS } from '@/features/ux-kit/link-class';

/**
 * What the close leaves out (page 37 Ask 1, ruling 27; UI review 37.1): the production days whose periods no approved
 * plan or declared target covers, with the way to their list and to Plans. Nothing when none is left out. The server
 * counts only days that have ended (owner D31, UI review 37.5), and the words say so.
 */
export function UncoveredNote({ view, params }: { view: MonthCloseView; params: URLSearchParams }) {
  const count = uncoveredCountOf(view);
  if (count === 0) return null;
  return (
    <WarningNote lead="Not in this close:" testId="close-uncovered-note">
      <span>
        {displayCount(count)} of the days that have ended {count === 1 ? 'has' : 'have'} no approved plan or declared target, so {count === 1 ? 'its periods are' : 'their periods are'} not counted above.{' '}
        <Link to={{ search: sectionSearch(params, 'days'), hash: '#uncovered-days' }} className={LINK_CLASS}>
          Days
          <ExitGlyph />
        </Link>
        {' · '}
        <NoPlanLink text="" inheritTone />
      </span>
    </WarningNote>
  );
}
