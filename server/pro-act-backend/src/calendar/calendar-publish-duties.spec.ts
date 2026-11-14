import { ForbiddenException } from '@nestjs/common';
import { RequestContext } from '../common/context/request-context';
import { CalendarPublishService } from './calendar-publish.service';
import { publishDutiesRefusal } from './calendar-publish-duties';
import { CalendarVersion } from './entities/calendar-version.entity';
import { CalendarVersionsService } from './calendar-versions.service';

const DRAFTER = 'user-bahram';
const OTHER = 'user-reza';
const draft = { state: 'draft', createdBy: DRAFTER };

describe('calendar publication: separation of duties (owner D24, page 52 Ask 52.3)', () => {
  it('refuses the drafter with 403 SEPARATION_OF_DUTIES', () => {
    const refusal = publishDutiesRefusal({
      version: draft,
      actor: { userId: DRAFTER, isSuperAdmin: false },
    });
    expect(refusal).toBeInstanceOf(ForbiddenException);
    expect(refusal?.getResponse()).toMatchObject({
      code: 'SEPARATION_OF_DUTIES',
    });
  });

  it('lets another calendar writer publish', () => {
    expect(
      publishDutiesRefusal({
        version: draft,
        actor: { userId: OTHER, isSuperAdmin: false },
      }),
    ).toBeNull();
  });

  it('lets an authenticated SuperAdmin publish their own draft', () => {
    expect(
      publishDutiesRefusal({
        version: draft,
        actor: { userId: DRAFTER, isSuperAdmin: true },
      }),
    ).toBeNull();
  });

  it('does not restrict a version without a recorded drafter, nor a re-publication', () => {
    expect(
      publishDutiesRefusal({
        version: { state: 'draft', createdBy: null },
        actor: { userId: OTHER, isSuperAdmin: false },
      }),
    ).toBeNull();
    expect(
      publishDutiesRefusal({
        version: { state: 'published', createdBy: DRAFTER },
        actor: { userId: DRAFTER, isSuperAdmin: false },
      }),
    ).toBeNull();
  });

  describe('CalendarPublishService.publishByWriter', () => {
    const context = (userId: string, isSuperAdmin = false) =>
      ({ userId, isSuperAdmin }) as unknown as RequestContext;
    const make = () => {
      const versions = {
        getWritable: jest.fn().mockResolvedValue({
          id: 'cal-3',
          state: 'draft',
          createdBy: DRAFTER,
        }),
      } as unknown as CalendarVersionsService;
      const service = new CalendarPublishService(
        {} as never,
        versions,
        {} as never,
        {} as never,
      );
      const publish = jest.spyOn(service, 'publish').mockResolvedValue({
        version: {} as CalendarVersion,
        materialization: [],
      });
      return { service, publish };
    };

    it('refuses the drafter before anything is published', async () => {
      const { service, publish } = make();
      await expect(
        service.publishByWriter(context(DRAFTER), 'cal-3', {}),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(publish).not.toHaveBeenCalled();
    });

    it('publishes for another writer and for a SuperAdmin drafter', async () => {
      const { service, publish } = make();
      await service.publishByWriter(context(OTHER), 'cal-3', {});
      await service.publishByWriter(context(DRAFTER, true), 'cal-3', {});
      expect(publish).toHaveBeenCalledTimes(2);
    });
  });
});
