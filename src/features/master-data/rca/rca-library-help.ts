import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

/** Today's ⓘ sentences, word for word (page 54 ruling 23). */
export const TEMPLATES_INFO = 'Logic trees and verification checklists an RCA can start from.';
export const CAUSES_INFO = 'Causes RCAs pick from, by category and as a tree.';
export const CHECKLISTS_INFO = "Checks that confirm an RCA's fix worked; templates name the ones they need.";
export const LOGIC_TREE_INFO = 'Possible causes, from the failure down to root causes.';

/** Ask 54.2 (owner D24): the pages stay, and the helps say what does not read checklists yet. */
const NOT_USED_YET = 'No investigation reads them yet: a template names its checklists, but starting an investigation from it does not carry them into the investigation.';

const WRITERS: HelpSection = {
  heading: 'Who changes it',
  text: 'Master-data administrators and manager approvers change the library; reliability engineers read it. Every change is recorded in the audit log; there is no review step.',
};

/** "About RCA templates" on the Templates list. */
export function templatesHelp(): CardHelpContent {
  return {
    eyebrow: 'Configuration',
    title: 'About RCA templates',
    sections: [
      { heading: 'What it shows', text: `${TEMPLATES_INFO} 20 per page; the band searches, filters by status and sorts.` },
      {
        heading: 'How an investigation uses one',
        text: 'Starting an investigation from a template copies its logic tree into the investigation, where every node starts unverified; "Reset to template" copies the template as it is now. The template keeps no versions, so later changes do not reach investigations already started.',
      },
      { heading: 'Checklists', text: NOT_USED_YET },
      { heading: 'Import and export', text: 'Export writes the templates as a file; import adds the ones whose name is not used yet and counts the others as skipped.' },
      WRITERS,
    ],
  };
}

/** "About the cause library" on the Causes list. */
export function causesHelp(): CardHelpContent {
  return {
    eyebrow: 'Configuration',
    title: 'About the cause library',
    sections: [
      { heading: 'What it shows', text: `${CAUSES_INFO} Top-level causes 20 per page; sub-causes load when a cause is opened; a search lists matches at any level.` },
      {
        heading: 'What a cause code is',
        text: 'A catalogue entry an investigation names as a cause; picking a code is not a root cause by itself, the investigation still verifies it. Name conditions and roles, not people: "operator error" is not a root cause.',
      },
      { heading: 'Codes', text: 'Causes are grouped by category; codes are unique in the cause library. A retired cause cannot be newly picked; investigations that named it keep it.' },
      WRITERS,
    ],
  };
}

/** "About verification checklists" on the Checklists list. */
export function checklistsHelp(): CardHelpContent {
  return {
    eyebrow: 'Configuration',
    title: 'About verification checklists',
    sections: [
      { heading: 'What it shows', text: `${CHECKLISTS_INFO} 20 per page.` },
      { heading: 'Used by', text: NOT_USED_YET },
      { heading: 'Colors', text: 'Colors come from the Traverse design system; a stored badge color is not shown.' },
      WRITERS,
    ],
  };
}

/** "About the template's details" (eyebrow: the page's own name, C-1). */
export function templateDetailsHelp(): CardHelpContent {
  return {
    eyebrow: 'RCA template',
    title: "About the template's details",
    sections: [
      { heading: 'What it shows', text: 'The name, category and description of the template, and the verification checklists it names.' },
      { heading: 'Checklists', text: `${NOT_USED_YET} A retired checklist cannot stay on a template.` },
      { heading: 'Retire and restore', text: 'A retired template is no longer offered for new investigations and cannot be changed until it is restored.' },
    ],
  };
}

/** "About the logic tree": today's sentence, unverified nodes, descriptions and notes (Ask 54.4). */
export function logicTreeHelp(): CardHelpContent {
  return {
    eyebrow: 'RCA template',
    title: 'About the logic tree',
    sections: [
      { heading: 'What it shows', text: LOGIC_TREE_INFO },
      { heading: 'In an investigation', text: 'Every node is copied unverified; the investigation team verifies or rules out each one with evidence.' },
      { heading: 'Descriptions and notes', text: 'A node may carry a description and a note from an older format; both are shown under its name and are kept on save.' },
      { heading: 'Codes', text: 'A node code is unique in this template.' },
    ],
  };
}

/** "About the checklist's details". */
export function checklistDetailsHelp(): CardHelpContent {
  return {
    eyebrow: 'Verification checklist',
    title: "About the checklist's details",
    sections: [
      { heading: 'What it shows', text: 'The name, code and description of the checklist.' },
      { heading: 'Used by', text: NOT_USED_YET },
      { heading: 'Badge color', text: 'Colors come from the Traverse design system, so the field is not offered; a stored color stays in the record and is not shown.' },
    ],
  };
}

/** "About the items". */
export function checklistItemsHelp(): CardHelpContent {
  return {
    eyebrow: 'Verification checklist',
    title: 'About the items',
    sections: [{ heading: 'What it shows', text: 'The checks in the order they are asked; ↑ and ↓ move an item, Remove takes it out.' }, { heading: 'Used by', text: NOT_USED_YET }],
  };
}
