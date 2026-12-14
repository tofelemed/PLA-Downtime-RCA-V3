import { lazy, Suspense, useCallback, useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { useRcaCase } from '@/api/v2/queries/rca-cases';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page } from '@/features/ux-kit/page-layout';
import { linksRedirectOf } from '../model/case-sections';
import { normalizeCase } from '../model/normalize-case';
import { CaseWorkspaceContext, useCaseWorkspace, type CaseWorkspaceValue } from './case-context';
import { CaseFrameContext, type CaseFrameValue } from './case-frame-context';
import { CaseHeader } from './case-header';
import { CaseLabels } from './case-labels';
import { CaseMoreMenu } from './case-more-menu';
import { CaseNav } from './case-nav';
import { CaseNotes } from './case-notes';
import { useRcaDraftOwner } from './definition/use-definition-draft';
import { OverviewPage } from './overview/overview-page';
import { WorkflowMoves } from './workflow/workflow-moves';
import { workspaceOf } from './workspace-of';

const named = <T,>(load: () => Promise<T>, name: keyof T) =>
  lazy(async () => ({ default: (await load())[name] as unknown as ComponentType }));

const EvidenceListPage = named(() => import('./evidence/evidence-list-page'), 'EvidenceListPage');
const EvidenceDetailPage = named(() => import('./evidence/evidence-detail-page'), 'EvidenceDetailPage');
const EvidenceFormPage = named(() => import('./evidence/evidence-form-page'), 'EvidenceFormPage');
const AnalysisIndexPage = named(() => import('./analysis/analysis-index-page'), 'AnalysisIndexPage');
const AnalysisToolPage = named(() => import('./analysis/analysis-tool-page'), 'AnalysisToolPage');
const ActionsPage = named(() => import('./actions/actions-page'), 'ActionsPage');
const ActionRecordPage = named(() => import('./actions/action-record-page'), 'ActionRecordPage');
const ActionNewPage = named(() => import('./actions/action-new-page'), 'ActionNewPage');
const HistoryPage = named(() => import('./history/history-page'), 'HistoryPage');
const DefinitionPage = named(() => import('./definition/definition-page'), 'DefinitionPage');

/** Old `/links` (Links & outcome): to Evidence › Linked records, or Overview › Outcome for `#outcome`; query and hash kept. */
function LinksRedirect() {
  const { basePath } = useCaseWorkspace();
  const { search, hash, state } = useLocation();
  return <Navigate to={linksRedirectOf(basePath, search, hash)} state={state} replace />;
}

/**
 * The workspace's routes (owner P03 D8): the five tabs (Overview · Evidence · Analysis · Actions · History) and their sub
 * pages; `/links` redirects. Sub pages draw their own frame (`CaseSubPageFrame`).
 */
function CaseRoutes() {
  const { basePath } = useCaseWorkspace();
  return (
    <Suspense fallback={<DataState state="loading" />}>
      <Routes>
        <Route index element={<OverviewPage />} />
        <Route path="definition" element={<DefinitionPage />} />
        <Route path="evidence" element={<EvidenceListPage />} />
        <Route path="evidence/new" element={<EvidenceFormPage />} />
        <Route path="evidence/:evidenceId" element={<EvidenceDetailPage />} />
        <Route path="evidence/:evidenceId/edit" element={<EvidenceFormPage />} />
        <Route path="analysis" element={<AnalysisIndexPage />} />
        <Route path="analysis/:tool" element={<AnalysisToolPage />} />
        <Route path="actions" element={<ActionsPage />} />
        <Route path="actions/new" element={<ActionNewPage />} />
        <Route path="actions/recommendations/new" element={<ActionsPage />} />
        <Route path="actions/recommendations/:recommendationId/edit" element={<ActionsPage />} />
        <Route path="actions/:actionId" element={<ActionRecordPage />} />
        <Route path="links" element={<LinksRedirect />} />
        <Route path="history" element={<HistoryPage />} />
        <Route path="*" element={<Navigate to={basePath} replace />} />
      </Routes>
    </Suspense>
  );
}

/** The workspace root (`case-detail`): everything of the page in one column. */
function Frame({ children }: { children: ReactNode }) {
  return (
    <Page width="wide">
      <div className="space-y-4" data-testid="case-detail">
        {children}
      </div>
    </Page>
  );
}

/** How many sub pages claim the frame (0 or 1; a count survives a remount racing an unmount). */
function useFrameClaims(): [boolean, CaseFrameValue] {
  const [claims, setClaims] = useState(0);
  const claim = useCallback(() => {
    setClaims((count) => count + 1);
    return () => setClaims((count) => count - 1);
  }, []);
  const value = useMemo(() => ({ claim }), [claim]);
  return [claims > 0, value];
}

/** A tab's header (owner P03 D5, D8): the title line with the dropdown, More and the moves; then the labels and the tabs. */
function TabHeader({ caseId }: { caseId: string }) {
  const { rca } = useCaseWorkspace();
  return (
    <div className="space-y-2">
      <CaseHeader
        caseId={caseId}
        caseTitle={rca.title}
        actions={
          <>
            <CaseMoreMenu />
            <WorkflowMoves />
          </>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <CaseLabels />
        <CaseNav />
      </div>
    </div>
  );
}

/**
 * One investigation (owner P03): on a tab, the title line, the label row with the five tabs and the tab; a sub page draws
 * its own frame instead. While the investigation loads or fails, the title line with its dropdown stays (another one can
 * be chosen) and a failure shows its error with Retry and nothing else.
 */
function Workspace({ caseId }: { caseId: string }) {
  const detail = useRcaCase(caseId);
  const { canWriteRca } = useCapabilities();
  const [subPage, frame] = useFrameClaims();
  const rca = detail.data;
  const value = useMemo<CaseWorkspaceValue | null>(() => (rca ? workspaceOf(normalizeCase(rca), canWriteRca) : null), [rca, canWriteRca]);
  if (!value) {
    return (
      <Frame>
        <CaseHeader caseId={caseId} caseTitle={null} />
        <DataState state={dataStateOf(detail)} error={detail.error} onRetry={() => detail.refetch()} />
      </Frame>
    );
  }
  return (
    <CaseWorkspaceContext.Provider value={value}>
      <CaseFrameContext.Provider value={frame}>
        <Frame>
          {!subPage && <TabHeader caseId={caseId} />}
          {!subPage && <CaseNotes />}
          <CaseRoutes />
        </Frame>
      </CaseFrameContext.Provider>
    </CaseWorkspaceContext.Provider>
  );
}

/** `/rca/:caseId/*`: one case with its tabs (Overview, Evidence, Analysis, Actions, History) and their sub pages. */
export function CaseWorkspacePage() {
  const tenantId = useV2TenantId();
  const owner = useRcaDraftOwner();
  const { caseId } = useParams();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see its investigations." />;
  if (!caseId) return <Navigate to="/rca" replace />;
  return <Workspace key={`${owner}:${caseId}`} caseId={caseId} />;
}
