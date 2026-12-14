import { useState } from 'react';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import type { RecordResource } from '../api/record-resource';
import { useCreateRecord } from '../api/use-record-commands';
import { compactErrors, fieldErrorsOf, type FieldErrors } from '../model/field-errors';

export interface StepCreateOptions<TDraft, TCreate> {
  source: RecordResource;
  initial: TDraft;
  /** the form's own checks: a step's Next stays closed while one of its fields fails */
  validate: (draft: TDraft) => FieldErrors;
  toCreate: (draft: TDraft) => TCreate;
  /** server field → form field */
  fieldMap?: Readonly<Record<string, string>>;
}

export interface StepCreate<TDraft, TRecord> {
  draft: TDraft;
  patch: (next: Partial<TDraft>) => void;
  /** the fields marked on screen: the checks after a save attempt, or the fields a refusal named */
  errors: FieldErrors;
  /** the form's own checks on the current draft */
  checks: FieldErrors;
  save: () => Promise<void>;
  saving: boolean;
  created: TRecord | null;
  failure: unknown;
  clearFailure: () => void;
  addAnother: () => void;
  confirmLeave: () => Promise<boolean>;
}

/**
 * The create of a Plant & equipment step form (owner 14 Dec 2026): the draft, its checks, and one POST with the same body
 * as before. A success keeps the created record for the success screen; a refusal keeps the error for the failure screen
 * and marks the refused fields. Leaving with typed values asks first, as the create pages did.
 */
export function useStepCreate<TDraft, TRecord extends { id: string }, TCreate>(options: StepCreateOptions<TDraft, TCreate>): StepCreate<TDraft, TRecord> {
  const create = useCreateRecord<TCreate, TRecord>(options.source);
  const [draft, setDraft] = useState(options.initial);
  const [baseline, setBaseline] = useState(options.initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [created, setCreated] = useState<TRecord | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const { confirmLeave } = useUnsavedChangesGuard(hasUnsavedChanges(draft, baseline, [create.isPending, created !== null]));
  const checks = compactErrors(options.validate(draft));
  const patch = (next: Partial<TDraft>) => setDraft((current) => ({ ...current, ...next }));
  const save = async () => {
    setErrors(checks);
    if (Object.keys(checks).length > 0) return;
    setFailure(null);
    try {
      setCreated(await create.submit(options.toCreate(draft)));
    } catch (error) {
      setErrors(fieldErrorsOf(error, options.fieldMap));
      setFailure(error);
    }
  };
  /** "Add another": a fresh form */
  const addAnother = () => {
    setDraft(options.initial);
    setBaseline(options.initial);
    setErrors({});
    setCreated(null);
    setFailure(null);
  };
  return { draft, patch, errors, checks, save, saving: create.isPending, created, failure, clearFailure: () => setFailure(null), addAnother, confirmLeave };
}

