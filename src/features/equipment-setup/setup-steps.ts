import type { Capabilities, CapabilityKey } from '@/features/auth/capabilities';
import { pageNameOf } from '@/features/auth/navigation-items';
import {
  HIERARCHY_PAGE_PATH,
  LOSS_ACCOUNTING_RULES_PATH,
  masterDataSectionOf,
  PLANT_SETTINGS_PATH,
  sectionNameOf,
} from '@/features/master-data/components/master-data-sections';
import { connectionPath } from '@/features/integration-console/paths';

/**
 * What the guide knows when building a link: the production unit chosen at its top and, once they exist, the plant's
 * MQTT connection and the unit's plan (S5: the step then opens the record itself, not its list).
 */
export interface SetupSelection { unitId: string; connectionId?: string | null; planId?: string | null }
export type SetupPhaseId = 'equipment' | 'rules' | 'connection' | 'validation' | 'first-run' | 'analysis';
export interface SetupPhase { id: SetupPhaseId; title: string; description: string }
export const SETUP_PHASES: readonly SetupPhase[] = [
  { id: 'equipment', title: 'Define the equipment', description: 'Create the plant and its settings, check the hierarchy, then create the unit, its assets, the product grades and the plant flow.' },
  { id: 'rules', title: 'Define production rules', description: 'Set up reason codes before stop/impact policies, publish the calendar, approve profiles/rates, the loss accounting rules and valuation, and prepare the RCA library.' },
  { id: 'connection', title: 'Connect the data', description: 'Connect MQTT, register signals, map physical states and approve the output source.' },
  { id: 'validation', title: 'Validate inputs', description: 'Check real stored telemetry, then mark the unit live before calculating a production period.' },
  { id: 'first-run', title: 'Complete the first production period', description: 'Create the plan, code its events, reconcile the period, approve it and certify the day.' },
  { id: 'analysis', title: 'Review the results', description: 'Compare downtime and production-loss analysis with the approved period.' },
];
export interface SetupStep {
  id: string; phase: SetupPhaseId; title: string; action: string; verify: string; capability: CapabilityKey;
  /** name of the page the step's link opens ("Go to …") */
  page: string;
  /** how to reach the exact record from that page when the guide cannot link it directly */
  hint?: string;
  /** the record the step opens once it exists (S5): the plant's MQTT connection or the unit's plan */
  record?: 'connection' | 'plan';
  /** what is left to do on that record when the guide links it directly (instead of `hint`) */
  recordHint?: string;
  optional?: boolean;
  /** a "Next:" link of the save dialogs only, not a step of the guide (User management, under Administration) */
  nextOnly?: boolean;
  /** a step on a page an earlier step already opened (signals, telemetry): the guide lists it, the "Next:" chain skips it */
  revisit?: boolean;
  /** what the step's action needs when it is narrower than opening its page (Go live: marking the unit live) */
  doneWith?: CapabilityKey;
  to: (selection: SetupSelection) => string;
  related?: ReadonlyArray<{ label: string; to: string }>;
}
const unitPath = (path: string, selection: SetupSelection) => selection.unitId ? `${path}?unitId=${encodeURIComponent(selection.unitId)}` : path;

/**
 * THE setup sequence (owner 10 Dec 2026), one source for the guide, the "Next:" link of the save dialogs and the order of
 * the Configuration and Integration menu entries and their tabs (checked by `setup-sequence.test.ts`): Plant setup →
 * User management → Plant & equipment → Codes & failures → Production rules → Shifts & rates → Loss accounting &
 * valuation → RCA library → Connectivity → Unit state → Source priority → Go live → Plans. Reference links only,
 * never a substitute for backend validation or lifecycle approval.
 */
