import { assertThrowawayTargets } from './targets';

describe('assertThrowawayTargets (P4 4.11a, A35)', () => {
  it('refuses the dev API and the dev broker without --dev-db, accepts the throwaway pair', () => {
    for (const mqttUrl of [
      undefined,
      'mqtt://mqtt:1885',
      'mqtt://127.0.0.1:1885',
      'mqtt://localhost:1884',
    ])
      expect(() =>
        assertThrowawayTargets(
          { apiUrl: 'http://127.0.0.1:4014', mqttUrl },
          false,
        ),
      ).toThrow();
    expect(() =>
      assertThrowawayTargets(
        { apiUrl: 'http://localhost:4004', mqttUrl: 'mqtt://127.0.0.1:1895' },
        false,
      ),
    ).toThrow();
    expect(() =>
      assertThrowawayTargets(
        { apiUrl: 'http://127.0.0.1:4014', mqttUrl: 'mqtt://127.0.0.1:1895' },
        false,
      ),
    ).not.toThrow();
    expect(() =>
      assertThrowawayTargets(
        { apiUrl: 'http://localhost:4004', mqttUrl: 'mqtt://mqtt:1885' },
        true,
      ),
    ).not.toThrow();
  });

  it('refuses an unset API and the TLS ports of the Compose broker', () => {
    expect(() =>
      assertThrowawayTargets(
        { apiUrl: undefined, mqttUrl: 'mqtt://127.0.0.1:1895' },
        false,
      ),
    ).toThrow(/PROACT_API_URL/);
    expect(() =>
      assertThrowawayTargets(
        { apiUrl: 'http://127.0.0.1:4014', mqttUrl: 'mqtts://127.0.0.1:8885' },
        false,
      ),
    ).toThrow(/8885/);
  });
});
