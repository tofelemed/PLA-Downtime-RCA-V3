import type { Capabilities } from '@/features/auth/capabilities';

/**
 * The Configuration / Reliability menu entry a page belongs to (21 Oct 2026, regrouped 10 Dec 2026); its
 * pages show each other as a tab row, in the order of the setup sequence (`SETUP_STEPS`).
 */
export type MasterDataGroup = 'overview' | 'plant-setup' | 'equipment' | 'codes' | 'rules' | 'shifts' | 'loss-valuation' | 'rca' | 'work-orders';

export interface MasterDataSection {
  to: string;
  group: MasterDataGroup;
  label: string;
  /** one line for the overview of a user who reaches only some sections */
  text: string;
  /** exact match only (the overview) */
  end?: boolean;
  /** whether the user may open the page (its gate); the server still refuses what the roles do not allow */
  visible: (capabilities: Capabilities) => boolean;
}

const managers = (c: Capabilities) => c.canManageMasterData;

/** Configuration › Plant setup › Plant settings (moved from the Admin panel, owner 10 Dec 2026). */
export const PLANT_SETTINGS_PATH = '/setup/plant-settings';
/** Configuration › Plant setup › Plant hierarchy (moved from `/master-data/hierarchy`, owner 10 Dec 2026). */
export const HIERARCHY_PAGE_PATH = '/setup/hierarchy';
/** Configuration › Loss accounting & valuation › Loss accounting rules (moved out of Plant settings, owner 10 Dec 2026). */
export const LOSS_ACCOUNTING_RULES_PATH = '/setup/loss-accounting';
/** Configuration › RCA library › RCA triggers (moved from the Event Hub's `/events/rca-triggers`, owner 13 Dec 2026). */
export const RCA_TRIGGERS_PATH = '/master-data/rca/triggers';

/**
 * The configuration pages (master data and the other setup tabs) in setup order with the capability of each page gate. The reliability pages also
 * admit the roles that write their records (manager approvers, reliability engineers, operators,
 * integration admins), so those users see exactly their links.
 */
