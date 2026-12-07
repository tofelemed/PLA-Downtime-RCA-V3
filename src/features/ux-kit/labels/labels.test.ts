import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as RoleSets from '@/features/auth/server-role-sets';
import { assertNoRawId, looksLikeRawId, resetNoRawIdWarnings } from './assert-no-raw-id';
import { humanize, labelOf } from './humanize';
import { policyLabel, policyRefsLabel, policyVersionsLabel } from './policy-labels';
import { ROLE_LABELS, roleLabel, roleListLabel } from './role-labels';
import { READINESS_LABELS } from './workflow-labels';
import { PHYSICAL_STATE_LABELS } from './event-labels';

const ROLE_MODEL = join(process.cwd(), 'server', 'pro-act-backend', 'src', 'auth', 'roles', 'role-model.ts');

function serverRoles(name: string): string[] {
  const text = readFileSync(ROLE_MODEL, 'utf8');
  const match = new RegExp(String.raw`export const ${name} = \[([^\]]*)\]`).exec(text);
  if (!match) throw new Error(`${name} not found in role-model.ts`);
  return [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

describe('humanize / labelOf', () => {
  it('turns tokens into sentence case and keeps acronyms', () => {
    expect(humanize('complete_inputs')).toBe('Complete inputs');
    expect(humanize('camelCaseKey')).toBe('Camel case key');
    expect(humanize('oee_policy')).toBe('OEE policy');
    expect(humanize('OEE')).toBe('OEE');
    expect(humanize('UOM_MIXED')).toBe('UOM mixed');
    expect(humanize('totalOEEValue')).toBe('Total OEE value');
    expect(humanize('assetId')).toBe('Asset ID');
    expect(humanize('planned-shutdown')).toBe('Planned shutdown');
    expect(humanize('')).toBe('');
  });

  it('labelOf uses the map, humanizes unknown values and never returns the raw token', () => {
    expect(labelOf(READINESS_LABELS, 'complete_inputs')).toBe('Inputs complete');
    expect(labelOf(PHYSICAL_STATE_LABELS, 'open')).toBe('Ongoing');
    expect(labelOf(READINESS_LABELS, 'brand_new_state')).toBe('Brand new state');
    expect(labelOf(READINESS_LABELS, null)).toBe('—');
    expect(labelOf(READINESS_LABELS, undefined, 'Not set')).toBe('Not set');
    expect(labelOf(READINESS_LABELS, 'toString')).toBe('To string');
  });
});

describe('role labels', () => {
  it('names every role of the server role model and of the mirrored role sets', () => {
    const mirrored = Object.values(RoleSets).filter(Array.isArray).flat() as string[];
    const roles = new Set([...serverRoles('LEGACY_ROLES'), ...serverRoles('SCOPE_ROLES'), ...mirrored]);
    expect(roles.size).toBeGreaterThanOrEqual(14);
    for (const role of roles) expect(Object.keys(ROLE_LABELS)).toContain(role);
  });

  it('shows plain names, never the token', () => {
    expect(roleLabel('TenantAdmin')).toBe('Plant administrator');
    expect(roleLabel('manager_approver')).toBe('Manager (approver)');
    expect(roleLabel('SuperAdmin')).toBe('Super administrator');
    expect(roleLabel('some_new_role')).toBe('Some new role');
    expect(roleLabel(null)).toBe('—');
    expect(roleListLabel(['Operator', 'operator', 'viewer'])).toBe('Operator, Viewer');
  });
});

describe('policy labels', () => {
  it('formats policy refs', () => {
    expect(policyLabel('oee_policy@1')).toBe('OEE policy v1');
    expect(policyLabel('reconciliation_tolerance@1')).toBe('Reconciliation tolerance v1');
    expect(policyLabel('valuation_basis')).toBe('Valuation basis');
    expect(policyLabel('shiny_rule@4')).toBe('Shiny rule v4');
    expect(policyVersionsLabel('oee_policy@3,loss_policy@2')).toBe('OEE policy v3 · Loss policy v2');
    expect(policyVersionsLabel(['valuation_basis@2'])).toBe('Valuation basis v2');
    expect(policyVersionsLabel('')).toBe('—');
    expect(policyRefsLabel([{ kind: 'oee_policy', version: 1 }, { kind: 'rca_policy', version: 2 }])).toBe('OEE policy v1 · RCA policy v2');
  });
});

describe('no raw ids', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resetNoRawIdWarnings();
  });

  it('recognises UUIDs, entity-prefixed UUIDs and hex id slices', () => {
    expect(looksLikeRawId('3f2a9c1b-1234-4abc-8def-0123456789ab')).toBe(true);
    expect(looksLikeRawId('loss_3f2a9c1b-1234-4abc-8def-0123456789ab')).toBe(true);
    expect(looksLikeRawId('by user d9800d1c')).toBe(true);
    expect(looksLikeRawId('d9800d1c')).toBe(true);
    expect(looksLikeRawId('Unit 100')).toBe(false);
    expect(looksLikeRawId('12345678')).toBe(false);
    expect(looksLikeRawId('Feedback received')).toBe(false);
    expect(looksLikeRawId('2026-10-09 06:00')).toBe(false);
  });

  it('warns once per (where, value) in development', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    assertNoRawId('d9800d1c', 'events table');
    assertNoRawId('d9800d1c', 'events table');
    assertNoRawId('Pump 3', 'events table');
    assertNoRawId(42, 'events table');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('[no-raw-id] events table renders an internal id');
    assertNoRawId('d9800d1c', 'plan grid');
    expect(warn).toHaveBeenCalledTimes(2);
  });
});

