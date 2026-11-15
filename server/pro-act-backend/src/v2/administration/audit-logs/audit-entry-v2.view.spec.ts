import { AuditLog } from '../../../audit-log/audit-log.entity';
import {
  auditSummaryParts,
  readableSummary,
  toAuditEntryView,
} from './audit-entry-v2.view';

const CASE = '6682720f-a318-4db8-a31b-c7578ffa90dd';
const CHILD = 'c23b515e-5000-4053-bb17-dab229837d58';

describe('audit entry view: each fact once (UI review 63.4–63.6)', () => {
  it('sends the record name and the rest of the summary as fields of their own (63.4)', () => {
    expect(
      auditSummaryParts(
        `UPDATE Task "UI review test task (page 28)" via API PATCH /api/v2/tasks/${CHILD}`,
      ),
    ).toEqual({
      message: 'Changed task · UI review test task (page 28)',
      recordName: 'UI review test task (page 28)',
      summaryRest: null,
    });
  });

  it('an id-only or unknown name gives no record name and nothing more to say', () => {
    expect(
      auditSummaryParts(
        `DELETE Unit "${CHILD}" via API DELETE /api/units/${CHILD}`,
      ),
    ).toEqual({ message: 'Deleted unit', recordName: null, summaryRest: null });
    expect(
      auditSummaryParts(
        'CREATE Exports "unknown" via API POST /api/v2/exports',
      ),
    ).toEqual({
      message: 'Created export',
      recordName: null,
      summaryRest: null,
    });
  });

  it('a free-text summary (a settings change, a client entry) stays whole as the rest', () => {
    const text =
      'Changed plant settings of Marun HDPE: week start monday → saturday';
    expect(auditSummaryParts(text)).toEqual({
      message: text,
      recordName: null,
      summaryRest: text,
    });
    expect(auditSummaryParts(null)).toEqual({
      message: null,
      recordName: null,
      summaryRest: null,
    });
  });

  it('reads record types made of an acronym and a word, never as a code name (63.5)', () => {
    expect(
      readableSummary(
        `CREATE RCAAction "Re-calibrate the knife pressure regulator" via API POST /api/v2/rca-actions`,
      ),
    ).toBe('Created RCA action · Re-calibrate the knife pressure regulator');
    expect(readableSummary('UPDATE RCARecommendation "Seal"')).toBe(
      'Changed RCA recommendation · Seal',
    );
    expect(readableSummary('UPDATE RCATemplate "5-Why"')).toBe(
      'Changed RCA template · 5-Why',
    );
    expect(readableSummary('UPDATE OEECode "A1"')).toBe(
      'Changed OEE code · A1',
    );
    expect(readableSummary('UPDATE DemandStatuses "October"')).toBe(
      'Changed demand status · October',
    );
    expect(readableSummary('CREATE RcaCauses "Worn knife"')).toBe(
      'Created RCA cause · Worn knife',
    );
  });

  it('a write under an investigation names what was added, with the added record’s name (63.6)', () => {
    expect(
      auditSummaryParts(
        `CREATE RCA "Re-calibrate the knife pressure regulator" via API POST /api/v2/rcas/${CASE}/actions [actions ${CHILD}]`,
      ),
    ).toEqual({
      message:
        'Added action to investigation · Re-calibrate the knife pressure regulator',
      recordName: null,
      summaryRest:
        'Added action to investigation · Re-calibrate the knife pressure regulator',
    });
    expect(
      readableSummary(
        `CREATE RCA "${CASE}" via API POST /api/v2/rcas/${CASE}/causes [causes ${CHILD}]`,
      ),
    ).toBe('Added cause to investigation');
    expect(
      readableSummary(
        `CREATE RCA "${CASE}" via API POST /api/v2/rcas/${CASE}/links [links]`,
      ),
    ).toBe('Added link to investigation');
    expect(
      readableSummary(
        `CREATE RCA "oil-sample.png" via API POST /api/v2/rcas/${CASE}/attachments [attachments ${CHILD}]`,
      ),
    ).toBe('Added attachment to investigation · oil-sample.png');
    expect(
      readableSummary(
        `UPDATE RCA "${CASE}" via API PUT /api/v2/rcas/${CASE}/analyses/five-why [analyses ${CHILD}]`,
      ),
    ).toBe('Changed analysis of investigation');
  });

  it('a state change keeps the investigation’s own name as the record name', () => {
    expect(
      auditSummaryParts(
        `CREATE RCA "Demo: Cutter knife breakage" via API POST /api/v2/rcas/${CASE}/transitions [transitions]`,
      ),
    ).toEqual({
      message: 'Changed state of investigation · Demo: Cutter knife breakage',
      recordName: 'Demo: Cutter knife breakage',
      summaryRest: 'Changed state of investigation',
    });
  });

  it('another write under a record keeps today’s words; the name is not the record’s, so the summary keeps it', () => {
    expect(
      auditSummaryParts(
        `CREATE Connections "Nightly backfill" via API POST /api/v2/connections/${CASE}/jobs [jobs ${CHILD}]`,
      ),
    ).toEqual({
      message: 'Created connection · Nightly backfill',
      recordName: null,
      summaryRest: 'Created connection · Nightly backfill',
    });
  });

  it('an action on a record names the action, not "Created" (63.6 follow-up)', () => {
    expect(
      auditSummaryParts(
        `CREATE ValuationRates "Rate 3" via API POST /api/v2/valuation-rates/${CASE}/approve [approve]`,
      ),
    ).toEqual({
      message: 'Approved valuation rate · Rate 3',
      recordName: 'Rate 3',
      summaryRest: 'Approved valuation rate',
    });
    // a route under the record's own collection names it whole: loss accounting → version
    expect(
      auditSummaryParts(
        `CREATE LossAccounting "Loss accounting · version 2" via API POST /api/v2/loss-accounting/versions/${CASE}/approve`,
      ),
    ).toEqual({
      message: 'Approved loss accounting version · Loss accounting · version 2',
      recordName: 'Loss accounting · version 2',
      summaryRest: 'Approved loss accounting version',
    });
    expect(
      readableSummary(
        `CREATE SourceAuthority "${CASE}" via API POST /api/v2/source-authority/versions/${CASE}/reject`,
      ),
    ).toBe('Rejected source authority version');
    expect(
      readableSummary(
        `CREATE ProductionPlans "March plan" via API POST /api/v2/production-plans/${CASE}/submit [submit]`,
      ),
    ).toBe('Submitted production plan · March plan');
    expect(
      readableSummary(
        `CREATE ProductionPlans "March plan" via API POST /api/v2/production-plans/${CASE}/return [return]`,
      ),
    ).toBe('Returned production plan · March plan');
    expect(
      readableSummary(
        `CREATE CalendarVersions "${CASE}" via API POST /api/v2/calendar-versions/${CASE}/publish [publish]`,
      ),
    ).toBe('Published calendar version');
    expect(
      readableSummary(
        `CREATE Products "PE 100" via API POST /api/v2/products/${CASE}/retire [retire]`,
      ),
    ).toBe('Retired product · PE 100');
  });

  it('an action that answers with another record keeps that record’s name in the summary', () => {
    expect(
      auditSummaryParts(
        `CREATE DemandStatuses "March" via API POST /api/v2/demand-statuses/${CASE}/approve [approve ${CHILD}]`,
      ),
    ).toEqual({
      message: 'Approved demand status · March',
      recordName: null,
      summaryRest: 'Approved demand status · March',
    });
  });

  it('a route word that is not an action, or a plain collection route, keeps today’s words', () => {
    expect(
      readableSummary(
        `CREATE ProductionPeriods "${CASE}" via API POST /api/v2/production-periods/${CASE}/recompute [recompute]`,
      ),
    ).toBe('Created production period');
    expect(
      readableSummary(
        'CREATE MonthCloses "October" via API POST /api/v2/month-closes',
      ),
    ).toBe('Created month close · October');
  });

  it('the entry view carries both fields; the stored details stay whole for the entry page', () => {
    const entry = {
      id: 'e1',
      timestamp: new Date('2026-11-12T08:08:00Z'),
      userId: 'u1',
      action: 'CREATE',
      entityType: 'RCA',
      entityId: CASE,
      details: JSON.stringify({
        userName: 'viktor.petrov@demo.acme.com',
        message: `CREATE RCA "Re-calibrate" via API POST /api/v2/rcas/${CASE}/actions [actions ${CHILD}]`,
      }),
    } as unknown as AuditLog;
    const view = toAuditEntryView(entry, new Map([['u1', 'Viktor Petrov']]));
    expect(view).toMatchObject({
      actorName: 'Viktor Petrov',
      message: 'Added action to investigation · Re-calibrate',
      recordName: null,
      summaryRest: 'Added action to investigation · Re-calibrate',
    });
    expect(view.details).toContain('[actions');
  });
});
