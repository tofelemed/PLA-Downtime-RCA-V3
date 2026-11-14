import {
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { rateImportDecisionRefusal } from './rate-import-decision-rules';

const IMPORTER = 'user-reza';
const OTHER = 'user-maryam';
const waiting = { state: 'awaiting_approval', importedBy: IMPORTER };
const actor = (userId: string, isSuperAdmin = false) => ({
  userId,
  isSuperAdmin,
});

describe('rate import decisions (owner D24, page 53 Ask 53.2)', () => {
  it('the importer cannot approve their own import (403 SEPARATION_OF_DUTIES)', () => {
    const refusal = rateImportDecisionRefusal({
      job: waiting,
      actor: actor(IMPORTER),
      decision: 'approve',
    });
    expect(refusal).toBeInstanceOf(ForbiddenException);
    expect(refusal?.getResponse()).toMatchObject({
      code: 'SEPARATION_OF_DUTIES',
    });
  });

  it('nor return it', () => {
    expect(
      rateImportDecisionRefusal({
        job: waiting,
        actor: actor(IMPORTER),
        decision: 'return',
        reason: 'wrong file',
      }),
    ).toBeInstanceOf(ForbiddenException);
  });

  it('another manager approver may approve; a SuperAdmin importer may too', () => {
    expect(
      rateImportDecisionRefusal({
        job: waiting,
        actor: actor(OTHER),
        decision: 'approve',
      }),
    ).toBeNull();
    expect(
      rateImportDecisionRefusal({
        job: waiting,
        actor: actor(IMPORTER, true),
        decision: 'approve',
      }),
    ).toBeNull();
  });

  it('returning it needs a reason (422 REASON_REQUIRED)', () => {
    for (const reason of [undefined, '', '   ']) {
      const refusal = rateImportDecisionRefusal({
        job: waiting,
        actor: actor(OTHER),
        decision: 'return',
        reason,
      });
      expect(refusal).toBeInstanceOf(UnprocessableEntityException);
      expect(refusal?.getResponse()).toMatchObject({ code: 'REASON_REQUIRED' });
    }
    expect(
      rateImportDecisionRefusal({
        job: waiting,
        actor: actor(OTHER),
        decision: 'return',
        reason: 'Revision 3 has the wrong month',
      }),
    ).toBeNull();
  });

  it('only an import waiting for approval is decided (409 INVALID_TRANSITION)', () => {
    for (const state of ['queued', 'completed', 'failed', 'returned']) {
      const refusal = rateImportDecisionRefusal({
        job: { ...waiting, state },
        actor: actor(OTHER),
        decision: 'approve',
      });
      expect(refusal).toBeInstanceOf(ConflictException);
      expect(refusal?.getResponse()).toMatchObject({
        code: 'INVALID_TRANSITION',
      });
    }
  });
});
