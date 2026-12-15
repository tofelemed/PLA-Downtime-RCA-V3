import { test, expect } from '@playwright/test';
import {
  apiLogin,
  call,
  command,
  createEventViaUi,
  day,
  DEMO_PLANT,
  ensureUnit,
  loadState,
  MINUTE,
  newSuffix,
  openCase,
  openHub,
  openStop,
  PREFIX,
  REL_USERS,
  saveState,
  stopCard,
  uiLogin,
  waitForRecommendation,
  type RelSession,
} from './support/reliability-world';
import { showCurrentStops } from './support/event-hub-ui';
import { MANAGERS } from './support/manager-users';
import { acceptInvestigation, ensureCauseCode, finishActions, prepareInvestigation } from './support/rca-workflow';
import { addAction, addEvidence, linkByReference, requestClosure, startFromEvent } from './support/rca-ui';

/**
 * RELIABILITY ENGINEER persona — the RCA case journeys of plan 3.9 (RCA01–03) on the v2 Event Hub and
 * `/rca` of Demo Plant, as the `reliability_engineer` users of docs/DEMO_PERSONAS.md:
 * 1. Viktor records a 130 min unplanned stop (past the D17 2 h threshold) in the Event Hub, sees the policy's RCA badge, creates a case
 *    from it with the evidence preview; the repeated link is idempotent (one case).
 * 2. Viktor fills the nested content (recommendations, evidence, logic tree, root cause), reloads, links a
 *    second event from the case.
 * 7. Amara sees Viktor's case, adds her own action; the audit trail names both users (read by a manager
 *    approver: GET /audit-logs is for admins and approvers only).
 * 3. Viktor adds an action with a server-counted baseline, verifies it and requests closure; Jonas (a
 *    manager approver independent of the investigation) approves it → the event shows "RCA completed".
 * 4. Sebastian reads the outcome in USD only (owner decision 9): the figures are the server's (GET), nothing is converted.
 * Data left behind: unit "P-REL-<suffix>", its two stops, case "P-REL-case-<suffix>" with actions.
 */
const suffix = newSuffix();
let caseTitle = `${PREFIX}case-${suffix}`;
let viktor: RelSession;
let world = { unitId: '', unitName: '', stopId: '', secondStopId: '', caseId: '' };

test.describe.configure({ timeout: 240_000 });

/** A `--grep` re-run of the later journeys continues the world the state file recorded. */
function resume(): void {
  if (world.caseId) return;
  const state = loadState();
  if (!state) throw new Error('no case yet: run J1 first');
  world = { unitId: state.unitId, unitName: state.unitName, stopId: state.stopId, secondStopId: state.secondStopId, caseId: state.caseId };
  caseTitle = state.caseTitle;
}

/** The case's claimed avoided loss in USD as the server sums it (0 when nothing is claimed yet). */
async function usdClaimed(token: string, caseId: string): Promise<number> {
  const outcome = await call<{ claimedAvoided: Array<{ currency: string; amount: string }> }>(token, 'GET', `/v2/rcas/${caseId}/outcome`);
  expect(outcome.status).toBe(200);
  return Number(outcome.body.claimedAvoided.find((claim) => claim.currency === 'USD')?.amount ?? '0');
}

/** A USD amount as the outcome prints it, for display comparison only ("2,500", whole dollars). */
const usdFigure = (amount: number) => amount.toLocaleString('en-US', { maximumFractionDigits: 0 });

