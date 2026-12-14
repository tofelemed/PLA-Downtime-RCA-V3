import { Link } from 'react-router-dom';
import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { ActionVerdictBadge } from '@/features/rca/actions/action-verdict-badge';
import { Absent, FactRows, type Fact } from '@/features/rca/case/actions/fact-rows';
import { statusLabel } from '@/features/rca/model/rca-labels';
import { NO_VERDICT } from '@/features/rca/model/action-verification';
import { GLOSSARY } from '@/features/ux-kit/labels/glossary';
import { useUserNames } from '@/features/ux-kit/labels/use-user-names';
import { RCA_CASE_STATUS_TONES } from '@/features/ux-kit/labels/status-tones';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { Section } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useKnowledgeDay } from '../use-knowledge-day';

/** The source investigation by its title, opening it, with its own status (rulings 6–7); or that it is no longer linked. */
function InvestigationFact({ entry }: { entry: RcaKnowledgeView }) {
  if (!entry.rcaId) return <Absent>No longer linked to an investigation</Absent>;
  const tone = toneOf(RCA_CASE_STATUS_TONES, entry.caseStatus ?? 'Draft');
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Link to={`/rca/${entry.rcaId}`} className={LINK_CLASS} data-testid="knowledge-source">
        {entry.caseTitle ?? entry.title}
      </Link>
      <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="knowledge-case-status">
        {statusLabel(entry.caseStatus)}
      </StatusBadge>
    </span>
  );
}

/**
 * The verdict frozen with the closure (CA2) as the server sends it: Effective, Not effective or Not enough evidence yet
 * (D14: a word, never a figure); "Not verified yet" when the investigation closed without one.
 */
function EffectivenessFact({ entry }: { entry: RcaKnowledgeView }) {
  if (!entry.caseEffectiveness) return <Absent>{NO_VERDICT}</Absent>;
  return <ActionVerdictBadge verdict={entry.caseEffectiveness} testId="knowledge-verdict" />;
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
      {written !== closed && <span className="block text-muted-foreground">Written {written}</span>}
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
      <Link to={`/rca/${entry.rcaId}/actions`} className={LINK_CLASS}>
        {`${number(actions.done)} done of ${number(actions.actions - actions.cancelled)}`}
      </Link>
      {actions.cancelled > 0 ? ` (${number(actions.cancelled)} cancelled)` : ''}
    </>
  );
}

/**
 * The Investigation card (page 25 rulings 6–9, 14; owner 14 Dec bento facts): the source investigation and its status,
 * the effectiveness verdict, unit, asset, the closing day and who closed it, and the actions done — label + value rows.
 */
export function InvestigationCard({ entry }: { entry: RcaKnowledgeView }) {
  const facts: Fact[] = [
    { label: 'Investigation', value: <InvestigationFact entry={entry} /> },
    { label: 'Effectiveness', value: <EffectivenessFact entry={entry} /> },
    { label: 'Unit', value: entry.unitName ?? (entry.unitId ? 'Unknown unit' : GLOSSARY.wholePlant) },
    { label: 'Asset', value: entry.assetName ?? <Absent>No asset named</Absent> },
    { label: 'Closed', value: <ClosedFact entry={entry} /> },
    { label: 'Actions', value: <ActionsFact entry={entry} /> },
  ];
  return (
    <Section framed title="Investigation">
      <FactRows facts={facts} testId="knowledge-facts" />
    </Section>
  );
}