export const SETUP_STEPS: readonly SetupStep[] = [
  { id: 'plant', phase: 'equipment', title: 'Organizations and plants', capability: 'canAdministerTenant', page: sectionNameOf('/setup/plants'), to: () => '/setup/plants', action: 'Select the plant in the header. Create it under Organizations & plants if needed (you are offered to switch to it) with its time zone, week start and weekend days, then add its sites.', verify: 'The header names the intended plant and its time zone is correct.' },
  { id: 'plant-settings', phase: 'equipment', title: 'Plant settings', capability: 'canReadPlantSettings', page: sectionNameOf(PLANT_SETTINGS_PATH), to: () => PLANT_SETTINGS_PATH, action: 'Check the time zone, then choose the calendar type and digits for dates and numbers, the reporting week start and the weekend days.', verify: 'Plant settings shows the plant’s time zone (read only), its calendar and digits, and the intended week start and weekend days.' },
  { id: 'hierarchy', phase: 'equipment', title: sectionNameOf(HIERARCHY_PAGE_PATH), capability: 'canReachMasterData', page: sectionNameOf(HIERARCHY_PAGE_PATH), to: () => HIERARCHY_PAGE_PATH, action: 'Review the organization and plant as a tree; units and assets appear under the plant as you create them.', verify: 'The plant sits under the intended organization.' },
  { id: 'users', phase: 'equipment', title: 'Users and roles', capability: 'canUseUserManagement', nextOnly: true, page: pageNameOf('/users'), to: () => '/users', action: 'Add the plant’s users and give them their roles, with two people for every approval.', verify: 'Every role the setup needs has a user, and approvals have a second person.' },
  { id: 'unit', phase: 'equipment', title: 'Production unit', capability: 'canManageMasterData', page: sectionNameOf('/master-data/units'), to: (s) => s.unitId ? `/master-data/units/${encodeURIComponent(s.unitId)}` : '/master-data/units', action: 'Create the production unit whose output is accounted, or open its existing unit record. After saving, choose that unit in the selector above so the links below open it directly.', verify: 'An active production unit exists in the selected plant. This unit is the common scope for the remaining steps.', related: [{ label: 'Create production unit', to: '/master-data/units/new' }] },
  { id: 'assets', phase: 'equipment', title: 'Assets and hierarchy', capability: 'canManageMasterData', page: sectionNameOf('/master-data/assets'), to: () => '/master-data/assets', action: 'Create the unit’s equipment (main machine, drives, gearboxes, instruments) as assets under the chosen production unit. Review their classes, criticality and parent relationships.', verify: 'The hierarchy places every asset under the intended unit; equipment class and criticality match the actual equipment.' },
  { id: 'products', phase: 'equipment', title: 'Products', capability: 'canManageMasterData', page: sectionNameOf('/master-data/products'), to: () => '/master-data/products', action: 'Create the product grades with their code and name; the quantity unit is set on each profile and used by output signals and valuation rates.', verify: 'Every grade to be planned is active and selectable in a profile.' },
  { id: 'plant-flow', phase: 'equipment', title: sectionNameOf('/master-data/plant-flow'), capability: 'canReachPlantEquipment', optional: true, page: sectionNameOf('/master-data/plant-flow'), to: () => '/master-data/plant-flow', action: 'Where one unit feeds another, record the route and the buffer between them.', verify: 'Each route names the feeding and fed unit. Skip this optional step for a single unit.' },
  { id: 'codes', phase: 'rules', title: sectionNameOf('/master-data/codes-rules'), capability: 'canViewAnalysis', page: sectionNameOf('/master-data/codes-rules'), to: () => '/master-data/codes-rules', action: 'Reuse existing plant code libraries where possible. Create missing reason codes and failure dictionary entries, then review automatic rules. Do this before selecting trip reasons in stop policy or processing events.', verify: 'Leaf reasons can be selected for stop coding; rules and code defaults classify the intended kind of loss.' },
  { id: 'failures', phase: 'rules', title: sectionNameOf('/master-data/failure-dictionary'), capability: 'canManageMasterData', optional: true, page: sectionNameOf('/master-data/failure-dictionary'), to: () => '/master-data/failure-dictionary', action: 'Add the failure modes, mechanisms and causes the reliability team codes stops with, or import them.', verify: 'The equipment classes of the unit have the failure codes the team uses.' },
  { id: 'stop-policy', phase: 'rules', title: sectionNameOf('/master-data/stop-policy'), capability: 'canWriteOeePolicy', page: sectionNameOf('/master-data/stop-policy'), to: (s) => unitPath('/master-data/stop-policy', s), action: 'Record unit stop derivation, debounce, restart confirmation, duplicate/incident windows, micro-stop thresholds, trip codes and grade-change allowance.', verify: 'The settings in force apply to this unit and express the intended short-stop and planned-transition treatment.' },
  { id: 'impact', phase: 'rules', title: sectionNameOf('/master-data/unit-impact-rules'), capability: 'canWriteUnitImpactRules', optional: true, page: sectionNameOf('/master-data/unit-impact-rules'), to: (s) => unitPath('/master-data/unit-impact-rules', s), action: 'If equipment failures can stop, derate or have no production impact, configure the asset-class rules and any standby takeover.', verify: 'Applicable rules are approved. Skip this optional step only when no such rule or standby behavior is required.' },
  { id: 'standby', phase: 'rules', title: sectionNameOf('/master-data/standby-equipment'), capability: 'canWriteStandby', optional: true, page: sectionNameOf('/master-data/standby-equipment'), to: () => '/master-data/standby-equipment', action: 'Register standby equipment that takes over from a stopped asset, with its demand and test log.', verify: 'Every standby the impact rules name is registered. Skip this optional step when the unit has none.' },
  { id: 'calendar', phase: 'rules', title: 'Shift calendar and crews', capability: 'canViewAnalysis', page: sectionNameOf('/setup/calendars'), to: () => '/setup/calendars', action: 'Publish the site calendar first: its day start (a shift start) names the plant’s production day. Then add unit calendars only where a unit differs, with the same day start, and optional crews/rotations. Enter explicit reduced-holiday working windows, preview the schedule, then publish each version.', verify: 'Published shifts cover the intended production dates and show the correct scheduled hours and exclusions.' },
  { id: 'profiles', phase: 'rules', title: 'Profiles and production rates', capability: 'canViewAnalysis', page: sectionNameOf('/setup/profiles'), to: () => '/setup/profiles', action: 'Create the unit/product profile. Enter planning and sustained rates with the correct quantity unit, timebase and effective dates; approve each required version.', verify: 'The profile and both rate kinds are approved and cover the complete planned window. Saving a draft alone is not enough.' },
  { id: 'cadence', phase: 'rules', title: 'Loss accounting rules and PLA cadence', capability: 'canReadPlantSettings', page: sectionNameOf(LOSS_ACCOUNTING_RULES_PATH), to: () => LOSS_ACCOUNTING_RULES_PATH, action: 'Approve the loss accounting version and the plant rules (tolerance, deadlines, coverage gate, …). A unit whose gateway sends PLA records also needs an approved PLA cadence (per shift or per day) from the first day it reports; a computed unit needs none: it is accounted one period per shift.', verify: 'Loss accounting rules shows an approved version of every plant rule, and each reporting unit under PLA cadence with its grain and from-date approved.' },
  { id: 'finance', phase: 'rules', title: 'Valuation', capability: 'canViewAnalysis', page: sectionNameOf('/finance'), to: () => '/finance', action: 'Approve the valuation policy (USD), then add and approve the product margin or other valuation rates on the profile. Match their units and effective dates.', verify: 'The policy and the profile valuation rates cover the production window. A missing margin shows as not valued, never invented.', related: [{ label: 'Profile valuation rates', to: '/setup/profiles' }] },
  { id: 'rca-templates', phase: 'rules', title: sectionNameOf('/master-data/rca/templates'), capability: 'canReachRcaLibrary', optional: true, page: sectionNameOf('/master-data/rca/templates'), to: () => '/master-data/rca/templates', action: 'Review the investigation templates (logic trees) and add the ones the plant uses.', verify: 'The templates the RCA triggers start from are active.' },
  { id: 'rca-causes', phase: 'rules', title: sectionNameOf('/master-data/rca/causes'), capability: 'canReachRcaLibrary', optional: true, page: sectionNameOf('/master-data/rca/causes'), to: () => '/master-data/rca/causes', action: 'Review the cause library by category and add missing causes.', verify: 'Investigators can pick the plant’s usual causes.' },
  { id: 'rca-checklists', phase: 'rules', title: sectionNameOf('/master-data/rca/checklists'), capability: 'canReachRcaLibrary', optional: true, page: sectionNameOf('/master-data/rca/checklists'), to: () => '/master-data/rca/checklists', action: 'Add the checks that confirm a fix worked.', verify: 'Each common action type has a verification checklist.' },
  { id: 'connection', phase: 'connection', title: 'MQTT connection', capability: 'canReachIntegration', page: pageNameOf('/connectivity'), to: () => '/connectivity', action: 'Create or open the MQTT connection. Configure broker/TLS/credentials and the gateway topic prefix and units.', verify: 'The correct saved connection is active; Test connection proves broker access. Subscription counters show actual delivery, separately from accounting readiness.', related: [{ label: 'New connection', to: '/connectivity/connections/new' }] },
  { id: 'signals', phase: 'connection', title: 'State and output signals', capability: 'canReachIntegration', revisit: true, page: pageNameOf('/connectivity'), hint: 'Open the saved connection, then its Signals tab.', record: 'connection', to: (s) => (s.connectionId ? connectionPath(s.connectionId, 'signals') : '/connectivity'), action: 'Use New signal for state and output. Select this unit, semantic type, engineering unit, rate timebase or counter policy and validity. Measurement source keys equal the signal named in the message; state-format source keys equal the full topic.', verify: 'Signal binding matches actual packets at their event times. Rate units such as t/h use the matching hourly timebase and integrate to t.' },
  { id: 'state', phase: 'connection', title: sectionNameOf('/master-data/unit-state'), capability: 'canWriteStateMappings', page: sectionNameOf('/master-data/unit-state'), to: (s) => unitPath('/master-data/unit-state', s), action: 'Map the registered state signal tokens or numeric thresholds to physical states. Set heartbeat, expected interval, jitter and staleness for the actual feed.', verify: 'Coverage and timeline show running/stopped/unknown correctly. Bad or stale data remains unknown rather than becoming a stop.' },
  { id: 'authority', phase: 'connection', title: pageNameOf('/connectivity/source-authority'), capability: 'canReviewSourcePriority', page: pageNameOf('/connectivity/source-authority'), to: (s) => unitPath('/connectivity/source-authority', s), action: 'Propose the intended MQTT output source/signal and measurement boundary, then approve the source-priority version. Inspect the version in force.', verify: 'The approved priority names the MQTT gateway output for this unit. A connected broker alone does not make it the source.' },
  { id: 'telemetry', phase: 'validation', title: 'Validate real telemetry and derived events', capability: 'canReachIntegration', revisit: true, page: pageNameOf('/connectivity'), hint: 'Open the saved connection, then its Setup readiness, Signals and Quarantine tabs.', record: 'connection', recordHint: 'Its Signals and Quarantine tabs show the stored samples and the refused messages.', to: (s) => (s.connectionId ? connectionPath(s.connectionId, 'setup') : '/connectivity'), action: 'Validate a real packet without writes, inspect stored state coverage and preview derived stops/slowdowns. Use Signals to inspect stored output samples and quantity.', verify: 'Actual stored samples have usable quality, source times and coverage. A broker connection and a valid pasted packet do not prove a complete production period.' },
  { id: 'go-live', phase: 'validation', title: 'Go live', capability: 'canReachMasterData', doneWith: 'canMarkUnitLive', page: pageNameOf('/equipment-setup'), to: (s) => unitPath('/equipment-setup', s), action: 'Mark the unit live once every gate check passes. The Go live card below this phase lists the checks still missing or needing attention; Mark unit live stays disabled until none is left.', verify: 'The unit shows "Live since" with the date and time. A unit live before the go-live gate reads "Live before the go-live gate (checks not run)" and still lists its failing checks.' },
  { id: 'plan', phase: 'first-run', title: 'Production plan and generated periods', capability: 'canViewAnalysis', page: pageNameOf('/planning'), to: () => '/planning', action: 'Create the unit plan with scenario, time window, products and quantity/manual targets. Preview and generate periods, submit, then approve the plan version.', verify: 'The approved plan has generated periods for the expected shifts/products with resolved calendar, profile and rates.' },
  { id: 'events', phase: 'first-run', title: 'Code and verify the events', capability: 'canViewOperations', page: pageNameOf('/events'), to: () => '/events', action: 'Filter Event Hub to the selected unit and interval. Code derived stops with leaf reasons and failure detail; verify/validate coding as required. Add quality/disposition evidence where applicable.', verify: 'Events explain the actual occurrence without duplicating source/derived evidence. The period coding gate reports the remaining requirements.' },
  { id: 'period', phase: 'first-run', title: 'First period through approval and day certification', capability: 'canViewAnalysis', page: pageNameOf('/planning'), hint: 'Open the approved plan, then one of its generated periods.', record: 'plan', recordHint: 'Open one of its generated periods.', to: (s) => (s.planId ? `/planning/plans/${encodeURIComponent(s.planId)}` : '/planning'), action: 'Open the saved plan and one generated period. Recompute, inspect actuals provenance, both ledgers, loss candidates, residuals, valuation and coding gate. Save evidence/lines, submit and approve; certify the production day after every shift is ready.', verify: 'A completed calculation and approval history support the displayed results. A super administrator may perform every role personally; mandatory data/evidence/lifecycle checks still apply.' },
  { id: 'analysis', phase: 'analysis', title: 'Downtime and production-loss analysis', capability: 'canViewOperations', page: 'Downtime analysis', to: () => '/downtime', action: 'Select the same unit, dates and reporting scope in downtime analysis and production loss analysis (PLA). Review Pareto, timeline, MTBF/MTTR evidence, loss tree/waterfall and reconciled totals.', verify: 'Analytics use the intended scope, dates and ledger. Compare them with the approved period; use RCA or month close for the next operational stage.', related: [{ label: pageNameOf('/pla-analytics'), to: '/pla-analytics' }, { label: pageNameOf('/month-close'), to: '/month-close' }, { label: pageNameOf('/rca'), to: '/rca' }] },
];
export const setupStep = (id: string) => SETUP_STEPS.find((step) => step.id === id) ?? SETUP_STEPS[0];
/** The steps the guide lists (the "Next:"-only User management step left out), in order. */
export const GUIDE_STEPS: readonly SetupStep[] = SETUP_STEPS.filter((step) => !step.nextOnly);
export const stepsOfPhase = (phase: SetupPhaseId) => GUIDE_STEPS.filter((step) => step.phase === phase);

