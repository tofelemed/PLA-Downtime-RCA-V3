import { PHASES } from './journey-messages';
import { OCT_28_STEPS, OCT_29_STEPS, SETUP_STEPS } from './journey-steps';

const names = [...SETUP_STEPS, ...OCT_28_STEPS, ...OCT_29_STEPS].map(
  ([name]) => name,
);
const at = (name: string) => {
  const index = names.indexOf(name);
  if (index < 0) throw new Error(`no step ${name}`);
  return index;
};

describe('journey days step order', () => {
  it('publishes every gateway phase exactly once, in the phase order', () => {
    const published = names
      .filter((n) => n.startsWith('publish '))
      .map((n) => n.slice('publish '.length));
    expect(published).toEqual([...PHASES]);
  });

  it('sets the plant up and stores the totaliser and run state before any stop or loss arrives', () => {
    expect(at('totaliser and run state')).toBeLessThan(
      at('publish oct28-open'),
    );
    expect(at('per day accounting on 28–29 Oct')).toBeLessThan(
      at('publish oct28-open'),
    );
    expect(at('feed routes from commissioning')).toBe(0);
  });

  it('28 Oct: the operator codes the worked stop after OT closed it, reza verifies after the coding, OT re-codes only after the verification', () => {
    expect(at('wait for the worked stop to close')).toBeLessThan(
      at('omid codes the worked stop'),
    );
    expect(at('omid codes the worked stop')).toBeLessThan(
      at('reza verifies the worked stop'),
    );
    expect(at('reza verifies the worked stop')).toBeLessThan(
      at('publish oct28-source-recode'),
    );
    expect(at('leila merges the trips')).toBeLessThan(
      at('publish oct28-trip-revision'),
    );
    expect(at('admin closes the unknown unit Pelletizer1')).toBeLessThan(
      at('publish oct28-pelletizer-correction'),
    );
    expect(at('wait for the corrected Pelletizer stop')).toBeLessThan(
      at('leila splits the Pelletizer stop'),
    );
    expect(at('wait for the 28 Oct confirmation')).toBeLessThan(
      at('sara submits, maryam approves, reza certifies 28 Oct'),
    );
  });

  it('29 Oct: revision 1 is certified before the three late stops arrive; reza reopens, maryam approves revision 2 and reza certifies it', () => {
    expect(
      at('sara submits, reza approves, maryam certifies 29 Oct revision 1'),
    ).toBeLessThan(at('publish oct29-late-stops'));
    expect(at('wait for the three late stops to close')).toBeLessThan(
      at('reza reopens 29 Oct'),
    );
    expect(at('reza reopens 29 Oct')).toBeLessThan(
      at('sara submits, maryam approves, reza certifies 29 Oct revision 2'),
    );
  });
});