export const MASTER_DATA_SECTIONS: readonly MasterDataSection[] = [
  { to: '/master-data', group: 'overview', label: 'Overview', text: 'Record counts of the plant', end: true, visible: (c) => c.canReachMasterData },
  // owner 10 Dec 2026: Plant setup = Organizations & plants, Plant settings (display and reporting week), Plant hierarchy
  { to: '/setup/plants', group: 'plant-setup', label: 'Organizations & plants', text: 'Organizations, their plants and the sites of the selected plant', visible: (c) => c.canAdministerTenant },
  { to: PLANT_SETTINGS_PATH, group: 'plant-setup', label: 'Plant settings', text: 'Time zone, date and number display and the reporting week', visible: (c) => c.canReadPlantSettings },
  // X-2 / Ask 47.2: manager approvers open the hierarchy too (page 48)
  { to: HIERARCHY_PAGE_PATH, group: 'plant-setup', label: 'Plant hierarchy', text: 'Organization, plants, units and assets', visible: (c) => c.canManageMasterData || c.canWriteCodes },
  { to: '/master-data/units', group: 'equipment', label: 'Production units', text: 'Production units and lines', visible: managers },
  // X-2 / Ask 47.2 (owner D24): the server's master-data writers (manager approvers) open and edit assets too
  { to: '/master-data/assets', group: 'equipment', label: 'Assets', text: 'Equipment and instruments', visible: (c) => c.canManageMasterData || c.canWriteCodes },
  // X-2 / Ask 47.2: manager approvers open and edit products too (page 49)
  { to: '/master-data/products', group: 'equipment', label: 'Products', text: 'Products of the plant', visible: (c) => c.canManageMasterData || c.canWriteCodes },
  {
    to: '/master-data/plant-flow', group: 'equipment',
    label: 'Plant flow',
    text: 'Which unit feeds which, the buffers between them and their levels',
    // X-2 / Ask 48.3: period writers read the routes and record buffer levels (the server's PERIOD_WRITERS)
    visible: (c) => c.canManageMasterData || c.canWriteProfiles || c.canWritePeriods,
  },
  // the page admits every operations reader (QA L1: the tab bar lists every page the user can open)
  { to: '/master-data/codes-rules', group: 'codes', label: 'Codes & rules', text: 'Code libraries, reason codes and automatic rules', visible: (c) => c.canViewOperations || c.canManageMasterData },
  // read by reliability engineers, written by master-data writers incl. manager approvers (page 50 Ask 50.1, owner D24)
  { to: '/master-data/failure-dictionary', group: 'codes', label: 'Failure dictionary', text: 'ISO 14224-aligned failure codes', visible: (c) => c.canManageMasterData || c.canValidateFailures || c.canWriteCodes },
  {
    to: '/master-data/stop-policy', group: 'rules',
    label: 'Stop and plan policy',
    text: 'Micro-stop thresholds, trip reasons and the grade-change allowance',
    // every analysis role reads it, read-only (page 51 Ask 51.2, owner D24)
    visible: (c) => c.canManageMasterData || c.canWriteOeePolicy || c.canViewAnalysis,
  },
  {
    to: '/master-data/unit-impact-rules', group: 'rules',
    label: 'Unit impact rules',
    text: 'How a stop of one asset affects its unit, and which standby takes over',
    visible: (c) => c.canManageMasterData || c.canWriteUnitImpactRules || c.canViewAnalysis,
  },
  {
    to: '/master-data/standby-equipment', group: 'rules',
    label: 'Standby equipment',
    text: 'Standby registrations, their demand / test log and measures',
    visible: (c) => c.canManageMasterData || c.canWriteStandby,
  },
  { to: '/setup/calendars', group: 'shifts', label: 'Calendars & crews', text: 'Shift calendars, crews and rotations', visible: (c) => c.canViewAnalysis },
  { to: '/setup/profiles', group: 'shifts', label: 'Profiles & rates', text: 'Unit and product profiles, production rates, grade transitions and streams', visible: (c) => c.canViewAnalysis },
  // owner 10 Dec 2026: the plant rules with sign-off (loss accounting, PLA cadence, tolerance, SLA, coverage gate)
  { to: LOSS_ACCOUNTING_RULES_PATH, group: 'loss-valuation', label: 'Loss accounting rules', text: 'Loss accounting, PLA cadence and the plant rules with sign-off', visible: (c) => c.canReadPlantSettings },
  { to: '/finance', group: 'loss-valuation', label: 'Valuation', text: 'Valuation policy and demand statuses', visible: (c) => c.canViewAnalysis },
  // RCA writers open the library too (page 54 Ask 54.1, owner D24)
  { to: '/master-data/rca/templates', group: 'rca', label: 'RCA templates', text: 'Logic trees', visible: (c) => c.canReachRcaLibrary },
  { to: '/master-data/rca/causes', group: 'rca', label: 'Cause library', text: 'Causes by category', visible: (c) => c.canReachRcaLibrary },
  { to: '/master-data/rca/checklists', group: 'rca', label: 'Verification checklists', text: 'Checks that confirm a fix worked', visible: (c) => c.canReachRcaLibrary },
  // owner 13 Dec 2026: off the Event Hub; every role that reads events may open it, read-only but for manager approvers (page 32 Ask 1)
  { to: RCA_TRIGGERS_PATH, group: 'rca', label: 'RCA triggers', text: 'Which stops open or recommend a root cause investigation', visible: (c) => c.canViewOperations },
  {
    to: '/master-data/work-orders', group: 'work-orders',
    label: 'Work-order operations',
    text: 'CMMS operations behind mean active repair time',
    visible: (c) => c.canManageMasterData || c.canWriteWorkOrders,
  },
];

/** The master-data page holding a path (longest matching section); undefined outside master data. */
export function masterDataSectionOf(pathname: string): MasterDataSection | undefined {
  const matches = MASTER_DATA_SECTIONS.filter((s) => pathname === s.to || (!s.end && pathname.startsWith(`${s.to}/`)));
  return matches.sort((a, b) => b.to.length - a.to.length)[0];
}

/** The group of a master-data path (longest matching section); null outside master data. */
export function masterDataGroupOf(pathname: string): MasterDataGroup | null {
  return masterDataSectionOf(pathname)?.group ?? null;
}

/** The sections the user may open, in menu order. */
export const visibleMasterDataSections = (capabilities: Capabilities) => MASTER_DATA_SECTIONS.filter((s) => s.visible(capabilities));

/** The tab-bar name of a master-data page (single source for link texts elsewhere, QA re-test N5). */
export function sectionNameOf(to: string): string {
  const section = MASTER_DATA_SECTIONS.find((candidate) => candidate.to === to);
  if (!section) throw new Error(`No master-data section at ${to}`);
  return section.label;
}