describe('accounting labels (Marun regression G3)', () => {
  it('names a loss basis and a segment method in words, never the raw key', async () => {
    const { lossBasisLabel, segmentMethodLabel } = await import('./accounting-labels');
    expect(lossBasisLabel('planning_rate')).toBe('Planning rate');
    expect(lossBasisLabel('new_basis')).toBe('New basis');
    expect(segmentMethodLabel('counter_delta/step:delta')).toBe('Counter difference, step interpolation, counted');
    expect(segmentMethodLabel('rate_integration/linear:gap')).toBe('Rate integration, linear interpolation, no data');
    expect(segmentMethodLabel('output_events')).toBe('Output events');
    expect(segmentMethodLabel('odd_engine/curve:blip')).toBe('Odd engine, curve, blip');
  });
});

describe('residual state tones and the glyph of a tone (page 6 ruling 8)', () => {
  it('gives every residual state the period grid badge tone: closed success, blocking danger, the rest neutral', async () => {
    const { RESIDUAL_STATE_TONES } = await import('./status-tones');
    const { RESIDUAL_LABELS } = await import('./workflow-labels');
    expect(Object.keys(RESIDUAL_STATE_TONES).sort()).toEqual(Object.keys(RESIDUAL_LABELS).sort());
    expect(RESIDUAL_STATE_TONES).toEqual({
      balanced: 'success', within_tolerance: 'success',
      unaccounted: 'danger', over_accounted: 'danger', conflict: 'danger',
      overproduction: 'neutral', not_computable: 'neutral',
    });
  });

  it('page 10: the five new tone maps cover their label maps; waiting is info, done success, closed neutral', async () => {
    const tones = await import('./status-tones');
    const labels = await import('./workflow-labels');
    const { DISPOSITION_STATE_LABELS } = await import('../disposition-labels');
    const { ADJUSTMENT_STATE_LABELS } = await import('@/features/plan-dashboard/model/actuals-labels');
    const { FLAG_LABELS } = await import('@/features/plan-dashboard/model/display');
    const keys = (map: object) => Object.keys(map).sort();
    expect(keys(tones.ADJUSTMENT_STATE_TONES)).toEqual(keys(ADJUSTMENT_STATE_LABELS));
    expect(keys(tones.DISPOSITION_STATE_TONES)).toEqual(keys(DISPOSITION_STATE_LABELS));
    expect(keys(tones.CHANGE_PROPOSAL_TONES)).toEqual(keys(labels.CHANGE_PROPOSAL_STATE_LABELS));
    expect(keys(tones.DAY_STATE_TONES)).toEqual(keys(labels.DAY_STATE_LABELS));
    for (const flag of keys(tones.SLICE_FLAG_TONES)) expect(FLAG_LABELS[flag], flag).toBeDefined();
    expect(tones.ADJUSTMENT_STATE_TONES).toEqual({ proposed: 'info', approved: 'success', rejected: 'neutral', superseded: 'neutral' });
    expect(tones.DISPOSITION_STATE_TONES).toEqual({ proposed: 'info', approved: 'success', rejected: 'neutral', superseded: 'neutral' });
    expect(tones.CHANGE_PROPOSAL_TONES).toEqual({ open: 'info', accepted: 'success', dismissed: 'neutral', superseded: 'neutral' });
    expect(tones.DAY_STATE_TONES).toEqual({ open: 'neutral', ready: 'info', certified: 'success' });
    expect(new Set(Object.values(tones.SLICE_FLAG_TONES))).toEqual(new Set(['warning']));
  });

  it('P4 4.7: the declared-day review kinds and period flags read as plain words', async () => {
    const { DISMISS_ONLY_REVIEW_KIND_LABELS } = await import('./event-labels');
    const { FLAG_LABELS } = await import('@/features/plan-dashboard/model/display');
    expect(DISMISS_ONLY_REVIEW_KIND_LABELS).toMatchObject({
      declared_grain_mismatch: "Does not fit the unit's PLA cadence",
      declared_unknown_shift: 'Shift not in the calendar',
      declared_date_window_mismatch: 'Window differs from the accounting period',
      production_date_mismatch: "Production date differs from the plant's",
    });
    expect(FLAG_LABELS.declared_actual_estimated).toBe('Actual estimated (weigher fault or substituted value)');
  });

  it('R-1 (page 18 Ask 3): priority is one neutral badge from Low to Critical; Closure review is warning', async () => {
    const { PRIORITY_TONES, RCA_CASE_STATUS_TONES } = await import('./status-tones');
    expect(PRIORITY_TONES).toEqual({ Critical: 'neutral', High: 'neutral', Medium: 'neutral', Low: 'neutral' });
    expect(RCA_CASE_STATUS_TONES['Closure Review']).toBe('warning');
    expect(RCA_CASE_STATUS_TONES).toMatchObject({ Draft: 'neutral', 'In Progress': 'info', Analysis: 'info', Monitoring: 'info', Closed: 'success' });
  });

  it('one glyph per tone, none for neutral', async () => {
    const { toneIcon } = await import('../status-tone');
    const { StatusIcon } = await import('@/lib/icons');
    expect(toneIcon('success')).toBe(StatusIcon.success);
    expect(toneIcon('warning')).toBe(StatusIcon.warning);
    expect(toneIcon('danger')).toBe(StatusIcon.error);
    expect(toneIcon('info')).toBe(StatusIcon.info);
    expect(toneIcon('neutral')).toBeUndefined();
  });
});
