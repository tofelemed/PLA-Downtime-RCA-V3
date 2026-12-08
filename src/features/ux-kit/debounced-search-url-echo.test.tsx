import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { DebouncedSearchInput } from './debounced-search-input';
import { useLatestSearchParams } from './use-latest-search-params';

/**
 * react-router 7.18.4 commits a navigation inside a transition, so on a heavy page the address a search box wrote shows
 * a few hundred ms later. The write is delayed here by `COMMIT_LAG_MS` to model that late commit; the box must not take
 * that late echo of its own text for an outside change and drop what was typed meanwhile.
 */
const COMMIT_LAG_MS = 200;

function UrlSearchPage() {
  const [params, setParams] = useLatestSearchParams();
  const navigate = useNavigate();
  const { search } = useLocation();
  const write = (q: string) =>
    setTimeout(
      () =>
        setParams(
          (latest) => {
            const next = new URLSearchParams(latest);
            if (q === '') next.delete('q');
            else next.set('q', q);
            return next;
          },
          { replace: true },
        ),
      COMMIT_LAG_MS,
    );
  return (
    <>
      <DebouncedSearchInput label="Search" value={params.get('q') ?? ''} onChange={write} />
      <button type="button" onClick={() => setParams({})}>Reset filters</button>
      <button type="button" onClick={() => navigate(-1)}>Back</button>
      <output data-testid="address">{search}</output>
    </>
  );
}

const mount = (entries: string[]) =>
  render(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <UrlSearchPage />
    </MemoryRouter>,
  );
const box = () => screen.getByRole('searchbox', { name: 'Search' });
const type = (text: string) => fireEvent.change(box(), { target: { value: text } });
/** Advances the clock in 10 ms steps, letting React render and run effects between them, as in a browser. */
const wait = (ms: number) => {
  for (let elapsed = 0; elapsed < ms; elapsed += 10) act(() => vi.advanceTimersByTime(Math.min(10, ms - elapsed)));
  if (ms === 0) act(() => vi.advanceTimersByTime(0));
};

describe('DebouncedSearchInput bound to the URL (late commit)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('keeps "abc" in order when the echo of "a" lands while "b" is being typed', () => {
    mount(['/list']);
    type('a');
    wait(350); // "a" emitted at 300 ms, shows at 500 ms
    type('ab');
    wait(250); // the echo of "a" lands here
    expect(box()).toHaveValue('ab');
    type('abc');
    wait(1000);
    expect(box()).toHaveValue('abc');
    expect(screen.getByTestId('address')).toHaveTextContent('?q=abc');
  });

  it('ends empty when the text is deleted before the echo of the first write lands', () => {
    mount(['/list']);
    type('a');
    wait(350);
    type('');
    wait(1000);
    expect(box()).toHaveValue('');
    expect(screen.getByTestId('address')).toBeEmptyDOMElement();
  });

  it('shows the old value after Back', () => {
    mount(['/list?q=old', '/list?q=new']);
    expect(box()).toHaveValue('new');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    wait(0);
    expect(box()).toHaveValue('old');
    wait(1000);
    expect(screen.getByTestId('address')).toHaveTextContent('?q=old');
  });

  it('shows the old value after Back pressed while typing', () => {
    mount(['/list?q=old', '/list?q=new']);
    type('newer');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    wait(0);
    expect(box()).toHaveValue('old');
    wait(1000);
    expect(box()).toHaveValue('old');
    expect(screen.getByTestId('address')).toHaveTextContent('?q=old');
  });

  it('is cleared by a filter reset', () => {
    mount(['/list?q=pump']);
    type('pumps');
    wait(600);
    expect(screen.getByTestId('address')).toHaveTextContent('?q=pumps');
    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    wait(0);
    expect(box()).toHaveValue('');
    wait(1000);
    expect(box()).toHaveValue('');
    expect(screen.getByTestId('address')).toBeEmptyDOMElement();
  });
});
