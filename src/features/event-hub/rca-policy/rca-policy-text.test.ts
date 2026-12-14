import { describe, expect, it } from 'vitest';
import { triggerRows } from './rca-policy-text';
import { methodRows, priorityRows, rootCauseEvidenceFacts, ruleRows } from './rule-rows';
import { DEMO_V2, FORMAT, HDPE_V2 } from './rca-policy-test-fixtures';

const row = (rows: ReturnType<typeof triggerRows>, key: string) => rows.find((entry) => entry.key === key);

describe('page 32: trigger rows (rulings 5, 6)', () => {
  it('one row per trigger, named as its recommendation is named, in plain words', () => {
    const rows = triggerRows(HDPE_V2, FORMAT, { money: true });
    expect(rows.map((entry) => entry.label)).toEqual([
      'Long unplanned stop',
      'Large lost quantity',
      'Same failure repeating',
      'Bad-actor trigger',
      'High valued loss',
      'Safety or critical consequence',
      'Critical assets',
      'When a trigger fires',
    ]);
    expect(row(rows, 'duration')?.value).toBe('An unplanned stop of 2 h or longer');
    expect(row(rows, 'quantity')?.value).toBe('Approved lost quantity of one stop from 1 % of the unit’s daily plan');
    expect(row(rows, 'repeat')?.value).toBe('3 incidents of the same asset and failure mode within 30 days');
    expect(row(rows, 'cumulative')?.value).toBe('8 h of same-mode unplanned downtime on one asset within 90 days');
    expect(row(rows, 'consequence')?.value).toBe('Always, on an event marked Safety or Critical');
    expect(row(rows, 'critical')?.value).toBe('Criticality critical: the stop, quantity and bad-actor limits × 0.5');
    expect(row(rows, 'auto')?.value).toBe('Recommend an investigation');
  });

  it('a switched-off rule reads "Off": duration 0, no quantity share, no cumulative limit, no money limit', () => {
    const off = { ...HDPE_V2, durationThresholdSeconds: 0, lostQuantityShareOfDailyPlan: null, cumulative: null, costThreshold: null, costCurrency: null };
    const rows = triggerRows(off, FORMAT, { money: true });
    for (const key of ['duration', 'quantity', 'cumulative', 'cost']) {
      expect(row(rows, key)).toMatchObject({ value: 'Off', short: 'Off', off: true });
    }
    expect(rows.map((entry) => entry.value).join(' ')).not.toMatch(/no (duration|lost-quantity|cumulative) trigger|no money limit/);
  });

  it('the money row only for roles that see money (no empty slot)', () => {
    expect(row(triggerRows(DEMO_V2, FORMAT, { money: false }), 'cost')).toBeUndefined();
    expect(row(triggerRows(DEMO_V2, FORMAT, { money: true }), 'cost')?.value).toBe('Approved value from 3,000 USD');
  });

  it('the bad-actor row has one name, the recommendations’ too: no second name to explain', () => {
    const badActor = row(triggerRows(HDPE_V2, FORMAT, { money: true }), 'cumulative');
    expect(badActor?.label).toBe('Bad-actor trigger');
    expect(badActor).not.toHaveProperty('sub');
  });

  it('the critical row lists every criticality', () => {
    expect(row(triggerRows(DEMO_V2, FORMAT, { money: true }), 'critical')?.value).toBe('Criticality critical, high: the stop, quantity and bad-actor limits × 0.5');
  });

  it('short values for the history lines', () => {
    const rows = triggerRows(DEMO_V2, FORMAT, { money: true });
    expect(rows.slice(0, 5).map((entry) => entry.short)).toEqual(['2 h', '1 % of the daily plan', '3 in 30 days', '8 h in 90 days', 'from 3,000 USD']);
  });
});

describe('page 32: investigation rule rows (ruling 7, Ask 2)', () => {
  it('effectiveness, FMEA, 5-Why and methods, one row each, with the three values that were hidden', () => {
    const rows = ruleRows(HDPE_V2);
    expect(rows.map((entry) => entry.label)).toEqual(['Effectiveness', 'FMEA', '5-Why', 'Methods by consequence', 'Root cause without evidence']);
    expect(rows[0].lines).toEqual([
      'Baseline 90 days before the action · at least 600 run hours after · 50 % fewer same-mode incidents per run hour · a verdict needs 95 % state-data coverage · review after 90 days',
      'Any repeat is not effective for: Major',
    ]);
    expect(rows[1].lines).toEqual(['RPN · an action from RPN 100 or severity 9+']);
    expect(rows[2].lines).toEqual(['5 levels as guidance, at least 1 · evidence on every level · not accepted alone: operator error, human error, operator mistake']);
  });

  it('P03 D12: the root-cause evidence rule is one row, "blocks from <class>" or "advice only"; a version without it reads the default', () => {
    expect(ruleRows({ ...HDPE_V2, rootCauseEvidence: { blockFrom: 'major' } })[4].lines).toEqual(['Blocks from Major']);
    expect(rootCauseEvidenceFacts({ ...HDPE_V2, rootCauseEvidence: { blockFrom: null } })).toEqual([{ label: 'Root cause without evidence', value: 'Advice only' }]);
    expect(rootCauseEvidenceFacts({ ...HDPE_V2, rootCauseEvidence: undefined })).toEqual([{ label: 'Root cause without evidence', value: 'Blocks from Significant' }]);
  });

  it('no zero-repeat class: no line for it', () => {
    const none = { ...HDPE_V2, effectiveness: { ...HDPE_V2.effectiveness, zeroRepeatClasses: [] } };
    expect(ruleRows(none)[0].lines).toHaveLength(1);
  });

  it('methods: groups joined "A + (B or C)", a single-method group without brackets, a single group without brackets', () => {
    const rows = methodRows(HDPE_V2);
    expect(rows.map((entry) => entry.label)).toEqual(['Minor', 'Significant', 'Major', 'Critical']);
    expect(rows[0]).toMatchObject({ methods: '5-Why or Fishbone or Logic tree or Fault tree or Change analysis', team: '0' });
    expect(rows[1]).toMatchObject({ methods: 'Timeline + (Fishbone or Logic tree) + (5-Why or Fault tree)', team: '2' });
    expect(rows.map((entry) => entry.methods).join(' ')).not.toMatch(/five_why|logic_tree|fault_tree/);
  });

  it('FMEA priority rules in stored order', () => {
    expect(priorityRows(HDPE_V2)).toEqual([
      { key: '0', priority: 'High', severity: '9', occurrence: '4', detection: '1' },
      { key: '1', priority: 'High', severity: '7', occurrence: '7', detection: '1' },
      { key: '2', priority: 'Medium', severity: '5', occurrence: '4', detection: '4' },
    ]);
  });
});
