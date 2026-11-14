import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useAnyApprovedPolicy, useValuationPolicies } from '@/api/v2/queries/valuation';
import { Section } from '@/features/ux-kit/page-layout';
import { StatusIcon } from '@/lib/icons';
import { FinanceCardActions } from '../finance-header-actions';
import { policiesHelp } from '../model/finance-help';
import { PolicyTable } from './policy-table';

/** No approved version yet: every loss stays "unvalued (policy pending)", said as a warning above the card (ruling 3). */
function NotApprovedBanner() {
  return (
    <Alert variant="destructive" data-testid="policy-banner" data-approved="false">
      <StatusIcon.warning className="h-4 w-4" aria-hidden="true" />
      <AlertTitle>No approved valuation policy: losses stay unvalued</AlertTitle>
      <AlertDescription>
        Nothing is valued until a finance approver with access to the whole plant, who did not write the version, approves a version that
        lists the reporting currencies (IRR and USD).
      </AlertDescription>
    </Alert>
  );
}

/**
 * Valuation policy versions of the plant (plan 2.6, VAL01): the finance sign-off is recorded on a version's page. A
 * change is a new version that is not approved yet (older ones are never rewritten). One framed card, its title for
 * screen readers (the tab names it), with "New policy version" or the Read-only hint and the help in its head (ruling 3).
 */
export function PoliciesTab() {
  const policies = useValuationPolicies();
  const approved = useAnyApprovedPolicy();
  return (
    <div className="space-y-4" data-testid="policies-tab">
      {approved.data === false && <NotApprovedBanner />}
      <Section framed title="Policy versions" titleHidden actions={<FinanceCardActions tab="policies" />} help={policiesHelp()}>
        <PolicyTable policies={policies.rows} pager={policies.pager} status={policies.status} />
      </Section>
    </div>
  );
}
