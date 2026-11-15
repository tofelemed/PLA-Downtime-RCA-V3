import { RequestContext } from '../../common/context/request-context';
import { SourceStatusMapping } from '../../periods/entities/source-status-mapping.entity';
import { SourceStatusMappingsService } from '../../periods/source-status-mappings.service';
import { SourceStatusMappingsV2Controller } from './source-status-mappings-v2.controller';

const context = {
  tenantId: 't1',
  isSuperAdmin: true,
  scopes: [],
} as unknown as RequestContext;

const draft = {
  id: 'm2',
  tenantId: 't1',
  sourceSystem: 'demo-lims',
  version: 2,
  state: 'draft',
  statuses: [{ status: 'AUTHORIZED', released: true }],
  effectiveFrom: new Date('2026-11-30T20:30:00Z'),
  effectiveTo: null,
  createdBy: 'diego',
  createdAt: new Date('2026-11-15T05:12:00Z'),
  approvedBy: null,
  approvedAt: null,
  notes: null,
  retiredBy: null,
  retiredAt: null,
  retirementReason: null,
} as unknown as SourceStatusMapping;

/** UI review 57.5: a version says when it was drafted, as page 58 does ("who and when", X-4). */
describe('SourceStatusMappingsV2Controller views', () => {
  it('carries createdAt beside createdBy on each listed version', async () => {
    const service = {
      list: jest.fn().mockResolvedValue({
        items: [draft],
        inForceIds: new Set<string>(),
        names: new Map([['diego', 'Diego Herrera']]),
      }),
    } as unknown as SourceStatusMappingsService;
    const controller = new SourceStatusMappingsV2Controller(service);
    const { items } = await controller.list(context, {});
    expect(items[0]).toMatchObject({
      createdBy: 'diego',
      createdByName: 'Diego Herrera',
      createdAt: '2026-11-15T05:12:00.000Z',
    });
  });

  it('carries createdAt on a decided version too', async () => {
    const service = {
      approve: jest.fn().mockResolvedValue({
        ...draft,
        state: 'approved',
        approvedBy: 'sara',
        approvedAt: new Date('2026-11-15T07:54:00Z'),
      }),
    } as unknown as SourceStatusMappingsService;
    const controller = new SourceStatusMappingsV2Controller(service);
    const view = await controller.approve(context, 'm2');
    expect(view.createdAt).toBe('2026-11-15T05:12:00.000Z');
    expect(view.approvedAt).toBe('2026-11-15T07:54:00.000Z');
  });
});
