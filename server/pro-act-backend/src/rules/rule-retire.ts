import { Rule } from './entities/rule.entity';

/**
 * The columns a retirement writes (UI review 42.5): retired now, by the actor, with the reason they gave. The retire
 * dialog asks for one; a blank or missing reason is stored as none, which the approval page reads as "Not recorded".
 */
export function retiredColumns(input: {
  actorId: string | null;
  reason?: string | null;
  at: Date;
}): Pick<Rule, 'state' | 'retiredAt' | 'retireReason' | 'updatedBy'> {
  return {
    state: 'retired',
    retiredAt: input.at,
    retireReason: input.reason?.trim() || null,
    updatedBy: input.actorId,
  };
}
