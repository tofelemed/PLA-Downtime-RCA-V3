import { describe, expect, it } from 'vitest';
import type { KpiAggregateView } from '@/api/v2/types/reports';
import { approvedEmptyText, reportEmptyText, sharedReasonLine, sharedUnavailableReason, unavailableReason } from './kpi-unavailable';

const kpi = (patch: Partial<KpiAggregateView>): KpiAggregateView => ({
  metric: 'oee', numerator: '0', denominator: '0', value: null, unit: 'ratio', quality: 'unavailable', reason: 'no_scheduled_time', rows: 1, missing: 0, ...patch,
});

describe('unavailable KPI reasons', () => {
  it('says why a tile has no value, and nothing when it has one', () => {
    expect(unavailableReason(kpi({}))).toBe('No scheduled time');
    expect(unavailableReason(undefined)).toBe('No calculated periods');
    expect(unavailableReason(kpi({ value: '0.875', quality: 'ok', reason: null }))).toBeNull();
  });

  it('the reconciled PLA OEE of a declared unit says the declared basis keeps the capacity figures out, not that data is missing (fix wave 9)', () => {
    expect(unavailableReason(kpi({ metric: 'reconciled_oee', reason: 'declared_basis' }))).toBe('The declared basis keeps the capacity figures out');
  });

  it('says a reason once for the group only when every tile shares it', () => {
    expect(sharedUnavailableReason([kpi({}), kpi({ metric: 'availability' }), kpi({ metric: 'quality' })])).toBe('No scheduled time');
    expect(sharedUnavailableReason([kpi({}), kpi({ reason: 'no_output' })])).toBeNull();
    expect(sharedUnavailableReason([kpi({}), kpi({ value: '0.5', reason: null })])).toBeNull();
    expect(sharedUnavailableReason([kpi({})])).toBeNull();
  });

  it('an empty approved-only card says no period is approved yet when the response left periods out (page 39 ruling 10)', () => {
    const quality = (missingCount: number, provisionalCount = 0) => ({ dataQuality: { missingCount, provisionalCount } });
    expect(approvedEmptyText(quality(180), 'No downtime in this window.')).toBe('No approved period in this window yet.');
    expect(approvedEmptyText(quality(0, 4), 'No downtime in this window.')).toBe('No approved period in this window yet.');
    expect(approvedEmptyText(quality(0), 'No downtime in this window.')).toBe('No downtime in this window.');
    expect(approvedEmptyText(undefined, 'No downtime in this window.')).toBe('No downtime in this window.');
  });

  it('approved only, calculated drafts left out: "No approved period", never "No calculated periods" (UI review 39.3 / 40.4)', () => {
    expect(unavailableReason(kpi({ reason: 'no_approved_periods' }))).toBe('No approved period');
    expect(sharedUnavailableReason([kpi({ reason: 'no_approved_periods' }), kpi({ metric: 'availability', reason: 'no_approved_periods' })])).toBe('No approved period');
  });

  it('the shared line is left out when the incomplete note already names the periods left out (UI review 39.3)', () => {
    expect(sharedReasonLine('No approved period')).toBeNull();
    expect(sharedReasonLine('No scheduled time')).toBe('No scheduled time');
    expect(sharedReasonLine(null)).toBeNull();
  });

  it('a Reports card: "No approved period on these dates yet." only with Approved only and periods left out (UI review 40.3)', () => {
    const quality = (missingCount: number) => ({ dataQuality: { missingCount, provisionalCount: 0 } });
    expect(reportEmptyText(true, quality(180), 'No loss lines on these dates.')).toBe('No approved period on these dates yet.');
    expect(reportEmptyText(true, quality(0), 'No loss lines on these dates.')).toBe('No loss lines on these dates.');
    expect(reportEmptyText(false, quality(180), 'No loss lines on these dates.')).toBe('No loss lines on these dates.');
  });

  it('a calculated period without product slices reads as having no approved plan (QA_SHELL #20)', () => {
    expect(unavailableReason(kpi({ reason: 'no_slices' }))).toBe('No approved plan covers these periods');
    expect(sharedUnavailableReason([kpi({ reason: 'no_slices' }), kpi({ metric: 'availability', reason: 'no_slices' })])).toBe('No approved plan covers these periods');
  });
});
