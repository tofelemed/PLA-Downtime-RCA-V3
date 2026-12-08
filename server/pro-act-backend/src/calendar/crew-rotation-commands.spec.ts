import { NotFoundException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { lockedRotation } from './crew-rotation-commands';
import { CrewRotation } from './entities/crew-rotation.entity';

describe('lockedRotation (7.2b)', () => {
  it('locks the rotation row for the write', async () => {
    const row = { id: 'r1' } as CrewRotation;
    const findOne = jest.fn().mockResolvedValue(row);
    const manager = { findOne } as unknown as Pick<EntityManager, 'findOne'>;

    await expect(lockedRotation(manager, 'r1')).resolves.toBe(row);
    expect(findOne).toHaveBeenCalledWith(CrewRotation, {
      where: { id: 'r1' },
      lock: { mode: 'pessimistic_write' },
    });
  });

  it('a rotation another request deleted meanwhile is 404 NOT_FOUND, not a 500', async () => {
    const manager = {
      findOne: jest.fn().mockResolvedValue(null),
    } as unknown as Pick<EntityManager, 'findOne'>;

    const refusal = lockedRotation(manager, 'gone');

    await expect(refusal).rejects.toBeInstanceOf(NotFoundException);
    await expect(refusal).rejects.toMatchObject({
      response: { code: 'NOT_FOUND' },
    });
  });
});
