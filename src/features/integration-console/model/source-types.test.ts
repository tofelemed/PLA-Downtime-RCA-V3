import { describe, expect, it } from 'vitest';
import { SOURCE_TYPE_OPTIONS } from './source-types';

/** Role check #8: the MQTT card names what the gateway wizard asks (gateway → basics → connection), no message profile. */
describe('source type cards', () => {
  it('the MQTT card describes the gateway subscription, not the removed message profile', () => {
    const mqtt = SOURCE_TYPE_OPTIONS.find((option) => option.type === 'mqtt');
    expect(mqtt?.description).not.toMatch(/message profile|identity strategy/);
    expect(mqtt?.description).toContain('MQTT gateway');
  });
});
