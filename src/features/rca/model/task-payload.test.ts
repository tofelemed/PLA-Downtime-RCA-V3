import { describe, expect, it } from 'vitest';
import type { RcaRecommendationItem } from '@/api/v2/types/rca';
import { recommendationTask } from './task-payload';

const REC: RcaRecommendationItem = {
  id: 'r1',
  title: 'Order a spare drive-end bearing',
  description: 'Keep one bearing in the central store.',
  priority: 'High',
  status: 'Open',
  ownerId: 'u-reza',
  dueDate: '2026-11-20',
  estimatedCost: '1200',
};

describe('recommendationTask (page 27 Ask 4, ruling 23)', () => {
  it('writes the recommendation’s text and its investigation, never its estimated cost', () => {
    const task = recommendationTask({ id: 'c2', title: 'Gear pump bearing noise' }, REC, 'u-me');
    expect(task.description).toBe('Keep one bearing in the central store.\nRecommendation of investigation "Gear pump bearing noise"');
    expect(task.description).not.toContain('Estimated cost');
    expect(task.description).not.toContain('1200');
    expect(task).toMatchObject({ title: REC.title, assigneeId: 'u-reza', priority: 'High', status: 'Open', linkType: 'RCA', linkId: 'c2' });
  });
});
