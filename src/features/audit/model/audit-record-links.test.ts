import { describe, expect, it } from 'vitest';
import { auditRecordLink } from './audit-record-links';

const everywhere = () => true;

describe('audit record links (page 63 Ask 63.1)', () => {
  it('links the record types that have a page, named by the type', () => {
    expect(auditRecordLink('RCA', 'c1', everywhere)).toEqual({ to: '/rca/c1', label: 'Investigation' });
    expect(auditRecordLink('Task', 't1', everywhere)).toEqual({ to: '/tasks/t1', label: 'Task' });
    expect(auditRecordLink('Tenant', 'p1', everywhere)).toEqual({ to: '/setup/plants/p1/edit', label: 'Plant' });
  });

  it('keeps a session, an access grant, an unknown type or a missing id as text', () => {
    expect(auditRecordLink('USER', 'u1', everywhere)).toBeNull();
    expect(auditRecordLink('UserScope', 'g1', everywhere)).toBeNull();
    expect(auditRecordLink('Something', 'x', everywhere)).toBeNull();
    expect(auditRecordLink('Task', 'unknown', everywhere)).toBeNull();
  });

  it('leaves out a page the reader may not open', () => {
    expect(auditRecordLink('User', 'u1', (to) => !to.startsWith('/users'))).toBeNull();
  });
});
