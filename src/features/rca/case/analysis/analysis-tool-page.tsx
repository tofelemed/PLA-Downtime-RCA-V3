import { lazy, Suspense, useId, useState, type ComponentType } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { useRcaAnalyses, useRcaReadiness } from '@/api/v2/queries/rca-cases';
import { CardHelp } from '@/features/ux-kit/card-help';
import { Button } from '@/features/ux-kit/controls/button';
import { DataState } from '@/features/ux-kit/data-state';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { toolOf, type AnalysisTool, type AnalysisToolSlug } from '../../model/analysis-tools';
import { useCaseWorkspace } from '../case-context';
import { SubPageHead } from './sub-page-head';
import { toolHelp } from './tool-help';
import { ToolHeadState } from './tools/tool-head';
import { ToolHeadContext, type ToolSaveAction, type ToolSaveView } from './tools/tool-head-context';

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

/** The method's rules help (a formula or a hard rule only, P03 §6), with the rules it reads from the policy or record. */
function useToolHelp(tool: AnalysisTool) {
  const { rca } = useCaseWorkspace();
  const rules = useRcaReadiness(tool.slug === 'five-why' ? rca.id : null).data?.rules;
  const fmea = useRcaAnalyses(tool.slug === 'fmea' ? rca.id : null).data?.fmea ?? null;
  return toolHelp(tool, { guideline: rules?.fiveWhyGuidelineLevels ?? null, unsupported: rules?.fiveWhyUnsupportedRootCauses ?? [], fmea });
}

/** The tool's Save in the sub page's head; a closed Save gives its reason on hover. */
function HeadSave({ action }: { action: ToolSaveAction }) {
  const reasonId = useId();
  const reason = action.disabled && !action.busy ? action.reason : null;
  return (
    <>
      <DisabledReason id={reasonId} reason={reason} />
      <Button type="button" disabled={action.disabled} aria-describedby={reason ? reasonId : undefined} onClick={action.run} data-testid="save-tool">
        {action.label}
      </Button>
    </>
  );
}

/**
 * One method as a sub page (P03 D16): "<investigation> › <method>", its rules "?" (formula or hard rule only) and its
 * save state beside the title, Save at the right end; the tool below. Drafts, conflict alerts and locks are the tool's.
 */
function ToolPage({ tool }: { tool: AnalysisTool }) {
  const [saveView, setSaveView] = useState<ToolSaveView | null>(null);
  const help = useToolHelp(tool);
  const Tool = TOOLS[tool.slug];
  const aside = (
    <>
      {help && <CardHelp cardTitle={tool.name} content={help} />}
      <ToolHeadState view={saveView} />
    </>
  );
  return (
    <ToolHeadContext.Provider value={setSaveView}>
      <div className="space-y-3">
        <SubPageHead title={tool.name} parentPath="/analysis" aside={aside} actions={saveView?.action ? <HeadSave action={saveView.action} /> : undefined} />
        <section className="min-w-0 rounded-lg border bg-card p-4" aria-label={tool.name} data-testid="analysis-tool-card">
          {/* the head stays while the method's chunk loads */}
          <Suspense fallback={<DataState state="loading" />}>
            <Tool />
          </Suspense>
        </section>
      </div>
    </ToolHeadContext.Provider>
  );
}

/** `/rca/:caseId/analysis/:tool`: one analysis method of the investigation; an unknown method returns to Analysis. */
export function AnalysisToolPage() {
  const { basePath } = useCaseWorkspace();
  const { tool: slug } = useParams();
  const tool = toolOf(slug);
  if (!tool) return <Navigate to={`${basePath}/analysis`} replace />;
  return <ToolPage key={tool.slug} tool={tool} />;
}
