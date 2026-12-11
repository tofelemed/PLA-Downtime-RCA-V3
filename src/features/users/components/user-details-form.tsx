import { useId, useState, type FormEvent } from 'react';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/features/admin/shared/form-field';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { FormPart } from '@/features/ux-kit/form-part';
import { StatusIcon } from '@/lib/icons';
import { type UserFormErrors, type UserFormValues, MIN_PASSWORD_LENGTH, validateUserForm } from '../model/user-form';
import { PlantRolesField } from './user-plant-roles-field';
import { PlantField, SignInTypeField } from './user-sign-in-fields';

/** Who a sign-in type change concerns, for the confirmation (Ask 60.3): the user's name and home plant. */
export interface SignInChangeSubject {
  name: string;
  homePlant: string;
}

export interface UserDetailsFormProps {
  mode: 'create' | 'edit';
  initial: UserFormValues;
  /** super and organization administrators choose the home plant of a new user */
  choosePlant: boolean;
  readOnly?: boolean;
  submitLabel: string;
  onSubmit: (values: UserFormValues) => Promise<unknown>;
  onCancel: () => void;
  /** on edit: Save asks first when the sign-in type changed, naming the user and the home plant */
  subject?: SignInChangeSubject;
}

/** Validation, the busy state and the sign-in type confirmation of one form. */
function useDetailsSubmit({ mode, initial, onSubmit, subject }: Pick<UserDetailsFormProps, 'mode' | 'initial' | 'onSubmit' | 'subject'>) {
  const [errors, setErrors] = useState<UserFormErrors>({});
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<UserFormValues | null>(null);
  const send = async (values: UserFormValues) => {
    setBusy(true);
    try {
      await onSubmit(values);
    } catch {
      // the toast explains the refusal; the form keeps what was typed
    } finally {
      setBusy(false);
    }
  };
  const submit = (values: UserFormValues) => {
    const found = validateUserForm(values, mode);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (mode === 'edit' && subject && values.role !== initial.role) setConfirming(values);
    else void send(values);
  };
  return { errors, busy, confirming, setConfirming, send, submit };
}

/**
 * Name, e-mail, password, sign-in type (the legacy role, only types the server lets you give) and, for new users, the
 * plant, in two titled parts at 40 px (page 60 ruling 13); a new user also gets a Plant roles part (2026-12-11), later
 * changed under Access. A sign-in type change
 * asks first because it also replaces the plant role it gave (Ask 60.3).
 */
export function UserDetailsForm({ mode, initial, choosePlant, readOnly = false, submitLabel, onSubmit, onCancel, subject }: UserDetailsFormProps) {
  const ids = { name: useId(), email: useId(), password: useId(), role: useId(), plant: useId() };
  const [values, setValues] = useState(initial);
  const form = useDetailsSubmit({ mode, initial, onSubmit, subject });
  const set = (patch: Partial<UserFormValues>) => setValues((current) => ({ ...current, ...patch }));
  useUnsavedChangesGuard(hasUnsavedChanges(values, initial, [readOnly, form.busy]));
  const onFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    form.submit(values);
  };

  if (readOnly) return <ReadOnlyDetails values={values} />;
  return (
    <form onSubmit={onFormSubmit} className="max-w-2xl space-y-4" noValidate>
      <FormPart title="Profile">
        <FormField htmlFor={ids.name} label="Name" error={form.errors.name} required>
          <Input id={ids.name} className="h-10" value={values.name} autoComplete="off" onChange={(e) => set({ name: e.target.value })} />
        </FormField>
        <FormField htmlFor={ids.email} label="E-mail" error={form.errors.email} required>
          <Input id={ids.email} type="email" className="h-10" value={values.email} autoComplete="off" onChange={(e) => set({ email: e.target.value })} />
        </FormField>
      </FormPart>
      <FormPart title="Sign-in">
        <SignInTypeField id={ids.role} mode={mode} value={values.role} current={initial.role} error={form.errors.role} onChange={(role) => set({ role })} />
        <FormField
          htmlFor={ids.password}
          label={mode === 'create' ? 'Password' : 'New password'}
          hint={mode === 'create' ? `At least ${MIN_PASSWORD_LENGTH} characters.` : 'Leave empty to keep the current password.'}
          error={form.errors.password}
          required={mode === 'create'}
        >
          <Input id={ids.password} type="password" className="h-10" value={values.password} autoComplete="new-password" onChange={(e) => set({ password: e.target.value })} />
        </FormField>
        {mode === 'create' && choosePlant && <PlantField id={ids.plant} value={values.tenantId} onChange={(tenantId) => set({ tenantId, plantRoles: [] })} />}
      </FormPart>
      {mode === 'create' && (
        <FormPart title="Plant roles" hint="What the user may do in the home plant; granted when the user is created. Change them later under Access.">
          <PlantRolesField tenantId={values.tenantId} value={values.plantRoles} onChange={(plantRoles) => set({ plantRoles })} />
        </FormPart>
      )}
      <FormButtons busy={form.busy} submitLabel={submitLabel} onCancel={onCancel} />
      {subject && (
        <ConfirmDialog
          open={form.confirming !== null}
          onOpenChange={(open) => !open && form.setConfirming(null)}
          title={`Change the sign-in type of ${subject.name}?`}
          description={`It also replaces the plant role it gave in ${subject.homePlant}. The change is recorded in the audit log.`}
          confirmLabel="Change sign-in type"
          onConfirm={() => (form.confirming ? form.send(form.confirming) : undefined)}
        />
      )}
    </form>
  );
}

/** The primary first, then Cancel (outline), at the default 40 px. */
function FormButtons({ busy, submitLabel, onCancel }: { busy: boolean; submitLabel: string; onCancel: () => void }) {
  return (
    <div className="flex flex-wrap gap-2 border-t pt-4">
      <Button type="submit" disabled={busy} aria-busy={busy || undefined}>
        {busy && <StatusIcon.loading aria-hidden="true" className="animate-spin" />}
        {submitLabel}
      </Button>
      <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
        Cancel
      </Button>
    </div>
  );
}

/** A profile the caller may not change: its values as text (no disabled inputs); no password or sign-in type. */
function ReadOnlyDetails({ values }: { values: UserFormValues }) {
  return (
    <dl className="grid max-w-2xl gap-x-6 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]" data-testid="user-details-read-only">
      <dt className="text-muted-foreground">Name</dt>
      <dd>{values.name}</dd>
      <dt className="text-muted-foreground">E-mail</dt>
      <dd className="break-all">{values.email}</dd>
    </dl>
  );
}
