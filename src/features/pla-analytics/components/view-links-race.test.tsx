import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

vi.mock('@/api/v2/queries/plant-clock', async () => (await import('@/test/plant-clock-view')).plantClockModuleMock());

const { ViewRow } = await import('./view-row');
const { PlaFootStrip } = await import('./pla-foot-strip');

const VIEWS = { param: 'breakdown', options: [{ value: 'tree', label: 'Loss tree' }, { value: 'value', label: 'Loss value' }] } as const;
const PAGES = [{ path: '/pla-analytics/losses', label: 'Losses' }, { path: '/pla-analytics/oee', label: 'OEE' }];
const SCOPE = { from: '2026-10-01T02:30:00.000Z', to: '2026-10-08T02:30:00.000Z' };
const START = `/pla-analytics/losses?from=${SCOPE.from}&to=${SCOPE.to}`;

/** A band control of the page: writes `units` through the shared writer, as the scope does. */
function UnitWriter() {
  const [, setParams] = useLatestSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const pick = () =>
    setParams((latest) => {
      const next = new URLSearchParams(latest);
      next.set('units', 'u1');
      return next;
    });
  return (
    <>
      <button type="button" onClick={pick}>Pick unit</button>
      <button type="button" onClick={() => navigate(-1)}>Back</button>
      <output data-testid="where">{`${location.pathname}${location.search}`}</output>
    </>
  );
}

const show = (node: JSX.Element) =>
  render(
    <MemoryRouter initialEntries={['/home', START]} initialIndex={1}>
      <UnitWriter />
      {node}
    </MemoryRouter>,
  );

const where = () => new URL(screen.getByTestId('where').textContent ?? '', 'http://x');

/** Filter race review: a link built from the last render dropped a band change still on its way to the address. */
describe('view links and the filter race', () => {
  it('the view row keeps a unit picked just before its link is clicked', () => {
    show(<ViewRow param={VIEWS.param} options={VIEWS.options} label="Loss breakdown views" />);
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Pick unit' }));
      fireEvent.click(screen.getByRole('link', { name: 'Loss value' }));
    });
    expect(where().searchParams.get('breakdown')).toBe('value');
    expect(where().searchParams.get('units')).toBe('u1');
  });

  it('the selected view clicked again adds no history entry (a link to the current address replaces, as react-router does)', () => {
    show(<ViewRow param={VIEWS.param} options={VIEWS.options} label="Loss breakdown views" />);
    act(() => fireEvent.click(screen.getByRole('link', { name: 'Loss tree' })));
    act(() => fireEvent.click(screen.getByRole('button', { name: 'Back' })));
    expect(where().pathname).toBe('/home');
  });

  it('the foot strip "Next" keeps a unit picked just before it is clicked (next view, then next page)', () => {
    show(<PlaFootStrip scope={SCOPE} timeZone="Asia/Tehran" pages={PAGES} views={VIEWS} />);
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Pick unit' }));
      fireEvent.click(screen.getByRole('link', { name: /Next: Loss value/ }));
    });
    expect(where().searchParams.get('breakdown')).toBe('value');
    expect(where().searchParams.get('units')).toBe('u1');
  });

  it('the foot strip "Next" to the following page keeps the unit too', () => {
    show(<PlaFootStrip scope={SCOPE} timeZone="Asia/Tehran" pages={PAGES} />);
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Pick unit' }));
      fireEvent.click(screen.getByRole('link', { name: /Next: OEE/ }));
    });
    expect(where().pathname).toBe('/pla-analytics/oee');
    expect(where().searchParams.get('units')).toBe('u1');
  });
});
