import { createElement } from 'react';
import { vi } from 'vitest';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { PlanVersionView, PlanView } from '@/api/v2/types/plans';
import { HighlightTarget } from '@/features/ux-kit/highlight-target';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { Page34Probe } from './page34-probe';
import { PlanPage } from './plans/plan-page';

/** Plan page fixtures (page 34): HDPE-TRAIN's plan as captured, the demo plan's two versions, and an open version 2. */
export const SLICE = { id: 'sl1', position: 0, productId: 'prod-a', profileId: null, campaignFrom: null, campaignTo: null, weight: null, target: null, stream: 'sequential', activeFrom: '2026-10-17T02:30:00.000Z', activeTo: '2026-10-18T02:30:00.000Z' };

export function version(over: Partial<PlanVersionView> = {}): PlanVersionView {
  return {
    id: 'v1', planId: 'p1', version: 1, scenarioId: 's1', unitId: 'u1', validFrom: '2026-10-17T02:30:00.000Z', validTo: '2026-10-18T02:30:00.000Z',
    basis: 'quantity', headerTarget: '672', targetSource: 'generated', distribution: 'scheduled_capacity', approvalState: 'approved',
    createdBy: 'leila', approvedBy: 'reza', approvedAt: '2026-10-18T12:30:00.000Z', selfDecided: false, supersedesVersionId: null, calendarVersionId: null,
    changeReason: null, manualTargets: null, periodsGeneratedAt: '2026-10-18T12:10:00.000Z', generationWarnings: [], generationError: null,
    slices: [SLICE] as PlanVersionView['slices'], rowVersion: 3, createdAt: '2026-10-16T05:42:00.000Z', updatedAt: '2026-10-18T12:30:00.000Z',
    ...over,
  } as PlanVersionView;
}

export const V1 = version();
/** an open version 2 of the HDPE-TRAIN plan (periods not generated) */
export const V2_DRAFT = version({ id: 'v2', version: 2, approvalState: 'draft', approvedBy: null, approvedAt: null, periodsGeneratedAt: null, createdAt: '2026-10-20T05:00:00.000Z' });

export function plan(current: PlanVersionView, over: Partial<PlanView> = {}): PlanView {
  return { id: 'p1', name: 'Extruder1 HD5502 — 17 Oct 2026', scenarioId: 's1', currentVersion: current.version, legacyId: null, recurrence: null, dataEntryFrequency: null, status: null, review: null, version: current, ...over };
}

export interface World {
  plan: PlanView;
  versions: PlanVersionView[];
  planStatus?: number;
}

export const NAMES = [{ id: 'leila', name: 'Leila', isActive: true }, { id: 'reza', name: 'Reza', isActive: true }];

function planReply(world: World, call: V2Call): Response | undefined {
  const path = call.url.pathname.replace(/^\/api\/v2/, '');
  const id = world.plan.id;
  if (path === '/production-plans') return jsonResponse(200, listPage([world.plan]));
  if (path === `/production-plans/${id}`) return world.planStatus ? jsonResponse(world.planStatus, { code: 'NOT_FOUND', message: 'x', correlationId: 'c' }) : jsonResponse(200, world.plan);
  if (path === `/production-plans/${id}/versions`) return jsonResponse(200, listPage([...world.versions].sort((a, b) => b.version - a.version)));
  const one = new RegExp(`^/production-plans/${id}/versions/(\\d+)$`).exec(path);
  if (one) return jsonResponse(200, world.versions.find((v) => v.version === Number(one[1])));
  return undefined;
}

/** Stubs the reads of the plan page; `extra` answers anything else first (e.g. a preview). */
export function stubPlanWorld(world: World, extra?: (call: V2Call) => Response | undefined): V2Call[] {
  return stubV2Fetch((call) => {
    const own = extra?.(call);
    if (own) return own;
    const path = call.url.pathname;
    if (path.endsWith('/users/directory')) return jsonResponse(200, listPage(NAMES));
    if (path.endsWith('/units')) return jsonResponse(200, listPage([{ id: 'u1', name: 'HDPE Extruder 1' }]));
    if (path.endsWith('/products')) return jsonResponse(200, listPage([{ id: 'prod-a', code: 'HD5502', name: 'HDPE grade A', uom: 't', isActive: true }]));
    if (path.endsWith('/profiles')) return jsonResponse(200, listPage([{ id: 'pr1', unitId: 'u1', productId: 'prod-a', quantityUom: 't' }]));
    if (path.endsWith('/plan-scenarios')) return jsonResponse(200, listPage([{ id: 's1', name: 'Baseline', description: null, isAccountingBaseline: true, rowVersion: 1, createdAt: '2026-01-01T00:00:00Z' }]));
    return planReply(world, call);
  });
}

/** The plan page at `entry`, with the app's highlight target and the address probe. */
export function openPlanPage(entry = '/planning/plans/p1') {
  const routes = createElement(
    Routes,
    null,
    createElement(Route, { path: '/planning/plans/:planId', element: createElement(PlanPage) }),
    createElement(Route, { path: '*', element: createElement('p', null, 'elsewhere') }),
  );
  const router = createElement(MemoryRouter, { initialEntries: [entry] }, routes, createElement(HighlightTarget), createElement(Page34Probe));
  return render(createElement(QueryClientProvider, { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }, router));
}

export const narrow = () => vi.stubGlobal('matchMedia', (query: string) => ({ matches: !query.includes('min-width'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
