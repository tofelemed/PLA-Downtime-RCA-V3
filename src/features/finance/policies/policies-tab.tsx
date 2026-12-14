import { useAnyApprovedPolicy, useValuationPolicies } from '@/api/v2/queries/valuation';
import { CardHelp } from '@/features/ux-kit/card-help';
import { Section } from '@/features/ux-kit/page-layout';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { ValuationRatesLink } from '../components/valuation-rates-link';
import { FinanceCardActions } from '../finance-header-actions';
import { policiesHelp } from '../model/finance-help';
import { PolicyTable } from './policy-table';

const TITLE = 'Policy versions';
const NOT_APPROVED = [
  'No approved valuation policy: losses stay unvalued.',
  'A finance approver with access to the whole plant, who did not write the version, approves a version that lists the reporting currency (USD).',
];

/** No approved version yet: every loss stays "unvalued (policy pending)", the card's "!" (owner 14 Dec 2026). */
function NotApprovedNotice() {
  return (
    <span className="inline-flex" data-testid="policy-banner" data-approved="false">
      <WarnGlyph text={NOT_APPROVED} tone="danger" testId="policy-not-approved" />
    </span>
  );
}

/**
 * Valuation policy versions of the plant (plan 2.6, VAL01): the finance sign-off is recorded on a version's page. A
 * change is a new version that is not approved yet (older ones are never rewritten). One framed card "Policy versions"
 * whose head ends in "?", the "!" while no version is approved, "Profile valuation rates ↗" and "New policy version"
 * (or the Read-only hint) — owner 14 Dec 2026: the table's action in its card head.
 */
export function PoliciesTab() {
  const policies = useValuationPolicies();
  const approved = useAnyApprovedPolicy();
  const actions = (
    <>
      <CardHelp cardTitle={TITLE} content={policiesHelp()} />
      {approved.data === false && <NotApprovedNotice />}
      <ValuationRatesLink />
      <FinanceCardActions tab="policies" />
    </>
  );
  return (
    <div data-testid="policies-tab">
      <Section framed title={TITLE} actions={actions}>
        <PolicyTable policies={policies.rows} pager={policies.pager} status={policies.status} />
      </Section>
    </div>
  );
}
