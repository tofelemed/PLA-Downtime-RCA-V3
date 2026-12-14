import { type ReactNode, useId } from 'react';
import { Link } from 'react-router-dom';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import type { VersionResource } from '@/api/v2/queries/profile-commands';
import type { ApprovalAccess } from '@/features/auth/approval-gate';
import { ApproveButton } from '@/features/ux-kit/approve-button';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import type { SaveFeedback } from '@/features/ux-kit/save-result';
import { SaveRefusalAlert } from '../components/save-refusal-alert';
import { approveEffect, approveTitle, SUPERSEDE_BESIDE, SUPERSEDE_IN_DIALOG, VERSION_NOUN } from './version-actions-model';

/** "Supersede": ask the server to close the one approved predecessor at this version's start. */
function SupersedeChoice({ checked, onChange, label }: { checked: boolean; onChange: (on: boolean) => void; label: string }) {
  const id = useId();
  return (
    <div className="flex items-center gap-1">
      <Checkbox id={id} checked={checked} onCheckedChange={(on) => onChange(on === true)} data-testid="supersede" />
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
    </div>
  );
}

export interface VersionApproveProps {
  resource: VersionResource;
  /** the version number, for the confirmation's title */
  version?: number;
  access: ApprovalAccess;
  busy: boolean;
  supersede: { checked: boolean; onChange: (on: boolean) => void };
  feedback: SaveFeedback;
  timezone: string;
  /** opt-in: "Approve…" opens a confirmation holding the supersede choice and any refusal (page 53 ruling 10) */
  confirm: boolean;
  /** runs the approval; a refusal rejects (the confirmation then stays open) */
  onApprove: () => Promise<unknown>;
  onOpen: () => void;
  /** opt-in: a warning inside the confirmation, above the supersede choice (B6: a profile version without rates) */
  warning?: ReactNode;
  /** opt-in (owner 14 Dec 2026): a page header's 32 px grey button instead of the table row's 28 px primary one */
  inHeader?: boolean;
}

/** Approve a draft version: a plain button with the supersede tick beside it, or (opt-in) "Approve…" behind a confirmation. */
export function VersionApprove(props: VersionApproveProps) {
  const { resource, access, busy, supersede, confirm } = props;
  if (!confirm) {
    return (
      <>
        <ApproveButton access={access} size="sm" onClick={() => void props.onApprove().catch(() => undefined)} disabled={busy} data-testid="approve-version">
          Approve
        </ApproveButton>
        <SupersedeChoice checked={supersede.checked} onChange={supersede.onChange} label={SUPERSEDE_BESIDE} />
      </>
    );
  }
  const dialog = {
    title: approveTitle(resource, props.version),
    description: approveEffect(resource),
    confirmLabel: `Approve ${VERSION_NOUN[resource]}`,
    onConfirm: props.onApprove,
    onOpenChange: (open: boolean) => open && props.onOpen(),
    size: 'md' as const,
    body: (
      <>
        {props.warning}
        <SupersedeChoice checked={supersede.checked} onChange={supersede.onChange} label={SUPERSEDE_IN_DIALOG} />
        <SaveRefusalAlert error={props.feedback.failure} timezone={props.timezone} />
      </>
    ),
  };
  return (
    <ApproveButton access={access} size={props.inHeader ? 'default' : 'sm'} variant={props.inHeader ? 'secondary' : 'default'} disabled={busy} confirm={dialog} data-testid="approve-version">
      Approve…
    </ApproveButton>
  );
}

/** Page 48 Ask 48.2 (a): a draft is decided on its approval page; the link replaces Approve, supersede and Retire. */
export function ReviewAndDecideLink({ to }: { to: string }) {
  return (
    <Link to={to} className="whitespace-nowrap text-sm font-medium text-primary hover:underline" data-testid="review-and-decide">
      Review and decide
      <ExitGlyph />
    </Link>
  );
}
