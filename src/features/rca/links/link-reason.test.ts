import { describe, expect, it } from 'vitest';
import { linkReasonText, linkSourceText, plantWords } from './link-reason';

describe('link reasons in words (P03 D13)', () => {
  it('a policy firing key reads its trigger and the policy version', () => {
    expect(linkReasonText('policy:3f2a-9c@2:duration:ev-17')).toBe('Long unplanned stop · policy v2');
    expect(linkReasonText('policy:p1@5:cumulative:2026-10-17')).toBe('Bad-actor trigger · policy v5');
  });

  it('an unknown trigger kind and a rule key read as an RCA trigger rule', () => {
    expect(linkReasonText('policy:p1@1:newkind:x')).toBe('RCA trigger rule · policy v1');
    expect(linkReasonText('rule:r-9@3:ev-1')).toBe('RCA trigger rule · v3');
  });

  it("a person's note reads as written; nothing written reads a dash", () => {
    expect(linkReasonText(' Repeat screen changes ')).toBe('Repeat screen changes');
    expect(linkReasonText(null)).toBe('—');
    expect(linkReasonText('  ')).toBe('—');
  });

  it('who linked the record, in words', () => {
    expect(linkSourceText('user')).toBe('A person');
    expect(linkSourceText('trigger')).toBe('RCA trigger');
    expect(linkSourceText('recommendation')).toBe('A recommendation');
  });

  it('"(gateway)" reads OT', () => {
    expect(plantWords('Production loss declared by the plant (gateway)')).toBe('Production loss declared by OT');
    expect(plantWords('Stop (gateway)')).toBe('Stop (OT)');
    expect(plantWords('Manual stop')).toBe('Manual stop');
  });
});
