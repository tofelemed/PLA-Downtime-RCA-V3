import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_STORAGE_KEY } from './theme-storage';

/**
 * `public/theme-init.js` runs as a blocking `<head>` script before any CSS or React (skill §13 rule 24): it puts
 * the stored theme on `<html data-theme>` so the first frame is right, and rewrites the old names once.
 */
const SOURCE = readFileSync(join(process.cwd(), 'public', 'theme-init.js'), 'utf8');
const run = () => new Function(SOURCE)();
const html = () => document.documentElement;

describe('pre-paint theme script', () => {
  // the browser runs the script once; each test runs it again, so its print listeners are removed afterwards
  const added: Array<[string, EventListenerOrEventListenerObject]> = [];
  beforeEach(() => {
    window.localStorage.clear();
    html().removeAttribute('data-theme');
    html().style.colorScheme = '';
    const original = window.addEventListener.bind(window);
    vi.spyOn(window, 'addEventListener').mockImplementation((type: string, listener: EventListenerOrEventListenerObject) => {
      added.push([type, listener]);
      original(type, listener);
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    for (const [type, listener] of added.splice(0)) window.removeEventListener(type, listener);
    window.localStorage.clear();
  });

  it('applies Day when nothing is stored, and writes nothing', () => {
    run();
    expect(html()).toHaveAttribute('data-theme', 'day');
    expect(html().style.colorScheme).toBe('light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it('keeps a stored Night', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'night');
    run();
    expect(html()).toHaveAttribute('data-theme', 'night');
    expect(html().style.colorScheme).toBe('dark');
  });

  it('rewrites the old names once: dark becomes night, light becomes day', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    run();
    expect(html()).toHaveAttribute('data-theme', 'night');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('night');
    window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
    run();
    expect(html()).toHaveAttribute('data-theme', 'day');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('day');
  });

  it('falls back to Day for an unknown value', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'sepia');
    run();
    expect(html()).toHaveAttribute('data-theme', 'day');
  });

  it('prints in Day and returns to Night afterwards (printed pages keep the light colours)', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'night');
    run();
    window.dispatchEvent(new Event('beforeprint'));
    expect(html()).toHaveAttribute('data-theme', 'day');
    window.dispatchEvent(new Event('afterprint'));
    expect(html()).toHaveAttribute('data-theme', 'night');
  });
});
