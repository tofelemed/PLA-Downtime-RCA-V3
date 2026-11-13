import { Link, useLocation } from 'react-router-dom';
import { useRcaAnalyses } from '@/api/v2/queries/rca-cases';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { StatusIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { ANALYSIS_TOOLS, toolStatus, type AnalysisTool, type ToolStatus } from '../../model/analysis-tools';
import { useCaseWorkspace } from '../case-context';
import { CausesPanel } from '../causes/causes-panel';
import { CaseCard } from '../components/case-card';

/** The Analysis methods help (page 19 ruling 23): what the methods are for, which ones are needed, hints never block. */
const METHODS_HELP: CardHelpContent = {
  title: 'About analysis methods',
  sections: [
    { heading: 'What it shows', text: 'Use the methods that fit the problem; write the agreed root-cause narrative in the definition, and record the coded causes below.' },
    {
      heading: 'Which ones are needed',
      text: 'The consequence class sets the minimum to accept the investigation: minor and significant one of 5-Why, fishbone, logic tree or fault tree; major a logic tree or fault tree; critical a logic tree plus an FMEA or a fault tree. The RCA policy may ask for more; the Workflow card on Overview lists what is still missing.',
    },
    { heading: 'Hints', text: 'Each method shows completeness hints; they never block a save.' },
  ],
};

/** The status line of a tile: a check for a started method, a dash for one not started (the words say it either way). */
function ToolStatusLine({ status }: { status: ToolStatus }) {
  const { text } = useNumberFormat();
  const started = status.kind === 'started';
  const Icon = started ? StatusIcon.success : StatusIcon.pending;
  return (
    <span className={cn('mt-auto inline-flex items-center gap-1.5 pt-3 text-xs', started ? 'font-medium' : 'text-muted-foreground')} data-testid="tool-status">
      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
      {text(status.text)}
    </span>
  );
}

function ToolTile({ tool, status, to }: { tool: AnalysisTool; status: ToolStatus; to: string }) {
  const { search, state } = useLocation();
  return (
    <Link
      to={{ pathname: to, search }}
      state={state}
      className="flex h-full flex-col rounded-md border bg-background p-3 transition-colors hover:border-primary/60 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      data-testid={`tool-${tool.slug}`}
    >
      <span className="block font-medium text-heading">{tool.name}</span>
      <span className="block text-sm text-muted-foreground">{tool.description}</span>
      <ToolStatusLine status={status} />
    </Link>
  );
}

/** The flat link to the definition sub-page (ruling 23: never "case" on screen). */
function DefinitionLink() {
  const { basePath } = useCaseWorkspace();
  const { search, state } = useLocation();
  return (
    <Link to={{ pathname: `${basePath}/definition`, search }} state={state} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
      Definition
    </Link>
  );
}

/** `/rca/:caseId/analysis`: the nine analysis methods of the investigation (each opens its own page) and its typed causes. */
export function AnalysisIndexPage() {
  const { rca, basePath } = useCaseWorkspace();
  const analyses = useRcaAnalyses(rca.id);
  return (
    <div className="space-y-6">
      <CaseCard title="Analysis methods" help={METHODS_HELP} actions={<DefinitionLink />}>
        <ul className="grid auto-rows-fr gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="analysis-tools">
          {ANALYSIS_TOOLS.map((tool) => (
            <li key={tool.slug}>
              <ToolTile tool={tool} status={toolStatus(tool, rca, analyses.data)} to={`${basePath}/analysis/${tool.slug}`} />
            </li>
          ))}
        </ul>
      </CaseCard>
      <CausesPanel />
    </div>
  );
}
