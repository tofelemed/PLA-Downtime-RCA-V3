import { describe, expect, it } from 'vitest';
import { CASE_SECTIONS, caseDatesText, listExitOf, nextSectionOf, sectionOf, subPathOf } from './case-sections';

const day = (value: string) => `day(${value})`;

describe('page 19: the investigation sections (Ask 1 A, rulings 5 and 6)', () => {
  it('six tabs in work order with their labels, paths and test ids', () => {
    expect(CASE_SECTIONS.map((section) => section.label)).toEqual(['Overview', 'Evidence', 'Analysis', 'Recommendations & actions', 'Links & outcome', 'History']);
    expect(CASE_SECTIONS.map((section) => section.path)).toEqual(['', '/evidence', '/analysis', '/actions', '/links', '/history']);
    expect(CASE_SECTIONS.map((section) => section.testId)).toEqual(['tab-overview', 'tab-evidence', 'tab-analysis', 'tab-actions', 'tab-links', 'tab-history']);
  });

  it('the part of the address after the investigation, never a longer id', () => {
    expect(subPathOf('/rca/c1', '/rca/c1')).toBe('');
    expect(subPathOf('/rca/c1/', '/rca/c1')).toBe('');
    expect(subPathOf('/rca/c1/evidence/e1/edit', '/rca/c1')).toBe('/evidence/e1/edit');
    expect(subPathOf('/rca/c10/evidence', '/rca/c1')).toBe('');
  });

  it('a sub-page carries its tab; the definition and an unknown path are Overview', () => {
    expect(sectionOf('/evidence/e1').label).toBe('Evidence');
    expect(sectionOf('/actions/recommendations/new').label).toBe('Recommendations & actions');
    expect(sectionOf('/analysis/five-why').label).toBe('Analysis');
    expect(sectionOf('/definition').label).toBe('Overview');
    expect(sectionOf('').label).toBe('Overview');
    expect(sectionOf('/evidencex').label).toBe('Overview');
  });

  it('the next tab for the foot strip, none after History', () => {
    expect(nextSectionOf('')?.label).toBe('Evidence');
    expect(nextSectionOf('/definition')?.label).toBe('Evidence');
    expect(nextSectionOf('/evidence/e1')?.label).toBe('Analysis');
    expect(nextSectionOf('/analysis')?.label).toBe('Recommendations & actions');
    expect(nextSectionOf('/actions')?.label).toBe('Links & outcome');
    expect(nextSectionOf('/links')?.label).toBe('History');
    expect(nextSectionOf('/history')).toBeNull();
  });

  it('the dates of the foot strip: only the set ones', () => {
    expect(caseDatesText({ createdAt: 'c', targetCloseDate: 't', actualCloseDate: 'a' }, day)).toBe('opened day(c) · target day(t) · closed day(a)');
    expect(caseDatesText({ createdAt: 'c', targetCloseDate: null, actualCloseDate: null }, day)).toBe('opened day(c)');
  });

  it('the band exit returns to the list with the query the investigation was opened from (ruling 3)', () => {
    expect(listExitOf({ rcaListSearch: '?status=Analysis' })).toBe('/rca?status=Analysis');
    expect(listExitOf(null)).toBe('/rca');
    expect(listExitOf({ rcaListSearch: 'https://elsewhere' })).toBe('/rca');
    expect(listExitOf({ rcaListSearch: 42 })).toBe('/rca');
  });
});
