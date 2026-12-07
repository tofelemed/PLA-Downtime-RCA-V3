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

  it('names the screen that maps the template (an event type on a new attribute mapping version)', () => {
    const result = unknownTemplateQuarantine(
      {
        outcome: 'unmapped',
        reason: 'unknown_template',
        templateName: 'V1 Loss',
        diagnostics: [],
      },
      'path',
    );
    expect(result).toMatchObject({
      detail: {
        reason: expect.stringContaining(
          "mapping editor of the connection's Discovery and mapping tab",
        ) as unknown,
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
