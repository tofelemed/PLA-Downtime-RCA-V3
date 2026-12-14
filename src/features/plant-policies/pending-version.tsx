import type { PolicyVersionView } from '@/api/v2/types/plant-policies';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { actorText, useUserNames } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import type { PolicyFact } from './model/policy-facts';
import { PolicyVersionActions } from './policy-version-actions';
import { usePolicyFacts } from './use-policy-facts';

/** The facts a draft changes against the version in force (each fact once: the rest is the card's). */
function changedFacts(draft: readonly PolicyFact[], inForce: readonly PolicyFact[]): PolicyFact[] {
  const current = new Map(inForce);
  return draft.filter(([term, value]) => current.get(term) !== value);
}

/** The heading level of a pending draft, one below its host's. */
export type PendingHeadingLevel = 2 | 3 | 4;

const HEADINGS = { 2: 'h2', 3: 'h3', 4: 'h4' } as const;

export interface PendingVersionProps {
  version: PolicyVersionView;
  inForceFacts: readonly PolicyFact[];
  stale: boolean;
  /** the unit a unit-scoped draft applies to, named on a plant-wide card (review M4) */
  unitName?: string;
  /** the host's next heading level: 3 inside a framed section (h2), 4 inside a grouped card (h3), 2 directly under the page title (review M5) */
  headingLevel?: PendingHeadingLevel;
}

/** One pending draft: what it changes against the version in force, who drafted it, and its decisions. */
export function PendingVersion({ version, inForceFacts, stale, unitName, headingLevel = 3 }: PendingVersionProps) {
  const Heading = HEADINGS[headingLevel];
  const factsOf = usePolicyFacts(version.kind);
  const users = useUserNames();
  const { timezone } = usePlantTimezone();
  const { shortDateTime } = useShortForms(timezone);
  const changes = changedFacts(factsOf(version.body), inForceFacts);
  return (
    <article className="space-y-1.5 border-t pt-3 text-sm first:border-t-0 first:pt-0" data-testid="policy-pending" data-stale={stale}>
      <header className="flex flex-wrap items-center gap-2">
        <Heading className="font-medium">Version {version.version}{unitName ? ` for ${unitName}` : ''} — awaiting approval</Heading>
        {stale && (
          <StatusBadge tone="warning" icon={toneIcon('warning')}>
            Out of date
          </StatusBadge>
        )}
      </header>
      {stale && <p className="text-xs">Prepared from a version that is no longer in force; it can only be rejected. Draft again from the version in force.</p>}
      <ul className="list-inside list-disc">
        {changes.length === 0 ? <li>No change from the version in force</li> : changes.map(([term, value]) => <li key={term}>{`${term}: ${value}`}</li>)}
      </ul>
      {version.notes && <p className="text-xs">{version.notes}</p>}
      <p className="text-xs text-muted-foreground">
        Drafted by {actorText({ id: version.createdBy }, users.nameOf)} · {shortDateTime(version.effectiveFrom)}
        {version.requestedEffectiveFrom && ` · backdated to ${shortDateTime(version.requestedEffectiveFrom)}${version.backdateReason ? `: ${version.backdateReason}` : ''}`}
      </p>
      <PolicyVersionActions version={version} stale={stale} />
    </article>
  );
}
