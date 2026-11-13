import { describe, expect, it } from 'vitest';
import { evidenceTypeText, methodText, priorityBadgeText, priorityText, requestStatusText, verifiedText, verifierText } from './absence-words';

const nameOf = (id: string) => (id === 'u-farid' ? 'Farid' : 'Someone');
const at = (iso: string) => `at(${iso})`;

describe('page 19: absence words (Ask 4 A; rca-sme invariant 16)', () => {
  it('priority: the word, or "Not set"; on the strip "High priority" / "Priority not set"', () => {
    expect(priorityText(null)).toBe('Not set');
    expect(priorityText('High')).toBe('High');
    expect(priorityBadgeText('High')).toBe('High priority');
    expect(priorityBadgeText(null)).toBe('Priority not set');
    expect(priorityBadgeText('')).toBe('Priority not set');
  });

  it('evidence type: "Not recorded" for none, sentence case for the stored words', () => {
    expect(evidenceTypeText(null)).toBe('Not recorded');
    expect(evidenceTypeText('Time Series')).toBe('Time series');
    expect(evidenceTypeText('Photo')).toBe('Photo');
  });

  it('request status: "No request" without a request, never "Pending"', () => {
    expect(requestStatusText({ task: null, taskStatus: null })).toBe('No request');
    expect(requestStatusText({ task: '  ', taskStatus: 'pending' })).toBe('No request');
    expect(requestStatusText({ task: 'Export the trend', taskStatus: 'pending' })).toBe('Pending');
    expect(requestStatusText({ task: 'Export the trend', taskStatus: 'completed' })).toBe('Done');
    expect(requestStatusText({ task: 'Export the trend', taskStatus: null })).toBe('Pending');
  });

  it('verified: who and when, "Verified" without the stamp, "Not verified" for false or none', () => {
    expect(verifiedText({ verified: true, verifiedBy: 'u-farid', verifiedAt: 'T' }, nameOf, at)).toBe('Verified by Farid, at(T)');
    expect(verifiedText({ verified: true, verifiedBy: null, verifiedAt: null }, nameOf, at)).toBe('Verified');
    expect(verifiedText({ verified: false, verifiedBy: 'u-farid', verifiedAt: 'T' }, nameOf, at)).toBe('Not verified');
    expect(verifiedText({ verified: null, verifiedBy: null, verifiedAt: null }, nameOf, at)).toBe('Not verified');
  });

  it('an action without a verifier or method: "Not named", "Not stated"', () => {
    expect(verifierText(null, nameOf)).toBe('Not named');
    expect(verifierText('u-farid', nameOf)).toBe('Farid');
    expect(methodText(null)).toBe('Not stated');
    expect(methodText('  ')).toBe('Not stated');
    expect(methodText('Vibration trend')).toBe('Vibration trend');
  });
});