const noUnit: SetupSelection = { unitId: '' };

/** Whether choosing a unit at the top changes this step's link (it then opens that unit directly). */
export const linksToUnit = (step: SetupStep) => step.to({ unitId: 'unit' }) !== step.to(noUnit);

/**
 * Whether the user can open a page the guide links to (UI review 43.1): a master-data page asks its own page gate
 * (`MASTER_DATA_SECTIONS`, which also lets master-data administrators read every master-data page, QA L15); any other
 * page keeps the step's capability. Writing stays the page's decision.
 */
function canOpenPath(path: string, capability: CapabilityKey, capabilities: Capabilities): boolean {
  const section = masterDataSectionOf(path.split(/[?#]/)[0]);
  return section ? section.visible(capabilities) : capabilities[capability];
}

/** Whether the user can open a step's page: the guide follows the pages, it never decides who opens what (X-2). */
export function canOpenStep(step: SetupStep, capabilities: Capabilities): boolean {
  return canOpenPath(step.to(noUnit), step.capability, capabilities);
}

/** Whether the user can do the step: open its page and, when the step names one, hold its action's capability. */
export function canDoStep(step: SetupStep, capabilities: Capabilities): boolean {
  return canOpenStep(step, capabilities) && (!step.doneWith || capabilities[step.doneWith]);
}

/** The step's related links the user can open; the others are left out. */
export function openRelatedLinks(step: SetupStep, capabilities: Capabilities): ReadonlyArray<{ label: string; to: string }> {
  return (step.related ?? []).filter((link) => canOpenPath(link.to, step.capability, capabilities));
}

/** The step's hint for this selection: what is left on the linked record, or how to find it from the list page. */
export function stepHintOf(step: SetupStep, selection: SetupSelection): string | undefined {
  const linked = step.to(selection) !== step.to({ unitId: selection.unitId });
  return linked ? step.recordHint : step.hint;
}
