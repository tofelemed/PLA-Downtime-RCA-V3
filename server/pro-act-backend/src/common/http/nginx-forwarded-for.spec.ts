import { readFileSync } from 'fs';
import { join } from 'path';

const template = () =>
  readFileSync(
    join(__dirname, '../../../../../docker/nginx/default.conf.template'),
    'utf8',
  );

/** The `location <path> { … }` block of the template. */
function locationBlock(text: string, path: string): string {
  const start = text.indexOf(`location ${path} {`);
  if (start < 0) throw new Error(`no location ${path}`);
  return text.slice(start, text.indexOf('\n    }', start));
}

/**
 * The frontend nginx is the edge proxy and the API trusts it (TRUST_PROXY): it must REPLACE X-Forwarded-For
 * with the address it sees, never append to a client-supplied one, or a client could pick its own IP and get
 * a fresh rate-limit bucket per request (multi-process API review, 8 Dec 2026).
 */
describe('docker/nginx/default.conf.template forwarded client address', () => {
  it('never appends to a client-supplied X-Forwarded-For', () => {
    expect(template()).not.toContain('$proxy_add_x_forwarded_for');
  });

  it.each(['/api', '/socket.io'])(
    'sets X-Forwarded-For and X-Real-IP to the connecting address on %s',
    (path) => {
      const block = locationBlock(template(), path);
      expect(block).toContain('proxy_set_header X-Forwarded-For $remote_addr;');
      expect(block).toContain('proxy_set_header X-Real-IP $remote_addr;');
    },
  );
});
