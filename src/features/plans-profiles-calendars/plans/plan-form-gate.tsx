import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import type { PlanVersionView } from '@/api/v2/types/plans';
import { DataState } from '@/features/ux-kit/data-state';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { WarningNote } from '@/features/ux-kit/report-look';
import type { PlanFormGate } from '../model/plan-form-gate';

const NO_WRITE = 'Your role in this plant can view plans but not change them. Production engineers and manager approvers create and change plans.';
const EXIT = 'text-sm font-medium text-primary hover:underline';

export interface PlanFormNoticeProps {
  gate: Exclude<PlanFormGate, 'form'>;
  version: PlanVersionView | null;
  canWritePlans: boolean;
  /** the new-plan page has no band: its way back sits under the refusal */
  listExit: string | null;
}

/** The address's notice in place of the form (Ask 35.1 (b)), with its one useful link. */
function VersionNotice({ gate, version, canWritePlans }: Omit<PlanFormNoticeProps, 'listExit'>) {
  if (!version) return null;
  const n = version.version;
  const base = `/planning/plans/${version.planId}`;
  if (gate === 'open-exists') {
    const edit = (
      <Button asChild size="sm" variant="outline">
        <Link to={`${base}/versions/${n}/edit`}>Edit draft</Link>
      </Button>
    );
    return (
      <WarningNote lead={`Version ${n} is still open:`} action={edit} testId="plan-form-notice">
        change it instead of opening another.
      </WarningNote>
    );
  }
  if (gate === 'submitted') {
    return (
      <WarningNote lead={`Version ${n} is submitted for approval:`} testId="plan-form-notice">
        an approver returns it to draft before it changes.
      </WarningNote>
    );
  }
  const state = version.approvalState === 'superseded' ? 'superseded' : 'approved';
  const create = canWritePlans ? (
    <Button asChild size="sm">
      <Link to={`${base}/versions/new`}>New version</Link>
    </Button>
  ) : undefined;
  return (
    <WarningNote lead={`Version ${n} is ${state}:`} action={create} testId="plan-form-notice">
      {state} versions never change.
    </WarningNote>
  );
}

/**
 * What a plan form address shows instead of the form (page 35 rulings 10, 11): the refusal for a role that cannot write
 * plans (with "All plans ↗" on the new-plan page), or the wrong-address notice of a version mode.
 */
export function PlanFormNotice({ gate, version, canWritePlans, listExit }: PlanFormNoticeProps) {
  if (gate !== 'no-write') return <VersionNotice gate={gate} version={version} canWritePlans={canWritePlans} />;
  return (
    <div className="space-y-2">
      <DataState state="no-permission" detail={NO_WRITE} />
      {listExit && (
        <Link to={listExit} className={EXIT}>
          All plans
          <ExitGlyph />
        </Link>
      )}
    </div>
  );
}
