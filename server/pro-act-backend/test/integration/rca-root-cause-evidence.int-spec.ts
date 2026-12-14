import { RCA_POLICY_DEFAULT } from '../../src/domain/rca/rca-policy';
import { ApiError } from './support/plan-world';
import { CaseBody, RcaWorld } from './support/rca-world';

interface Issue {
  code: string;
  causeIds?: string[];
}

interface ReadinessBody {
  investigation: { blockers: Issue[]; advice: Issue[] };
  rules: { rootCauseEvidenceBlockFrom?: string | null };
}

const EVIDENCE = {
  id: 'ev-trip-log',
  title: 'DCS trip log',
  type: 'log',
};

/**
 * P03 D12 (owner 14 Dec 2026) on real Postgres: a written root cause on a case with no evidence item is advice
 * below the policy class (`rootCauseEvidence.blockFrom`, default significant) and a blocker of the accept move
 * from that class up; one evidence item on the case clears it. The unit's CA7 tiers are empty, so only D12 and
 * the built-in depth matrix act.
 */
describe('RCA root cause not supported by evidence (P03 D12)', () => {
  const env = new RcaWorld();

  const readiness = async (id: string) =>
    (await env.get(`rcas/${id}/readiness`).expect(200)).body as ReadinessBody;
  const read = async (id: string) =>
    (await env.get(`rcas/${id}`).expect(200)).body as CaseBody;
  const codes = (issues: Issue[]) => issues.map((issue) => issue.code);
  const toAnalysis = async (id: string) =>
    env
      .http()
      .post(`/api/v2/rcas/${id}/transitions`)
      .set('Authorization', `Bearer ${env.admin}`)
      .set('If-Match', `"${(await read(id)).rowVersion}"`)
      .send({ to: 'Analysis' })
      .expect(200);
  const accept = async (id: string) =>
    env
      .http()
      .post(`/api/v2/rcas/${id}/transitions`)
      .set('Authorization', `Bearer ${env.admin}`)
      .set('If-Match', `"${(await read(id)).rowVersion}"`)
      .send({ to: 'Monitoring' });
  const openCase = async (title: string, consequenceClass: string) => {
    const { id } = await env.createCase({
      title,
      unitId: env.world.unitA1,
      status: 'In Progress',
      consequenceClass,
      rootCause: 'Seal flush plan not suited to the gas composition',
    });
    await toAnalysis(id);
    return id;
  };

  beforeAll(async () => {
    await env.start();
    const empty = { methodGroups: [], minTeamMembers: 0 };
    await env.unitRcaPolicy(env.world.unitA1, {
      ...RCA_POLICY_DEFAULT,
      investigation: {
        minor: empty,
        significant: empty,
        major: empty,
        critical: empty,
      },
    });
  });
  afterAll(() => env.stop());

  it('a minor case gets advice, never a blocker', async () => {
    const id = await openCase('Minor trip without evidence', 'minor');
    const body = await readiness(id);
    expect(body.rules.rootCauseEvidenceBlockFrom).toBe('significant');
    expect(codes(body.investigation.advice)).toContain(
      'ROOT_CAUSE_UNSUPPORTED',
    );
    expect(codes(body.investigation.blockers)).not.toContain(
      'ROOT_CAUSE_UNSUPPORTED',
    );
  });

  it('a significant case is refused acceptance until one evidence item is on the case', async () => {
    const id = await openCase(
      'Significant trip without evidence',
      'significant',
    );
    const before = await readiness(id);
    expect(codes(before.investigation.blockers)).toContain(
      'ROOT_CAUSE_UNSUPPORTED',
    );
    expect(codes(before.investigation.advice)).not.toContain(
      'ROOT_CAUSE_UNSUPPORTED',
    );

    const refused = await accept(id);
    expect(refused.status).toBe(422);
    expect((refused.body as ApiError).code).toBe('INVESTIGATION_BLOCKED');
    expect(
      (refused.body as { details: { blockers: string[] } }).details.blockers,
    ).toContain('ROOT_CAUSE_UNSUPPORTED');

    await env
      .patch(
        `rcas/${id}`,
        { evidence: [EVIDENCE] },
        `"${(await read(id)).rowVersion}"`,
      )
      .expect(200);
    const after = await readiness(id);
    expect(codes(after.investigation.blockers)).not.toContain(
      'ROOT_CAUSE_UNSUPPORTED',
    );
    expect(codes(after.investigation.advice)).not.toContain(
      'ROOT_CAUSE_UNSUPPORTED',
    );
  });
});
