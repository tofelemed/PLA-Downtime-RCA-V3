import type { UserView } from '@/api/v2/types/administration';
import { RecordFacts } from '@/features/master-data/plant-equipment/record-facts';
import { roleLabel } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { placeOf } from './user-columns';

/**
 * The user's account as label + value rows (owner 14 Dec 2026): name, e-mail, sign-in type (how the user signs in,
 * not what they may do: its meaning on hover) and home plant. The status is a badge on the title's line; the password
 * is never shown.
 */
export function UserAccountCard({ user }: { user: UserView }) {
  return (
    <Section framed title="Account" attributes={{ 'data-testid': 'user-account' }}>
      <RecordFacts
        testId="user-account-facts"
        facts={[
          { label: 'Name', value: user.name },
          { label: 'E-mail', value: user.email },
          { label: 'Sign-in type', value: <span title="How the user signs in, not what they may do: plant roles are under Plant access.">{roleLabel(user.role)}</span> },
          { label: 'Home plant', value: placeOf(user) },
        ]}
      />
    </Section>
  );
}
