import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { statusLabel } from '@/features/rca/model/rca-labels';
import { useFailureModeLabel } from '@/features/rca/use-failure-mode-label';
import { GLOSSARY } from '@/features/ux-kit/labels/glossary';
import { useUserNames } from '@/features/ux-kit/labels/use-user-names';
import { RCA_CASE_STATUS_TONES } from '@/features/ux-kit/labels/status-tones';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useKnowledgeDay } from '../use-knowledge-day';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';

/** A named absence ("No asset named"): muted words, never a dash or a zero (rca-sme invariant 16). */
function Absent({ children }: { children: ReactNode }) {
  return <span className="text-muted-foreground">{children}</span>;
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 grid-cols-[8.5rem_minmax(0,1fr)] gap-2 border-b py-2">
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="flex min-w-0 flex-wrap items-center gap-x-1.5">{children}</dd>
    </div>
  );
}

/** The source investigation's own status (page 25 ruling 6), or that the entry is no longer linked (ruling 7). */
function InvestigationFact({ entry }: { entry: RcaKnowledgeView }) {
  if (!entry.rcaId) return <Absent>No longer linked to an investigation</Absent>;
  const tone = toneOf(RCA_CASE_STATUS_TONES, entry.caseStatus ?? 'Draft');
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="knowledge-case-status">
      {statusLabel(entry.caseStatus)}
    </StatusBadge>
  );
}

/** "18 Oct 2026 by Maryam"; "Written 17 Oct 2026" only when the entry was first written on another plant day (ruling 9). */
function ClosedFact({ entry }: { entry: RcaKnowledgeView }) {
  const day = useKnowledgeDay();
  const users = useUserNames([entry.author]);
  const closed = day(entry.closedAt ?? entry.createdAt);
  const written = day(entry.createdAt);
  return (
    <>
      {closed}
      {entry.author ? ` by ${users.nameOf(entry.author)}` : ''}
      {written !== closed && <span className="w-full text-muted-foreground">Written {written}</span>}
    </>
  );
}

/** "2 done of 2" (done, of the actions not cancelled, as counted), opening the investigation's actions (Ask B3, ruling 14). */
function ActionsFact({ entry }: { entry: RcaKnowledgeView }) {
  const { number } = useNumberFormat();
  const { actionsSummary: actions } = entry;
  if (!entry.rcaId) return <Absent>Not available without the investigation</Absent>;
  return (
    <>
      <Link to={`/rca/${entry.rcaId}/actions`} className={cn(LINK_CLASS, 'font-medium')}>
        {`${number(actions.done)} done of ${number(actions.actions - actions.cancelled)}`}
      </Link>
      {actions.cancelled > 0 ? ` (${number(actions.cancelled)} cancelled)` : ''}
    </>
  );
}

/**
 * The lesson's facts (page 25 rulings 5–9, 14, 18–19), two columns from 640 px: failure mode by the plant dictionary's
 * name, unit, asset, the investigation's status, the closing day and who closed it, and the actions done.
 */
export function EntryFacts({ entry }: { entry: RcaKnowledgeView }) {
  const modeLabel = useFailureModeLabel(Boolean(entry.failureMode));
  const mode = modeLabel(entry.failureMode);
  return (
    <dl className="grid border-t text-sm sm:grid-cols-2 sm:gap-x-6" data-testid="knowledge-facts">
      <Fact term="Failure mode">{mode ?? <Absent>No failure mode recorded</Absent>}</Fact>
      <Fact term="Unit">{entry.unitName ?? (entry.unitId ? 'Unknown unit' : GLOSSARY.wholePlant)}</Fact>
      <Fact term="Asset">{entry.assetName ?? <Absent>No asset named</Absent>}</Fact>
      <Fact term="Investigation">
        <InvestigationFact entry={entry} />
      </Fact>
      <Fact term="Closed">
        <ClosedFact entry={entry} />
      </Fact>
      <Fact term="Actions">
        <ActionsFact entry={entry} />
      </Fact>
    </dl>
  );
}
