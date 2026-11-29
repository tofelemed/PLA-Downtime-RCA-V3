import { readFileSync } from 'fs';
import { join } from 'path';
import { configDefaults, SECRET_KEYS } from './app-config';

const SECTION = 'Application (backend API + worker)';
const SECTION_HEADER = /^# -{4,}/;
const KEY_LINE = /^(?:#\s?)?([A-Z][A-Z0-9_]*)=(.*)$/;

/**
 * `KEY=v` and `# KEY=v` lines of the "Application (backend API + worker)" section only: from its header
 * line up to the next section header, so the docker section's `#DB_HOST=postgres` is never read.
 */
function parseEnvExample(text: string): Record<string, string> {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex(
    (line) => SECTION_HEADER.test(line) && line.includes(SECTION),
  );
  if (start < 0) return {};
  const documented: Record<string, string> = {};
  for (const line of lines.slice(start + 1)) {
    if (SECTION_HEADER.test(line)) break;
    const match = KEY_LINE.exec(line.trimEnd());
    if (match) documented[match[1]] = match[2];
  }
  return documented;
}

const envExample = () =>
  readFileSync(join(__dirname, '../../../../.env.example'), 'utf8');

describe('.env.example', () => {
  it('documents every non-secret schema key in the Application section of .env.example with the schema default', () => {
    const documented = parseEnvExample(envExample());
    expect(documented).toMatchObject(configDefaults());
    for (const key of SECRET_KEYS) expect(documented[key]).toBe(''); // listed as `# KEY=`, never with a value
  });

  it('documents no key the schema does not have', () => {
    const known = new Set([...Object.keys(configDefaults()), ...SECRET_KEYS]);
    const stale = Object.keys(parseEnvExample(envExample())).filter(
      (key) => !known.has(key),
    );
    expect(stale).toEqual([]);
  });

  it('reads only the Application section', () => {
    const text = [
      '# ---- Database ----',
      '#DB_HOST=postgres',
      `# ---- ${SECTION} ----`,
      '# Postgres host',
      '# DB_HOST=localhost',
      'PORT=4004',
      '# ---- Optional ----',
      'CORS_ORIGIN=http://localhost:8070',
    ].join('\r\n');
    expect(parseEnvExample(text)).toEqual({
      DB_HOST: 'localhost',
      PORT: '4004',
    });
  });
});
