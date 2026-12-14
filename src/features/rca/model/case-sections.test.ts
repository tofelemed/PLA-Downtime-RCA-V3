import { describe, expect, it } from 'vitest';
import { CASE_SECTIONS, caseDatesText, linksRedirectOf, listExitOf, sectionOf, subPathOf } from './case-sections';

const day = (value: string) => `day(${value})`;

describe('page 19: the investigation sections (Ask 1 A, rulings 5 and 6)', () => {
  it('five tabs in work order with their labels, paths and test ids (owner P03 D8)', () => {
    expect(CASE_SECTIONS.map((section) => section.label)).toEqual(['Overview', 'Evidence', 'Analysis', 'Actions', 'History']);
    expect(CASE_SECTIONS.map((section) => section.path)).toEqual(['', '/evidence', '/analysis', '/actions', '/history']);
    expect(CASE_SECTIONS.map((section) => section.testId)).toEqual(['tab-overview', 'tab-evidence', 'tab-analysis', 'tab-actions', 'tab-history']);
  });

  it('the old Links & outcome address goes to Evidence › Linked records, or Overview › Outcome for #outcome, keeping query and hash', () => {
    expect(linksRedirectOf('/rca/c1', '?from=list', '')).toBe('/rca/c1/evidence?from=list#links');
    expect(linksRedirectOf('/rca/c1', '', '#link-l2')).toBe('/rca/c1/evidence#link-l2');
    expect(linksRedirectOf('/rca/c1', '?q=1', '#outcome')).toBe('/rca/c1?q=1#outcome');
  });

  it('the part of the address after the investigation, never a longer id', () => {
    expect(subPathOf('/rca/c1', '/rca/c1')).toBe('');
    expect(subPathOf('/rca/c1/', '/rca/c1')).toBe('');
    expect(subPathOf('/rca/c1/evidence/e1/edit', '/rca/c1')).toBe('/evidence/e1/edit');
    expect(subPathOf('/rca/c10/evidence', '/rca/c1')).toBe('');
  });

  it('a sub-page carries its tab; the definition and an unknown path are Overview', () => {
    expect(sectionOf('/evidence/e1').label).toBe('Evidence');
    expect(sectionOf('/actions/recommendations/new').label).toBe('Actions');
    expect(sectionOf('/analysis/five-why').label).toBe('Analysis');
    expect(sectionOf('/definition').label).toBe('Overview');
    expect(sectionOf('').label).toBe('Overview');
    expect(sectionOf('/evidencex').label).toBe('Overview');
  });

  it('the dates of the case strip: only the set ones', () => {
    expect(caseDatesText({ createdAt: 'c', targetCloseDate: 't', actualCloseDate: 'a' }, day)).toBe('Opened day(c) · target day(t) · closed day(a)');
    expect(caseDatesText({ createdAt: 'c', targetCloseDate: null, actualCloseDate: null }, day)).toBe('Opened day(c)');
  });

  it('the band exit returns to the list with the query the investigation was opened from (ruling 3)', () => {
    expect(listExitOf({ rcaListSearch: '?status=Analysis' })).toBe('/rca?status=Analysis');
    expect(listExitOf(null)).toBe('/rca');
    expect(listExitOf({ rcaListSearch: 'https://elsewhere' })).toBe('/rca');
    expect(listExitOf({ rcaListSearch: 42 })).toBe('/rca');
  });
});
