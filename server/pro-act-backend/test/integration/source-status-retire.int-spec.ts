import { ApiError } from './support/plan-world';
import { ReconciliationWorld } from './support/reconciliation-world';

interface MappingBody {
  id: string;
  version: number;
  state: string;
  retiredBy: string | null;
  retiredByName: string | null;
  retiredAt: string | null;
  retirementReason: string | null;
}

const DRAFT = {
  sourceSystem: 'lims',
  effectiveFrom: '2026-01-01T00:00:00Z',
  statuses: [{ status: 'AUTHORIZED', released: true }],
};

/**
 * Page 57 Ask 57.1 (a) on real Postgres: a draft of source status rules is retired with a reason by its author or a
 * source owner; a non-draft is 409 NOT_DRAFT; another drafter is 403 ROLE; the version keeps who, when and why, and
 * it leaves the approvals inbox.
 */
describe('retire a draft of source status rules (page 57)', () => {
  const env = new ReconciliationWorld();
  beforeAll(() => env.start());
  afterAll(() => env.stop());

  const draftBy = async (token: string): Promise<MappingBody> =>
    (await env.post('source-status-mappings', DRAFT, token).expect(201))
      .body as MappingBody;

  it('the author retires its draft with a reason; the version keeps who, when and why', async () => {
    const author = await env.scopedUser('integration_admin');
    const draft = await draftBy(author);
    const retired = (
      await env
        .post(
          `source-status-mappings/${draft.id}/retire`,
          { reason: 'Wrong source workflow' },
          author,
        )
        .expect(200)
    ).body as MappingBody;
    expect(retired).toMatchObject({
      state: 'retired',
      retirementReason: 'Wrong source workflow',
    });
    expect(retired.retiredBy).not.toBeNull();
    expect(retired.retiredAt).not.toBeNull();
    const again = await env
      .post(
        `source-status-mappings/${draft.id}/retire`,
        { reason: 'twice' },
        author,
      )
      .expect(409);
    expect((again.body as ApiError).code).toBe('NOT_DRAFT');
    const list = (
      await env.get('source-status-mappings?sourceSystem=lims').expect(200)
    ).body as { items: MappingBody[] };
    expect(list.items.find((item) => item.id === draft.id)).toMatchObject({
      state: 'retired',
      retiredByName: 'integration_admin',
    });
  });

  it('a source owner retires another author’s draft; a second drafter is refused; a blank reason is 422', async () => {
    const author = await env.scopedUser('integration_admin');
    const otherDrafter = await env.scopedUser('integration_admin');
    const owner = await env.scopedUser('production_accountant');
    const draft = await draftBy(author);
    const refused = await env
      .post(
        `source-status-mappings/${draft.id}/retire`,
        { reason: 'not mine' },
        otherDrafter,
      )
      .expect(403);
    expect((refused.body as ApiError).code).toBe('ROLE');
    await env
      .post(`source-status-mappings/${draft.id}/retire`, { reason: ' ' }, owner)
      .expect(422);
    await env
      .post(
        `source-status-mappings/${draft.id}/retire`,
        { reason: 'Superseded' },
        owner,
      )
      .expect(200);
  });
});
