import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppThemeProvider } from './theme-provider';
import { THEME_STORAGE_KEY } from './theme-storage';
import { ThemeToggle } from './theme-toggle';

function renderToggle() {
  return render(
    <AppThemeProvider>
      <ThemeToggle />
    </AppThemeProvider>,
  );
}

const html = () => document.documentElement;

describe('ThemeToggle (Traverse Day / Night, skill §1)', () => {
  beforeEach(() => {
    // next-themes listens to prefers-color-scheme even with enableSystem off; jsdom has no matchMedia
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addListener: vi.fn(), removeListener: vi.fn() }));
    window.localStorage.clear();
    html().removeAttribute('data-theme');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
    html().removeAttribute('data-theme');
  });

  it('starts in Day and is named by the action it performs, not pressed', async () => {
    renderToggle();
    const toggle = await screen.findByRole('button', { name: 'Switch to night mode' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await waitFor(() => expect(html()).toHaveAttribute('data-theme', 'day'));
  });

  it('switches to Night and back through data-theme on <html>', async () => {
    const user = userEvent.setup();
    renderToggle();
    await user.click(await screen.findByRole('button', { name: 'Switch to night mode' }));
    await waitFor(() => expect(html()).toHaveAttribute('data-theme', 'night'));
    const back = screen.getByRole('button', { name: 'Switch to day mode' });
    expect(back).toHaveAttribute('aria-pressed', 'true');
    await user.click(back);
    await waitFor(() => expect(html()).toHaveAttribute('data-theme', 'day'));
    expect(html()).not.toHaveClass('dark');
  });

  it('persists "night" under the namespaced key and restores it on the next visit', async () => {
    const user = userEvent.setup();
    const first = renderToggle();
    await user.click(await screen.findByRole('button', { name: 'Switch to night mode' }));
    await waitFor(() => expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('night'));
    first.unmount();
    renderToggle();
    expect(await screen.findByRole('button', { name: 'Switch to day mode' })).toBeInTheDocument();
  });

  it('points the browser theme colour at the page surface token', async () => {
    renderToggle();
    await screen.findByRole('button', { name: 'Switch to night mode' });
    await waitFor(() => expect(document.head.querySelector('meta[name="theme-color"]')).not.toBeNull());
  });
});
