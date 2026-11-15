import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { MAX_DRAWN_POINTS, MAX_TREND_DAYS, MAX_TREND_SIGNALS } from './historian-model';

const EYEBROW = 'Enhanced historian';

/** "About the trend" (page 59 ruling 6): today's ⓘ, how lines are drawn, thinning, state signals, quality, gaps, sources. */
export function trendHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the trend',
    sections: [
      {
        heading: 'What it shows',
        text: `Stored samples of up to ${MAX_TREND_SIGNALS} signals your connections deliver, over at most ${MAX_TREND_DAYS} days, on the plant clock. Signals are defined on a connection under Connectivity.`,
      },
      {
        heading: 'How the lines are drawn',
        lines: [
          'Each line steps to the next stored sample.',
          'Where two samples are further apart than the signal’s longest bridged gap, the line breaks; the tooltip at the break says "No samples" and when. Nothing is filled in.',
          `Above ${MAX_DRAWN_POINTS} samples per signal the line is thinned for drawing only; every sample stays in the table and the export.`,
        ],
      },
      {
        heading: 'Signals without a line',
        lines: [
          'State signals are not drawn, nor signals holding text: the card names each one and its states, and the Samples table lists its samples.',
          'A signal with no sample in the period is named under the trend, never drawn as zero.',
        ],
      },
      { heading: 'Time axis', text: 'The axis spans the period chosen, on the plant clock; its ticks thin to what fits, and the first tick of a new day reads its date.' },
      { heading: 'Quality', text: 'Samples of every quality are drawn; the Samples table names each quality.' },
      { heading: 'Where signals come from', text: 'A SuperAdmin defines signals on a connection’s Signals tab under Connectivity.' },
    ],
  };
}

/** "About the samples": today's ⓘ, quality and revisions, boundary samples, the export. */
export function samplesHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the samples',
    sections: [
      { heading: 'What it shows', text: 'Stored samples in the period (newest revision of each), 20 per page. Export CSV carries every sample with UTC times.' },
      {
        heading: 'Columns',
        terms: [
          { term: 'Quality', text: 'The source’s quality of the sample: good, uncertain (questionable or substituted) or bad.' },
          { term: 'Revisions', text: 'How many times the source sent this sample again with a new value; the newest is shown.' },
        ],
      },
      { heading: 'Period', text: 'Samples just outside the period, sent to draw the line to its edges, are left out of the table and the export.' },
      { heading: 'Export', text: 'Columns: signal, observed_at_utc, value, state, quality, revisions; times in UTC.' },
    ],
  };
}
