import { useImportWorkOrderOperations } from '@/api/v2/queries/reliability-work-orders';
import type { CsvImporter } from '@/features/ux-kit/csv-import';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { localRowCheck } from '../shared/local-row-check';
import { mapPastedRows, serverRowProblems } from '../shared/row-mapping';
import { workOrderImportResult, workOrderImportSummary, workOrderRowOf } from './work-order-import-model';

/**
 * The CMMS export on the shared import steps (SME D10): "Check" shapes the rows here (the server has no dry run for
 * this import), "Import" sends them as before and the server stores all or none, listing its own row problems.
 */
export function useWorkOrderImporter(): CsvImporter {
  const { text: digits, number } = useNumberFormat();
  const command = useImportWorkOrderOperations();
  const precheck = (text: string) => localRowCheck(text, workOrderRowOf, (value) => number(value));
  return {
    check: async (text) => precheck(text),
    precheck,
    submit: async (text) => workOrderImportResult(digits(workOrderImportSummary(await command.submit(mapPastedRows(text, workOrderRowOf).rows)))),
    problemsOf: serverRowProblems,
    pending: command.isPending,
  };
}
