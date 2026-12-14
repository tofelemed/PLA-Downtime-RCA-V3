import { lazy, Suspense, useMemo, type ComponentType, type ReactNode } from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { useRcaCase } from '@/api/v2/queries/rca-cases';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page } from '@/features/ux-kit/page-layout';
import { normalizeCase } from '../model/normalize-case';
import { CaseBand } from './case-band';
import { CaseWorkspaceContext, useCaseWorkspace, type CaseWorkspaceValue } from './case-context';
import { CaseExportMenu } from './case-export-menu';
import { CaseExportPdf } from './case-export-pdf';
import { CaseHeader } from './case-header';
import { CaseNav } from './case-nav';
import { CaseNotes } from './case-notes';
import { CaseStrip } from './case-strip';
import { useRcaDraftOwner } from './definition/use-definition-draft';
import { OverviewPage } from './overview/overview-page';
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
const LinksPage = named(() => import('./links/links-page'), 'LinksPage');
const HistoryPage = named(() => import('./history/history-page'), 'HistoryPage');
const DefinitionPage = named(() => import('./definition/definition-page'), 'DefinitionPage');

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
        <Route path="links" element={<LinksPage />} />
        <Route path="history" element={<HistoryPage />} />
        <Route path="*" element={<Navigate to={basePath} replace />} />
      </Routes>
    </Suspense>
  );
}

/** The exports of a loaded investigation at the band's far end (ruling 3): Export PDF (money roles), Export ▾. */
function CaseExports() {
  return (
    <>
      <CaseExportPdf />
      <CaseExportMenu />
    </>
  );
}

/**
 * The workspace root (`case-detail`): everything of the page in one column, so the case strip stays pinned while the
 * tab's content scrolls under it (a sticky element sticks only inside its parent).
 */
function Frame({ children }: { children: ReactNode }) {
  return (
    <Page width="wide">
      <div className="space-y-4" data-testid="case-detail">
        {children}
      </div>
    </Page>
  );
}

/**
 * One investigation (page 19 phase A): header, band, case strip, notes, the six tabs and the tab's page. While the investigation loads or fails, the header and the band stay (ruling 45): the selector still offers
 * another one, and a failure shows its error with Retry and nothing else.
 */
function Workspace({ caseId }: { caseId: string }) {
  const detail = useRcaCase(caseId);
  const { canWriteRca } = useCapabilities();
  const rca = detail.data;
  const value = useMemo<CaseWorkspaceValue | null>(() => (rca ? workspaceOf(normalizeCase(rca), canWriteRca) : null), [rca, canWriteRca]);
  if (!value) {
    return (
      <Frame>
        <CaseHeader caseTitle={null} />
        <CaseBand caseId={caseId} title={null} />
        <DataState state={dataStateOf(detail)} error={detail.error} onRetry={() => detail.refetch()} />
      </Frame>
    );
  }
  return (
    <CaseWorkspaceContext.Provider value={value}>
      <Frame>
        <CaseHeader caseTitle={value.rca.title} />
        <CaseBand caseId={caseId} title={value.rca.title} exports={<CaseExports />} />
        <CaseStrip />
        <CaseNotes />
        <CaseNav />
        <CaseRoutes />
      </Frame>
    </CaseWorkspaceContext.Provider>
  );
}

/** `/rca/:caseId/*`: one case with its sub-pages (overview, evidence, analysis, actions, links, history). */
export function CaseWorkspacePage() {
  const tenantId = useV2TenantId();
  const owner = useRcaDraftOwner();
  const { caseId } = useParams();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see its investigations." />;
  if (!caseId) return <Navigate to="/rca" replace />;
  return <Workspace key={`${owner}:${caseId}`} caseId={caseId} />;
}
