import { describe, expect, it } from 'vitest';
import type { IngestionExceptionDetailView, IngestionJobView, JobAction, JobState } from '@/api/v2/types/integrations';
import { bindTargetOf, canReplayAfterDryRun, exceptionFacts, exceptionSummary, replayCounts, resolutionReducer } from './model/exception-flow';
import { allowedActions, jobAges, jobHealth } from './model/job-states';
import { changedRules, patchRule, previewBody } from './model/mapping-draft';
import { childPattern } from './model/mapping-form';
import { refusalOf } from './model/refusal';
import { isSourceSupported, PI_RETIRED_TEXT, sourceTypeText } from './model/source-types';
import { V2ApiError } from '@/api/v2/errors';

const NOW = Date.parse('2026-10-10T08:00:00Z');

const job = (patch: Partial<IngestionJobView> = {}): IngestionJobView => ({
  id: 'j1', connectionId: 'c1', scope: { mode: 'window' }, state: 'running', leaseOwner: 'w1', leaseExpiry: '2026-10-10T08:01:00Z',
  heartbeatAt: '2026-10-10T07:59:30Z', committedCursor: null, lastObservationAt: null, lastSuccessAt: null, retryCount: 0, lastError: null,
  cadence: { intervalSeconds: 60 }, nextRunAt: null, health: {}, rowVersion: 1, createdAt: '2026-10-10T07:00:00Z', updatedAt: null, ...patch,
});

describe('job state machine display (ING02)', () => {
  it('offers exactly the commands the server accepts in each state', () => {
    const server: Record<JobAction, JobState[]> = {
      start: ['created', 'stopped', 'failed'],
      pause: ['running', 'draining'],
      resume: ['paused'],
      drain: ['running'],
      stop: ['created', 'running', 'paused', 'draining', 'failed'],
    };
    const states: JobState[] = ['created', 'running', 'paused', 'draining', 'stopped', 'failed'];
    for (const state of states) {
      const expected = (Object.keys(server) as JobAction[]).filter((action) => server[action].includes(state)).sort();
      expect([...allowedActions(state)].sort()).toEqual(expected);
    }
  });

  it('health: failure codes and failed state are errors, retries warn, a lost lease warns, paused is idle', () => {
    expect(jobHealth(job({ state: 'failed', health: { auth_failed: 1 } }), NOW)).toEqual({ tone: 'error', labels: ['Authentication failed'] });
    expect(jobHealth(job({ health: { authz_failed: 1 } }), NOW).labels).toEqual(['Not authorized']);
    expect(jobHealth(job({ retryCount: 3 }), NOW)).toEqual({ tone: 'warning', labels: ['Retrying (3)'] });
    expect(jobHealth(job({ leaseExpiry: '2026-10-10T07:00:00Z' }), NOW).tone).toBe('warning');
    expect(jobHealth(job({ health: { accepted: 12 } }), NOW)).toEqual({ tone: 'ok', labels: ['Healthy'] });
    expect(jobHealth(job({ state: 'paused' }), NOW)).toEqual({ tone: 'idle', labels: ['Paused'] });
  });

  it('ages are signed: a source clock ahead of the server gives a negative age, not 0', () => {
    expect(jobAges(job({ lastObservationAt: '2026-10-10T08:05:00Z' }), NOW)).toEqual({ heartbeat: 30, observation: -300 });
    expect(jobAges(job({ heartbeatAt: null, lastObservationAt: '2026-10-10T07:58:00Z' }), NOW)).toEqual({ heartbeat: null, observation: 120 });
  });

});

describe('connections: supported sources and refusals', () => {
  it('only the MQTT gateway is configurable; a stored PI Web API row reads that it is no longer supported (P8 8.1a)', () => {
    expect(isSourceSupported('mqtt')).toBe(true);
    expect(isSourceSupported('pi_web_api')).toBe(false);
    expect(isSourceSupported('kafka')).toBe(false);
    expect(sourceTypeText('pi_web_api')).toBe(PI_RETIRED_TEXT);
    expect(PI_RETIRED_TEXT).toBe('PI Web API — no longer supported. Traverse Forge reads the MQTT gateway only.');
    expect(sourceTypeText('mqtt')).toBe('MQTT');
  });

  it('refusals: 403 is a role refusal, 412 stale, 502 a source failure with the adapter code', () => {
    const envelope = (code: string) => ({ code, message: code, correlationId: 'c', retryable: false });
    expect(refusalOf(new V2ApiError(403, envelope('FORBIDDEN_ROLE')))?.kind).toBe('role');
    expect(refusalOf(new V2ApiError(403, envelope('READ_ONLY_ROLE')))).toMatchObject({ kind: 'role', title: 'Your role in this plant is read-only' });
    expect(refusalOf(new V2ApiError(412, envelope('STALE_REVISION')))?.kind).toBe('stale');
    expect(refusalOf(new V2ApiError(502, envelope('PI_AUTH_FAILED')))).toMatchObject({ kind: 'source', code: 'PI_AUTH_FAILED' });
    expect(refusalOf(new V2ApiError(422, envelope('ADAPTER_UNAVAILABLE')))?.kind).toBe('unavailable');
  });
});

