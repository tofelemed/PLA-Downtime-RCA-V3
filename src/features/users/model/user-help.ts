import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { signInTypeHint } from './user-form';

/** The user list's meaning, word for word as its ⓘ said it (page 60 ruling 5). */
export const USERS_INFO = 'Members of the selected plant. A user granted access from another plant shows a "From <home plant>" badge.';
export const NEW_USER_INFO = 'The user signs in with this e-mail and password. Their plant roles, given under Access, decide what they see.';
export const STATUS_INFO = 'Deactivated users cannot sign in; their history keeps their name.';
export const ACCESS_INFO = 'Roles the user holds here, for the whole plant or one unit. You can grant roles up to your own; nobody changes their own access.';
/** The section's one refusal sentence, as on Approval delegations, Admin panel and Audit log (UI review 60.6). */
export const USER_MANAGEMENT_REFUSAL = 'Your roles in this plant do not include User management.';

const LIST_EYEBROW = 'User management';
const NEW_EYEBROW = 'Add user';

export function userListHelp(): CardHelpContent {
  return {
    eyebrow: LIST_EYEBROW,
    title: 'About the user list',
    sections: [
      { heading: 'What it shows', text: USERS_INFO },
      { heading: 'Order', text: 'By name, 20 per page.' },
      {
        heading: 'Columns',
        terms: [
          {
            term: 'Name',
            text: 'The name and e-mail. "From <home plant>": access granted here from another plant; their profile is changed there. An organization or "All plants": a user without a home plant.',
          },
          { term: 'Plant roles', text: 'The roles that decide what the user sees and may do in this plant.' },
          { term: 'Status', text: 'Active, or Deactivated (cannot sign in).' },
        ],
      },
      {
        heading: 'Who can change users',
        text: 'Plant and organization administrators and super administrators. A user of your rank or higher is read only to you. Nobody deactivates or deletes their own account.',
      },
    ],
  };
}

/** The sign-in type's full hint, and the password rule (the field keeps a one-line hint). */
export function detailsHelp(name: string): CardHelpContent {
  return {
    eyebrow: name,
    title: 'About the details',
    sections: [
      {
        heading: 'Sign-in type',
        text: `${signInTypeHint('edit')} Saving a new sign-in type asks first.`,
      },
      { heading: 'Password', text: 'At least 8 characters. Leave it empty to keep the current password.' },
    ],
  };
}

export function newUserHelp(): CardHelpContent {
  return {
    eyebrow: NEW_EYEBROW,
    title: 'About adding a user',
    sections: [
      { heading: 'What it does', text: NEW_USER_INFO },
      { heading: 'Sign-in type', text: signInTypeHint('create') },
      { heading: 'Plant', text: 'Super and organization administrators choose the user’s home plant; left empty, it is the selected plant.' },
    ],
  };
}

export function accessHelp(name: string): CardHelpContent {
  return {
    eyebrow: name,
    title: 'About access in this plant',
    sections: [
      { heading: 'What it shows', text: ACCESS_INFO },
      { heading: 'Given by the sign-in type', text: 'Comes from the user’s sign-in type; change the sign-in type in Details instead.' },
      { heading: 'Your own access', text: 'Nobody grants or removes their own roles; another administrator does.' },
      { heading: 'Recorded', text: 'Every grant and every removal is recorded in the audit log as an access grant.' },
    ],
  };
}

export function pagesReachedHelp(name: string): CardHelpContent {
  return {
    eyebrow: name,
    title: 'About pages reached',
    sections: [
      { heading: 'What it shows', text: `The menu ${name} sees in this plant, worked out from their plant roles exactly as the menu is.` },
      { heading: 'Nothing to save', text: 'Per-user permission overrides are not stored. What a user may do changes only through the access grants above.' },
    ],
  };
}

export function statusHelp(name: string): CardHelpContent {
  return {
    eyebrow: name,
    title: 'About the status',
    sections: [
      { heading: 'Deactivate', text: `${STATUS_INFO} You can activate them again.` },
      {
        heading: 'Delete',
        text: 'The user and their access grants are removed for good, and their entries in the audit log then read “Unknown user”. Deactivate instead if the history should keep their name.',
      },
    ],
  };
}
