import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { LOSS_EVIDENCE, NOW, ONGOING_EVIDENCE } from './page20-fixtures';
import { renderNewCase, stubNewCase } from './page20-render';
import { tooWide } from './page18-test-render';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const EVENT = '/rca/new?eventId=e1';
const STORED = 'Stored with the link: revisions, cause codes, trend window, recurrence and approved impact.';

const card = () => screen.getByRole('region', { name: 'Investigation' });
const legends = () => [...card().querySelectorAll('fieldset > legend')].map((legend) => legend.textContent);
const title = () => screen.getByLabelText(/^Title/) as HTMLInputElement;
const problem = () => screen.getByLabelText('Problem statement') as HTMLTextAreaElement;
const prefilled = () => waitFor(() => expect(title().value).not.toBe(''));
const chooseExisting = () => fireEvent.click(screen.getByLabelText('Add to an existing investigation'));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  actAs('reliability_engineer');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('page 20: the event band (rulings 2, 8, 19)', () => {
  it('states the stop once: kind and short times in a read-only field, then unit · asset · duration', async () => {
    stubNewCase();
    renderNewCase([EVENT]);
    const band = await screen.findByRole('group', { name: 'Stop being investigated' });
    expect(within(band).getByTestId('event-header-time')).toHaveTextContent('Stop · 17 Oct 08:00–10:45');
    expect(band).toHaveTextContent('HDPE Extruder 1 · EXT1-Main · 2 h 45 min');
    // one text run inside the flex line: a flex box drops the space before the duration ("gearbox ·1 h") otherwise
    const facts = within(band).getByTestId('event-facts');
    expect([...facts.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())).toHaveLength(0);
    expect(facts.children).toHaveLength(1);
    expect(band).toHaveAttribute('data-testid', 'event-header-card');
    expect(band).not.toHaveTextContent('Reason');
    expect(band).not.toHaveTextContent('Gearbox failure');
    expect(band.parentElement?.closest('section')).toBeNull();
  });

  it('an ongoing stop reads "– ongoing" and "Ongoing"', async () => {
    stubNewCase({ evidence: ONGOING_EVIDENCE });
    renderNewCase([EVENT]);
    const band = await screen.findByRole('group', { name: 'Stop being investigated' });
    expect(within(band).getByTestId('event-header-time')).toHaveTextContent('Stop · 12 Nov 07:27 – ongoing');
    expect(band).toHaveTextContent('HDPE Extruder 1 · EXT1-Main · Ongoing');
  });

  it('while the package loads a labelled skeleton; when it fails, "Not available" and the evidence card holds Retry', async () => {
    stubNewCase({ evidence: 'fail' });
    renderNewCase([EVENT]);
    expect(screen.getByRole('status', { name: 'Loading the event' })).toBeInTheDocument();
    const band = await screen.findByRole('group', { name: 'Event being investigated' });
    await waitFor(() => expect(band).toHaveTextContent('Not available'));
    const evidence = screen.getByRole('region', { name: 'Evidence package' });
    expect(within(evidence).getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});

describe('page 20: the event kind and the stored dates (rulings 8, 9)', () => {
  it('a production loss is named by its kind in the band and the prefills', async () => {
    stubNewCase({ evidence: LOSS_EVIDENCE });
    renderNewCase([EVENT]);
    const band = await screen.findByRole('group', { name: 'Production loss being investigated' });
    expect(within(band).getByTestId('event-header-time')).toHaveTextContent('Production loss · 29 Oct 00:00 – 30 Oct 00:00');
    expect(band).toHaveTextContent('HDPE Extruder 1 · No asset recorded · 24 h');
    await prefilled();
    expect(title().value).toBe('HDPE Extruder 1 · Production loss · 29 Oct 2026 00:00');
    expect(problem().value).toMatch(/^Production loss on HDPE Extruder 1 from 29 Oct 2026 00:00 to 30 Oct 2026 00:00/);
    expect(problem().value).toContain('No reason recorded yet.');
    expect(screen.queryByText(/Stop on/)).toBeNull();
    expect(problem().value).not.toContain('Stop on');
  });

  it('the stored title keeps the year while the band reads the short form', async () => {
    stubNewCase();
    renderNewCase([EVENT]);
    await prefilled();
    expect(title().value).toBe('HDPE Extruder 1 · Gearbox failure · 17 Oct 2026 08:00');
    expect(problem().value).toBe('Stop on HDPE Extruder 1, EXT1-Main from 17 Oct 2026 08:00 to 17 Oct 2026 10:45, 2 h 45 min. Reason recorded: Gearbox failure.');
    expect(screen.getByTestId('event-header-time')).toHaveTextContent('17 Oct 08:00');
    expect(screen.getByTestId('event-header-time')).not.toHaveTextContent('2026');
  });
});

describe('page 20: the event form (rulings 4, 6)', () => {
  it('parts for a new investigation; for an existing one the search replaces them', async () => {
    stubNewCase();
    renderNewCase([EVENT]);
    expect(legends()).toEqual(['New or existing', 'Problem', 'Scope', 'Starting point (optional)', 'Link note (optional)']);
    const scope = within(card()).getByRole('group', { name: 'Scope' });
    expect(within(scope).queryByRole('combobox', { name: 'Unit' })).toBeNull();
    expect(within(scope).getByRole('combobox', { name: 'Consequence class' })).toHaveTextContent('Not classified');
    expect(within(card()).getByRole('textbox', { name: 'Why this link' })).toHaveAttribute('id', 'link-reason');
    expect(within(card()).getByRole('radiogroup', { name: 'New or existing' })).toBeInTheDocument();
    chooseExisting();
    expect(legends()).toEqual(['New or existing', 'Find the investigation', 'Link note (optional)']);
  });

  it('two columns from 1280 px: the evidence and similar cards follow the Investigation card in one column beside it', async () => {
    stubNewCase();
    renderNewCase([EVENT]);
    const evidence = screen.getByRole('region', { name: 'Evidence package' });
    const similar = screen.getByRole('region', { name: 'Similar past investigations' });
    const aside = evidence.parentElement as HTMLElement;
    expect(similar.parentElement).toBe(aside);
    expect(aside.previousElementSibling).toBe(card());
    expect(aside.parentElement?.className).toContain('xl:grid-cols-[minmax(0,1fr)_24rem]');
    expect(card().compareDocumentPosition(evidence) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('phone (ruling 18): no element is set wider than a 390 px screen, and the band field may wrap below 640 px', async () => {
    stubNewCase({ evidence: LOSS_EVIDENCE });
    const { container } = renderNewCase([EVENT]);
    const field = await screen.findByTestId('event-header-time');
    expect(field).toHaveClass('sm:whitespace-nowrap', 'max-w-full');
    expect(field).not.toHaveClass('whitespace-nowrap');
    expect(tooWide(container)).toEqual([]);
  });
});

describe('page 20: the evidence package card (ruling 10)', () => {
  it('one framed card; its former description lives in the help; the trend window in the short form', async () => {
    stubNewCase();
    renderNewCase([EVENT]);
    const evidence = screen.getByRole('region', { name: 'Evidence package' });
    expect(await within(evidence).findByText('17 Oct 07:00–11:45 (12 signals)')).toBeInTheDocument();
    expect(screen.queryByText(STORED)).toBeNull();
    fireEvent.click(within(evidence).getByRole('button', { name: 'About this card: Evidence package' }));
    expect(await screen.findByRole('dialog', { name: 'About the evidence package' })).toHaveTextContent(STORED);
  });
});

describe('page 20: similar past investigations (Ask 2, ruling 11)', () => {
  it('open on load and requested without a click, titled once, with the neutral score and the lesson badge', async () => {
    const calls = stubNewCase();
    renderNewCase([EVENT]);
    const similar = screen.getByRole('region', { name: 'Similar past investigations' });
    expect(await within(similar).findByRole('link', { name: 'Gear pump bearing failure, Line 2' })).toHaveAttribute('href', '/rca-knowledge-base/k1');
    expect(calls.some((call) => call.url.pathname === '/api/v2/rca-knowledge/similar')).toBe(true);
    expect(screen.getAllByRole('heading', { name: 'Similar past investigations' })).toHaveLength(1);
    expect(within(similar).getByTestId('quality-score')).toHaveAttribute('data-tone', 'neutral');
    expect(within(similar).getByTestId('knowledge-lesson-status')).toHaveTextContent('Verified practice');
    fireEvent.click(within(similar).getByRole('button', { name: 'About this card: Similar past investigations' }));
    expect(await screen.findByRole('dialog', { name: 'About similar past investigations' })).toHaveTextContent('rule-based, not AI');
  });

  it('empty: says that none was found', async () => {
    stubNewCase({ similar: [] });
    renderNewCase([EVENT]);
    const similar = screen.getByRole('region', { name: 'Similar past investigations' });
    expect(await within(similar).findByText('No similar past investigation found.')).toBeInTheDocument();
  });
});

describe('page 20: the existing-investigation search (ruling 12)', () => {
  it('a closed investigation is listed but cannot be chosen; an empty priority reads "Not set"', async () => {
    stubNewCase();
    renderNewCase([EVENT]);
    await prefilled();
    chooseExisting();
    const closed = await screen.findByRole('option', { name: /Extruder1 gearbox trip/ });
    expect(closed).toHaveAttribute('aria-disabled', 'true');
    expect(closed).toHaveTextContent('Closed · High — reopen it before linking');
    fireEvent.click(closed);
    expect(screen.getByTestId('link-rca-submit')).toBeDisabled();
    expect(screen.getByText('Choose the investigation to link to.')).toBeInTheDocument();
    const open = screen.getByRole('option', { name: /Pelletiser cutter vibration/ });
    expect(open).toHaveTextContent('Draft · Not set');
    expect(open).not.toHaveTextContent('Medium');
    fireEvent.click(open);
    expect(open).toHaveAttribute('aria-selected', 'true');
    expect(open).toHaveClass('bg-surface-selected', 'text-action-primary');
    expect(screen.getByTestId('link-rca-submit')).toBeEnabled();
  });

  it('for an event with no asset and no reason, "Same asset" and "Same reason" are disabled and say why', async () => {
    stubNewCase({ evidence: LOSS_EVIDENCE });
    renderNewCase([EVENT]);
    await prefilled();
    chooseExisting();
    const asset = await screen.findByRole('checkbox', { name: 'Same asset' });
    const reason = screen.getByRole('checkbox', { name: 'Same reason' });
    expect(asset).toBeDisabled();
    expect(asset).toHaveAccessibleDescription('This event has no asset.');
    expect(reason).toBeDisabled();
    expect(reason).toHaveAccessibleDescription('This event is not coded.');
    expect(screen.getByRole('checkbox', { name: 'Within ±7 days' })).toBeEnabled();
  });
});
