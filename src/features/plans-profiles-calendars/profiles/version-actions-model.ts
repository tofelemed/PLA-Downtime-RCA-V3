import type { VersionResource } from '@/api/v2/queries/profile-commands';

/** The record a version action names ("rate version", "flow route"). */
export const VERSION_NOUN: Readonly<Record<VersionResource, string>> = {
  profiles: 'profile version',
  rates: 'rate version',
  'valuation-rates': 'valuation rate',
  'transition-standards': 'transition standard',
  'unit-streams': 'stream version',
  'flow-routes': 'flow route',
  'unit-impact-rules': 'unit impact rule',
};

/** "Rate version approved", "Unit impact rule retired" (the toast of a transition). */
export function transitionToast(resource: VersionResource, action: 'approve' | 'retire'): string {
  const noun = VERSION_NOUN[resource];
  return `${noun.charAt(0).toUpperCase()}${noun.slice(1)} ${action === 'approve' ? 'approved' : 'retired'}`;
}

/** The confirmation's title (page 53 ruling 10): "Approve rate version 3?", or "Approve this rate version?" without the number. */
export function approveTitle(resource: VersionResource, version?: number): string {
  return version === undefined ? `Approve this ${VERSION_NOUN[resource]}?` : `Approve ${VERSION_NOUN[resource]} ${version}?`;
}

/** What approving does, said in the confirmation (page 53 ruling 10); valuation rates also revalue (pla-sme C2). */
export function approveEffect(resource: VersionResource): string {
  const base = 'New plans and calculations from its start use this version.';
  if (resource !== 'valuation-rates') return base;
  return `${base} Approving queues a revaluation of the periods it covers; approved periods get a change proposal, never an overwrite.`;
}

/** The supersede choice inside the confirmation, worded as on exchange rates (page 53 ruling 19). */
export const SUPERSEDE_IN_DIALOG = "End the approved version it overlaps at this version's start";

/** The supersede choice beside a plain Approve (callers without the confirmation). */
export const SUPERSEDE_BESIDE = 'Supersede the approved predecessor';

/** The lead of the warning in the retire confirmation of the version in force (UI review 53.3). */
export const IN_FORCE_LEAD = 'This is the version in force:';

/**
 * What retiring the version in force leaves behind (UI review 53.3, pla-sme invariant 19): read after
 * `IN_FORCE_LEAD`. `detail` names the rate kind ("Sustained") or the valuation basis ("Contribution margin").
 */
export function retireInForceNote(resource: 'profiles' | 'rates' | 'valuation-rates', detail?: string): string {
  if (resource === 'profiles') return 'until another is approved, new plans and calculations of this unit and product have no profile.';
  if (resource === 'rates') return `until another is approved, new plans and calculations of this profile have no ${(detail ?? '').toLowerCase()} rate.`;
  return `until another is approved, new calculations leave losses of this profile unvalued on this basis (${detail ?? 'this basis'}).`;
}
