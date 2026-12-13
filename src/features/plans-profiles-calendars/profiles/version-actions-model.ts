import type { VersionResource } from '@/api/v2/queries/profile-commands';
import type { CarriedRateView } from '@/api/v2/types/profiles';
import { labelOf, RATE_KIND_LABELS, VALUATION_BASIS_LABELS } from '@/features/ux-kit/labels';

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

const carriedOf = (saved: unknown): CarriedRateView[] =>
  typeof saved === 'object' && saved !== null && Array.isArray((saved as { carriedRates?: unknown }).carriedRates)
    ? (saved as { carriedRates: CarriedRateView[] }).carriedRates
    : [];

const lower = (text: string) => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;

/** "planning rate" for a rate kind, "contribution margin" for a valuation basis. */
function carriedLabel(kind: string): string {
  if (kind in RATE_KIND_LABELS) return `${lower(labelOf(RATE_KIND_LABELS, kind))} rate`;
  return lower(labelOf(VALUATION_BASIS_LABELS, kind));
}

/**
 * The approve toast; a superseding profile version adds the kinds the server carried over (7.3a, P07): rates
 * first, then valuation bases, each alphabetically — "Carried over: planning rate, sustained rate, contribution margin".
 */
export function approvedToast(resource: VersionResource, saved: unknown): string {
  const base = transitionToast(resource, 'approve');
  const kinds = carriedOf(saved).map((c) => c.kind);
  if (kinds.length === 0) return base;
  const isRate = (kind: string) => kind in RATE_KIND_LABELS;
  const ordered = [...kinds.filter(isRate).sort(), ...kinds.filter((k) => !isRate(k)).sort()];
  return `${base}. Carried over: ${ordered.map(carriedLabel).join(', ')}`;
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

/** The supersede choice inside the confirmation (page 53 ruling 19). */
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

/** the rate kinds a profile version needs one of before it is approved (B6; the server refuses PROFILE_WITHOUT_RATES) */
const NEEDED_RATE_KINDS = new Set(['planning', 'sustained']);

/** true when no planning or sustained rate of the version is drafted or approved (retired ones do not count) */
export function lacksPlanningOrSustainedRate(rates: ReadonlyArray<{ rateKind: string; state: string }>): boolean {
  return !rates.some((rate) => NEEDED_RATE_KINDS.has(rate.rateKind) && rate.state !== 'retired');
}

/** the approval dialog's warning on a version without rates (supersede may still carry its predecessor's) */
export const NO_RATE_WARNING =
  'This version has no planning or sustained rate. Approval is refused unless the supersede choice carries rates over from the version it replaces: add a rate in the Rates card first.';
