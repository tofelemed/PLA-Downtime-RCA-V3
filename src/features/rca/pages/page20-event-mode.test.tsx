import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { CLOSED_CASE, LOSS_EVIDENCE, NOW, ONGOING_EVIDENCE, OPEN_CASE } from './page20-fixtures';
import { renderNewCase, stubNewCase } from './page20-render';
import { tooWide } from './page18-test-render';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const EVENT = '/rca/new?eventId=e1';

const header = () => screen.getByRole('heading', { level: 1, name: 'Start investigation' }).closest('header') as HTMLElement;
const stepNames = () => [...screen.getByRole('list', { name: 'Steps' }).querySelectorAll('button')].map((button) => button.textContent?.replace(/^\d+/, ''));
const title = () => screen.getByLabelText(/^Title/) as HTMLInputElement;
const problem = () => screen.getByLabelText('Problem statement') as HTMLTextAreaElement;
const next = () => fireEvent.click(screen.getByTestId('start-steps-next'));
const labels = () => screen.findByTestId('event-labels');
const chooseExisting = () => fireEvent.click(screen.getByLabelText('Add to an existing investigation'));
const pending = () => new Promise<Response>(() => undefined);
const linkBody = (calls: ReturnType<typeof stubNewCase>) => calls.find((call) => call.method === 'POST' && call.url.pathname.endsWith('/rca-link'))?.body;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  actAs('reliability_engineer');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('P03 D10: "<event> › Start investigation", step 1 Starting point', () => {
  it('the event is the parent of the title; the steps are Starting point · Problem · Scope · Review', async () => {
    stubNewCase();
    renderNewCase([EVENT]);
    await labels();
    expect(within(header()).getByTestId('page-parent')).toHaveTextContent('Stop · 17 Oct 08:00–10:45');
    expect(within(header()).getByTestId('page-parent')).toHaveAttribute('href', '/events/e1');
    expect(stepNames()).toEqual(['Starting point', 'Problem', 'Scope', 'Review']);
  });

  it('the event as labels: kind and short times, unit, asset, duration', async () => {
    stubNewCase();
    renderNewCase([EVENT]);
    const row = await labels();
    expect(within(row).getByTestId('event-header-time')).toHaveTextContent('Stop · 17 Oct 08:00–10:45');
    expect(row).toHaveTextContent('HDPE Extruder 1');
    expect(row).toHaveTextContent('EXT1-Main');
    expect(row).toHaveTextContent('2 h 45 min');
    expect(within(row).getByTestId('event-header-time')).not.toHaveTextContent('2026');
  });

  it('an ongoing stop reads "– ongoing" and "Ongoing"', async () => {
    stubNewCase({ evidence: ONGOING_EVIDENCE });
    renderNewCase([EVENT]);
    const row = await labels();
    expect(within(row).getByTestId('event-header-time')).toHaveTextContent('Stop · 12 Nov 07:27 – ongoing');
    expect(row).toHaveTextContent('Ongoing');
  });

  it('while the package loads a labelled skeleton; when it fails, "Event not available" and the evidence card holds Retry', async () => {
    stubNewCase({ evidence: 'fail' });
    renderNewCase([EVENT]);
    expect(screen.getByRole('status', { name: 'Loading the event' })).toBeInTheDocument();
    expect(await screen.findByText('Event not available')).toBeInTheDocument();
    const evidence = screen.getByRole('region', { name: 'Evidence package' });
    expect(within(evidence).getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('the evidence package and similar past investigations, without "?"', async () => {
    const calls = stubNewCase();
    renderNewCase([EVENT]);
    const evidence = screen.getByRole('region', { name: 'Evidence package' });
    expect(await within(evidence).findByText('17 Oct 07:00–11:45 (12 signals)')).toBeInTheDocument();
    const similar = screen.getByRole('region', { name: 'Similar past investigations' });
    expect(await within(similar).findByRole('link', { name: 'Gear pump bearing failure, Line 2' })).toHaveAttribute('href', '/rca-knowledge-base/k1');
    expect(calls.some((call) => call.url.pathname === '/api/v2/rca-knowledge/similar')).toBe(true);
    expect(screen.queryByRole('button', { name: /^About this card/ })).toBeNull();
  });

  it('empty similar list: says that none was found', async () => {
    stubNewCase({ similar: [] });
    renderNewCase([EVENT]);
    const similar = screen.getByRole('region', { name: 'Similar past investigations' });
    expect(await within(similar).findByText('No similar past investigation found.')).toBeInTheDocument();
  });

  it('D4: the open investigations of the event\'s reason; a row chooses it and switches to "Add to existing"', async () => {
    const calls = stubNewCase({ cases: [OPEN_CASE] });
    renderNewCase([EVENT]);
    const open = await screen.findByRole('region', { name: 'Open on the same reason' });
    const reasonQuery = calls.find((call) => call.url.pathname.endsWith('/rcas') && call.url.searchParams.get('reasonCodeId') === 'r1');
    expect(reasonQuery?.url.searchParams.get('open')).toBe('true');
    fireEvent.click(await within(open).findByText('Pelletiser cutter vibration'));
    expect(screen.getByLabelText('Add to an existing investigation')).toBeChecked();
    expect(stepNames()).toEqual(['Starting point', 'Find', 'Link note', 'Review']);
  });

  it('phone: no element is set wider than a 390 px screen', async () => {
    stubNewCase({ evidence: LOSS_EVIDENCE });
    const { container } = renderNewCase([EVENT]);
    await labels();
    expect(tooWide(container)).toEqual([]);
  });
});

describe('P03 D10: a new investigation from the event', () => {
  it('Problem is prefilled from the event, the stored title keeping the year; the link note sits there too', async () => {
    stubNewCase();
    renderNewCase([EVENT]);
    await labels();
    next();
    await waitFor(() => expect(title().value).toBe('HDPE Extruder 1 · Gearbox failure · 17 Oct 2026 08:00'));
    expect(problem().value).toBe('Stop on HDPE Extruder 1, EXT1-Main from 17 Oct 2026 08:00 to 17 Oct 2026 10:45, 2 h 45 min. Reason recorded: Gearbox failure.');
    expect(screen.getByRole('textbox', { name: 'Why this link' })).toHaveAttribute('id', 'link-reason');
  });

  it('a production loss is named by its kind in the labels and the prefills', async () => {
    stubNewCase({ evidence: LOSS_EVIDENCE });
    renderNewCase([EVENT]);
    const row = await labels();
    expect(within(row).getByTestId('event-header-time')).toHaveTextContent('Production loss · 29 Oct 00:00 – 30 Oct 00:00');
    expect(row).toHaveTextContent('No asset recorded');
    next();
    await waitFor(() => expect(title().value).toBe('HDPE Extruder 1 · Production loss · 29 Oct 2026 00:00'));
    expect(problem().value).toContain('No reason recorded yet.');
  });

  it('Scope has no Unit (the event\'s unit); the save links the event with the create body and opens nothing by itself', async () => {
    const calls = stubNewCase();
    renderNewCase([EVENT]);
    await labels();
    next();
    await waitFor(() => expect(title().value).not.toBe(''));
    next();
    const scope = screen.getByTestId('start-scope');
    expect(within(scope).queryByRole('combobox', { name: 'Unit' })).toBeNull();
    expect(within(scope).getByRole('combobox', { name: 'Priority' })).toHaveTextContent('Not set');
    next();
    expect(screen.getByTestId('start-steps-submit')).toHaveTextContent('Create investigation and link');
    fireEvent.click(screen.getByTestId('start-steps-submit'));
    const done = await screen.findByTestId('step-result-success');
    expect(done).toHaveTextContent('Investigation opened');
    expect(within(done).getByRole('link', { name: 'Back to the event' })).toHaveAttribute('href', '/events/e1');
    expect(linkBody(calls)).toMatchObject({ create: { unitId: 'u-1', priority: null, status: 'Draft', title: 'HDPE Extruder 1 · Gearbox failure · 17 Oct 2026 08:00' } });
  });

  it('"Saving…" while the event is being linked', async () => {
    stubNewCase({ write: pending });
    renderNewCase([EVENT]);
    await labels();
    next();
    await waitFor(() => expect(title().value).not.toBe(''));
    next();
    next();
    fireEvent.click(screen.getByTestId('start-steps-submit'));
    await waitFor(() => expect(screen.getByTestId('start-steps-submit')).toHaveTextContent('Saving…'));
    expect(screen.getByTestId('start-steps-submit')).toBeDisabled();
  });
});

describe('P03 D4, D10: add the event to an existing investigation', () => {
  it('Find: "Same reason" ticked for a coded event, open investigations first; a closed one cannot be chosen', async () => {
    stubNewCase({ cases: [CLOSED_CASE, OPEN_CASE] });
    renderNewCase(['/rca/new?eventId=e1&mode=existing']);
    await labels();
    expect(screen.getByLabelText('Add to an existing investigation')).toBeChecked();
    next();
    expect(await screen.findByRole('checkbox', { name: 'Same reason' })).toBeChecked();
    const options = await within(screen.getByTestId('link-rca-form')).findAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([expect.stringContaining('Pelletiser cutter vibration'), expect.stringContaining('Extruder1 gearbox trip')]);
    expect(options[0]).toHaveTextContent('Draft · Not set');
    expect(options[1]).toHaveAttribute('aria-disabled', 'true');
    expect(options[1]).toHaveTextContent('Closed · High — reopen it before linking');
    expect(screen.getByTestId('start-steps-next')).toBeDisabled();
    expect(screen.getByTestId('start-steps-next')).toHaveAccessibleDescription('Choose the investigation to link to.');
    fireEvent.click(options[0]);
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('start-steps-next')).toBeEnabled();
  });

  it('for an event with no asset and no reason, "Same asset" and "Same reason" are disabled and say why', async () => {
    stubNewCase({ evidence: LOSS_EVIDENCE });
    renderNewCase([EVENT]);
    await labels();
    chooseExisting();
    next();
    const asset = await screen.findByRole('checkbox', { name: 'Same asset' });
    const reason = screen.getByRole('checkbox', { name: 'Same reason' });
    expect(asset).toBeDisabled();
    expect(asset).toHaveAccessibleDescription('This event has no asset.');
    expect(reason).toBeDisabled();
    expect(reason).not.toBeChecked();
    expect(reason).toHaveAccessibleDescription('This event is not coded.');
  });

  it('Link note, Review, then the link with the chosen case: "Event added to the investigation"', async () => {
    const calls = stubNewCase({ cases: [OPEN_CASE] });
    renderNewCase([EVENT]);
    await labels();
    chooseExisting();
    next();
    fireEvent.click(await within(screen.getByTestId('link-rca-form')).findByRole('option', { name: /Pelletiser cutter vibration/ }));
    next();
    fireEvent.change(screen.getByRole('textbox', { name: 'Why this link' }), { target: { value: 'Same cutter' } });
    next();
    expect(screen.getByTestId('start-review')).toHaveTextContent('Same cutter');
    expect(screen.getByTestId('start-steps-submit')).toHaveTextContent('Link to investigation');
    fireEvent.click(screen.getByTestId('start-steps-submit'));
    expect(await screen.findByTestId('step-result-success')).toHaveTextContent('Event added to the investigation');
    expect(linkBody(calls)).toEqual({ rcaId: 'c-open', reason: 'Same cutter' });
  });
});
