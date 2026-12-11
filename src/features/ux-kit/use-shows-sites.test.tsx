import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { siteWordsOf } from './site-words';

const query = vi.hoisted(() => ({ current: {} as { isSuccess: boolean; data?: { items: unknown[] } } }));
vi.mock('@/api/v2/queries/reference-data', () => ({ useSites: () => query.current }));

const { useShowsSites, useSiteWords } = await import('./use-shows-sites');

const showsWith = (isSuccess: boolean, count?: number) => {
  query.current = { isSuccess, data: count === undefined ? undefined : { items: Array.from({ length: count }, (_, id) => ({ id })) } };
  return renderHook(() => useShowsSites()).result.current;
};

describe('the Site level (owner 11 Dec 2026)', () => {
  it('shows with two sites or more; hidden with one or none, while loading and after a failure', () => {
    expect(showsWith(true, 2)).toBe(true);
    expect(showsWith(true, 3)).toBe(true);
    expect(showsWith(true, 1)).toBe(false);
    expect(showsWith(true, 0)).toBe(false);
    expect(showsWith(false)).toBe(false);
    expect(showsWith(false, 2)).toBe(false);
  });

  it('words: the plant’s while hidden, unchanged while shown', () => {
    showsWith(true, 1);
    expect(renderHook(() => useSiteWords()).result.current('Publish the site calendar.')).toBe('Publish the plant calendar.');
    showsWith(true, 2);
    expect(renderHook(() => useSiteWords()).result.current('Publish the site calendar.')).toBe('Publish the site calendar.');
  });

  it.each([
    ['No published site calendar names the plant\'s production days yet.', 'No published plant calendar names the plant\'s production days yet.'],
    ['publish the plant’s site calendar first: it names the production day that unit calendars and other sites follow', 'publish the plant’s calendar first: it names the production day that unit calendars follow'],
    ['The unit needs a site or the plant default site before calendar resolution.', 'The unit needs a plant calendar before calendar resolution.'],
    ['This change affects every unit of the site; a tenant- or site-wide grant is required', 'This change affects every unit of the plant; a plant-wide grant is required'],
    ['week start and weekend days, then add its sites.', 'week start and weekend days.'],
    ['Organizations, their plants and the sites of the selected plant', 'Organizations and their plants'],
    ['Crews belong to the whole site.', 'Crews belong to the whole plant.'],
  ])('%s', (text, worded) => {
    expect(siteWordsOf(false)(text)).toBe(worded);
    expect(siteWordsOf(true)(text)).toBe(text);
  });
});
