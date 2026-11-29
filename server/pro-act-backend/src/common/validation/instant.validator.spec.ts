import { ValidationFailedException } from '../errors/validation-failed.exception';
import { rejectedFields } from '../../../test/support/dto-validation';
import { IsInstant, IsOperationalDate } from './instant.validator';
import { createValidationPipe } from './validation-pipe.factory';

class Probe {
  @IsInstant()
  at!: string;

  @IsOperationalDate()
  on!: string;
}

class ListProbe {
  @IsInstant({ each: true })
  instants!: string[];
}

async function messagesOf(input: Record<string, unknown>): Promise<string[]> {
  try {
    await createValidationPipe().transform(input, {
      type: 'body',
      metatype: Probe,
    });
  } catch (error: unknown) {
    if (error instanceof ValidationFailedException) return error.messages;
    throw error;
  }
  return [];
}

describe('IsInstant / IsOperationalDate (R4)', () => {
  it('IsInstant and IsOperationalDate each name their own field', async () => {
    expect(
      await rejectedFields(Probe, {
        at: '2026-11-03T06:00:00',
        on: '2026-11-03',
      }),
    ).toEqual(['at']);
    expect(
      await rejectedFields(Probe, {
        at: '2026-11-03T02:30:00Z',
        on: '2026-11-03T00:00:00Z',
      }),
    ).toEqual(['on']);
  });

  it('accepts a valid pair', async () => {
    expect(
      await rejectedFields(Probe, {
        at: '2026-11-03T06:00:00+03:30',
        on: '2026-11-03',
      }),
    ).toEqual([]);
  });

  it('says what the wire format is', async () => {
    expect(
      await messagesOf({ at: '2026-11-03T06:00+03:30', on: '2026-02-30' }),
    ).toEqual([
      'at must be an RFC 3339 instant with seconds and an offset (Z or ±HH:MM)',
      'on must be a date YYYY-MM-DD',
    ]);
  });

  it('a caller message replaces the default; each: true checks every element', async () => {
    class Custom {
      @IsInstant({ message: 'windowStart is not an instant' })
      windowStart!: string;
    }
    await expect(
      createValidationPipe().transform(
        { windowStart: 'soon' },
        { type: 'body', metatype: Custom },
      ),
    ).rejects.toMatchObject({ messages: ['windowStart is not an instant'] });
    expect(
      await rejectedFields(ListProbe, {
        instants: ['2026-11-03T02:30:00Z', '2026-11-03T02:30Z'],
      }),
    ).toEqual(['instants']);
    expect(
      await rejectedFields(ListProbe, { instants: ['2026-11-03T02:30:00Z'] }),
    ).toEqual([]);
  });
});
