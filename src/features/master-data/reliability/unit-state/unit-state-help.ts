import type { CardHelpContent } from '@/features/ux-kit/card-help';

const EYEBROW = 'Configuration';

/** Today's ⓘ sentences of the two cards and of the editor, word for word (page 51 ruling 5). */
export const MAPPING_INFO = "How the unit's state signal becomes running, stopped or unknown time; each version keeps its own rules and staleness.";
export const NEW_VERSION_TEXT = 'Physical state only: schedule status comes from the calendar, causes from events. The version in force ends when the new one starts.';
export const COVERAGE_INFO =
  'Unknown time is never filled: availability is shown as lower and upper bounds with the share of the scheduled time the data covers. The window is whole production days, at most 31.';

/** "About mapping versions": what it shows, a new version, signal values, analog bands, staleness (ruling 6). */
export function mappingVersionsHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About mapping versions',
    sections: [
      { heading: 'What it shows', text: MAPPING_INFO },
      { heading: 'A new version', text: NEW_VERSION_TEXT },
      { heading: 'Signal values', text: 'A value not listed counts as unknown time, never as running or stopped; so do a stale value, a value of bad quality and no data.' },
      {
        heading: 'Analog signal',
        text: 'Below the stop level the unit is stopped (with the state chosen for an analog stop); below the reduced level it runs with a slowdown against the rated value. Hysteresis keeps a value near a level from switching back and forth.',
      },
      {
        heading: 'Staleness',
        text: 'A value is stale after the expected interval plus the jitter, times the intervals allowed; a heartbeat source going quiet means lost communication. An exception-based source is never stale.',
      },
    ],
  };
}

/** "About coverage": today's sentence with the day start, and each fact's meaning (ruling 6). */
export function coverageHelp(dayStart: string | null): CardHelpContent {
  const dayNote = dayStart && dayStart !== '00:00' ? ` Each production day runs from ${dayStart} to ${dayStart} the next day.` : '';
  return {
    eyebrow: EYEBROW,
    title: 'About coverage',
    sections: [
      { heading: 'What it shows', text: `${COVERAGE_INFO}${dayNote}` },
      {
        heading: 'The figures',
        terms: [
          { term: 'Scheduled availability', text: 'Lower bound: running ÷ scheduled time. Upper bound: (running + unknown) ÷ scheduled time. One value when no time is unknown.' },
          { term: 'Data covers', text: 'The share of the scheduled time with a known state.' },
          { term: 'On observed time only', text: 'Running ÷ the known part of the scheduled time; not the certified availability.' },
          { term: 'Running · known stopped · unknown', text: 'The scheduled time by state; "none" for no time.' },
        ],
      },
    ],
  };
}
