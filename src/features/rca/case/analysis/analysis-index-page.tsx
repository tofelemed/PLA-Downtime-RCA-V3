import { CausesPanel } from '../causes/causes-panel';
import { MethodsCard } from './methods-card';

/**
 * `/rca/:caseId/analysis` (P03 §10 item 6): why it happened — the methods (each opens its own page) beside the typed
 * causes, as a bento from 1280 px.
 */
export function AnalysisIndexPage() {
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <MethodsCard />
      <CausesPanel />
    </div>
  );
}
