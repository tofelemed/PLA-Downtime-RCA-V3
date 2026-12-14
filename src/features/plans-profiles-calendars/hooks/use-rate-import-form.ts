import { useState } from 'react';
import { useCreateRateImport } from '@/api/v2/queries/profile-commands';
import type { CsvCheck, CsvImporter } from '@/features/ux-kit/csv-import';
import { plural } from '@/features/ux-kit/format/plural';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { RATE_KIND_NAMES, type ImportKind } from '../model/rate-import';

export type { ImportKind } from '../model/rate-import';

const NO_REFERENCE = 'Enter the document reference first.';
/** the list the import returns to */
export const LIST_LABEL = 'Profiles & rates';

/** The data lines of the file: every non-empty line after the header. */
const dataLines = (text: string) => text.split(/\r?\n/).slice(1).filter((line) => line.trim() !== '').length;

/**
 * "Check" of a rate file: the server has no dry run (its import job checks every line and lists the refused ones), so
 * the lines are only counted here; nothing is refused that the server would accept, nothing is sent.
 */
function rateFileCheck(text: string, count: (value: number) => string): CsvCheck {
  const lines = dataLines(text);
  if (lines === 0) return { status: 'The file has no rate lines after its first line.', problems: [], ready: false };
  return { status: `${plural(lines, 'rate line', 'rate lines', count)} ready to send; the server checks each line.`, problems: [], ready: true };
}

/**
 * The rate import on the shared step-wise CSV import (owner 14 Dec 2026): the kind and the document reference first,
 * then the file. "Import" sends the same `POST /rate-imports` as before (kind, document reference, the CSV text and
 * the file name); the server's job then checks the lines and waits for another manager approver (`importId` follows it).
 */
export function useRateImporter(listPath: string) {
  const [kind, setKind] = useState<ImportKind>('forecast');
  const [externalId, setExternalId] = useState('');
  const [importId, setImportId] = useState<string | null>(null);
  const create = useCreateRateImport();
  // a typed document reference not sent yet: leaving asks first (P-5 re-test); the file text has its own guard
  const { confirmLeave } = useUnsavedChangesGuard(externalId.trim() !== '' && importId === null && !create.isPending);
  const { number } = useNumberFormat();
  const count = (value: number) => number(value);
  const importer: CsvImporter = {
    check: async (text) => rateFileCheck(text, count),
    submit: async (csv, source) => {
      const fileRef = source?.fileName ?? undefined;
      const accepted = await create.submit({ kind, externalId, csv, ...(fileRef ? { fileRef } : {}) });
      setImportId(accepted.jobId);
      return { title: 'Rate file sent', recordLabel: `${RATE_KIND_NAMES[kind]} ${externalId.trim()}`, message: 'Another manager approver approves it before the rates are stored.', listPath, listLabel: LIST_LABEL };
    },
    problemsOf: () => [],
    lineLabel: 'Line',
    pending: create.isPending,
  };
  return { kind, setKind, externalId, setExternalId, importId, importer, leadBlocked: externalId.trim() ? null : NO_REFERENCE, confirmLeave };
}
