import { Transform } from 'class-transformer';

/**
 * Explicit string → value transforms of the configuration schema. The loader never uses class-transformer's
 * `enableImplicitConversion`: it turns every non-empty string into `true` for a boolean (`'false'` → `true`).
 * Unset and empty keys never reach these transforms; the property default applies instead.
 */

/** Integer key: `Number(value)`, so `'abc'` becomes NaN, which `@IsInt()` refuses. */
export const EnvInt = (): PropertyDecorator =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? Number(value) : value,
  );

/** Boolean key: exactly `'true'` or `'false'`; anything else stays the raw string, which `@IsBoolean()` refuses. */
export const EnvBoolean = (): PropertyDecorator =>
  Transform(({ value }: { value: unknown }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  });

/** Enumerated key compared case-insensitively (`WORKER` = `worker`), as its readers did before task 0.5. */
export const EnvLowercase = (): PropertyDecorator =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  );