describe('quarantine resolution flow (ING05)', () => {
  const exception = (patch: Partial<IngestionExceptionDetailView>): IngestionExceptionDetailView => ({
    id: 'e1', connectionId: 'c1', sourceObjectId: 'EF-1', rawId: 'r1', errorCode: 'unknown_unit', detail: null, state: 'open', ownerId: null,
    firstSeen: null, lastSeen: null, occurrences: 1, resolution: null, replayRunId: null, rowVersion: 1, raw: null, ...patch,
  });

  it('binds the recorded source path, else the element id from the payload', () => {
    expect(bindTargetOf(exception({ detail: { sourcePath: '\\\\AF\\HDPE\\U1' } }))).toEqual({ matchKind: 'exact_path', matchValue: '\\\\AF\\HDPE\\U1' });
    const payload = { provenance: { rawPayload: { frame: { PrimaryReferencedElement: { WebId: 'EL-9' } } } } };
    const raw = { id: 'r1', receivedAt: null, messageId: null, outcome: null, payloadVisible: true, payload, payloadRef: null };
    expect(bindTargetOf(exception({ detail: { sourcePath: 'EF-1' }, raw }))).toEqual({ matchKind: 'exact_id', matchValue: 'EL-9' });
    expect(bindTargetOf(exception({}))).toBeNull();
  });

  it('shows what the source sent: record name, element path and the delivered token', () => {
    const payload = { provenance: { rawPayload: { frame: { Name: 'Extruder1 loss 10:00' } } } };
    const raw = { id: 'r1', receivedAt: null, messageId: null, outcome: null, payloadVisible: true, payload, payloadRef: null };
    const coded = exception({ errorCode: 'unknown_code', detail: { delivered: { Name: 'SCREEN-CHANGE', Value: 61 } }, raw });
    expect(exceptionFacts(coded)).toEqual([
      { label: 'Source record', value: 'Extruder1 loss 10:00' },
      { label: 'Delivered value', value: 'SCREEN-CHANGE' },
    ]);
    expect(exceptionSummary(exception({ detail: { sourcePath: '\\\\AF\\HDPE\\P1' } }))).toBe('\\\\AF\\HDPE\\P1');
    expect(exceptionSummary(exception({}))).toBe('—');
  });

  it('dry run first: a real replay is offered only after a completed dry run that found objects', () => {
    let state = resolutionReducer({ step: 'idle' }, { type: 'dry-run-started', runId: 'r1' });
    expect(state).toEqual({ step: 'dry-run', runId: 'r1' });
    state = resolutionReducer(state, { type: 'replay-started', runId: 'r2' });
    expect(state).toEqual({ step: 'replaying', runId: 'r2' });
    expect(resolutionReducer(state, { type: 'reset' })).toEqual({ step: 'idle' });
    expect(canReplayAfterDryRun({ state: 'running', dryRun: true, counts: { objects: 1 } })).toBe(false);
    expect(canReplayAfterDryRun({ state: 'completed', dryRun: true, counts: { objects: 0 } })).toBe(false);
    expect(canReplayAfterDryRun({ state: 'completed', dryRun: true, counts: { objects: 1 } })).toBe(true);
    expect(canReplayAfterDryRun({ state: 'completed', dryRun: false, counts: { objects: 1 } })).toBe(false);
    expect(replayCounts({ counts: { failed: 0, objects: 2, normalized: 2 } })).toEqual([['objects', 2], ['normalized', 2], ['failed', 0]]);
  });
});

describe('mapping preview draft (ING04, PI02)', () => {
  const effective = [
    { sourceAttr: 'Duration', targetField: 'suppliedDurationSeconds', type: 'duration' as const, unit: 'minutes' as const },
    { sourceAttr: 'Quantity', targetField: 'quantity', type: 'number' as const },
  ];

  it('sends only the changed rules; switching the unit to TimeSpan is one draft rule', () => {
    const draft = patchRule(effective, 'suppliedDurationSeconds', { unit: 'timespan' });
    expect(changedRules(effective, draft)).toEqual([{ ...effective[0], unit: 'timespan' }]);
    expect(changedRules(effective, effective)).toEqual([]);
    expect(patchRule(effective, 'suppliedDurationSeconds', { type: 'number' as never })[0]).not.toHaveProperty('unit');
    const sample = { sourceObjectId: 'EF', name: null, templateName: 'Production Loss', startTime: '2026-10-10T06:00:00.000Z', endTime: null, element: null, attributes: { Duration: '00:15:00' } };
    const body = previewBody({ sample, connectionId: 'c1', templateName: 'Production Loss', draft: changedRules(effective, draft) });
    expect(body).toEqual({ templateName: 'Production Loss', connectionId: 'c1', attributes: { Duration: '00:15:00' }, startTime: sample.startTime, fieldRules: [{ ...effective[0], unit: 'timespan' }] });
  });

  it('binds child elements with a pattern under the element path', () => {
    expect(childPattern('\\\\AF\\HDPE\\Line1\\Extruder1')).toBe('\\\\AF\\HDPE\\Line1\\Extruder1\\*');
    expect(childPattern('//AF/HDPE/Line1/')).toBe('//AF/HDPE/Line1\\*');
  });
});
