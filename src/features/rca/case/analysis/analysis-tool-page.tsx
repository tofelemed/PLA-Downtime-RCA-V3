import { lazy, Suspense, useState, type ComponentType } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { useRcaAnalyses, useRcaReadiness } from '@/api/v2/queries/rca-cases';
import { DataState } from '@/features/ux-kit/data-state';
import { UiIcon } from '@/lib/icons';
import { toolOf, type AnalysisTool, type AnalysisToolSlug } from '../../model/analysis-tools';
import { useCaseWorkspace } from '../case-context';
import { CaseCard } from '../components/case-card';
import { toolHelp } from './tool-help';
import { ToolHeadState } from './tools/tool-head';
import { ToolHeadContext, type ToolSaveView } from './tools/tool-head-context';

const named = <T,>(load: () => Promise<T>, name: keyof T) =>
  lazy(async () => ({ default: (await load())[name] as unknown as ComponentType }));

/** Each tool is its own chunk (the event diagram brings the diagram library). */
const TOOLS: Record<AnalysisToolSlug, ComponentType> = {
  'logic-tree': named(() => import('./tools/logic-tree/logic-tree-tool'), 'LogicTreeTool'),
  'event-diagram': named(() => import('./tools/event-diagram/event-diagram-tool'), 'EventDiagramTool'),
  timeline: named(() => import('./tools/timeline/timeline-tool'), 'TimelineTool'),
  'five-why': named(() => import('./tools/five-why/five-why-tool'), 'FiveWhyTool'),
  fishbone: named(() => import('./tools/fishbone/fishbone-tool'), 'FishboneTool'),
  fmea: named(() => import('./tools/fmea/fmea-tool'), 'FmeaTool'),
  'fault-tree': named(() => import('./tools/fault-tree/fault-tree-tool'), 'FaultTreeTool'),
  barrier: named(() => import('./tools/barrier/barrier-tool'), 'BarrierTool'),
  change: named(() => import('./tools/change/change-tool'), 'ChangeTool'),
};

/** The method's help with the rules it reads: the 5-Why rules of the RCA policy, the FMEA record's scoring rules. */
function useToolHelp(tool: AnalysisTool) {
  const { rca } = useCaseWorkspace();
  const rules = useRcaReadiness(tool.slug === 'five-why' ? rca.id : null).data?.rules;
  const fmea = useRcaAnalyses(tool.slug === 'fmea' ? rca.id : null).data?.fmea ?? null;
  return toolHelp(tool, { guideline: rules?.fiveWhyGuidelineLevels ?? null, unsupported: rules?.fiveWhyUnsupportedRootCauses ?? [], fmea });
}

/** "‹ All methods" above the card, keeping the query and the way back to the list. */
function AllMethods() {
  const { basePath } = useCaseWorkspace();
  const { search, state } = useLocation();
  return (
    <Link className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground hover:underline" to={{ pathname: `${basePath}/analysis`, search }} state={state}>
      <UiIcon.previous aria-hidden="true" className="h-4 w-4" />
      All methods
    </Link>
  );
}

/** The method's card: its name, the save state its save bar reports (ruling 24), the one help, then the tool. */
function ToolCard({ tool }: { tool: AnalysisTool }) {
  const [saveView, setSaveView] = useState<ToolSaveView | null>(null);
  const help = useToolHelp(tool);
  const Tool = TOOLS[tool.slug];
  return (
    <ToolHeadContext.Provider value={setSaveView}>
      <CaseCard title={tool.name} status={<ToolHeadState view={saveView} />} help={help} testId="analysis-tool-card">
        {/* the head stays while the method's chunk loads */}
        <Suspense fallback={<DataState state="loading" />}>
          <Tool />
        </Suspense>
      </CaseCard>
    </ToolHeadContext.Provider>
  );
}

/** `/rca/:caseId/analysis/:tool`: one analysis method of the investigation, with the way back to all methods above it. */
export function AnalysisToolPage() {
  const { basePath } = useCaseWorkspace();
  const { tool: slug } = useParams();
  const tool = toolOf(slug);
  if (!tool) return <Navigate to={`${basePath}/analysis`} replace />;
  return (
    <div className="space-y-3">
      <AllMethods />
      <ToolCard key={tool.slug} tool={tool} />
    </div>
  );
}
