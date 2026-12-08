import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { createValidationPipe } from '../validation/validation-pipe.factory';
import { ApproveDto } from '../../v2/profiles/profile-v2.dto';

const SRC = join(__dirname, '..', '..');
/** env schemas parse booleans themselves (`config/schema/env-parsers.ts`) */
const EXEMPT = [join(SRC, 'config', 'schema')];

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (EXEMPT.includes(path)) return [];
    if (statSync(path).isDirectory()) return sources(path);
    return path.endsWith('.ts') && !path.endsWith('.spec.ts') ? [path] : [];
  });
}

/** `@Transform(toBooleanParam)`, or a transform that returns the raw source value (`({ obj }) => obj.field`) */
const RAW_TRANSFORM = /@Transform\((toBooleanParam\)|\(\{ obj \})/;

/** The decorators of the property an `@IsBoolean(` line belongs to (back to the previous property's `;`). */
function decoratorsBefore(lines: string[], index: number): string {
  const block: string[] = [];
  for (let i = index - 1; i >= 0; i -= 1) {
    const line = lines[i].trim();
    if (line.endsWith(';') && !line.startsWith('@')) break;
    block.push(line);
  }
  return block.join('\n');
}

describe('boolean DTO fields read the raw value (P5 exit concern 2)', () => {
  it('every @IsBoolean field reads the raw value (@Transform(toBooleanParam)), so implicit conversion never turns a string into true', () => {
    const missing = sources(SRC).flatMap((path) => {
      const lines = readFileSync(path, 'utf8').split(/\r?\n/);
      return lines.flatMap((line, index) =>
        line.trim().startsWith('@IsBoolean(') &&
        !RAW_TRANSFORM.test(decoratorsBefore(lines, index))
          ? [`${path.slice(SRC.length + 1)}:${index + 1}`]
          : [],
      );
    });
    expect(missing).toEqual([]);
  });

  it("a body boolean 'no' is refused; true, false and 'false' keep their meaning", async () => {
    const pipe = createValidationPipe();
    const meta = { type: 'body' as const, metatype: ApproveDto };
    await expect(pipe.transform({ supersede: 'no' }, meta)).rejects.toThrow();
    await expect(pipe.transform({ supersede: true }, meta)).resolves.toEqual({
      supersede: true,
    });
    await expect(pipe.transform({ supersede: false }, meta)).resolves.toEqual({
      supersede: false,
    });
    await expect(pipe.transform({ supersede: 'false' }, meta)).resolves.toEqual(
      { supersede: false },
    );
  });
});
