import type { CardHelpContent } from '@/features/ux-kit/card-help';

const EYEBROW = 'Approval delegations';

/**
 * The delegations card's "?" (owner 14 Dec 2026: only the hard rules, trimmed): the limits a delegation must keep, the
 * separation of duties, and for SuperAdmin only the SuperAdmin sentence.
 */
export function delegationsHelp(isSuperAdmin: boolean): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About approval delegations',
    sections: [
      {
        heading: 'Rules',
        text: 'At most 90 days. A holder hands over only an approval role they hold on that scope, so a delegated role cannot be passed on; a plant administrator records one for anyone. The delegate is an active member of the plant and approves "as delegate of <name>". Separation of duties applies to the delegate as to the role holder.',
      },
      ...(isSuperAdmin ? [{ heading: 'SuperAdmin', text: 'As SuperAdmin you may complete every stage personally.' }] : []),
    ],
  };
}