test.describe('Reliability engineer — RCA case journeys (RCA01–03)', () => {
  test.describe.configure({ mode: 'serial' });
  test.beforeAll(async () => {
    viktor = await apiLogin(REL_USERS.viktor);
    expect(viktor.tenantId).toBe(DEMO_PLANT);
  });

  test('J1 RCA01 (viktor): 130 min stop recorded in the Event Hub → RCA badge → create case with evidence preview; repeat is idempotent', async ({ page }) => {
    world = { ...world, ...(await ensureUnit(viktor, suffix)) };
    await uiLogin(page, REL_USERS.viktor);
    await openHub(page, world.unitName);
    world.stopId = await createEventViaUi(page, {
      unitName: world.unitName,
      startIso: new Date(Date.now() - 130 * MINUTE).toISOString(),
      scheduleClass: 'unplanned',
      description: `${PREFIX}stop-${suffix}`,
    });
    const recommendation = await waitForRecommendation(viktor.token, world.stopId);
    expect(recommendation).toMatchObject({ trigger: 'duration', provisional: true, state: 'open' });
    const before = await call<{ items: unknown[] }>(viktor.token, 'GET', `/v2/rcas?q=${encodeURIComponent(caseTitle)}`);
    expect(before.body.items).toHaveLength(0); // recommend-only policy: no case opened by automation

    await showCurrentStops(page);

    await expect(stopCard(page, world.stopId)).toBeVisible();
    await openStop(page, world.stopId);
    await page.getByTestId('event-rca-open').click(); // the Investigation dialog (owner 13 Dec 2026)
    const panel = page.getByTestId('event-rca-panel');
    await expect(panel.getByTestId('rca-recommendations')).toContainText('Long unplanned stop · RCA policy v');
    await expect(panel.getByTestId('rca-recommendations')).toContainText('provisional');
    await page.screenshot({ path: test.info().outputPath('j1-rca-badge.png'), fullPage: true });
    await panel.getByTestId('open-link-rca').click();
    // "Create / link RCA" opens Start investigation (/rca/new?eventId=, a step form): evidence preview, new or existing case
    await startFromEvent(page, caseTitle, `${PREFIX}reason: long unplanned stop, policy recommendation accepted`);
    await expect(page).toHaveURL(/\/rca\/[0-9a-f-]{36}$/);
    await openHub(page, world.unitName);
    await openStop(page, world.stopId);
    await expect(page.getByTestId('event-detail').getByText('Investigation linked', { exact: true }).first()).toBeVisible();
    await page.getByTestId('event-rca-open').click(); // the Investigation dialog (owner 13 Dec 2026)
    await expect(page.getByTestId('event-rca-panel').getByTestId('rca-recommendations')).toHaveCount(0);

    const found = await call<{ items: Array<{ id: string }> }>(viktor.token, 'GET', `/v2/rcas?q=${encodeURIComponent(caseTitle)}`);
    expect(found.body.items).toHaveLength(1);
    world.caseId = found.body.items[0].id;
    const again = await command<{ created: boolean }>(viktor.token, `/v2/production-events/${world.stopId}/rca-link`, { rcaId: world.caseId });
    expect(again.status).toBe(200);
    expect(again.body.created).toBe(false);
    const still = await call<{ items: unknown[] }>(viktor.token, 'GET', `/v2/rcas?q=${encodeURIComponent(caseTitle)}`);
    expect(still.body.items).toHaveLength(1);
    const links = await call<Array<{ linkType: string; targetId: string }>>(viktor.token, 'GET', `/v2/rcas/${world.caseId}/links`);
    expect(links.body.filter((link) => link.linkType === 'event' && link.targetId === world.stopId)).toHaveLength(1);
    saveState({ suffix, ...world, caseTitle, closed: false });
  });

  test('J2 (viktor): nested content saves and survives a reload; a second event is linked from the case', async ({ page }) => {
    resume();
    await uiLogin(page, REL_USERS.viktor);
    await openCase(page, world.caseId);
    await page.getByTestId('edit-definition').click();
    await page.locator('#edit-description').fill(`${PREFIX}problem: pump P-101 tripped repeatedly after the coupling change`);
    await page.locator('#edit-root-cause').fill('Coupling misalignment');
    await page.getByTestId('save-case').click();
    await expect(page.getByTestId('definition-saved')).toHaveText('Saved');
    // recommendations, evidence and the logic tree have their own sub-pages of the case
    await page.goto(`/rca/${world.caseId}/actions/recommendations/new`);
    await page.locator('#rec-title').fill('Realign the coupling');
    await page.locator('#rec-description').fill('Laser alignment after every seal change');
    await page.getByTestId('save-recommendation').click();
    await expect(page.getByTestId('rec')).toContainText('Realign the coupling');
    await addEvidence(page, world.caseId, 'Vibration trend', 'P101.VIB');
    await page.goto(`/rca/${world.caseId}/analysis/logic-tree`);
    await page.getByTestId('add-root-node').click();
    await page.locator('#node-label').fill('Pump trips');
    await page.getByTestId('save-node').click();
    await expect(page.getByTestId('logic-tree')).toContainText('Pump trips');
    await page.getByRole('button', { name: 'Add a node below Pump trips' }).click();
    await page.locator('#node-label').fill('High vibration');
    await page.getByTestId('save-node').click();
    await expect(page.getByTestId('logic-tree')).toContainText('High vibration');

    await openCase(page, world.caseId, 'actions');
    await expect(page.getByTestId('rec')).toContainText('Realign the coupling');
    await page.getByTestId('tab-evidence').click();
    await expect(page.getByTestId('evidence-list')).toContainText('Vibration trend');
    await page.getByTestId('tab-analysis').click();
    await page.getByTestId('tool-logic-tree').click();
    await expect(page.getByTestId('logic-tree')).toContainText('High vibration');
    await openCase(page, world.caseId); // a method's page is a sub page without the tabs
    await page.getByTestId('edit-definition').click();
    await expect(page.locator('#edit-root-cause')).toHaveValue('Coupling misalignment');
    await page.getByTestId('cancel-definition').click(); // nothing changed: back to Overview
    const saved = await call<{ rootCause: string; recommendations: unknown[]; evidence: unknown[]; logicTree: Array<{ parentId: string | null }> }>(
      viktor.token,
      'GET',
      `/v2/rcas/${world.caseId}`,
    );
    expect(saved.body.rootCause).toBe('Coupling misalignment');
    expect(saved.body.recommendations).toHaveLength(1);
    expect(saved.body.evidence).toHaveLength(1);
    expect(saved.body.logicTree.filter((node) => node.parentId !== null)).toHaveLength(1);

    const second = await command<{ id: string }>(viktor.token, '/v2/production-events', {
      unitId: world.unitId,
      physicalType: 'downtime',
      scheduleClass: 'unplanned',
      startTime: new Date(Date.now() - 180 * MINUTE).toISOString(),
      endTime: new Date(Date.now() - 160 * MINUTE).toISOString(),
      description: `${PREFIX}stop2-${suffix}`,
    });
    expect(second.status, JSON.stringify(second.body)).toBe(201);
    world.secondStopId = second.body.id;
    // linked records moved to Evidence › Linked records (owner P03 D8); a row opens its evidence package in a dialog
    await page.getByTestId('tab-evidence').click();
    await linkByReference(page, 'event', world.secondStopId);
    const linkRows = page.getByTestId('links-card').getByRole('row', { name: /^Open the evidence package of / });
    await expect(linkRows).toHaveCount(2);
    await linkRows.last().click();
    await expect(page.getByTestId('link-package-dialog').getByTestId('evidence-package')).toContainText('Approved impact');
    const links = await call<Array<{ linkType: string; targetId: string }>>(viktor.token, 'GET', `/v2/rcas/${world.caseId}/links`);
    expect(links.body.map((link) => link.targetId).sort()).toEqual([world.stopId, world.secondStopId].sort());
    const event = await call<{ states: { rca: string } }>(viktor.token, 'GET', `/v2/production-events/${world.secondStopId}`);
    expect(event.body.states.rca).toBe('linked');
    saveState({ suffix, ...world, caseTitle, closed: false });
  });

  test('J7 (amara): a second reliability engineer sees the case and adds her own action', async ({ page }) => {
    resume();
    const amara = await apiLogin(REL_USERS.amara);
    await uiLogin(page, REL_USERS.amara);
    await page.goto('/rca');
    await expect(page.getByTestId('rca-v2')).toBeVisible({ timeout: 60_000 });
    await page.getByLabel('Search investigation titles').fill(caseTitle);
    // the row opens the case from its title cell (the trigger cell holds its own event link)
    await page.getByTestId('case-list').getByRole('row', { name: `Open investigation ${caseTitle}` }).getByRole('cell').first().click();
    await expect(page).toHaveURL(/\/rca\/[0-9a-f-]{36}/);
    await expect(page.getByRole('combobox', { name: 'Investigation' })).toHaveAttribute('placeholder', caseTitle);
    await page.getByTestId('tab-actions').click();
    await expect(page.getByTestId('rec')).toContainText('Realign the coupling');
    // Add action presets no owner (owner P03 D11): she names herself
    await addAction(page, { title: `${PREFIX}action-amara-${suffix}`, ownerId: amara.userId, due: day(14) });
    // the actions are a table (owner P03 D9): the row keeps the status select
    await openCase(page, world.caseId, 'actions');
    const row = page.getByTestId('actions-card').getByRole('row', { name: `Open action ${PREFIX}action-amara-${suffix}` });
    await expect(row).toBeVisible();
    await expect(row.getByTestId('verification-status')).toHaveText('Not planned');
    await row.getByLabel(`Status of ${PREFIX}action-amara-${suffix}`).selectOption('in_progress');
    await expect(row.getByLabel(`Status of ${PREFIX}action-amara-${suffix}`)).toHaveValue('in_progress');

    const actions = await call<Array<{ title: string; ownerId: string | null; status: string }>>(amara.token, 'GET', `/v2/rcas/${world.caseId}/actions`);
    const hers = actions.body.find((action) => action.title === `${PREFIX}action-amara-${suffix}`);
    expect(hers).toMatchObject({ ownerId: amara.userId, status: 'in_progress' });
    // the trail is read by a manager approver of the plant (a reliability engineer gets 403 FORBIDDEN_ROLE)
    const jonas = await apiLogin(MANAGERS.jonas.email);
    const byUser = await call<Array<{ entityType: string; action: string }>>(jonas.token, 'GET', `/audit-logs?userId=${amara.userId}&limit=20`);
    expect(byUser.body.some((row) => row.action === 'CREATE' && row.entityType === 'RCA')).toBe(true);
  });

  test('J3 RCA03 (viktor, jonas): action verified against its baseline, claims in USD, closure approved by jonas → event shows RCA completed', async ({ page, browser }) => {
    resume();
    if (!viktor) viktor = await apiLogin(REL_USERS.viktor);
    // a retry adds its actions to the same case: the claimed total is asserted as the claim before this attempt + 2,500
    const claimedBefore = await usdClaimed(viktor.token, world.caseId);
    await uiLogin(page, REL_USERS.viktor);
    await openCase(page, world.caseId, 'actions');
    const realign = `Realign coupling ${suffix}.${test.info().retry}`; // unique per attempt: a retry adds to the same case
    const seal = `Replace seal kit ${suffix}.${test.info().retry}`;
    // CA3: the baseline is counted by the server from history; no value is typed. The claim is in USD (owner decision 9)
    await addAction(page, { title: realign, windowStart: day(-20), windowEnd: day(-5), baseline: 'recurrences', claim: '1000' });
    // the action's own page (owner P03 D9): Verify now in its header, the verdict on the Effectiveness card
    const effectiveness = page.getByTestId('action-effectiveness');
    await expect(effectiveness.getByTestId('verification-status')).toHaveText('Due');
    await page.getByTestId('verify-action').click();
    await expect(effectiveness.getByTestId('verification-status')).toHaveText('Verdict recorded');
    await expect(effectiveness.getByTestId('action-realized')).toBeVisible();
    // once evaluated the badge names the verdict (a new unit has too few run hours for one)
    await expect(effectiveness.getByTestId('verdict-badge')).toHaveText(/Effective|Not effective|Not enough evidence yet/);
    await expect(effectiveness.getByTestId('action-baseline')).toContainText('counted from history');

    await openCase(page, world.caseId, 'actions');
    await addAction(page, { title: seal, claim: '1500' });
    await expect(page.getByTestId('action-plan')).toContainText(/1,500\s*USD/);

    await openCase(page, world.caseId, 'outcome'); // the outcome is on Overview (owner P03 D8)
    await expect(page.getByTestId('outcome-claimed')).toContainText(usdFigure(claimedBefore + 2500));
    await expect(page.getByTestId('outcome-claimed')).not.toContainText('IRR');
    await expect(page.getByTestId('outcome-realized')).toContainText(realign);
    await expect(page.getByTestId('outcome-panel')).toContainText('Approved historical loss');

    // CA1 / CA4: the investigation is accepted and the actions finished with evidence by someone other
    // than their owner (viktor owns "realign": jonas marks it done); the rest are cancelled
    const jonas = await apiLogin(MANAGERS.jonas.email);
    await prepareInvestigation(viktor.token, world.caseId, 'Coupling misalignment');
    // item 7: a coded root cause (typed cause linked to the plant's cause catalogue) before closure
    await ensureCauseCode(viktor.token, jonas.token);
    await openCase(page, world.caseId, 'analysis');
    const typed = await call<Array<{ kind: string; causeCodeId: string | null }>>(viktor.token, 'GET', `/v2/rcas/${world.caseId}/causes`);
    if (!typed.body.some((cause) => cause.kind === 'root' && cause.causeCodeId)) {
      // the causes are a table; Add cause opens the cause dialog (owner P03 §8 item 24)
      await page.getByTestId('add-cause').click();
      const dialog = page.getByTestId('cause-dialog');
      await dialog.getByLabel('Kind').selectOption('root');
      await dialog.getByLabel('Cause code').selectOption({ index: 1 });
      await dialog.getByLabel(/^Statement/).fill('Coupling misalignment after the seal change');
      await dialog.getByTestId('save-cause').click();
      await expect(page.getByTestId('causes-panel')).toContainText('Coupling misalignment after the seal change');
    }
    await finishActions(viktor.token, jonas.token, world.caseId);
    await acceptInvestigation(viktor.token, world.caseId);
    await page.reload();
    // the workflow moves are header buttons (owner P03 D6); the request asks the residual risk in its dialog
    await requestClosure(page, 'Coupling alignment checked at every PM');
    // viktor investigated, so he is not independent: the approval is offered greyed with the reason (R4)
    await expect(page.getByTestId('workflow-move-closed')).toBeDisabled();

    const managerContext = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    const manager = await managerContext.newPage();
    await uiLogin(manager, MANAGERS.jonas.email);
    await openCase(manager, world.caseId);
    await manager.getByTestId('workflow-move-closed').click();
    await manager.getByTestId('workflow-dialog-closed').getByTestId('workflow-confirm-closed').click();
    await expect(manager.getByTestId('case-status')).toHaveText('Closed');
    await managerContext.close();
    const event = await call<{ states: { rca: string } }>(viktor.token, 'GET', `/v2/production-events/${world.stopId}`);
    expect(event.body.states.rca).toBe('completed');

    await openHub(page, world.unitName);
    await openStop(page, world.stopId);
    const detail = page.getByTestId('event-detail');
    await expect(detail.getByText('Investigation completed', { exact: true }).first()).toBeVisible();
    await page.getByTestId('event-rca-open').click(); // the Investigation dialog (owner 13 Dec 2026)
    await expect(page.getByTestId('event-rca-panel')).toBeVisible();
    await expect(page.getByTestId('rca-recommendations')).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath('j3-event-rca-completed.png'), fullPage: true });
    saveState({ suffix, ...world, caseTitle, closed: true });
  });

  test('J4 (sebastian): approved impact and claimed avoided loss are in USD only and equal the GET figures', async ({ page }) => {
    resume();
    const sebastian = await apiLogin(REL_USERS.sebastian);
    const outcome = await call<{ claimedAvoided: Array<{ currency: string; amount: string; actions: number }>; approvedHistoricalLoss: { lines: number } }>(
      sebastian.token,
      'GET',
      `/v2/rcas/${world.caseId}/outcome`,
    );
    expect(outcome.status).toBe(200);
    // the server's decimal, formatted by the browser for display only (amount and currency are adjacent spans)
    const money = (amount: string) => {
      const text = Number(amount).toLocaleString('en-US', { maximumFractionDigits: 0 });
      return new RegExp(`${text.replace(/[.,]/g, '\\$&')}\\s*USD`);
    };
    expect(outcome.body.claimedAvoided.map((claim) => claim.currency)).toEqual(['USD']);
    const [usd] = outcome.body.claimedAvoided;

    const conversions: string[] = [];
    page.on('request', (request) => {
      // API calls only: a bundle file name may contain "fx" by chance (rca-labels-kFxgskiy.js)
      const path = new URL(request.url()).pathname;
      if (path.includes('/api/') && /convert|fx|exchange/i.test(path)) conversions.push(request.url());
    });
    await uiLogin(page, REL_USERS.sebastian);
    await openCase(page, world.caseId, 'outcome');
    const claimed = page.getByTestId('outcome-claimed');
    await expect(claimed).toContainText(money(usd.amount));
    await expect(claimed).not.toContainText('IRR');
    await expect(claimed).toContainText(`(${usd.actions} ${usd.actions === 1 ? 'action' : 'actions'})`);
    const approved = page.getByTestId('outcome-panel').locator('section').first();
    if (outcome.body.approvedHistoricalLoss.lines === 0) await expect(approved.getByTestId('approved-impact-none')).toBeVisible();

    expect(conversions, 'the browser asked no conversion endpoint').toEqual([]);
    await page.screenshot({ path: test.info().outputPath('j4-outcome-currency.png'), fullPage: true });
  });
});

/** Read-only check on the case above; outside the serial group so its retry does not replay the journeys. */
test.describe('Reliability engineer — audit trail of the shared case', () => {
  test('J7b: the audit trail of the case names both engineers', async () => {
    resume();
    if (!viktor) viktor = await apiLogin(REL_USERS.viktor);
    const amara = await apiLogin(REL_USERS.amara);
    // read by a manager approver of the plant: GET /audit-logs refuses a reliability engineer (FORBIDDEN_ROLE)
    const jonas = await apiLogin(MANAGERS.jonas.email);
    const audit = await call<Array<{ userId: string; action: string; entityId: string }>>(jonas.token, 'GET', `/audit-logs?entityType=RCA&entityId=${world.caseId}&limit=100`);
    expect(audit.status).toBe(200);
    const users = new Set(audit.body.map((row) => row.userId));
    expect(users.has(viktor.userId), 'viktor edited and closed the case').toBe(true);
    // POST /v2/rcas/{caseId}/actions is attributed to the parent case (entityType RCA, entityId = case id;
    // the action's id goes to the details), so the case's own trail shows who added an action
    expect(users.has(amara.userId), 'amara added an action to the case').toBe(true);
  });
});
