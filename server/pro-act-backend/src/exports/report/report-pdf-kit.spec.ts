import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { grepSources } from '../../../test/support/source-scan';
import { BRANDING_DEFAULTS } from '../../v2/administration/branding/branding-stored';
import { reportLogo, themeOf } from './report-pdf-kit';

/** A 1×1 PNG: the logo is read as bytes, so any image file serves. */
const ONE_PIXEL_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

describe('export branding fallback without a pilot plant (P8 8.2e, D-P8-8)', () => {
  let dir: string;
  let fixturePng: string;

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'report-logo-'));
    fixturePng = join(dir, 'plant-logo.png');
    writeFileSync(fixturePng, Buffer.from(ONE_PIXEL_PNG, 'base64'));
  });

  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('no logo unless REPORT_LOGO_PATH is set (D-P8-8)', () => {
    expect(reportLogo({ REPORT_LOGO_PATH: null })).toBeNull();
    expect(reportLogo({ REPORT_LOGO_PATH: fixturePng })).toBeInstanceOf(Buffer);
  });

  it('a report without stored branding takes the default branding colours', () => {
    expect(themeOf(null)).toMatchObject({
      navy: BRANDING_DEFAULTS.primaryColor,
      red: BRANDING_DEFAULTS.secondaryColor,
    });
  });

  it('no pilot name is left in export code', () => {
    expect(
      grepSources(/marun/i, { except: ['src/database/migrations/'] }).filter(
        (file) => file.startsWith('src/exports/'),
      ),
    ).toEqual([]);
  });
});
