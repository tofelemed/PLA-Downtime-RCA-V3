import { originOf, outputOrigin } from './output-origin';

describe('outputOrigin (5.10, I04): which source authority an output event belongs to', () => {
  it('a connection of source_type mqtt gives origin mqtt; no connection gives pi', () => {
    expect([
      outputOrigin({ sourceKind: 'source', connectionSourceType: 'mqtt' }),
      outputOrigin({ sourceKind: 'imported', connectionSourceType: null }),
    ]).toEqual(['mqtt', 'pi']);
  });

  it('people-entered output is manual whatever the connection; a PI Web API connection is pi', () => {
    expect([
      outputOrigin({ sourceKind: 'manual', connectionSourceType: 'mqtt' }),
      outputOrigin({
        sourceKind: 'source',
        connectionSourceType: 'pi_web_api',
      }),
    ]).toEqual(['manual', 'pi']);
  });

  it('an event without a stored origin falls back to its source kind', () => {
    expect([
      originOf({ sourceKind: 'manual' }),
      originOf({ sourceKind: 'source' }),
      originOf({}),
      originOf({ sourceKind: 'source', origin: 'mqtt' }),
    ]).toEqual(['manual', 'pi', 'pi', 'mqtt']);
  });
});
