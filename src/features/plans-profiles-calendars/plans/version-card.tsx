import type { UseQueryResult } from '@tanstack/react-query';
import { usePlanScenarios } from '@/api/v2/queries/plans';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { PlanVersionView } from '@/api/v2/types/plans';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { useUserNames } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { usePlanTargetUom } from '../hooks/use-plan-target-uom';
import { scenarioLabel } from '../model/plan-labels';
import { planVersionHelp } from '../model/plan-page-help';
import { earlierVersionNote, inForceSentence } from '../model/plan-version-facts';
import { PlanVersionSummary } from './plan-version-summary';
import { SlicesTable } from './slices-table';
import { VersionCardActions } from './version-card-actions';

export interface VersionCardProps {
  query: UseQueryResult<PlanVersionView>;
  shown: number;
  current: number;
  /** the plan's versions (the history read), for the in-force sentence */
  history: readonly PlanVersionView[];
  refs: PlanningRefs;
}

/** "Drafted by Leila · 16 Oct 09:12 · Baseline (accounting baseline)" and, under an open version, the version in force (Ask 34.2). */
function VersionHeadLine({ version, history, timezone }: { version: PlanVersionView; history: readonly PlanVersionView[]; timezone: string }) {
  const users = useUserNames();
  const scenario = flattenPages(usePlanScenarios().data?.pages).find((s) => s.id === version.scenarioId);
  const inForce = inForceSentence(version, history);
  return (
    <div className="space-y-0.5 text-sm text-muted-foreground" data-testid="version-head-line">
      <p>
        {version.createdBy ? `Drafted by ${users.nameOf(version.createdBy)} · ` : 'Drafted '}
        <PlantTime iso={version.createdAt} tz={timezone} short />
        {scenario && ` · ${scenarioLabel(scenario)}`}
      </p>
      {inForce && <p data-testid="version-in-force">{inForce}</p>}
    </div>
  );
}

/** The loaded version: head line, the earlier-version note, the facts and the products. */
function VersionBody({ version, current, history, refs }: { version: PlanVersionView } & Omit<VersionCardProps, 'query' | 'shown'>) {
  const uom = usePlanTargetUom(version);
  const isCurrent = version.version === current;
  const open = version.approvalState === 'draft' || version.approvalState === 'submitted';
  return (
    <div className="space-y-4" data-testid="plan-summary">
      <VersionHeadLine version={version} history={history} timezone={refs.timezone} />
      {!isCurrent && (
        <p className="text-sm" role="note" data-testid="earlier-version-note">
          {earlierVersionNote(version, history, current)}
        </p>
      )}
      <PlanVersionSummary version={version} timezone={refs.timezone} uom={uom} withPeriods={!(isCurrent && open)} />
      <SlicesTable version={version} refs={refs} uom={uom} />
    </div>
  );
}

/**
 * The Version card (page 34 rulings 4–8): "Version n" with its state badge, the head actions and the help; the shown
 * version's facts and products. A failed read shows its error and Retry inside the card (ruling 16).
 */
export function VersionCard({ query, shown, current, history, refs }: VersionCardProps) {
  const version = query.data;
  return (
    <Section
      framed
      title={`Version ${shown}`}
      titleAside={version && <VersionStateBadge state={version.approvalState} />}
      actions={version && <VersionCardActions version={version} isCurrent={shown === current} />}
      help={planVersionHelp()}
    >
      <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
        {version && <VersionBody version={version} current={current} history={history} refs={refs} />}
      </DataState>
    </Section>
  );
}
