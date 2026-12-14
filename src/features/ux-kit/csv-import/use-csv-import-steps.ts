import { useState } from 'react';
import type { SaveResult } from '../save-result';
import { useUnsavedChangesGuard } from '../use-unsaved-changes-guard';
import { NO_ROWS_REASON, type CsvCheck, type CsvImporter, type CsvRowProblem } from './csv-import-model';

const FIX_ROWS = 'Fix the rows, then check again from the file step.';

/** Why the check step's Next is closed, or null when the checked rows can be imported. */
function checkBlockedReason(checking: boolean, failed: boolean, checked: CsvCheck | null, problems: number): string | null {
  if (checking) return 'Checking the rows…';
  if (failed || problems > 0) return FIX_ROWS;
  if (!checked) return 'The rows are not checked yet.';
  return checked.ready ? null : FIX_ROWS;
}

/** The importer's dry run ("Check": nothing stored), its result or refusal. */
function useDryRun(importer: CsvImporter) {
  const [checked, setChecked] = useState<CsvCheck | null>(null);
  const [checkError, setCheckError] = useState<unknown>(null);
  const [checking, setChecking] = useState(false);
  const clear = () => {
    setChecked(null);
    setCheckError(null);
  };
  const check = async (text: string) => {
    clear();
    setChecking(true);
    try {
      setChecked(await importer.check(text));
    } catch (error) {
      setCheckError(error);
    } finally {
      setChecking(false);
    }
  };
  const problems: readonly CsvRowProblem[] = checkError !== null ? importer.problemsOf(checkError) : (checked?.problems ?? []);
  return { checked, checkError, checking, check, clear, problems, blocked: checkBlockedReason(checking, checkError !== null, checked, problems.length) };
}

/** The import itself: the local shaping check first (`precheck`), then all rows or none; the result or the refusal. */
function useStoredImport(importer: CsvImporter) {
  const [result, setResult] = useState<SaveResult | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [refusedLocally, setRefusedLocally] = useState<CsvCheck | null>(null);
  const clearFailure = () => {
    setFailure(null);
    setRefusedLocally(null);
  };
  const submit = async (text: string, fileName: string | null) => {
    clearFailure();
    const local = importer.precheck?.(text);
    if (local && !local.ready) return setRefusedLocally(local);
    try {
      setResult(await importer.submit(text, { fileName }));
    } catch (error) {
      setFailure(error);
    }
  };
  const failureProblems: readonly CsvRowProblem[] = refusedLocally?.problems ?? (failure !== null ? importer.problemsOf(failure) : []);
  return { result, setResult, failure: failure ?? refusedLocally, failureProblems, submit, clearFailure };
}

/**
 * State of the step-wise CSV import (owner 14 Dec 2026: file → check → confirm → result), on the same importer calls as
 * the one-page form: "Check" is the importer's dry run (nothing stored), the import stores all rows or none, a local
 * shaping check still stops it before anything is sent. A refusal ends in the failure screen.
 */
export function useCsvImportSteps(importer: CsvImporter) {
  const [text, setTextState] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const dryRun = useDryRun(importer);
  const stored = useStoredImport(importer);
  useUnsavedChangesGuard(text.trim() !== '' && stored.result === null && !importer.pending);
  const setText = (next: string) => {
    setTextState(next);
    dryRun.clear();
  };
  const readFile = async (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    setText(await file.text());
  };
  const reset = () => {
    setText('');
    setFileName(null);
    stored.setResult(null);
    stored.clearFailure();
  };
  return { text, setText, fileName, readFile, dryRun, stored, reset, check: () => dryRun.check(text), submit: () => stored.submit(text, fileName), fileBlocked: text.trim() ? null : NO_ROWS_REASON };
}

export type CsvImportStepsState = ReturnType<typeof useCsvImportSteps>;
