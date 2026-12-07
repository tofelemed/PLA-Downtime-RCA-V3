import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import type { LossStatementPage } from '@/api/v2/queries/loss-statement';
import type { LossStatementRowView } from '@/api/v2/types/loss-statement';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { ReportCard } from '../components/report-card';
import { DECLARED_SECTION, PER_DAY_WHAT, perDayColumnTerms, REVISION_SECTION } from '../model/statement-page-help';
import { windowGrainText } from '../model/statement-page';
import { StatementTable } from './statement-table';

export interface StatementRowsCardProps {
  first: LossStatementPage;
  rows: LossStatementRowView[];
  focus: string | null;
  oneUnit: boolean;
  declared: boolean;
  basis: HelpSection;
  more: { hasMore: boolean; loadingMore: boolean; onMore: () => void };
}

/** Every period of the window reads Approved (server counts, not the rows loaded so far): the Revision column goes (owner D11). */
function windowIsApproved(first: LossStatementPage): boolean {
  const { provisionalCount, missingCount } = first.dataQuality;
  return provisionalCount === 0 && missingCount === 0;
}

/** The unit the whole card shares, or null when the units differ (each figure then carries its own). */
function cardUom(first: LossStatementPage, rows: LossStatementRowView[], mixedUnits: boolean): string | null {
  if (mixedUnits) return null;
  return first.data.total?.uom ?? rows.find((row) => row.statement?.uom)?.statement?.uom ?? null;
}

function perDayHelp(rows: LossStatementRowView[], first: LossStatementPage, declared: boolean, basis: HelpSection): CardHelpContent {
  const statement = first.data.total ?? rows.find((row) => row.statement)?.statement ?? null;
  return {
    eyebrow: 'Accounting statement',
    sections: [PER_DAY_WHAT, { heading: 'Columns', terms: perDayColumnTerms(statement) }, REVISION_SECTION, ...(declared ? [DECLARED_SECTION] : []), basis],
  };
}

/** The window's grain ("Per shift", "Mixed: …", P4 4.8) and the card's unit ("Figures in t"), each when known. */
function CardFacts({ grain, uom }: { grain: string | null; uom: string | null }) {
  if (!grain && !uom) return null;
  return (
    <span className="text-xs text-muted-foreground" data-testid="statement-rows-facts">
      {[grain, uom ? `Figures in ${uom}` : null].filter(Boolean).join(' · ')}
    </span>
  );
}

/**
 * The Per day card (anchor `#per-day`, the Total's tiles lead here): one row per day or shift under its day, the
 * window's grain and the unit once for the card ("Mixed: … · Figures in t") unless the units differ, Revision badges unless the whole window is
 * approved, rows that open their statement and the period page.
 */
export function StatementRowsCard({ first, rows, focus, oneUnit, declared, basis, more }: StatementRowsCardProps) {
  const location = useLocation();
  const anchor = useRef<HTMLDivElement>(null);
  const mixedUnits = first.dataQuality.notes?.includes('uom_mixed') ?? false;
  const uom = cardUom(first, rows, mixedUnits);
  useEffect(() => {
    if (location.hash === '#per-day') anchor.current?.scrollIntoView?.({ block: 'start' });
  }, [location.hash]);
  return (
    <div ref={anchor}>
      <ReportCard
        title="Per day"
        id="per-day"
        testId="statement-rows"
        help={perDayHelp(rows, first, declared, basis)}
        actions={<CardFacts grain={windowGrainText(first.data.grain)} uom={uom} />}
      >
        <StatementTable key={focus ?? ''} rows={rows} focus={focus} hasMore={more.hasMore} loadingMore={more.loadingMore} onMore={more.onMore} showRevision={!windowIsApproved(first)} oneUnit={oneUnit} mixedUnits={mixedUnits} />
      </ReportCard>
    </div>
  );
}
