import { unknownTemplateQuarantine } from './unknown-template';

/** D13: the three frame handlers quarantine an unknown template through this one result. */
describe('unknownTemplateQuarantine', () => {
  it('quarantines an unknown_template frame with its template and element path', () => {
    expect(
      unknownTemplateQuarantine(
        {
          outcome: 'unmapped',
          reason: 'unknown_template',
          templateName: 'Vibration Alarm',
          diagnostics: [],
        },
        '\\\\AF\\HDPE\\unit100',
      ),
    ).toMatchObject({
      status: 'quarantined',
      outcome: 'unmapped',
      errorCode: 'unknown_template',
      detail: {
        templateName: 'Vibration Alarm',
        sourcePath: '\\\\AF\\HDPE\\unit100',
      },
    });
  });

  it('leaves a placement failure and a stored frame to the handler', () => {
    expect(
      unknownTemplateQuarantine(
        {
          outcome: 'unmapped',
          diagnostics: [],
          placement: { status: 'unmapped' },
        },
        'path',
      ),
    ).toBeNull();
    expect(
      unknownTemplateQuarantine(
        { outcome: 'created', diagnostics: [], eventId: 'e-1' },
        'path',
      ),
    ).toBeNull();
  });
});
