import { Link } from 'react-router-dom';
import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { backHref } from '../model/entry-nav';
import { EntrySelect, EntrySteppers } from './entry-select';

/** The main exit outlined, the others flat, each with ↗ (owner band pattern, as the plan and period bands). */
const MAIN_EXIT = 'rounded-md border border-border-strong px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-hover';
const EXIT = 'text-sm font-medium text-primary hover:underline';

export interface EntryBandProps {
  entryId: string;
  /** null while the entry loads or when it cannot be read: the band stays, with its way back (page 25 ruling 3) */
  entry: RcaKnowledgeView | null;
  knowledgeSearch: string | undefined;
}

/** "Source investigation ↗" while the entry is still linked (its tooltip names it), then "Knowledge base ↗" with the list's filters. */
function EntryExits({ entry, knowledgeSearch }: Pick<EntryBandProps, 'entry' | 'knowledgeSearch'>) {
  return (
    <>
      {entry?.rcaId && (
        <Link to={`/rca/${entry.rcaId}`} className={MAIN_EXIT} title={entry.caseTitle ?? undefined}>
          Source investigation
          <ExitGlyph />
        </Link>
      )}
      <Link to={backHref(knowledgeSearch)} className={EXIT}>
        Knowledge base
        <ExitGlyph />
      </Link>
    </>
  );
}

/**
 * The knowledge entry's band (page 25 rulings 2, 3, 17): the entry field, ‹ newer and › older through the list the entry
 * was opened from, and the exits at the far end. It renders while the entry loads and when it fails. Below 640 px the
 * field takes the width with the steppers beside it, and the exits wrap onto their own line.
 */
export function EntryBand({ entryId, entry, knowledgeSearch }: EntryBandProps) {
  return (
    <PageBand label="Knowledge entry" testId="entry-band" end={<EntryExits entry={entry} knowledgeSearch={knowledgeSearch} />}>
      <EntrySelect entryId={entryId} title={entry?.title ?? null} knowledgeSearch={knowledgeSearch} />
      {entry && <EntrySteppers entry={entry} knowledgeSearch={knowledgeSearch} />}
    </PageBand>
  );
}
