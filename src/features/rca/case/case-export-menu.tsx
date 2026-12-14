import { useCapabilities } from '@/features/auth/use-capabilities';
import { useRcaActions, useRcaAnalyses, useRcaCauses, useRcaLinks, useRcaOutcome } from '@/api/v2/queries/rca-cases';
import { DropdownMenuItem, DropdownMenuLabel } from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { friendlyToastContent } from '@/features/ux-kit/errors';
import { useAssetNames, useUserNames } from '@/features/ux-kit/labels';
import { actionsCsv, caseJson, downloadText, evidenceCsv, exportName, recommendationsCsv, type CaseExportRecords } from '../model/case-export';
import { fetchCaseHistory, historyExportRow } from '../model/history-export';
import { useRcaFormat } from '../use-rca-format';
import { useUnitNames } from '../use-unit-names';
import { useCaseWorkspace } from './case-context';
import { useHistoryResolvers } from './history/use-history-resolvers';

type LoadedRecords = Omit<CaseExportRecords, 'history'>;

/** The case's actions, causes, links, outcome and analyses, read once the More menu is open (its items mount then). */
function useExportRecords(rcaId: string): LoadedRecords | null {
  const actions = useRcaActions(rcaId);
  const causes = useRcaCauses(rcaId);
  const links = useRcaLinks(rcaId);
  const outcome = useRcaOutcome(rcaId);
  const analyses = useRcaAnalyses(rcaId);
  if (!actions.data || !causes.data || !links.data || outcome.isPending || analyses.isPending) return null;
  return { actions: actions.data, causes: causes.data, links: links.data, outcome: outcome.data ?? null, analyses: analyses.data ?? null };
}

/**
 * "Export data" in the header's More menu (owner P03 D5–D6, was "Export ▾" in the band): the investigation as JSON (with
 * analyses, actions, causes, links, closure, outcome and History), its evidence, recommendations and actions as CSV. Same
 * files and contents as before.
 */
export function CaseExportItems() {
  const { rca } = useCaseWorkspace();
  const records = useExportRecords(rca.id);
  const users = useUserNames();
  const assets = useAssetNames();
  const { unitName } = useUnitNames();
  const { timezone, dateTime } = useRcaFormat();
  const resolve = useHistoryResolvers();
  const { toast } = useToast();
  const names = { user: users.nameOf, asset: assets.nameOf, unit: unitName };
  // QA re-test N1: the server leaves money out of the records for operators; the CSVs drop the money columns too
  const csv = { timeZone: timezone, money: useCapabilities().canViewMoney };
  const exportJson = async () => {
    if (!records) return;
    try {
      const history = (await fetchCaseHistory(rca.id)).map((entry) => historyExportRow(entry, resolve));
      downloadText(caseJson(rca, names, { ...records, history }, timezone), exportName(rca, 'case.json'), 'application/json');
    } catch (error) {
      toast({ ...friendlyToastContent(error), variant: 'destructive' });
    }
  };
  return (
    <>
      <DropdownMenuLabel className="text-xs text-muted-foreground">Export data</DropdownMenuLabel>
      <DropdownMenuItem disabled={!records} onSelect={() => void exportJson()} data-testid="export-case-json">
        {records ? 'Investigation (JSON)' : 'Investigation (JSON) · loading…'}
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => downloadText(evidenceCsv(rca, names, dateTime), exportName(rca, 'evidence.csv'), 'text/csv')}>Evidence (CSV)</DropdownMenuItem>
      <DropdownMenuItem onSelect={() => downloadText(recommendationsCsv(rca, names, csv), exportName(rca, 'recommendations.csv'), 'text/csv')}>Recommendations (CSV)</DropdownMenuItem>
      <DropdownMenuItem
        disabled={!records}
        onSelect={() => records && downloadText(actionsCsv(rca, records.actions, names, csv), exportName(rca, 'actions.csv'), 'text/csv')}
        data-testid="export-actions-csv"
      >
        {records ? 'Actions (CSV)' : 'Actions (CSV) · loading…'}
      </DropdownMenuItem>
    </>
  );
}
