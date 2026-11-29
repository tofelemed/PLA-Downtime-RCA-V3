import {
  buildMessage,
  registerDecorator,
  ValidationOptions,
} from 'class-validator';
import { isInstant, isOperationalDate } from '../../domain/time/instant';

export const IS_INSTANT = 'isInstant';
export const IS_OPERATIONAL_DATE = 'isOperationalDate';

interface WireRule {
  name: string;
  test: (value: unknown) => boolean;
  /** the message after the property name */
  requirement: string;
}

function wireDecorator(
  rule: WireRule,
  options?: ValidationOptions,
): PropertyDecorator {
  return (target: object, propertyName: string | symbol) => {
    registerDecorator({
      name: rule.name,
      target: target.constructor,
      propertyName: String(propertyName),
      options,
      validator: {
        validate: (value: unknown) => rule.test(value),
        defaultMessage: buildMessage(
          (each) => `${each}$property ${rule.requirement}`,
          options,
        ),
      },
    });
  };
}

/**
 * An instant field (R4): RFC 3339 with seconds and `Z` or `±HH:MM` (`isInstant`); anything else is a
 * validation failure naming the field. Document it with `format: 'date-time'` on the field's `ApiProperty`.
 */
export function IsInstant(options?: ValidationOptions): PropertyDecorator {
  return wireDecorator(
    {
      name: IS_INSTANT,
      test: isInstant,
      requirement:
        'must be an RFC 3339 instant with seconds and an offset (Z or ±HH:MM)',
    },
    options,
  );
}

/**
 * A date-only field: a real `YYYY-MM-DD` date (`isOperationalDate`); an instant is refused. Document it with
 * `format: 'date'` on the field's `ApiProperty`.
 */
export function IsOperationalDate(
  options?: ValidationOptions,
): PropertyDecorator {
  return wireDecorator(
    {
      name: IS_OPERATIONAL_DATE,
      test: isOperationalDate,
      requirement: 'must be a date YYYY-MM-DD',
    },
    options,
  );
}
