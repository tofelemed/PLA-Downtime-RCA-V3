import { Link, useLocation } from 'react-router-dom';
import { useRcaAnalyses, useRcaReadiness } from '@/api/v2/queries/rca-cases';
import type { RcaCaseReadinessView } from '@/api/v2/types/rca-workflow';
import { Section } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { cn } from '@/lib/utils';
import { ANALYSIS_TOOLS, toolStatus, type AnalysisTool } from '../../model/analysis-tools';
import { useCaseWorkspace } from '../case-context';
import { METHOD_STATE_WORDS, methodRequirement, methodState, type MethodRequirement, type MethodState } from './method-requirements';

/** Statuses before the investigation is accepted: the method blockers still decide the next move. */
const BEFORE_ACCEPT = new Set(['Draft', 'In Progress', 'Analysis']);
const METHOD_CODES = new Set(['METHOD_REQUIRED', 'METHOD_MISSING']);

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The card's one "!": the server's missing-method blockers, while they still block accepting the investigation. */
function methodNotices(readiness: RcaCaseReadinessView | undefined): string[] {
  if (!readiness || !BEFORE_ACCEPT.has(readiness.status)) return [];
  return readiness.investigation.blockers.filter((issue) => METHOD_CODES.has(issue.code)).map((issue) => sentence(issue.message));
}

function RequiredBadge({ requirement }: { requirement: MethodRequirement }) {
  const text = requirement.of === 1 ? 'Required' : `Required (one of ${requirement.of})`;
  return (
    <StatusBadge tone={requirement.met ? 'neutral' : 'warning'} title={requirement.of === 1 ? undefined : `One of: ${requirement.members}`} data-testid="method-required">
      {text}
    </StatusBadge>
  );
}

interface TileProps {
  tool: AnalysisTool;
  to: string;
  state: MethodState;
  requirement: MethodRequirement | null;
}

/** One method: its name (description on hover), the server's "Required" badge, its state; the tile opens the tool. */
function MethodTile({ tool, to, state, requirement }: TileProps) {
  const location = useLocation();
  return (
    <Link
      to={{ pathname: to, search: location.search }}
      state={location.state}
      title={tool.description}
      className="flex h-full flex-col gap-2 rounded-md border bg-background p-3 transition-colors hover:border-primary/60 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      data-testid={`tool-${tool.slug}`}
    >
      <span className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-heading">{tool.name}</span>
        {requirement && <RequiredBadge requirement={requirement} />}
      </span>
      <span className={cn('mt-auto text-xs', state === 'not_started' ? 'text-muted-foreground' : 'font-medium')} data-testid="tool-status" data-state={state}>
        {METHOD_STATE_WORDS[state]}
      </span>
    </Link>
  );
}

/**
 * The investigation's analysis methods (P03 §8 item 23): one tile per method, "Required" where the case's class needs
 * it (the server's D-T4 depth and plant policy groups), the state from the server's method count; the one "!" lists
 * the methods still missing to accept. No "?", no descriptions on the tiles.
 */
export function MethodsCard() {
  const { rca, basePath } = useCaseWorkspace();
  const analyses = useRcaAnalyses(rca.id);
  const readiness = useRcaReadiness(rca.id).data;
  const notices = methodNotices(readiness);
  return (
    <Section framed title="Methods" notices={notices.length > 0 ? <WarnGlyph text={notices} /> : undefined} attributes={{ 'data-testid': 'methods-card' }}>
      <ul className="grid auto-rows-fr gap-3 sm:grid-cols-2 2xl:grid-cols-3" data-testid="analysis-tools">
        {ANALYSIS_TOOLS.map((tool) => (
          <li key={tool.slug}>
            <MethodTile
              tool={tool}
              to={`${basePath}/analysis/${tool.slug}`}
              state={methodState(tool.slug, readiness, toolStatus(tool, rca, analyses.data))}
              requirement={methodRequirement(tool.slug, readiness)}
            />
          </li>
        ))}
      </ul>
    </Section>
  );
}
