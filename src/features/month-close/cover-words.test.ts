import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NO_COVER_TEXT, NO_PLAN_TEXT } from './components/no-plan-notice';
import { COVER_PHRASE } from './model/close-blockers';

const source = (file: string) => readFileSync(join(process.cwd(), 'src', 'features', file), 'utf8');

/**
 * The notes and helps of the figures that count a period as the month close does (owner D31: covered by an approved
 * plan or a declared run). Under D31 they count declared periods, so "No approved plan covers this period" no longer
 * says what they leave out.
 */
const CLOSE_RULE_WORDS = [
  'downtime-analysis/components/summary-note.tsx',
  'downtime-analysis/model/summary-help.ts',
  'downtime-analysis/model/reliability-help.ts',
  'downtime-analysis/model/comparison-help.ts',
  'rca/bad-actors/bad-actor-model.ts',
  'rca/bad-actors/bad-actor-help.ts',
  'pla-analytics/reports/production-report.tsx',
  'pla-analytics/reports/report-help.ts',
  'pla-analytics/components/oee-group-table.tsx',
  'pla-analytics/model/oee-row-note.ts',
  'pla-analytics/tabs/oee-policy-card.tsx',
  'pla-analytics/model/oee-help.ts',
  'pla-analytics/model/oee-trend-help.ts',
];

// Fix round 9 (fix round 7 follow-up, owner D31): one coverage phrase with the month close
describe('the coverage words of the figures that read the month close’s rule (fix round 9)', () => {
  it('say "approved plan or declared target", as the month close does', () => {
    expect(NO_COVER_TEXT).toBe('No approved plan or declared target covers this period');
    expect(NO_COVER_TEXT).toContain(COVER_PHRASE.replace(/^an /, ''));
  });

  it.each(CLOSE_RULE_WORDS)('%s never names the plan alone', (file) => {
    const text = source(file);
    expect(text).not.toMatch(/no approved plan covers/i);
    expect(text).not.toContain('NO_PLAN_TEXT');
    expect(text).toMatch(/NO_COVER_TEXT|approved plan or declared target/);
  });

  it('the plan-only words stay where the rule is the plan alone (period pages, events, reconciliation)', () => {
    expect(NO_PLAN_TEXT).toBe('No approved plan covers this period');
  });
});
